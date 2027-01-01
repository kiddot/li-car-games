/**
 * 《霓虹冰球 · 极速对决》主程序入口
 * 已按《理想汽车车机浏览器 H5 小游戏适配建议》全面实现：
 * - 三屏自适应（中控全景屏 / 副驾单屏 / 二排后排屏）与窄窗横版保持
 * - 深浅模式实时跟随系统（prefers-color-scheme change 无需刷新重绘）
 * - 蓝牙手柄完整支持（Gamepad API 标准映射 + 非标准提示 + 断开容错）
 * - 页面隐藏/显示循环与音频同步暂停恢复 + 进度持久化与重载续玩
 * - 全屏状态双向同步与失败明确提示
 */

import {
  CREATOR_INFO,
  AI_PROFILES,
  MATCH_RULES,
  normalizeThemeId,
  getResolvedTheme,
  detectScreenProfile,
} from './config.js?v=1.6';
import { audio } from './audio.js?v=1.6';
import { EffectsManager } from './particles.js?v=1.6';
import { PowerupManager } from './powerups.js?v=1.6';
import { computeCourtGeometry, createPaddle, createPuck, stepPhysics } from './physics.js?v=1.6';
import { HockeyAI } from './ai.js?v=1.6';
import { InputController } from './input.js?v=1.6';
import { GamepadController } from './gamepad.js?v=1.6';
import { NeonRenderer } from './renderer.js?v=1.6';

const STORAGE_PREFS_KEY = 'li_neon_hockey_prefs_v1';
const STORAGE_PROGRESS_KEY = 'li_neon_hockey_progress_v1';
const STORAGE_CAREER_KEY = 'li_neon_hockey_career_v1';

class NeonHockeyGame {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false });

    this.prefs = this._loadJson(STORAGE_PREFS_KEY, {
      mode: '2p',
      aiDifficulty: 'normal',
      rule: 'score7',
      powerups: true,
      theme: 'cute',
      colorMode: 'auto', // auto（跟随系统）| dark | light
      sound: true,
      volume: 78,
      screenOverride: 'auto',
    });
    this.prefs.theme = normalizeThemeId(this.prefs.theme);

    this.career = this._loadJson(STORAGE_CAREER_KEY, {
      matchesPlayed: 0,
      bestSpeedKmh: 0,
      bestRally: 0,
    });

    this.systemDarkQuery =
      typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    this.resolvedColorMode = this._computeColorMode();

    this.effects = new EffectsManager();
    this.powerups = new PowerupManager();
    this.renderer = new NeonRenderer();
    this.aiLeft = new HockeyAI(1);
    this.aiRight = new HockeyAI(2);

    this.state = 'attract'; // attract | playing | goalPause | paused | gameover
    this.prevStateBeforeSettings = null;
    this.isPageHidden = false;
    this.rafId = null;
    this.lastPersistTime = 0;

    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.screenProfile = detectScreenProfile(this.viewW, this.viewH, this.prefs.screenOverride);
    this.court = computeCourtGeometry(this.viewW, this.viewH, this.screenProfile);

    this.paddles = [createPaddle(1, this.court), createPaddle(2, this.court)];
    this.pucks = [];
    this.scores = { 1: 0, 2: 0 };
    this.remainingTime = 0;
    this.serveTimer = 0;
    this.nextServeTo = 0;
    this.hitstopTimer = 0;
    this.rallyCount = 0;
    this.cheerSide = 0;
    this.cheerTimer = 0;
    this.matchStats = { maxSpeedPx: 0, maxRally: 0, superShots: 0 };
    this.portraitDismissed = false;
    this.toastTimer = null;

    this._cacheDom();
    this._bindUI();
    this._applyCreatorInfo();
    this._applyColorMode(false);
    this._applyPrefsToUI();
    this._syncCareerDom();

    this.input = new InputController(this.canvas, () => ({
      court: this.court,
      paddles: this.paddles,
      mode: this.prefs.mode,
      isPlaying: this.state === 'playing' || this.state === 'goalPause',
      onFirstInteract: () => audio.unlock(),
    }));

    this.gamepad = new GamepadController({
      onStatusChange: (status, toastMsg) => {
        this._updateGamepadUI(status);
        if (toastMsg) this._showToast(toastMsg);
      },
      onUnsupported: () => {
        this._updateGamepadUI(this.gamepad.getStatus());
        this._showToast('检测到非标准映射手柄，请切换为标准蓝牙模式或使用触屏游玩');
      },
      onConfirm: () => this._handleGamepadConfirm(),
      onBack: () => this._handleGamepadBack(),
      onPause: () => this.togglePause(),
      onModeSwitch: () => {
        if (this.state === 'attract') {
          this.prefs.mode = this.prefs.mode === '2p' ? '1p' : '2p';
          this._saveJson(STORAGE_PREFS_KEY, this.prefs);
          this._applyPrefsToUI();
          this._showToast(this.prefs.mode === '2p' ? '已切换：双人同屏 PK' : '已切换：单人萌宠对战');
        }
      },
    });

    this._bindSystemListeners();
    this._handleResize();
    this._syncFullscreenButton();
    this._startAttractDemo();
    this._checkSavedProgress();

    // 主动预加载本地毛笔书法子集字体，确保春联第一帧即呈现毛笔楷书笔锋
    if (document.fonts && typeof document.fonts.load === 'function') {
      document.fonts
        .load('400 28px "SpringCoupletCalligraphy"', '福满理想家欢歌迎新春吉')
        .then(() => this._render(0))
        .catch(() => {});
    }

    this.lastFrameTime = performance.now();
    this._startLoop();
  }

  _loadJson(key, defaults) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return { ...defaults };
      return { ...defaults, ...JSON.parse(raw) };
    } catch (_) {
      return { ...defaults };
    }
  }

  _saveJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // 忽略受限存储模式异常
    }
  }

  _removeStorage(key) {
    try {
      localStorage.removeItem(key);
    } catch (_) {}
  }

  _computeColorMode() {
    if (this.prefs.colorMode === 'light' || this.prefs.colorMode === 'dark') {
      return this.prefs.colorMode;
    }
    if (this.systemDarkQuery) {
      return this.systemDarkQuery.matches ? 'dark' : 'light';
    }
    return 'dark';
  }

  _getTheme() {
    return getResolvedTheme(this.prefs.theme, this.resolvedColorMode);
  }

  _updateScreenDiagText() {
    if (!this.dom || !this.dom.screenDiagText) return;
    this.dom.screenDiagText.textContent = `当前视口：${Math.round(this.viewW)}×${Math.round(
      this.viewH
    )}（宽高比 ${this.screenProfile.aspect.toFixed(2)}:1）· ${this.screenProfile.badge} · ${
      this.resolvedColorMode === 'light' ? '浅色模式' : '深色模式'
    }`;
  }

  _applyColorMode(triggerRedraw = true) {
    this.resolvedColorMode = this._computeColorMode();
    document.body.dataset.colorMode = this.resolvedColorMode;
    const theme = this._getTheme();
    const metaTheme = document.getElementById('metaThemeColor');
    if (metaTheme) metaTheme.setAttribute('content', theme.bgOuter);
    this._updateScreenDiagText();
    if (triggerRedraw) {
      this._render(0);
    }
  }

  _bindSystemListeners() {
    // 1. 窗口尺寸与形态变化监听（横竖屏、分屏、卡片、全屏）
    window.addEventListener('resize', () => this._handleResize());
    window.addEventListener('orientationchange', () => setTimeout(() => this._handleResize(), 60));
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => this._handleResize());
    }

    // 2. 全屏状态同步监听
    document.addEventListener('fullscreenchange', () => {
      this._syncFullscreenButton();
      setTimeout(() => this._handleResize(), 80);
    });
    document.addEventListener('webkitfullscreenchange', () => {
      this._syncFullscreenButton();
      setTimeout(() => this._handleResize(), 80);
    });

    // 3. 系统深浅模式实时跟随监听（无需刷新）
    if (this.systemDarkQuery) {
      const onSchemeChange = () => {
        if (this.prefs.colorMode === 'auto') {
          this._applyColorMode(true);
        }
      };
      if (typeof this.systemDarkQuery.addEventListener === 'function') {
        this.systemDarkQuery.addEventListener('change', onSchemeChange);
      } else if (typeof this.systemDarkQuery.addListener === 'function') {
        this.systemDarkQuery.addListener(onSchemeChange);
      }
    }

    // 4. 页面隐藏/显示循环与音频同步暂停恢复 + 进度持久化
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this._onPageHide();
      } else {
        this._onPageShow();
      }
    });
    window.addEventListener('pagehide', () => this._onPageHide());
    window.addEventListener('pageshow', () => this._onPageShow());
  }

  _onPageHide() {
    this.isPageHidden = true;
    this._stopLoop();
    audio.suspend();
    this.input.clear();

    if (this.state === 'playing' || this.state === 'goalPause') {
      this._saveMatchProgress();
      this.state = 'paused';
      this.dom.pauseScoreText.textContent = `当前比分 ${this.scores[1]} : ${this.scores[2]}（切回已自动暂停）`;
      this.dom.pauseOverlay.classList.remove('hidden');
    }
  }

  _onPageShow() {
    if (!this.isPageHidden) return;
    this.isPageHidden = false;
    audio.resume();
    this.lastFrameTime = performance.now();
    this._handleResize();
    this._startLoop();
  }

  _startLoop() {
    if (this.rafId !== null || this.isPageHidden) return;
    this.lastFrameTime = performance.now();
    const tick = (now) => {
      if (this.isPageHidden) {
        this.rafId = null;
        return;
      }
      this._loop(now);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  _stopLoop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _saveMatchProgress() {
    if (this.state !== 'playing' && this.state !== 'goalPause' && this.state !== 'paused') return;
    const rule = MATCH_RULES[this.prefs.rule] || MATCH_RULES.score7;
    const hasProgress =
      this.scores[1] > 0 ||
      this.scores[2] > 0 ||
      (rule.type === 'time' && this.remainingTime < rule.timeLimit - 2);
    if (!hasProgress) return;

    this._saveJson(STORAGE_PROGRESS_KEY, {
      mode: this.prefs.mode,
      aiDifficulty: this.prefs.aiDifficulty,
      rule: this.prefs.rule,
      powerups: this.prefs.powerups,
      scores: { ...this.scores },
      remainingTime: this.remainingTime,
      matchStats: { ...this.matchStats },
      savedAt: Date.now(),
    });
  }

  _clearMatchProgress() {
    this._removeStorage(STORAGE_PROGRESS_KEY);
    if (this.dom && this.dom.resumeBar) {
      this.dom.resumeBar.classList.add('hidden');
    }
  }

  _checkSavedProgress() {
    const saved = this._loadJson(STORAGE_PROGRESS_KEY, null);
    if (!saved || !saved.savedAt || Date.now() - saved.savedAt > 24 * 60 * 60 * 1000) {
      this._clearMatchProgress();
      return;
    }
    const rule = MATCH_RULES[saved.rule] || MATCH_RULES.score7;
    const modeLabel = saved.mode === '1p' ? '单人萌宠对战' : '双人同屏';
    const extra =
      rule.type === 'time'
        ? ` · 剩余 ${Math.ceil(saved.remainingTime || 0)}s`
        : ` · ${rule.label}`;
    this.savedSnapshot = saved;
    this.dom.resumeSummaryText.textContent = `${modeLabel} ${saved.scores[1]} : ${saved.scores[2]}${extra}`;
    this.dom.resumeBar.classList.remove('hidden');
  }

  resumeSavedMatch() {
    const saved = this.savedSnapshot;
    if (!saved) return;
    this.prefs.mode = saved.mode;
    this.prefs.aiDifficulty = saved.aiDifficulty;
    this.prefs.rule = saved.rule;
    this.prefs.powerups = Boolean(saved.powerups);
    this._saveJson(STORAGE_PREFS_KEY, this.prefs);
    this._applyPrefsToUI();

    this.state = 'playing';
    this.scores = { 1: saved.scores[1] || 0, 2: saved.scores[2] || 0 };
    this.remainingTime = saved.remainingTime || 0;
    this.rallyCount = 0;
    this.matchStats = {
      maxSpeedPx: saved.matchStats?.maxSpeedPx || 0,
      maxRally: saved.matchStats?.maxRally || 0,
      superShots: saved.matchStats?.superShots || 0,
    };
    this.effects.reset();
    this.powerups.reset();
    this.input.clear();
    this.paddles = [createPaddle(1, this.court), createPaddle(2, this.court)];
    this.aiRight.reset(this.paddles[1]);

    this._syncScoreDom();
    this._updateMatchPill();
    this._hideAllOverlays();
    this.serveTimer = 0.85;
    this._spawnServePuck(0, false);
    this._showToast('已恢复上次对局进度');
  }

  _syncCareerDom() {
    if (!this.dom.careerStatsLine) return;
    if (this.career.matchesPlayed === 0) {
      this.dom.careerStatsLine.textContent = '历史战绩：完成首局对决后自动持久化记录';
    } else {
      this.dom.careerStatsLine.textContent = `历史战绩：已完成 ${this.career.matchesPlayed} 局 · 最高球速 ${this.career.bestSpeedKmh} km/h · 最长连击 ${this.career.bestRally} 回合`;
    }
  }

  _cacheDom() {
    this.dom = {
      scoreP1: document.getElementById('scoreP1'),
      scoreP2: document.getElementById('scoreP2'),
      p1Label: document.getElementById('p1Label'),
      p2Label: document.getElementById('p2Label'),
      p1Badges: document.getElementById('p1Badges'),
      p2Badges: document.getElementById('p2Badges'),
      matchPill: document.getElementById('matchPill'),
      hudGamepadPill: document.getElementById('hudGamepadPill'),
      startGamepadChip: document.getElementById('startGamepadChip'),
      startGamepadText: document.getElementById('startGamepadText'),
      settingsGamepadStatus: document.getElementById('settingsGamepadStatus'),
      careerStatsLine: document.getElementById('careerStatsLine'),
      btnFullscreen: document.getElementById('btnFullscreen'),
      btnStartFullscreen: document.getElementById('btnStartFullscreen'),
      iconFsEnter: document.getElementById('iconFsEnter'),
      iconFsExit: document.getElementById('iconFsExit'),
      screenModeText: document.getElementById('screenModeText'),
      screenDiagText: document.getElementById('screenDiagText'),
      launchSubText: document.getElementById('launchSubText'),
      aiDifficultyRow: document.getElementById('aiDifficultyRow'),
      resumeBar: document.getElementById('resumeBar'),
      resumeSummaryText: document.getElementById('resumeSummaryText'),
      startOverlay: document.getElementById('startOverlay'),
      pauseOverlay: document.getElementById('pauseOverlay'),
      victoryOverlay: document.getElementById('victoryOverlay'),
      settingsOverlay: document.getElementById('settingsOverlay'),
      portraitBanner: document.getElementById('portraitBanner'),
      pauseScoreText: document.getElementById('pauseScoreText'),
      victoryTitle: document.getElementById('victoryTitle'),
      victoryScoreline: document.getElementById('victoryScoreline'),
      statTopSpeed: document.getElementById('statTopSpeed'),
      statMaxRally: document.getElementById('statMaxRally'),
      statSuperShots: document.getElementById('statSuperShots'),
      toggleSound: document.getElementById('toggleSound'),
      volumeSlider: document.getElementById('volumeSlider'),
      volumeValue: document.getElementById('volumeValue'),
      togglePowerups: document.getElementById('togglePowerups'),
      toast: document.getElementById('toast'),
      creatorEventTag: document.getElementById('creatorEventTag'),
      creatorNickname: document.getElementById('creatorNickname'),
      creatorTitle: document.getElementById('creatorTitle'),
      creatorTrack: document.getElementById('creatorTrack'),
      creatorDesc: document.getElementById('creatorDesc'),
    };
  }

  _applyCreatorInfo() {
    this.dom.creatorEventTag.textContent = CREATOR_INFO.eventTag;
    this.dom.creatorNickname.textContent = CREATOR_INFO.nickname;
    this.dom.creatorTitle.textContent = `${CREATOR_INFO.title} (${CREATOR_INFO.version})`;
    this.dom.creatorTrack.textContent = CREATOR_INFO.track;
    this.dom.creatorDesc.textContent = CREATOR_INFO.description;
  }

  _bindUI() {
    const tap = (fn) => () => {
      audio.unlock();
      audio.playUiTap();
      fn();
    };

    document.querySelectorAll('.mode-card').forEach((btn) => {
      btn.addEventListener(
        'click',
        tap(() => {
          this.prefs.mode = btn.dataset.mode;
          this._saveJson(STORAGE_PREFS_KEY, this.prefs);
          this._applyPrefsToUI();
        })
      );
    });

    document.querySelectorAll('#aiSegGroup .seg-btn').forEach((btn) => {
      btn.addEventListener(
        'click',
        tap(() => {
          this.prefs.aiDifficulty = btn.dataset.ai;
          this._saveJson(STORAGE_PREFS_KEY, this.prefs);
          this._applyPrefsToUI();
        })
      );
    });

    document.querySelectorAll('#ruleSegGroup .seg-btn').forEach((btn) => {
      btn.addEventListener(
        'click',
        tap(() => {
          this.prefs.rule = btn.dataset.rule;
          this._saveJson(STORAGE_PREFS_KEY, this.prefs);
          this._applyPrefsToUI();
        })
      );
    });

    document.querySelectorAll('#powerupSegGroup .seg-btn').forEach((btn) => {
      btn.addEventListener(
        'click',
        tap(() => {
          this.prefs.powerups = btn.dataset.powerup === 'on';
          this._saveJson(STORAGE_PREFS_KEY, this.prefs);
          this._applyPrefsToUI();
        })
      );
    });

    document.querySelectorAll('[data-theme].seg-btn').forEach((btn) => {
      btn.addEventListener(
        'click',
        tap(() => {
          this.prefs.theme = btn.dataset.theme;
          this._saveJson(STORAGE_PREFS_KEY, this.prefs);
          this._applyPrefsToUI();
          this._applyColorMode(true);
        })
      );
    });

    document.querySelectorAll('#colorModeGroup .seg-btn').forEach((btn) => {
      btn.addEventListener(
        'click',
        tap(() => {
          this.prefs.colorMode = btn.dataset.colorMode;
          this._saveJson(STORAGE_PREFS_KEY, this.prefs);
          this._applyColorMode(true);
          this._applyPrefsToUI();
        })
      );
    });

    document.querySelectorAll('#screenOverrideGroup .seg-btn').forEach((btn) => {
      btn.addEventListener(
        'click',
        tap(() => {
          this.prefs.screenOverride = btn.dataset.screen;
          this._saveJson(STORAGE_PREFS_KEY, this.prefs);
          this._handleResize();
          this._applyPrefsToUI();
          this._showToast(`已切换：${this.screenProfile.label}`);
        })
      );
    });

    this.dom.toggleSound.addEventListener(
      'click',
      tap(() => {
        this.prefs.sound = !this.prefs.sound;
        audio.setEnabled(this.prefs.sound);
        this._saveJson(STORAGE_PREFS_KEY, this.prefs);
        this._applyPrefsToUI();
      })
    );

    this.dom.volumeSlider.addEventListener('input', (e) => {
      audio.unlock();
      const val = Number(e.target.value);
      this.prefs.volume = val;
      audio.setVolume(val / 100);
      this.dom.volumeValue.textContent = `${val}%`;
      this._saveJson(STORAGE_PREFS_KEY, this.prefs);
    });

    this.dom.togglePowerups.addEventListener(
      'click',
      tap(() => {
        this.prefs.powerups = !this.prefs.powerups;
        if (!this.prefs.powerups) this.powerups.reset();
        this._saveJson(STORAGE_PREFS_KEY, this.prefs);
        this._applyPrefsToUI();
      })
    );

    document.getElementById('btnStartGame').addEventListener('click', tap(() => this.startNewMatch()));
    document.getElementById('btnResumeSaved').addEventListener('click', tap(() => this.resumeSavedMatch()));
    document.getElementById('btnDiscardSaved').addEventListener(
      'click',
      tap(() => {
        this.savedSnapshot = null;
        this._clearMatchProgress();
      })
    );
    document.getElementById('btnStartFullscreen').addEventListener('click', tap(() => this.toggleFullscreen()));
    document.getElementById('btnOpenSettingsFromStart').addEventListener('click', tap(() => this.openSettings()));

    document.getElementById('btnPause').addEventListener('click', tap(() => this.togglePause()));
    document.getElementById('btnRestart').addEventListener(
      'click',
      tap(() => {
        this.startNewMatch();
        this._showToast('已重新发球开局');
      })
    );
    document.getElementById('btnFullscreen').addEventListener('click', tap(() => this.toggleFullscreen()));
    document.getElementById('btnSettings').addEventListener('click', tap(() => this.openSettings()));

    document.getElementById('btnResume').addEventListener('click', tap(() => this.resumeGame()));
    document.getElementById('btnPauseRestart').addEventListener('click', tap(() => this.startNewMatch()));
    document.getElementById('btnPauseSettings').addEventListener('click', tap(() => this.openSettings()));
    document.getElementById('btnBackToLobby').addEventListener('click', tap(() => this.returnToLobby()));

    document.getElementById('btnPlayAgain').addEventListener('click', tap(() => this.startNewMatch()));
    document.getElementById('btnVictoryLobby').addEventListener('click', tap(() => this.returnToLobby()));

    document.getElementById('btnCloseSettings').addEventListener('click', tap(() => this.closeSettings()));
    this.dom.settingsOverlay.addEventListener('click', (e) => {
      if (e.target === this.dom.settingsOverlay) this.closeSettings();
    });

    document.getElementById('btnClosePortrait').addEventListener('click', () => {
      this.portraitDismissed = true;
      this.dom.portraitBanner.classList.add('hidden');
    });
  }

  _handleGamepadConfirm() {
    audio.unlock();
    if (!this.dom.settingsOverlay.classList.contains('hidden')) {
      this.closeSettings();
      return;
    }
    if (this.state === 'attract' || this.state === 'gameover') {
      this.startNewMatch();
    } else if (this.state === 'paused') {
      this.resumeGame();
    }
  }

  _handleGamepadBack() {
    if (!this.dom.settingsOverlay.classList.contains('hidden')) {
      this.closeSettings();
    } else if (this.state === 'paused') {
      this.resumeGame();
    } else if (this.state === 'gameover') {
      this.returnToLobby();
    }
  }

  _updateGamepadUI(status) {
    const std = status.standardCount;
    const unsup = status.unsupportedCount;

    if (std > 0) {
      const tag = std >= 2 ? '🎮 双手柄 1P+2P' : '🎮 手柄 1P';
      this.dom.hudGamepadPill.textContent = tag;
      this.dom.hudGamepadPill.classList.remove('hidden');
      this.dom.startGamepadText.textContent = `${tag} 已就绪`;
      this.dom.startGamepadChip.classList.remove('hidden');
      this.dom.settingsGamepadStatus.textContent = `已连接 ${std} 只标准蓝牙手柄${unsup > 0 ? `（另有 ${unsup} 只非标准映射设备）` : ''}`;
    } else {
      this.dom.hudGamepadPill.classList.add('hidden');
      this.dom.startGamepadChip.classList.add('hidden');
      this.dom.settingsGamepadStatus.textContent =
        unsup > 0
          ? `检测到 ${unsup} 只非标准映射手柄（暂不支持直接操控，请切换标准蓝牙模式或使用触屏）`
          : '当前未连接手柄（触屏随时可用）';
    }
  }

  _applyPrefsToUI() {
    const theme = this._getTheme();
    document.body.dataset.theme = theme.id;

    audio.setEnabled(this.prefs.sound);
    audio.setVolume(this.prefs.volume / 100);

    const aiMeta = AI_PROFILES[this.prefs.aiDifficulty] || AI_PROFILES.normal;
    this.dom.p1Label.textContent = `1P ${theme.p1.label}`;
    this.dom.p2Label.textContent =
      this.prefs.mode === '1p' ? `${theme.p2.label} · ${aiMeta.name}` : `2P ${theme.p2.label}`;

    document.querySelectorAll('.mode-card').forEach((el) => {
      el.classList.toggle('active', el.dataset.mode === this.prefs.mode);
    });
    this.dom.aiDifficultyRow.classList.toggle('dimmed', this.prefs.mode !== '1p');

    document.querySelectorAll('#aiSegGroup .seg-btn').forEach((el) => {
      el.classList.toggle('active', el.dataset.ai === this.prefs.aiDifficulty);
    });
    document.querySelectorAll('#ruleSegGroup .seg-btn').forEach((el) => {
      el.classList.toggle('active', el.dataset.rule === this.prefs.rule);
    });
    document.querySelectorAll('#powerupSegGroup .seg-btn').forEach((el) => {
      el.classList.toggle('active', (el.dataset.powerup === 'on') === this.prefs.powerups);
    });
    document.querySelectorAll('[data-theme].seg-btn').forEach((el) => {
      el.classList.toggle('active', el.dataset.theme === this.prefs.theme);
    });
    document.querySelectorAll('#colorModeGroup .seg-btn').forEach((el) => {
      el.classList.toggle('active', el.dataset.colorMode === this.prefs.colorMode);
    });
    document.querySelectorAll('#screenOverrideGroup .seg-btn').forEach((el) => {
      el.classList.toggle('active', el.dataset.screen === this.prefs.screenOverride);
    });

    this.dom.toggleSound.classList.toggle('active', this.prefs.sound);
    this.dom.toggleSound.textContent = this.prefs.sound ? '已开启' : '已静音';
    this.dom.volumeSlider.value = String(this.prefs.volume);
    this.dom.volumeValue.textContent = `${this.prefs.volume}%`;
    this.dom.togglePowerups.classList.toggle('active', this.prefs.powerups);
    this.dom.togglePowerups.textContent = this.prefs.powerups ? '已开启' : '纯竞技';

    const rule = MATCH_RULES[this.prefs.rule] || MATCH_RULES.score7;
    const modeTxt = this.prefs.mode === '2p' ? '双人同屏' : `单人(${aiMeta.name})`;
    this.dom.launchSubText.textContent = `${modeTxt} · ${rule.label}`;
    if (this.state === 'attract') {
      this.dom.matchPill.textContent = rule.label;
    }
  }

  _handleResize() {
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.screenProfile = detectScreenProfile(this.viewW, this.viewH, this.prefs.screenOverride);

    const rawDpr = window.devicePixelRatio || 1;
    const maxCanvasW = 2400;
    const dpr = Math.min(rawDpr, 2, maxCanvasW / Math.max(1, this.viewW));
    this.canvas.width = Math.round(this.viewW * dpr);
    this.canvas.height = Math.round(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const prevCourt = this.court;
    this.court = computeCourtGeometry(this.viewW, this.viewH, this.screenProfile);

    if (prevCourt && prevCourt.w > 0 && prevCourt.h > 0 && this.paddles) {
      for (const p of this.paddles) {
        const rx = (p.x - prevCourt.x) / prevCourt.w;
        const ry = (p.y - prevCourt.y) / prevCourt.h;
        p.x = this.court.x + rx * this.court.w;
        p.y = this.court.y + ry * this.court.h;
        p.prevX = p.x;
        p.prevY = p.y;
        p.targetX = p.x;
        p.targetY = p.y;
        p.radius = this.court.basePaddleRadius;
      }
      for (const puck of this.pucks) {
        const rx = (puck.x - prevCourt.x) / prevCourt.w;
        const ry = (puck.y - prevCourt.y) / prevCourt.h;
        puck.x = this.court.x + rx * this.court.w;
        puck.y = this.court.y + ry * this.court.h;
        puck.radius = this.court.puckRadius;
        puck.trail.length = 0;
      }
      for (const orb of this.powerups.orbs) {
        const rx = (orb.x - prevCourt.x) / prevCourt.w;
        const ry = (orb.y - prevCourt.y) / prevCourt.h;
        const halfBand = this.court.w * (this.screenProfile.isPanoramic ? 0.12 : 0.1);
        const mappedX = this.court.x + rx * this.court.w;
        orb.x = Math.max(this.court.centerX - halfBand, Math.min(this.court.centerX + halfBand, mappedX));
        orb.y = Math.max(
          this.court.top + this.court.h * 0.18,
          Math.min(this.court.bottom - this.court.h * 0.18, this.court.y + ry * this.court.h)
        );
        orb.radius = Math.max(18, this.court.h * 0.056);
      }
    }

    this.dom.screenModeText.textContent = this.screenProfile.label;
    this._updateScreenDiagText();

    if (this.screenProfile.isPortrait && !this.portraitDismissed) {
      this.dom.portraitBanner.classList.remove('hidden');
    } else {
      this.dom.portraitBanner.classList.add('hidden');
    }

    // 尺寸变化后立即同步重绘，避免停留旧尺寸或黑帧
    this._render(0);
  }

  _startAttractDemo() {
    this.state = 'attract';
    this.scores = { 1: 0, 2: 0 };
    this._syncScoreDom();
    this.effects.reset();
    this.powerups.reset();
    this.paddles = [createPaddle(1, this.court), createPaddle(2, this.court)];
    this.aiLeft.reset(this.paddles[0]);
    this.aiRight.reset(this.paddles[1]);
    this._spawnServePuck(0, true);
    this._hideAllOverlays();
    this.dom.startOverlay.classList.remove('hidden');
  }

  startNewMatch() {
    this._clearMatchProgress();
    const rule = MATCH_RULES[this.prefs.rule] || MATCH_RULES.score7;
    this.state = 'playing';
    this.scores = { 1: 0, 2: 0 };
    this.remainingTime = rule.timeLimit || 0;
    this.rallyCount = 0;
    this.matchStats = { maxSpeedPx: 0, maxRally: 0, superShots: 0 };
    this.effects.reset();
    this.powerups.reset();
    this.input.clear();

    this.paddles = [createPaddle(1, this.court), createPaddle(2, this.court)];
    this.aiRight.reset(this.paddles[1]);

    this._syncScoreDom();
    this._updateMatchPill();
    this._hideAllOverlays();

    this.serveTimer = 0.85;
    this.nextServeTo = Math.random() < 0.5 ? 1 : 2;
    this._spawnServePuck(0, false);

    const theme = this._getTheme();
    this.effects.spawnCallout('开 球 啦 ! ★', this.court.centerX, this.court.centerY - 36, theme.accent, 36, 0.9);
  }

  _spawnServePuck(favorSide = 0, immediateVelocity = false) {
    let x = this.court.centerX;
    if (favorSide === 1) x = this.court.centerX - this.court.w * 0.14;
    if (favorSide === 2) x = this.court.centerX + this.court.w * 0.14;
    const y = this.court.centerY;

    let vx = 0;
    let vy = 0;
    if (immediateVelocity) {
      const spd = this.court.h * 0.95;
      const dir = Math.random() < 0.5 ? 1 : -1;
      const ang = (Math.random() - 0.5) * 0.85;
      vx = Math.cos(ang) * spd * dir;
      vy = Math.sin(ang) * spd;
    }
    this.pucks = [createPuck(this.court, x, y, vx, vy, false)];
  }

  togglePause() {
    if (this.state === 'playing' || this.state === 'goalPause') {
      this._saveMatchProgress();
      this.state = 'paused';
      this.input.clear();
      this.dom.pauseScoreText.textContent = `当前比分 ${this.scores[1]} : ${this.scores[2]}`;
      this.dom.pauseOverlay.classList.remove('hidden');
    } else if (this.state === 'paused') {
      this.resumeGame();
    }
  }

  resumeGame() {
    if (this.state === 'paused') {
      this.state = this.serveTimer > 0 ? 'goalPause' : 'playing';
      this.dom.pauseOverlay.classList.add('hidden');
    }
  }

  returnToLobby() {
    this._saveMatchProgress();
    this.input.clear();
    this._startAttractDemo();
    this._checkSavedProgress();
  }

  openSettings() {
    if (!this.dom.settingsOverlay.classList.contains('hidden')) return;
    this.prevStateBeforeSettings = this.state;
    if (this.state === 'playing' || this.state === 'goalPause') {
      this._saveMatchProgress();
      this.state = 'paused';
      this.input.clear();
    }
    this._syncCareerDom();
    this._updateGamepadUI(this.gamepad.getStatus());
    this.dom.settingsOverlay.classList.remove('hidden');
  }

  closeSettings() {
    this.dom.settingsOverlay.classList.add('hidden');
    if (this.prevStateBeforeSettings === 'playing' || this.prevStateBeforeSettings === 'goalPause') {
      this.state = this.prevStateBeforeSettings;
    }
    this.prevStateBeforeSettings = null;
  }

  _hideAllOverlays() {
    this.dom.startOverlay.classList.add('hidden');
    this.dom.pauseOverlay.classList.add('hidden');
    this.dom.victoryOverlay.classList.add('hidden');
    this.dom.settingsOverlay.classList.add('hidden');
  }

  _isFullscreen() {
    return Boolean(
      document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement
    );
  }

  _syncFullscreenButton() {
    const active = this._isFullscreen();
    this.dom.btnFullscreen.classList.toggle('active', active);
    this.dom.btnFullscreen.title = active ? '退出全屏' : '进入全屏';
    this.dom.btnFullscreen.setAttribute('aria-label', active ? '退出全屏' : '进入全屏');
    this.dom.iconFsEnter.classList.toggle('hidden', active);
    this.dom.iconFsExit.classList.toggle('hidden', !active);
    this.dom.btnStartFullscreen.textContent = active ? '退出全屏' : '全屏模式';
  }

  toggleFullscreen() {
    const docEl = document.documentElement;
    if (!this._isFullscreen()) {
      const req = docEl.requestFullscreen || docEl.webkitRequestFullscreen || docEl.mozRequestFullScreen;
      if (!req) {
        this._showToast('当前环境不支持网页全屏，已在当前窗口铺满可玩，也可点浏览器右上角进入全屏');
        return;
      }
      let handled = false;
      const verifyEntered = (rejected = false) => {
        if (handled) return;
        handled = true;
        this._syncFullscreenButton();
        if (!this._isFullscreen()) {
          this._showToast(
            rejected
              ? '全屏请求被拒绝，已在当前可见区域继续可玩（可点浏览器右上角切换全屏）'
              : '全屏请求未生效，已在当前可见区域继续可玩（也可点浏览器右上角切换全屏）'
          );
        }
      };
      try {
        const res = req.call(docEl);
        setTimeout(() => verifyEntered(false), 380);
        if (res && typeof res.then === 'function') {
          res.then(() => setTimeout(() => verifyEntered(false), 180)).catch(() => verifyEntered(true));
        }
      } catch (_) {
        verifyEntered(true);
      }
    } else {
      const exit = document.exitFullscreen || document.webkitExitFullscreen || document.mozCancelFullScreen;
      if (exit) {
        Promise.resolve(exit.call(document))
          .then(() => this._syncFullscreenButton())
          .catch(() => this._syncFullscreenButton());
      }
    }
  }

  _showToast(msg) {
    this.dom.toast.textContent = msg;
    this.dom.toast.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.dom.toast.classList.add('hidden');
    }, 2800);
  }

  _syncScoreDom(popSide = 0) {
    this.dom.scoreP1.textContent = String(this.scores[1]);
    this.dom.scoreP2.textContent = String(this.scores[2]);
    if (popSide === 1) {
      this.dom.scoreP1.classList.add('pop');
      setTimeout(() => this.dom.scoreP1.classList.remove('pop'), 220);
    } else if (popSide === 2) {
      this.dom.scoreP2.classList.add('pop');
      setTimeout(() => this.dom.scoreP2.classList.remove('pop'), 220);
    }
  }

  _updateMatchPill() {
    const rule = MATCH_RULES[this.prefs.rule] || MATCH_RULES.score7;
    if (rule.type === 'time') {
      const sec = Math.max(0, Math.ceil(this.remainingTime));
      const m = Math.floor(sec / 60);
      const s = String(sec % 60).padStart(2, '0');
      this.dom.matchPill.textContent = `${m}:${s}`;
    } else {
      const target = rule.targetScore;
      const isMatchPoint = this.scores[1] === target - 1 || this.scores[2] === target - 1;
      this.dom.matchPill.textContent = isMatchPoint ? `赛点 · 抢${target}` : `抢 ${target} 分`;
    }
  }

  _updateBuffDom() {
    const isLight = this.resolvedColorMode === 'light';
    const renderBadges = (el, side) => {
      const list = this.powerups.getActiveBadges(side);
      if (list.length === 0) {
        if (el.childElementCount > 0) el.innerHTML = '';
        return;
      }
      el.innerHTML = list
        .map((b) => {
          const col = isLight ? b.meta.color : b.meta.darkColor || b.meta.color;
          return `<span class="buff-chip" style="color:${col}">${b.meta.icon} ${Math.ceil(b.left)}s</span>`;
        })
        .join('');
    };
    renderBadges(this.dom.p1Badges, 1);
    renderBadges(this.dom.p2Badges, 2);
  }

  _handleGoal(event) {
    const theme = this._getTheme();
    const isAttract = this.state === 'attract';
    const scorerPal = event.scorer === 1 ? theme.p1 : theme.p2;
    const dirX = event.conceded === 1 ? 1 : -1;

    this.effects.spawnGoalBurst(event.x, event.y, scorerPal.primary, theme.puckMid, dirX);

    if (isAttract) {
      this._spawnServePuck(0, true);
      return;
    }

    audio.playGoal(event.scorer);
    this.hitstopTimer = 0.05;
    this.cheerSide = event.scorer;
    this.cheerTimer = 1.6;
    this.scores[event.scorer] += 1;
    this.rallyCount = 0;
    this._syncScoreDom(event.scorer);
    this._updateMatchPill();
    this._saveMatchProgress();

    const scorerName =
      event.scorer === 1
        ? `1P ${theme.p1.label}`
        : this.prefs.mode === '1p'
          ? `${theme.p2.label}`
          : `2P ${theme.p2.label}`;

    this.effects.spawnCallout(`耶! ${scorerName} 进球啦! ★`, this.court.centerX, this.court.centerY - 22, scorerPal.primary, 36, 1.15);

    const rule = MATCH_RULES[this.prefs.rule] || MATCH_RULES.score7;
    if (rule.type === 'score' && this.scores[event.scorer] >= rule.targetScore) {
      this._finishMatch();
      return;
    }

    if (rule.type === 'score' && this.scores[event.scorer] === rule.targetScore - 1) {
      this.effects.spawnCallout('MATCH POINT · 赛点!', this.court.centerX, this.court.centerY + 30, theme.puckMid, 24, 1.15);
    }

    this.state = 'goalPause';
    this.serveTimer = 1.05;
    this.nextServeTo = event.conceded;
    this.pucks = [];
    setTimeout(() => {
      if (this.state === 'goalPause') {
        this._spawnServePuck(this.nextServeTo, false);
      }
    }, 340);
  }

  _finishMatch() {
    this.state = 'gameover';
    this._clearMatchProgress();
    this.input.clear();
    audio.playVictory();
    const theme = this._getTheme();

    let winnerText;
    if (this.scores[1] > this.scores[2]) {
      winnerText = `1P ${theme.p1.label} 获胜！`;
    } else if (this.scores[2] > this.scores[1]) {
      winnerText = this.prefs.mode === '1p' ? `${theme.p2.label} 获胜！` : `2P ${theme.p2.label} 获胜！`;
    } else {
      winnerText = '势均力敌 · 平局！';
    }

    this.dom.victoryTitle.textContent = winnerText;
    this.dom.victoryScoreline.textContent = `${this.scores[1]} : ${this.scores[2]}`;

    const speedRatio = this.matchStats.maxSpeedPx / Math.max(1, this.court.h);
    const kmh = Math.max(62, Math.round(speedRatio * 68));
    this.dom.statTopSpeed.textContent = String(kmh);
    this.dom.statMaxRally.textContent = String(this.matchStats.maxRally);
    this.dom.statSuperShots.textContent = String(this.matchStats.superShots);

    // 持久化历史战绩
    this.career.matchesPlayed += 1;
    if (kmh > this.career.bestSpeedKmh) this.career.bestSpeedKmh = kmh;
    if (this.matchStats.maxRally > this.career.bestRally) this.career.bestRally = this.matchStats.maxRally;
    this._saveJson(STORAGE_CAREER_KEY, this.career);
    this._syncCareerDom();

    this.dom.victoryOverlay.classList.remove('hidden');
  }

  _loop(now) {
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(0.033, Math.max(0.001, rawDt));

    this._update(dt, now);
    this._render(dt);
  }

  _update(dt, now) {
    const theme = this._getTheme();

    // 轮询蓝牙手柄（大厅/暂停/游戏中均支持）
    this.gamepad.poll(dt, {
      court: this.court,
      paddles: this.paddles,
      mode: this.prefs.mode,
      isPlaying: this.state === 'playing' || this.state === 'goalPause',
      state: this.state,
    });

    if (this.cheerTimer > 0) {
      this.cheerTimer = Math.max(0, this.cheerTimer - dt);
    }

    if (this.state === 'paused' || this.state === 'gameover') {
      this.effects.update(dt * 0.6);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
      this.effects.update(dt);
      return;
    }

    const isAttract = this.state === 'attract';

    // 定时持久化进行中进度（防页面意外回收）
    if (this.state === 'playing' && now - this.lastPersistTime > 3000) {
      this.lastPersistTime = now;
      this._saveMatchProgress();
    }

    if (this.state === 'playing') {
      const rule = MATCH_RULES[this.prefs.rule] || MATCH_RULES.score7;
      if (rule.type === 'time') {
        this.remainingTime -= dt;
        this._updateMatchPill();
        if (this.remainingTime <= 0) {
          this.remainingTime = 0;
          this._finishMatch();
          return;
        }
      }
    }

    if (this.state === 'goalPause') {
      this.serveTimer -= dt;
      if (this.serveTimer <= 0) {
        this.serveTimer = 0;
        this.state = 'playing';
      }
    } else if (this.state === 'playing' && this.serveTimer > 0) {
      this.serveTimer = Math.max(0, this.serveTimer - dt);
    }

    if (isAttract) {
      this.aiLeft.update(dt, this.paddles[0], this.pucks, this.court, 'normal', this.powerups);
      this.aiRight.update(dt, this.paddles[1], this.pucks, this.court, 'normal', this.powerups);
    } else {
      this.input.applyKeyboard(dt);
      if (this.prefs.mode === '1p') {
        this.aiRight.update(
          dt,
          this.paddles[1],
          this.pucks,
          this.court,
          this.prefs.aiDifficulty,
          this.powerups
        );
      }
    }

    if (this.state === 'playing' || isAttract) {
      this.powerups.update(
        dt,
        this.prefs.powerups,
        this.court,
        this.screenProfile.isPanoramic,
        this.pucks,
        ({ orb, owner, triggerPuck }) => {
          const pan = ((orb.x - this.court.centerX) / (this.court.w * 0.5)) * 0.8;
          const orbCol = theme.isLight ? orb.meta.color : orb.meta.darkColor || orb.meta.color;
          if (!isAttract) audio.playPowerup(orb.type, pan);
          this.effects.spawnSparks(orb.x, orb.y, orbCol, 28, 160, 520);
          this.effects.spawnRing(orb.x, orb.y, orbCol, 14, 130, 0.42, 4);
          if (!isAttract) {
            this.effects.spawnCallout(`${orb.meta.icon} ${orb.meta.name}!`, orb.x, orb.y - 26, orbCol, 26, 1.0);
          }

          if (orb.type === 'multiball' && this.pucks.length < 3) {
            const baseAng = Math.atan2(triggerPuck.vy, triggerPuck.vx);
            const spd = Math.max(Math.hypot(triggerPuck.vx, triggerPuck.vy), this.court.h * 0.85);
            const spread = 0.48;
            const bonus = createPuck(
              this.court,
              orb.x,
              orb.y,
              Math.cos(baseAng + spread) * spd,
              Math.sin(baseAng + spread) * spd,
              true
            );
            bonus.lastTouchedBy = owner;
            this.pucks.push(bonus);
          }
        }
      );
    }

    const shouldSimulatePucks = this.state === 'playing' || isAttract;
    const activePucks = shouldSimulatePucks ? this.pucks : [];

    const scored = stepPhysics({
      dt,
      court: this.court,
      paddles: this.paddles,
      pucks: activePucks,
      powerups: this.powerups,
      callbacks: {
        onPaddleHit: ({ x, y, paddle, speed, intensity, isSuper, isExchange, angle }) => {
          const pal = paddle.side === 1 ? theme.p1 : theme.p2;
          const pan = ((x - this.court.centerX) / (this.court.w * 0.5)) * 0.85;
          if (!isAttract) {
            audio.playPaddleHit(intensity, pan, isSuper);
            if (isExchange || this.rallyCount === 0) {
              this.rallyCount += 1;
              if (this.rallyCount > this.matchStats.maxRally) this.matchStats.maxRally = this.rallyCount;
            }
            if (speed > this.matchStats.maxSpeedPx) this.matchStats.maxSpeedPx = speed;
          }

          this.effects.spawnSparks(
            x,
            y,
            isSuper ? theme.puckHot : pal.primary,
            isSuper ? 30 : 14,
            140,
            isSuper ? 680 : 420,
            angle,
            1.8
          );
          this.effects.spawnRing(
            x,
            y,
            isSuper ? theme.puckHot : pal.primary,
            10,
            isSuper ? 135 : 74,
            isSuper ? 0.36 : 0.24,
            isSuper ? 5 : 3
          );

          if (isSuper && !isAttract) {
            this.matchStats.superShots += 1;
            this.hitstopTimer = 0.028;
            this.effects.addShake(8, 0.2);
            this.effects.spawnCallout('5C 彩虹暴击! ⚡', x, y - 36, theme.puckHot, 26, 0.85);
          } else if (intensity > 0.6) {
            this.effects.addShake(3.5, 0.1);
          }
        },
        onWallBounce: ({ side, x, y, intensity }) => {
          const pan = ((x - this.court.centerX) / (this.court.w * 0.5)) * 0.85;
          const col = x < this.court.centerX ? theme.p1.primary : theme.p2.primary;
          if (!isAttract) audio.playWallBounce(intensity, pan);
          this.effects.spawnSparks(x, y, col, 9, 90, 280);
          const seg = 72;
          if (side === 'top' || side === 'bottom') {
            this.effects.spawnWallFlash(
              Math.max(this.court.left + 16, x - seg),
              y,
              Math.min(this.court.right - 16, x + seg),
              y,
              col
            );
          } else {
            this.effects.spawnWallFlash(
              x,
              Math.max(this.court.top + 16, y - seg),
              x,
              Math.min(this.court.bottom - 16, y + seg),
              col
            );
          }
        },
        onPostClang: ({ x, y, side }) => {
          const pan = side === 1 ? -0.82 : 0.82;
          if (!isAttract) audio.playPostClang(pan);
          this.effects.spawnSparks(x, y, theme.isLight ? theme.accent : '#ffffff', 20, 160, 480);
          this.effects.spawnRing(x, y, theme.isLight ? theme.accent : '#ffffff', 8, 68, 0.25, 3);
          this.effects.addShake(5.5, 0.14);
        },
        onShieldBlock: ({ x, y, side }) => {
          const col = side === 1 ? theme.p1.primary : theme.p2.primary;
          if (!isAttract) {
            audio.playShieldDeflect(side === 1 ? -0.8 : 0.8);
            this.effects.spawnCallout('泡泡护盾挡住啦! 🫧', x + (side === 1 ? 94 : -94), y, col, 24, 0.9);
          }
          this.effects.spawnSparks(x, y, col, 28, 180, 560);
          this.effects.spawnRing(x, y, col, 14, 120, 0.34, 4);
          this.effects.addShake(6, 0.16);
        },
      },
    });

    if (scored) {
      this._handleGoal(scored);
    }

    this.effects.update(dt);
    this._updateBuffDom();
  }

  _render(dt) {
    const theme = this._getTheme();
    this.renderer.render(this.ctx, {
      viewW: this.viewW,
      viewH: this.viewH,
      court: this.court,
      theme,
      paddles: this.paddles,
      pucks: this.pucks,
      powerups: this.powerups,
      effects: this.effects,
      screenProfile: this.screenProfile,
      serveTimer: this.serveTimer,
      rallyCount: this.rallyCount,
      cheerSide: this.cheerSide,
      cheerTimer: this.cheerTimer,
      dt,
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__neonHockey = new NeonHockeyGame();
});
