/**
 * 《星环小车冲冲冲 · 亲子双人搭桥》主控制器
 * 全量内置理想汽车车机浏览器 16 条适配规范 + 亲子双人低龄零挫败玩法
 */

import {
  CREATOR_INFO,
  WORLDS,
  SPEED_PROFILES,
  getResolvedWorldPalette,
  detectScreenProfile,
} from './config.js';
import { audio } from './audio.js';
import { AdventureWorld } from './world.js';
import { KidsEffects } from './effects.js';
import { AdventureRenderer } from './renderer.js';
import { AdventureGamepadController } from './gamepad.js';

const STORAGE_PREFS_KEY = 'li_halo_car_prefs_v1';
const STORAGE_PROGRESS_KEY = 'li_halo_car_progress_v1';
const STORAGE_CAREER_KEY = 'li_halo_car_career_v1';

class HaloCarAdventureApp {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false });

    this.prefs = this._loadJson(STORAGE_PREFS_KEY, {
      mode: 'coop', // coop | race
      worldId: 'starlight',
      speedId: 'normal',
      autoParentAssist: false,
      colorMode: 'auto', // auto | dark | light
      sound: true,
      volume: 80,
      screenOverride: 'auto',
    });

    this.career = this._loadJson(STORAGE_CAREER_KEY, {
      totalStars: 0,
      clears: 0,
    });

    this.systemDarkQuery =
      typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    this.resolvedColorMode = this._computeColorMode();

    this.world = new AdventureWorld();
    this.effects = new KidsEffects();
    this.renderer = new AdventureRenderer();

    this.state = 'lobby'; // lobby | playing | paused | victory
    this.prevStateBeforeSettings = null;
    this.isPageHidden = false;
    this.rafId = null;
    this.portraitDismissed = false;
    this.toastTimer = null;
    this.lastPersistAt = 0;
    this.activeTouchPointers = new Set();

    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.screenProfile = detectScreenProfile(this.viewW, this.viewH, this.prefs.screenOverride);

    this._cacheDom();
    this._applyCreatorInfo();
    this._bindUI();
    this._bindCanvasAndKeyboard();
    this._applyColorMode(false);
    this._applyPrefsToUI();
    this._syncCareerDom();

    this.gamepad = new AdventureGamepadController({
      onStatusChange: (status, msg) => {
        this._updateGamepadUI(status);
        if (msg) this._showToast(msg);
      },
      onUnsupported: () => {
        this._updateGamepadUI(this.gamepad.getStatus());
        this._showToast('检测到非标准映射手柄，请切换标准蓝牙模式或使用触屏游玩');
      },
      onPause: () => this.togglePause(),
      onConfirm: () => this._handleGamepadConfirm(),
      onBack: () => this._handleGamepadBack(),
      onJump: (pid) => {
        audio.unlock();
        this._doJump(pid);
      },
      onBridge: () => {
        audio.unlock();
        this._doBuildBridge();
      },
      onCloud: () => {
        audio.unlock();
        this._doSpawnCloud();
      },
    });

    this._bindSystemListeners();
    this._handleResize();
    this._syncFullscreenButton();
    this._startLobbyPreview();
    this._checkSavedProgress();

    this.lastFrameTime = performance.now();
    this._startLoop();
  }

  _loadJson(key, defaults) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return defaults ? { ...defaults } : null;
      return defaults ? { ...defaults, ...JSON.parse(raw) } : JSON.parse(raw);
    } catch (_) {
      return defaults ? { ...defaults } : null;
    }
  }

  _saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  _removeStorage(key) {
    try {
      localStorage.removeItem(key);
    } catch (_) {}
  }

  _computeColorMode() {
    if (this.prefs.colorMode === 'dark' || this.prefs.colorMode === 'light') {
      return this.prefs.colorMode;
    }
    if (this.systemDarkQuery) return this.systemDarkQuery.matches ? 'dark' : 'light';
    return 'dark';
  }

  _getPalette() {
    return getResolvedWorldPalette(this.prefs.worldId, this.resolvedColorMode);
  }

  _cacheDom() {
    this.dom = {
      hudStars: document.getElementById('hudStars'),
      hudCombo: document.getElementById('hudCombo'),
      hudCoopMetric: document.getElementById('hudCoopMetric'),
      hudEnergyWrap: document.getElementById('hudEnergyWrap'),
      hudEnergyFill: document.getElementById('hudEnergyFill'),
      hudWorldLabel: document.getElementById('hudWorldLabel'),
      hudProgressFill: document.getElementById('hudProgressFill'),
      hudProgressDot: document.getElementById('hudProgressDot'),
      hudProgressPct: document.getElementById('hudProgressPct'),
      hudGamepadPill: document.getElementById('hudGamepadPill'),
      lobbyGamepadChip: document.getElementById('lobbyGamepadChip'),
      lobbyGamepadText: document.getElementById('lobbyGamepadText'),
      settingsGamepadStatus: document.getElementById('settingsGamepadStatus'),
      careerStatsLine: document.getElementById('careerStatsLine'),
      coopControls: document.getElementById('coopControls'),
      raceControls: document.getElementById('raceControls'),
      lobbyOverlay: document.getElementById('lobbyOverlay'),
      pauseOverlay: document.getElementById('pauseOverlay'),
      victoryOverlay: document.getElementById('victoryOverlay'),
      settingsOverlay: document.getElementById('settingsOverlay'),
      portraitBanner: document.getElementById('portraitBanner'),
      resumeBar: document.getElementById('resumeBar'),
      resumeSummaryText: document.getElementById('resumeSummaryText'),
      assistRow: document.getElementById('assistRow'),
      toggleAutoAssist: document.getElementById('toggleAutoAssist'),
      screenModeText: document.getElementById('screenModeText'),
      screenDiagText: document.getElementById('screenDiagText'),
      launchSubText: document.getElementById('launchSubText'),
      pauseSubText: document.getElementById('pauseSubText'),
      victoryTitle: document.getElementById('victoryTitle'),
      victoryMedal: document.getElementById('victoryMedal'),
      statStars: document.getElementById('statStars'),
      statBridges: document.getElementById('statBridges'),
      statClouds: document.getElementById('statClouds'),
      statKey1: document.getElementById('statKey1'),
      statKey2: document.getElementById('statKey2'),
      statKey3: document.getElementById('statKey3'),
      btnFullscreen: document.getElementById('btnFullscreen'),
      btnStartFullscreen: document.getElementById('btnStartFullscreen'),
      iconFsEnter: document.getElementById('iconFsEnter'),
      iconFsExit: document.getElementById('iconFsExit'),
      toggleSound: document.getElementById('toggleSound'),
      volumeSlider: document.getElementById('volumeSlider'),
      volumeValue: document.getElementById('volumeValue'),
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

    document.querySelectorAll('#worldSegGroup .seg-btn').forEach((btn) => {
      btn.addEventListener(
        'click',
        tap(() => {
          this.prefs.worldId = btn.dataset.world;
          this._saveJson(STORAGE_PREFS_KEY, this.prefs);
          this._applyPrefsToUI();
          this._applyColorMode(true);
          if (this.state === 'lobby') this._startLobbyPreview();
        })
      );
    });

    document.querySelectorAll('#speedSegGroup .seg-btn').forEach((btn) => {
      btn.addEventListener(
        'click',
        tap(() => {
          this.prefs.speedId = btn.dataset.speed;
          this._saveJson(STORAGE_PREFS_KEY, this.prefs);
          this._applyPrefsToUI();
        })
      );
    });

    this.dom.toggleAutoAssist.addEventListener(
      'click',
      tap(() => {
        this.prefs.autoParentAssist = !this.prefs.autoParentAssist;
        this._saveJson(STORAGE_PREFS_KEY, this.prefs);
        this._applyPrefsToUI();
      })
    );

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
      const v = Number(e.target.value);
      this.prefs.volume = v;
      audio.setVolume(v / 100);
      this.dom.volumeValue.textContent = `${v}%`;
      this._saveJson(STORAGE_PREFS_KEY, this.prefs);
    });

    // 底部超大低龄友好触控按钮（pointerdown 零延迟触发！）
    const fastPad = (id, fn) => {
      const el = document.getElementById(id);
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        audio.unlock();
        if (this.state === 'playing') fn();
      });
    };

    fastPad('btnKidJump', () => this._doJump(1));
    fastPad('btnParentBridge', () => this._doBuildBridge());
    fastPad('btnParentCloud', () => this._doSpawnCloud());
    fastPad('btnRaceP1Jump', () => this._doJump(1));
    fastPad('btnRaceP2Jump', () => this._doJump(2));

    // 大厅 / HUD / 弹窗按钮
    document.getElementById('btnStartGame').addEventListener('click', tap(() => this.startNewRun()));
    document.getElementById('btnResumeSaved').addEventListener('click', tap(() => this.resumeSavedRun()));
    document.getElementById('btnDiscardSaved').addEventListener(
      'click',
      tap(() => {
        this.savedSnapshot = null;
        this._clearProgress();
      })
    );
    document.getElementById('btnStartFullscreen').addEventListener('click', tap(() => this.toggleFullscreen()));
    document.getElementById('btnOpenSettingsFromLobby').addEventListener('click', tap(() => this.openSettings()));

    document.getElementById('btnPause').addEventListener('click', tap(() => this.togglePause()));
    this.dom.btnFullscreen.addEventListener('click', tap(() => this.toggleFullscreen()));
    document.getElementById('btnSettings').addEventListener('click', tap(() => this.openSettings()));

    document.getElementById('btnResume').addEventListener('click', tap(() => this.resumeGame()));
    document.getElementById('btnPauseRestart').addEventListener('click', tap(() => this.startNewRun()));
    document.getElementById('btnPauseSettings').addEventListener('click', tap(() => this.openSettings()));
    document.getElementById('btnBackToLobby').addEventListener('click', tap(() => this.returnToLobby()));

    document.getElementById('btnNextOrAgain').addEventListener('click', tap(() => this.startNewRun()));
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

  _bindCanvasAndKeyboard() {
    // 整个左/右半屏触控直接有效（低龄宝宝拍左半边任意处都能跳，爸妈拍右半边自动智能搭桥/吹云）
    const preventTouch = (e) => {
      if (e.target !== this.canvas) return;
      // 严禁拦截三指及以上的车机系统手势
      if (e.touches && e.touches.length >= 3) {
        this.activeTouchPointers.clear();
        return;
      }
      e.preventDefault();
    };
    this.canvas.addEventListener('touchstart', preventTouch, { passive: false });
    this.canvas.addEventListener('touchmove', preventTouch, { passive: false });

    this.canvas.addEventListener('pointerdown', (e) => {
      audio.unlock();
      if (this.state !== 'playing') return;
      if (e.pointerType === 'touch') {
        this.activeTouchPointers.add(e.pointerId);
        if (this.activeTouchPointers.size >= 3) return;
      }
      e.preventDefault();
      const rect = this.canvas.getBoundingClientRect();
      const isLeft = e.clientX - rect.left < rect.width * 0.5;
      if (this.prefs.mode === 'coop') {
        if (isLeft) this._doJump(1);
        else this._doSmartParentAction();
      } else {
        this._doJump(isLeft ? 1 : 2);
      }
    });

    window.addEventListener('pointerup', (e) => this.activeTouchPointers.delete(e.pointerId));
    window.addEventListener('pointercancel', (e) => this.activeTouchPointers.delete(e.pointerId));

    // 电脑试玩快捷键：Space/W = 1P跳，J/Enter/ArrowUp = 搭桥或2P跳，K/ArrowRight = 吹云朵
    window.addEventListener('keydown', (e) => {
      if (this.state !== 'playing') return;
      audio.unlock();
      if (e.code === 'Space' || e.code === 'KeyW') {
        e.preventDefault();
        this._doJump(1);
      } else if (e.code === 'KeyJ' || e.code === 'Enter' || e.code === 'ArrowUp') {
        e.preventDefault();
        if (this.prefs.mode === 'coop') this._doBuildBridge();
        else this._doJump(2);
      } else if (e.code === 'KeyK' || e.code === 'ArrowRight') {
        e.preventDefault();
        if (this.prefs.mode === 'coop') this._doSpawnCloud();
      }
    });
  }

  _bindSystemListeners() {
    window.addEventListener('resize', () => this._handleResize());
    window.addEventListener('orientationchange', () => setTimeout(() => this._handleResize(), 60));
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', () => this._handleResize());
    }

    document.addEventListener('fullscreenchange', () => {
      this._syncFullscreenButton();
      setTimeout(() => this._handleResize(), 80);
    });
    document.addEventListener('webkitfullscreenchange', () => {
      this._syncFullscreenButton();
      setTimeout(() => this._handleResize(), 80);
    });

    if (this.systemDarkQuery) {
      const onChange = () => {
        if (this.prefs.colorMode === 'auto') this._applyColorMode(true);
      };
      if (typeof this.systemDarkQuery.addEventListener === 'function') {
        this.systemDarkQuery.addEventListener('change', onChange);
      } else if (typeof this.systemDarkQuery.addListener === 'function') {
        this.systemDarkQuery.addListener(onChange);
      }
    }

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this._onPageHide();
      else this._onPageShow();
    });
    window.addEventListener('pagehide', () => this._onPageHide());
    window.addEventListener('pageshow', () => this._onPageShow());
  }

  _onPageHide() {
    this.isPageHidden = true;
    this._stopLoop();
    audio.suspend();
    if (this.state === 'playing') {
      this._saveProgress();
      this.state = 'paused';
      this.dom.pauseSubText.textContent = `当前进度 ${this._getProgressPct()}% · 收集 ★ ${this._getTotalStars()}（切回已自动暂停）`;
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

  _updateScreenDiagText() {
    if (!this.dom || !this.dom.screenDiagText) return;
    this.dom.screenDiagText.textContent = `当前视口：${Math.round(this.viewW)}×${Math.round(
      this.viewH
    )}（宽高比 ${this.screenProfile.aspect.toFixed(2)}:1）· ${this.screenProfile.badge} · ${
      this.resolvedColorMode === 'light' ? '晴空浅色模式' : '暗夜深色模式'
    }`;
  }

  _applyColorMode(redraw = true) {
    this.resolvedColorMode = this._computeColorMode();
    document.body.dataset.colorMode = this.resolvedColorMode;
    const pal = this._getPalette();
    const metaTheme = document.getElementById('metaThemeColor');
    if (metaTheme) metaTheme.setAttribute('content', pal.skyTop);
    this._updateScreenDiagText();
    if (redraw) this._render(0);
  }

  _applyPrefsToUI() {
    audio.setEnabled(this.prefs.sound);
    audio.setVolume(this.prefs.volume / 100);

    document.querySelectorAll('.mode-card').forEach((el) => {
      el.classList.toggle('active', el.dataset.mode === this.prefs.mode);
    });
    this.dom.assistRow.classList.toggle('dimmed', this.prefs.mode !== 'coop');
    this.dom.toggleAutoAssist.classList.toggle('active', this.prefs.autoParentAssist);
    this.dom.toggleAutoAssist.textContent = this.prefs.autoParentAssist ? '已开启（自动搭桥）' : '关闭（双人手搭）';

    document.querySelectorAll('#worldSegGroup .seg-btn').forEach((el) => {
      el.classList.toggle('active', el.dataset.world === this.prefs.worldId);
    });
    document.querySelectorAll('#speedSegGroup .seg-btn').forEach((el) => {
      el.classList.toggle('active', el.dataset.speed === this.prefs.speedId);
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

    const worldMeta = WORLDS[this.prefs.worldId] || WORLDS.starlight;
    const speedMeta = SPEED_PROFILES[this.prefs.speedId] || SPEED_PROFILES.normal;
    this.dom.hudWorldLabel.textContent = worldMeta.name;
    this.dom.launchSubText.textContent = `${this.prefs.mode === 'coop' ? '亲子搭桥' : '双车竞速'} · ${worldMeta.name} (${speedMeta.label})`;
  }

  _syncCareerDom() {
    this.dom.careerStatsLine.textContent = `亲子冒险档案：累计收集 ★ ${this.career.totalStars} · 共同通关 ${this.career.clears} 次`;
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

    this.dom.screenModeText.textContent = this.screenProfile.label;
    this._updateScreenDiagText();

    if (this.screenProfile.isPortrait && !this.portraitDismissed) {
      this.dom.portraitBanner.classList.remove('hidden');
    } else {
      this.dom.portraitBanner.classList.add('hidden');
    }

    this._render(0);
  }

  _startLobbyPreview() {
    this.state = 'lobby';
    this.effects.reset();
    this.world.init({
      mode: 'coop',
      worldId: this.prefs.worldId,
      speedId: 'slow',
      autoParentAssist: true,
    });
    this._hideAllOverlays();
    this.dom.coopControls.classList.add('hidden');
    this.dom.raceControls.classList.add('hidden');
    this.dom.lobbyOverlay.classList.remove('hidden');
  }

  startNewRun() {
    this._clearProgress();
    this.state = 'playing';
    this.effects.reset();
    this.world.init({
      mode: this.prefs.mode,
      worldId: this.prefs.worldId,
      speedId: this.prefs.speedId,
      autoParentAssist: this.prefs.autoParentAssist,
    });
    this._hideAllOverlays();
    this._syncControlBars();
    this._syncHud();

    const s = this.renderer.computeStage(this.viewW, this.viewH, this.screenProfile);
    this.effects.spawnPopup(
      this.prefs.mode === 'coop' ? '出发啦！宝宝跳 · 爸妈搭彩虹桥 🌈' : '准备冲刺！理子 vs 没鸭力 🏁',
      s.x + s.w * 0.5,
      s.y + s.h * 0.34,
      '#fbbf24',
      28,
      1.3
    );
  }

  _syncControlBars() {
    const playing = this.state === 'playing';
    this.dom.coopControls.classList.toggle('hidden', !playing || this.prefs.mode !== 'coop');
    this.dom.raceControls.classList.toggle('hidden', !playing || this.prefs.mode !== 'race');
    this.dom.hudCoopMetric.classList.toggle('hidden', this.prefs.mode !== 'coop');
    this.dom.hudEnergyWrap.classList.toggle('hidden', this.prefs.mode !== 'coop');
  }

  _getProgressPct() {
    if (this.world.mode === 'coop' && this.world.car) {
      return Math.min(100, Math.max(0, Math.round((this.world.car.x / Math.max(1, this.world.finishX)) * 100)));
    }
    if (this.world.racers.length >= 2) {
      const lead = Math.max(this.world.racers[0].x, this.world.racers[1].x);
      return Math.min(100, Math.max(0, Math.round((lead / Math.max(1, this.world.finishX)) * 100)));
    }
    return 0;
  }

  _getTotalStars() {
    if (this.world.mode === 'coop') return this.world.starsCollected;
    return this.world.racers.reduce((sum, r) => sum + r.stars, 0);
  }

  _saveProgress() {
    if (this.state !== 'playing' && this.state !== 'paused') return;
    const pct = this._getProgressPct();
    if (pct < 5 || pct >= 98) return;
    this._saveJson(STORAGE_PROGRESS_KEY, {
      mode: this.prefs.mode,
      worldId: this.prefs.worldId,
      speedId: this.prefs.speedId,
      autoParentAssist: this.prefs.autoParentAssist,
      pct,
      carX: this.world.mode === 'coop' ? this.world.car.x : this.world.racers[0].x,
      stars: this._getTotalStars(),
      bridges: this.world.coopBridgesBuilt,
      clouds: this.world.coopCloudsUsed,
      savedAt: Date.now(),
    });
  }

  _clearProgress() {
    this._removeStorage(STORAGE_PROGRESS_KEY);
    if (this.dom.resumeBar) this.dom.resumeBar.classList.add('hidden');
  }

  _checkSavedProgress() {
    const saved = this._loadJson(STORAGE_PROGRESS_KEY, null);
    if (!saved || !saved.savedAt || Date.now() - saved.savedAt > 24 * 60 * 60 * 1000) {
      this._clearProgress();
      return;
    }
    this.savedSnapshot = saved;
    const wName = (WORLDS[saved.worldId] || WORLDS.starlight).name;
    this.dom.resumeSummaryText.textContent = `${saved.mode === 'coop' ? '亲子搭桥' : '双车竞速'} · ${wName}（已前进 ${saved.pct}% · ★ ${saved.stars}）`;
    this.dom.resumeBar.classList.remove('hidden');
  }

  resumeSavedRun() {
    const saved = this.savedSnapshot;
    if (!saved) return;
    this.prefs.mode = saved.mode;
    this.prefs.worldId = saved.worldId;
    this.prefs.speedId = saved.speedId;
    this.prefs.autoParentAssist = Boolean(saved.autoParentAssist);
    this._saveJson(STORAGE_PREFS_KEY, this.prefs);
    this._applyPrefsToUI();
    this._applyColorMode(false);

    this.state = 'playing';
    this.effects.reset();
    this.world.init({
      mode: this.prefs.mode,
      worldId: this.prefs.worldId,
      speedId: this.prefs.speedId,
      autoParentAssist: this.prefs.autoParentAssist,
    });

    // 恢复小车前进位置与已收集星星（并把身后未搭桥标记安全跳过）
    if (this.world.mode === 'coop' && this.world.car) {
      const safeX = Math.max(180, Math.min(this.world.finishX - 300, saved.carX || 180));
      this.world.car.x = safeX;
      this.world.cameraX = Math.max(0, safeX - 240);
      this.world.starsCollected = saved.stars || 0;
      this.world.coopBridgesBuilt = saved.bridges || 0;
      this.world.coopCloudsUsed = saved.clouds || 0;
      for (const g of this.world.gaps) {
        if (g.x < safeX + 60) {
          g.bridged = true;
          g.buildAnim = 1;
          g.crossed = true;
        }
      }
      for (const it of this.world.items) {
        if (it.x < safeX) it.collected = true;
      }
    } else if (this.world.racers.length >= 2) {
      const safeX = Math.max(160, Math.min(this.world.finishX - 300, saved.carX || 160));
      this.world.racers.forEach((r) => {
        r.x = safeX;
      });
      this.world.cameraX = Math.max(0, safeX - 280);
    }

    this._hideAllOverlays();
    this._syncControlBars();
    this._syncHud();
    this._showToast('已恢复上次亲子冒险进度！');
  }

  _worldToScreen(wx, wy, lane = 1) {
    const s = this.renderer.computeStage(this.viewW, this.viewH, this.screenProfile);
    const gy =
      this.world.mode === 'coop'
        ? s.y + s.h * 0.72
        : lane === 1
          ? s.y + s.h * 0.45
          : s.y + s.h * 0.8;
    return { x: s.x + (wx - this.world.cameraX), y: gy + wy };
  }

  _doJump(pid) {
    this.world.triggerJump(pid, {
      onJump: (wx, wy, isDouble, lane) => {
        audio.playJump(isDouble, lane === 1 ? -0.25 : 0.25);
        const pt = this._worldToScreen(wx, wy, lane);
        this.effects.spawnRainbowBurst(pt.x, pt.y, isDouble ? 16 : 10, 60, 210);
      },
    });
  }

  _doBuildBridge() {
    this.world.triggerBuildBridge({
      onBridgeBuilt: (gap) => {
        audio.playBridgeBuild(0.25);
        const pt = this._worldToScreen(gap.x + gap.width * 0.5, 0, 1);
        this.effects.spawnRainbowBurst(pt.x, pt.y, 26, 90, 280);
        this.effects.spawnRing(pt.x, pt.y, '#38bdf8', 110, 0.4);
        this.effects.spawnPopup('星环彩虹桥铺好啦! ✨', pt.x, pt.y - 54, '#38bdf8', 24, 0.95);
      },
      onCheerBoost: (wx, wy) => {
        audio.playStarPickup(0.2);
        const pt = this._worldToScreen(wx, wy - 45, 1);
        this.effects.spawnHearts(pt.x, pt.y, 3);
        this.effects.spawnPopup('爸妈加油充能 +5C! ❤', pt.x, pt.y - 36, '#f472b6', 20, 0.8);
      },
    });
  }

  _doSpawnCloud() {
    this.world.triggerSpawnCloud({
      onCloudSpawned: (cs) => {
        audio.playCloudBounce(0.2);
        const pt = this._worldToScreen(cs.x + cs.width * 0.5, -16, 1);
        this.effects.spawnColorBurst(pt.x, pt.y, '#f472b6', 18);
        this.effects.spawnPopup('软绵云朵蹦床就位! ☁️', pt.x, pt.y - 52, '#f472b6', 22, 0.9);
      },
    });
  }

  _doSmartParentAction() {
    this.world.triggerSmartParentAction({
      onBridgeBuilt: (gap) => {
        audio.playBridgeBuild(0.25);
        const pt = this._worldToScreen(gap.x + gap.width * 0.5, 0, 1);
        this.effects.spawnRainbowBurst(pt.x, pt.y, 26, 90, 280);
        this.effects.spawnPopup('星环彩虹桥铺好啦! ✨', pt.x, pt.y - 54, '#38bdf8', 24, 0.95);
      },
      onCloudSpawned: (cs) => {
        audio.playCloudBounce(0.2);
        const pt = this._worldToScreen(cs.x + cs.width * 0.5, -16, 1);
        this.effects.spawnColorBurst(pt.x, pt.y, '#f472b6', 18);
        this.effects.spawnPopup('云朵蹦床就位! ☁️', pt.x, pt.y - 52, '#f472b6', 22, 0.9);
      },
      onCheerBoost: (wx, wy) => {
        audio.playStarPickup(0.2);
        const pt = this._worldToScreen(wx, wy - 45, 1);
        this.effects.spawnHearts(pt.x, pt.y, 3);
      },
    });
  }

  _handleFinish({ mode, winner }) {
    this.state = 'victory';
    this._clearProgress();
    audio.playVictory();
    this._syncControlBars();

    // 冲线满屏礼花庆祝！
    const s = this.renderer.computeStage(this.viewW, this.viewH, this.screenProfile);
    for (let i = 0; i < 4; i++) {
      this.effects.spawnRainbowBurst(s.x + s.w * (0.2 + i * 0.2), s.y + s.h * 0.35, 32, 120, 420);
    }

    const totalStars = this._getTotalStars();
    this.career.totalStars += totalStars;
    this.career.clears += 1;
    this._saveJson(STORAGE_CAREER_KEY, this.career);
    this._syncCareerDom();

    if (mode === 'coop') {
      this.dom.victoryTitle.textContent = '太棒啦！亲子默契满分通关！';
      this.dom.victoryMedal.textContent = '🏆 超级星环小司机 & 最佳彩虹搭桥拍档 🌈';
      this.dom.statKey1.textContent = '收集星星总数';
      this.dom.statKey2.textContent = '架起星环彩虹桥';
      this.dom.statKey3.textContent = '云朵高空弹飞';
      this.dom.statStars.textContent = String(this.world.starsCollected);
      this.dom.statBridges.textContent = String(this.world.coopBridgesBuilt);
      this.dom.statClouds.textContent = String(this.world.coopCloudsUsed);
    } else {
      const winName = winner === 1 ? '1P 飞行员毛绒理子' : '2P 没鸭力萌鸭';
      this.dom.victoryTitle.textContent = `${winName} 率先冲线！`;
      this.dom.victoryMedal.textContent = '👑 冠军皇冠 + 亚军超级萌宠小红花 🌺';
      this.dom.statKey1.textContent = '1P 理子星星';
      this.dom.statKey2.textContent = '2P 没鸭力星星';
      this.dom.statKey3.textContent = '双方总星星';
      this.dom.statStars.textContent = String(this.world.racers[0].stars);
      this.dom.statBridges.textContent = String(this.world.racers[1].stars);
      this.dom.statClouds.textContent = String(totalStars);
    }

    this.dom.victoryOverlay.classList.remove('hidden');
  }

  togglePause() {
    if (this.state === 'playing') {
      this._saveProgress();
      this.state = 'paused';
      this._syncControlBars();
      this.dom.pauseSubText.textContent = `当前进度 ${this._getProgressPct()}% · 收集 ★ ${this._getTotalStars()}`;
      this.dom.pauseOverlay.classList.remove('hidden');
    } else if (this.state === 'paused') {
      this.resumeGame();
    }
  }

  resumeGame() {
    if (this.state === 'paused') {
      this.state = 'playing';
      this.dom.pauseOverlay.classList.add('hidden');
      this._syncControlBars();
    }
  }

  returnToLobby() {
    this._saveProgress();
    this._startLobbyPreview();
    this._checkSavedProgress();
  }

  openSettings() {
    if (!this.dom.settingsOverlay.classList.contains('hidden')) return;
    this.prevStateBeforeSettings = this.state;
    if (this.state === 'playing') {
      this._saveProgress();
      this.state = 'paused';
      this._syncControlBars();
    }
    this._syncCareerDom();
    this._updateGamepadUI(this.gamepad.getStatus());
    this.dom.settingsOverlay.classList.remove('hidden');
  }

  closeSettings() {
    this.dom.settingsOverlay.classList.add('hidden');
    if (this.prevStateBeforeSettings === 'playing') {
      this.state = 'playing';
      this._syncControlBars();
    }
    this.prevStateBeforeSettings = null;
  }

  _hideAllOverlays() {
    this.dom.lobbyOverlay.classList.add('hidden');
    this.dom.pauseOverlay.classList.add('hidden');
    this.dom.victoryOverlay.classList.add('hidden');
    this.dom.settingsOverlay.classList.add('hidden');
  }

  _handleGamepadConfirm() {
    audio.unlock();
    if (!this.dom.settingsOverlay.classList.contains('hidden')) this.closeSettings();
    else if (this.state === 'lobby' || this.state === 'victory') this.startNewRun();
    else if (this.state === 'paused') this.resumeGame();
  }

  _handleGamepadBack() {
    if (!this.dom.settingsOverlay.classList.contains('hidden')) this.closeSettings();
    else if (this.state === 'paused') this.resumeGame();
    else if (this.state === 'victory') this.returnToLobby();
  }

  _updateGamepadUI(status) {
    if (status.standardCount > 0) {
      const txt = status.standardCount >= 2 ? '🎮 双手柄 1P+2P' : '🎮 手柄已连';
      this.dom.hudGamepadPill.textContent = txt;
      this.dom.hudGamepadPill.classList.remove('hidden');
      this.dom.lobbyGamepadText.textContent = `${txt} 就绪`;
      this.dom.lobbyGamepadChip.classList.remove('hidden');
      this.dom.settingsGamepadStatus.textContent = `已连接 ${status.standardCount} 只标准蓝牙手柄（后排可远距游玩）`;
    } else {
      this.dom.hudGamepadPill.classList.add('hidden');
      this.dom.lobbyGamepadChip.classList.add('hidden');
      this.dom.settingsGamepadStatus.textContent =
        status.unsupportedCount > 0
          ? `检测到 ${status.unsupportedCount} 只非标准映射手柄（请切换标准蓝牙模式或使用触屏）`
          : '当前未连接手柄（触屏随时可用）';
    }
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
        this._showToast('当前环境不支持网页全屏，已在可见区域继续可玩（也可点浏览器右上角切全屏）');
        return;
      }
      let handled = false;
      const verify = (rejected = false) => {
        if (handled) return;
        handled = true;
        this._syncFullscreenButton();
        if (!this._isFullscreen()) {
          this._showToast(
            rejected
              ? '全屏请求被拒绝，已在当前可见区域继续可玩（可点浏览器右上角切全屏）'
              : '全屏请求未生效，已在当前可见区域继续可玩（也可点浏览器右上角切全屏）'
          );
        }
      };
      try {
        const res = req.call(docEl);
        setTimeout(() => verify(false), 380);
        if (res && typeof res.then === 'function') {
          res.then(() => setTimeout(() => verify(false), 180)).catch(() => verify(true));
        }
      } catch (_) {
        verify(true);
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
    this.toastTimer = setTimeout(() => this.dom.toast.classList.add('hidden'), 2800);
  }

  _syncHud() {
    this.dom.hudStars.textContent = String(this._getTotalStars());
    this.dom.hudCombo.textContent = String(this.world.coopCombo);
    const pct = this._getProgressPct();
    this.dom.hudProgressFill.style.width = `${pct}%`;
    this.dom.hudProgressDot.style.left = `${pct}%`;
    this.dom.hudProgressPct.textContent = `${pct}%`;

    if (this.world.mode === 'coop' && this.world.car) {
      const energyPct = this.world.car.boostTimer > 0 ? 100 : Math.min(100, Math.round(this.world.car.energy));
      this.dom.hudEnergyFill.style.width = `${energyPct}%`;
    }
  }

  _loop(now) {
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(0.033, Math.max(0.001, rawDt));

    this.gamepad.poll({ state: this.state, mode: this.prefs.mode });

    if (this.state === 'playing' || this.state === 'lobby') {
      const isAttract = this.state === 'lobby';
      this.world.update(
        dt,
        {
          onItemPickup: (item, lane) => {
            if (isAttract) return;
            audio.playStarPickup(lane === 1 ? -0.15 : 0.15);
            const pt = this._worldToScreen(item.x, item.y, lane);
            this.effects.spawnRainbowBurst(pt.x, pt.y, item.type === 'megaStar' ? 22 : 10, 70, 230);
            if (item.type === 'megaStar') {
              this.effects.spawnPopup('大星星 +3 ★', pt.x, pt.y - 24, '#fbbf24', 22, 0.8);
            } else if (item.type === 'bolt') {
              this.effects.spawnPopup('5C 充能 ⚡', pt.x, pt.y - 24, '#38bdf8', 22, 0.8);
            }
          },
          onBridgeCrossed: (wx, wy, combo) => {
            if (isAttract) return;
            audio.playStarPickup(0);
            const pt = this._worldToScreen(wx, wy - 64, 1);
            this.effects.spawnHearts(pt.x, pt.y, 7);
            this.effects.spawnPopup(`亲子默契 +${combo} ❤`, pt.x, pt.y - 28, '#f472b6', 26, 1.0);
          },
          onCloudBounce: (wx, wy, laneOrCombo) => {
            if (isAttract) return;
            audio.playCloudBounce(0);
            const lane = this.world.mode === 'race' ? laneOrCombo : 1;
            const pt = this._worldToScreen(wx, wy, lane);
            this.effects.spawnRainbowBurst(pt.x, pt.y, 24, 100, 320);
            this.effects.spawnRing(pt.x, pt.y, '#f472b6', 110, 0.38);
            this.effects.spawnPopup('Duang!! 飞高高 ☁️', pt.x, pt.y - 44, '#fbbf24', 26, 0.9);
          },
          onBoost5C: (wx, wy, lane = 1) => {
            if (isAttract) return;
            audio.playBoost5C();
            const pt = this._worldToScreen(wx, wy - 36, lane);
            this.effects.spawnRainbowBurst(pt.x, pt.y, 34, 120, 380);
            this.effects.addShake(7, 0.22);
            this.effects.spawnPopup('5C 超充彩虹起飞!! ⚡🌈', pt.x, pt.y - 52, '#38bdf8', 30, 1.2);
          },
          onGentleRescue: (wx, wy) => {
            if (isAttract) return;
            audio.playGentleRescue();
            const pt = this._worldToScreen(wx, wy - 30, 1);
            this.effects.spawnPopup('彩虹气球托住啦，没事哒~ 🎈', pt.x, pt.y - 50, '#fbbf24', 22, 1.15);
          },
          onPuddleSplash: (wx, wy, lane) => {
            if (isAttract) return;
            audio.playGentleRescue();
            const pt = this._worldToScreen(wx, wy - 16, lane);
            this.effects.spawnColorBurst(pt.x, pt.y, '#38bdf8', 16);
          },
          onFinish: (info) => this._handleFinish(info),
        },
        isAttract
      );

      if (this.state === 'playing') {
        this._syncHud();
        if (now - this.lastPersistAt > 3000) {
          this.lastPersistAt = now;
          this._saveProgress();
        }
      }
    }

    this.effects.update(dt);
    this._render(dt);
  }

  _render(dt) {
    const palette = this._getPalette();
    this.renderer.render(this.ctx, this.viewW, this.viewH, {
      world: this.world,
      palette,
      effects: this.effects,
      screenProfile: this.screenProfile,
      dt,
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__haloCarGame = new HaloCarAdventureApp();
});
