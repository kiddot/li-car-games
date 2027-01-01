/**
 * 《火树银花 · 非遗打铁花》主控制器
 * 已全面内置理想汽车车机浏览器 H5 适配规范：
 * - 三屏横版自适应 + 窄窗横卷保持
 * - 深浅模式实时跟随系统（墨夜鎏金 / 丹青宣纸），无需刷新即时重绘
 * - 多点触控（三指系统手势 100% 放行）+ 标准蓝牙手柄支持
 * - 页面隐藏/显示循环与音频同步暂停恢复 + 偏好与互动统计持久化
 * - 全屏状态双向同步与未生效/被拒清晰提示
 */

import {
  CREATOR_INFO,
  SCENE_MODES,
  BLESSINGS,
  COLOR_PALETTES,
  detectScreenProfile,
} from './config.js';
import { audio } from './audio.js';
import { IronFlowerEngine } from './engine.js';
import { SceneInputController } from './input.js';
import { SceneGamepadController } from './gamepad.js';

const STORAGE_PREFS_KEY = 'li_iron_flower_prefs_v1';
const STORAGE_STATS_KEY = 'li_iron_flower_stats_v1';
const SCENE_KEYS = Object.keys(SCENE_MODES);

class IronFlowerApp {
  constructor() {
    this.canvas = document.getElementById('sceneCanvas');
    this.ctx = this.canvas.getContext('2d', { alpha: false });

    this.prefs = this._loadJson(STORAGE_PREFS_KEY, {
      sceneMode: 'iron', // iron | fireworks | lanterns | countdown
      colorMode: 'auto', // auto | dark | light
      countdownTarget: 'auto', // auto | newyear | spring | clock
      density: 'medium', // low | medium | high
      sound: true,
      volume: 76,
      autoShow: true,
      blessingIndex: 0,
      screenOverride: 'auto',
    });

    this.stats = this._loadJson(STORAGE_STATS_KEY, {
      ironBursts: 0,
      fireworks: 0,
      lanterns: 0,
    });

    this.systemDarkQuery =
      typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)') : null;
    this.resolvedColorMode = this._computeColorMode();

    this.engine = new IronFlowerEngine();
    this.viewW = window.innerWidth;
    this.viewH = window.innerHeight;
    this.screenProfile = detectScreenProfile(this.viewW, this.viewH, this.prefs.screenOverride);

    this.isPageHidden = false;
    this.rafId = null;
    this.pureMode = false;
    this.portraitDismissed = false;
    this.idleSeconds = 0;
    this.toastTimer = null;
    this.lastStatsSave = 0;

    this._cacheDom();
    this._applyCreatorInfo();
    this._bindUI();
    this._applyColorMode(false);
    this._applyPrefsToUI();
    this._syncStatsDom();

    this.input = new SceneInputController(this.canvas, {
      onAnyInteract: () => {
        audio.unlock();
        this._wakeChrome();
      },
      isModalOpen: () => !this.dom.settingsOverlay.classList.contains('hidden'),
      getStage: () => this.engine.stage,
      onIronDrag: (x, y, vx, vy) => this._triggerIronSpray(x, y, vx, vy),
      onLanternSwipe: (x, y) => this._triggerLantern(x, y),
      onTap: (x, y) => this._handleTap(x, y),
    });

    this.gamepad = new SceneGamepadController({
      onStatusChange: (status, msg) => {
        this._updateGamepadUI(status);
        if (msg) this._showToast(msg);
      },
      onUnsupported: () => {
        this._updateGamepadUI(this.gamepad.getStatus());
        this._showToast('检测到非标准映射手柄，请切换标准蓝牙模式或直接使用触屏交互');
      },
      onToggleSettings: () => {
        if (this.dom.settingsOverlay.classList.contains('hidden')) this.openSettings();
        else this.closeSettings();
      },
      onCloseSettings: () => this.closeSettings(),
      onStepScene: (delta) => this._stepScene(delta),
      onIronBurst: (x, y, vx, vy) => {
        audio.unlock();
        this._triggerIronSpray(x, y, vx || 0, vy || -320);
      },
      onIronDrag: (x, y, vx, vy) => this._triggerIronSpray(x, y, vx, vy),
      onFirework: (x, y) => {
        audio.unlock();
        this._triggerFirework(x, y, this.prefs.sceneMode === 'fireworks');
      },
      onLantern: (x, y) => {
        audio.unlock();
        this._triggerLantern(x, y);
      },
      onGrandShow: () => {
        audio.unlock();
        this.triggerGrandShow();
      },
    });

    this._bindSystemListeners();
    this._handleResize();
    this._syncFullscreenButton();

    // 开屏即上演震撼「非遗打铁花 + 2027 烟花」开场秀！
    this.triggerGrandShow(true);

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

  _saveJson(key, val) {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch (_) {}
  }

  _computeColorMode() {
    if (this.prefs.colorMode === 'dark' || this.prefs.colorMode === 'light') {
      return this.prefs.colorMode;
    }
    if (this.systemDarkQuery) {
      return this.systemDarkQuery.matches ? 'dark' : 'light';
    }
    return 'dark';
  }

  _getDensityConfig() {
    const isPan = this.screenProfile.isPanoramic;
    if (this.prefs.density === 'low') {
      return { densityScale: 0.68, maxParticles: isPan ? 620 : 460 };
    }
    if (this.prefs.density === 'high') {
      return { densityScale: 1.32, maxParticles: isPan ? 1280 : 920 };
    }
    return { densityScale: 1.0, maxParticles: isPan ? 960 : 720 };
  }

  _currentBlessing() {
    return BLESSINGS[this.prefs.blessingIndex % BLESSINGS.length];
  }

  _cacheDom() {
    this.dom = {
      topBar: document.getElementById('topBar'),
      bottomDock: document.getElementById('bottomDock'),
      btnWakeDock: document.getElementById('btnWakeDock'),
      gestureHint: document.getElementById('gestureHint'),
      topScreenChip: document.getElementById('topScreenChip'),
      topGamepadChip: document.getElementById('topGamepadChip'),
      blessingTag: document.getElementById('blessingTag'),
      btnQuickSound: document.getElementById('btnQuickSound'),
      btnFullscreen: document.getElementById('btnFullscreen'),
      iconFsEnter: document.getElementById('iconFsEnter'),
      iconFsExit: document.getElementById('iconFsExit'),
      portraitBanner: document.getElementById('portraitBanner'),
      settingsOverlay: document.getElementById('settingsOverlay'),
      toggleSound: document.getElementById('toggleSound'),
      volumeSlider: document.getElementById('volumeSlider'),
      volumeValue: document.getElementById('volumeValue'),
      toggleAutoShow: document.getElementById('toggleAutoShow'),
      screenDiagText: document.getElementById('screenDiagText'),
      settingsGamepadStatus: document.getElementById('settingsGamepadStatus'),
      statsLine: document.getElementById('statsLine'),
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
      this._wakeChrome();
      fn();
    };

    // 底部 4 场景切换
    document.querySelectorAll('#sceneTabs .scene-tab').forEach((btn) => {
      btn.addEventListener(
        'click',
        tap(() => {
          this.prefs.sceneMode = btn.dataset.scene;
          this._saveJson(STORAGE_PREFS_KEY, this.prefs);
          this._applyPrefsToUI();
          this._onSceneChanged(this.prefs.sceneMode);
        })
      );
    });

    document.getElementById('btnGrandShow').addEventListener('click', tap(() => this.triggerGrandShow(false)));
    document.getElementById('btnLaunchLantern').addEventListener(
      'click',
      tap(() => {
        const s = this.engine.stage;
        this._triggerLantern(s.x + s.w * (0.28 + Math.random() * 0.44), s.horizonY - 16);
      })
    );
    document.getElementById('btnCycleBlessing').addEventListener(
      'click',
      tap(() => {
        this.prefs.blessingIndex = (this.prefs.blessingIndex + 1) % BLESSINGS.length;
        this._saveJson(STORAGE_PREFS_KEY, this.prefs);
        this._applyPrefsToUI();
        this._showToast(`孔明灯祝福语已切换：${this._currentBlessing()}`);
      })
    );

    document.getElementById('btnQuickSound').addEventListener(
      'click',
      tap(() => {
        this.prefs.sound = !this.prefs.sound;
        audio.setEnabled(this.prefs.sound);
        this._saveJson(STORAGE_PREFS_KEY, this.prefs);
        this._applyPrefsToUI();
      })
    );

    document.getElementById('btnPureMode').addEventListener('click', tap(() => this.setPureMode(true)));
    this.dom.btnWakeDock.addEventListener('click', tap(() => this.setPureMode(false)));
    this.dom.btnFullscreen.addEventListener('click', tap(() => this.toggleFullscreen()));
    document.getElementById('btnSettings').addEventListener('click', tap(() => this.openSettings()));
    document.getElementById('btnCloseSettings').addEventListener('click', tap(() => this.closeSettings()));
    this.dom.settingsOverlay.addEventListener('click', (e) => {
      if (e.target === this.dom.settingsOverlay) this.closeSettings();
    });

    // 设置页分段控制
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

    document.querySelectorAll('#countdownGroup .seg-btn').forEach((btn) => {
      btn.addEventListener(
        'click',
        tap(() => {
          this.prefs.countdownTarget = btn.dataset.countdown;
          this._saveJson(STORAGE_PREFS_KEY, this.prefs);
          this._applyPrefsToUI();
        })
      );
    });

    document.querySelectorAll('#densityGroup .seg-btn').forEach((btn) => {
      btn.addEventListener(
        'click',
        tap(() => {
          this.prefs.density = btn.dataset.density;
          this._saveJson(STORAGE_PREFS_KEY, this.prefs);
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

    this.dom.toggleAutoShow.addEventListener(
      'click',
      tap(() => {
        this.prefs.autoShow = !this.prefs.autoShow;
        this._saveJson(STORAGE_PREFS_KEY, this.prefs);
        this._applyPrefsToUI();
      })
    );

    document.getElementById('btnClosePortrait').addEventListener('click', () => {
      this.portraitDismissed = true;
      this.dom.portraitBanner.classList.add('hidden');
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

    // 深浅模式跟随系统实时变化（无需刷新）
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

    // 页面隐藏/显示同步暂停与恢复循环和声音 + 持久化统计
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
    this.input.clear();
    this._saveJson(STORAGE_STATS_KEY, this.stats);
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
      this.resolvedColorMode === 'light' ? '丹青浅色模式' : '墨夜深色模式'
    }`;
  }

  _applyColorMode(triggerRedraw = true) {
    this.resolvedColorMode = this._computeColorMode();
    document.body.dataset.colorMode = this.resolvedColorMode;
    const palette = COLOR_PALETTES[this.resolvedColorMode] || COLOR_PALETTES.dark;
    const metaTheme = document.getElementById('metaThemeColor');
    if (metaTheme) metaTheme.setAttribute('content', palette.bgTop);
    this._updateScreenDiagText();
    if (triggerRedraw) {
      this._render();
    }
  }

  _applyPrefsToUI() {
    const sceneMeta = SCENE_MODES[this.prefs.sceneMode] || SCENE_MODES.iron;
    audio.setEnabled(this.prefs.sound);
    audio.setVolume(this.prefs.volume / 100);

    this.dom.gestureHint.textContent = sceneMeta.hint;
    this.dom.blessingTag.textContent = this._currentBlessing();
    this.dom.btnQuickSound.textContent = this.prefs.sound ? '音效开' : '已静音';

    document.querySelectorAll('#sceneTabs .scene-tab').forEach((el) => {
      el.classList.toggle('active', el.dataset.scene === this.prefs.sceneMode);
    });
    document.querySelectorAll('#colorModeGroup .seg-btn').forEach((el) => {
      el.classList.toggle('active', el.dataset.colorMode === this.prefs.colorMode);
    });
    document.querySelectorAll('#countdownGroup .seg-btn').forEach((el) => {
      el.classList.toggle('active', el.dataset.countdown === this.prefs.countdownTarget);
    });
    document.querySelectorAll('#densityGroup .seg-btn').forEach((el) => {
      el.classList.toggle('active', el.dataset.density === this.prefs.density);
    });
    document.querySelectorAll('#screenOverrideGroup .seg-btn').forEach((el) => {
      el.classList.toggle('active', el.dataset.screen === this.prefs.screenOverride);
    });

    this.dom.toggleSound.classList.toggle('active', this.prefs.sound);
    this.dom.toggleSound.textContent = this.prefs.sound ? '已开启' : '已静音';
    this.dom.volumeSlider.value = String(this.prefs.volume);
    this.dom.volumeValue.textContent = `${this.prefs.volume}%`;
    this.dom.toggleAutoShow.classList.toggle('active', this.prefs.autoShow);
    this.dom.toggleAutoShow.textContent = this.prefs.autoShow ? '已开启' : '仅手动';
  }

  _syncStatsDom() {
    this.dom.statsLine.textContent = `累计互动：打铁花 ${this.stats.ironBursts} 束 · 烟花 ${this.stats.fireworks} 枚 · 祈福孔明灯 ${this.stats.lanterns} 盏`;
  }

  _bumpStat(key) {
    this.stats[key] = (this.stats[key] || 0) + 1;
    const now = performance.now();
    if (now - this.lastStatsSave > 1500) {
      this.lastStatsSave = now;
      this._saveJson(STORAGE_STATS_KEY, this.stats);
      this._syncStatsDom();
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

    const prevStage = { ...this.engine.stage };
    const nextStage = this.engine.computeStage(this.viewW, this.viewH, this.screenProfile);
    this.engine.remapEntities(prevStage, nextStage);

    this.dom.topScreenChip.textContent = this.screenProfile.label;
    this._updateScreenDiagText();

    if (this.screenProfile.isPortrait && !this.portraitDismissed) {
      this.dom.portraitBanner.classList.remove('hidden');
    } else {
      this.dom.portraitBanner.classList.add('hidden');
    }

    this._render();
  }

  _onSceneChanged(mode) {
    const s = this.engine.stage;
    const palette = COLOR_PALETTES[this.resolvedColorMode] || COLOR_PALETTES.dark;
    const { densityScale, maxParticles } = this._getDensityConfig();
    if (mode === 'iron') {
      this.engine.spawnIronFountain(s.x + s.w * 0.5, s.horizonY - 4, { densityScale, maxParticles, palette });
      audio.playIronSplash(0.85, 0);
    } else if (mode === 'fireworks') {
      this._triggerFirework(s.x + s.w * 0.5, s.y + s.h * 0.28, true);
    } else if (mode === 'lanterns') {
      for (let i = 0; i < 3; i++) {
        this._triggerLantern(s.x + s.w * (0.24 + i * 0.26), s.horizonY - 18 - i * 16);
      }
    } else if (mode === 'countdown') {
      this._triggerFirework(s.x + s.w * 0.2, s.y + s.h * 0.26, false);
      this._triggerFirework(s.x + s.w * 0.8, s.y + s.h * 0.26, false);
    }
  }

  _stepScene(delta) {
    const idx = SCENE_KEYS.indexOf(this.prefs.sceneMode);
    const nextIdx = (idx + delta + SCENE_KEYS.length) % SCENE_KEYS.length;
    this.prefs.sceneMode = SCENE_KEYS[nextIdx];
    this._saveJson(STORAGE_PREFS_KEY, this.prefs);
    this._applyPrefsToUI();
    this._onSceneChanged(this.prefs.sceneMode);
    this._showToast(`切换场景：${SCENE_MODES[this.prefs.sceneMode].name}`);
  }

  _triggerIronSpray(x, y, vx, vy) {
    const palette = COLOR_PALETTES[this.resolvedColorMode] || COLOR_PALETTES.dark;
    const { densityScale, maxParticles } = this._getDensityConfig();
    this.engine.spawnIronSpray(x, y, vx, vy, { densityScale, maxParticles, palette });
    const pan = ((x - (this.engine.stage.x + this.engine.stage.w * 0.5)) / (this.engine.stage.w * 0.5)) * 0.85;
    audio.playIronSplash(Math.min(1, Math.hypot(vx, vy) / 850 + 0.35), pan);
    this._bumpStat('ironBursts');
  }

  _triggerFirework(x, y, forceText = false) {
    const palette = COLOR_PALETTES[this.resolvedColorMode] || COLOR_PALETTES.dark;
    this.engine.launchFirework(x, y, {
      forceText,
      palette,
      onLaunch: (pan) => audio.playRocketLaunch(pan),
    });
    this._bumpStat('fireworks');
  }

  _triggerLantern(x, y) {
    this.engine.spawnLantern(x, y, this._currentBlessing());
    const pan = ((x - (this.engine.stage.x + this.engine.stage.w * 0.5)) / (this.engine.stage.w * 0.5)) * 0.85;
    audio.playLanternChime(pan);
    this._bumpStat('lanterns');
  }

  _handleTap(x, y) {
    const palette = COLOR_PALETTES[this.resolvedColorMode] || COLOR_PALETTES.dark;
    const { maxParticles } = this._getDensityConfig();

    // 优先检测是否点中空中孔明灯
    const hitLantern = this.engine.tryTapLantern(x, y, palette, maxParticles);
    if (hitLantern) {
      const pan = ((x - (this.engine.stage.x + this.engine.stage.w * 0.5)) / (this.engine.stage.w * 0.5)) * 0.85;
      audio.playLanternChime(pan);
      return;
    }

    if (this.prefs.sceneMode === 'lanterns') {
      this._triggerLantern(x, y);
    } else if (this.prefs.sceneMode === 'fireworks') {
      this._triggerFirework(x, y, Math.random() < 0.42);
    } else {
      // 铁花盛典 / 倒计时模式：点下方湖岸触发铁花喷泉，点天空放烟花
      if (y > this.engine.stage.horizonY - this.engine.stage.h * 0.1) {
        const { densityScale } = this._getDensityConfig();
        this.engine.spawnIronFountain(x, this.engine.stage.horizonY - 4, { densityScale, maxParticles, palette });
        const pan = ((x - (this.engine.stage.x + this.engine.stage.w * 0.5)) / (this.engine.stage.w * 0.5)) * 0.85;
        audio.playIronSplash(0.9, pan);
        this._bumpStat('ironBursts');
      } else {
        this._triggerFirework(x, y, Math.random() < 0.28);
      }
    }
  }

  triggerGrandShow(silent = false) {
    const palette = COLOR_PALETTES[this.resolvedColorMode] || COLOR_PALETTES.dark;
    const { densityScale, maxParticles } = this._getDensityConfig();
    this.engine.triggerGrandShow({
      densityScale,
      maxParticles,
      palette,
      blessing: this._currentBlessing(),
      onIron: (intensity, pan) => {
        if (!silent) audio.playIronSplash(intensity, pan);
      },
      onLaunch: (pan) => {
        if (!silent) audio.playRocketLaunch(pan);
      },
    });
    if (!silent) {
      this._bumpStat('ironBursts');
      this._bumpStat('fireworks');
    }
  }

  setPureMode(enabled) {
    this.pureMode = Boolean(enabled);
    this.dom.topBar.classList.toggle('pure-hidden', this.pureMode);
    this.dom.bottomDock.classList.toggle('pure-hidden', this.pureMode);
    this.dom.btnWakeDock.classList.toggle('hidden', !this.pureMode);
    if (this.pureMode) {
      this._showToast('已进入纯净沉浸画卷，点右下角可随时唤出控制栏');
    }
  }

  _wakeChrome() {
    this.idleSeconds = 0;
    this.dom.topBar.classList.remove('dimmed');
    this.dom.bottomDock.classList.remove('dimmed');
  }

  openSettings() {
    this._syncStatsDom();
    this._updateGamepadUI(this.gamepad.getStatus());
    this.dom.settingsOverlay.classList.remove('hidden');
  }

  closeSettings() {
    this.dom.settingsOverlay.classList.add('hidden');
  }

  _updateGamepadUI(status) {
    if (status.standardCount > 0) {
      this.dom.topGamepadChip.classList.remove('hidden');
      this.dom.settingsGamepadStatus.textContent = `已连接 ${status.standardCount} 只标准蓝牙手柄（可直接远距操控）`;
    } else {
      this.dom.topGamepadChip.classList.add('hidden');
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
  }

  toggleFullscreen() {
    const docEl = document.documentElement;
    if (!this._isFullscreen()) {
      const req = docEl.requestFullscreen || docEl.webkitRequestFullscreen || docEl.mozRequestFullScreen;
      if (!req) {
        this._showToast('当前环境不支持网页全屏，已在可见区域铺满呈现，也可点浏览器右上角进入全屏');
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
              ? '全屏请求被拒绝，已在当前可见区域继续呈现（可点浏览器右上角切全屏）'
              : '全屏请求未生效，已在当前可见区域继续呈现（也可点浏览器右上角切全屏）'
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
    this.toastTimer = setTimeout(() => {
      this.dom.toast.classList.add('hidden');
    }, 2800);
  }

  _loop(now) {
    const rawDt = (now - this.lastFrameTime) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(0.033, Math.max(0.001, rawDt));

    const modalOpen = !this.dom.settingsOverlay.classList.contains('hidden');
    this.gamepad.poll(dt, this.engine.stage, modalOpen);

    // 10 秒无操作柔和淡隐控制栏，增强车内大屏观影仪式感
    if (!this.pureMode && !modalOpen) {
      this.idleSeconds += dt;
      if (this.idleSeconds > 10) {
        this.dom.topBar.classList.add('dimmed');
        this.dom.bottomDock.classList.add('dimmed');
      }
    }

    const { densityScale, maxParticles } = this._getDensityConfig();
    this.engine.update(dt, {
      sceneMode: this.prefs.sceneMode,
      autoShow: this.prefs.autoShow,
      densityScale,
      maxParticles,
      colorMode: this.resolvedColorMode,
      blessing: this._currentBlessing(),
      onIron: (intensity, pan) => audio.playIronSplash(intensity, pan),
      onLaunch: (pan) => audio.playRocketLaunch(pan),
      onBurst: (pan, big) => audio.playFireworkBurst(pan, big),
    });

    this._render();
  }

  _render() {
    this.engine.render(this.ctx, this.viewW, this.viewH, {
      colorMode: this.resolvedColorMode,
      sceneMode: this.prefs.sceneMode,
      countdownTarget: this.prefs.countdownTarget,
      screenProfile: this.screenProfile,
      gamepadCursor: this.gamepad.cursor,
    });
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__ironFlower = new IronFlowerApp();
});
