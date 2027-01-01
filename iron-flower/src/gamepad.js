/**
 * 蓝牙手柄交互控制器（适配理想二排/后排屏远距离沉浸操控）
 * 支持协议：标准 Web Gamepad API（标准蓝牙 HID / XInput / Standard Mapping）
 * - 左摇杆/十字键：移动星光光标（按住 A/RT 边移边泼洒打铁花！）
 * - A(0)：在光标处泼洒一波绚烂打铁花 / 确认
 * - X(2)：发射一枚国风/祝福字烟花
 * - Y(3)：放飞一盏祈福孔明灯
 * - LB(4)/RB(5)：切换四大氛围场景
 * - Start(9)：打开/关闭设置菜单；B(1)：关闭弹窗或触发全屏齐放盛典
 */

const DEADZONE = 0.16;

export class SceneGamepadController {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.prevButtons = new Map();
    this.connectedStandard = [];
    this.connectedUnsupported = [];
    this.warnedIds = new Set();

    this.cursor = {
      active: false,
      x: 0.5, // 归一化 0..1
      y: 0.45,
      prevX: 0.5,
      prevY: 0.45,
    };

    this._onConnected = this._onConnected.bind(this);
    this._onDisconnected = this._onDisconnected.bind(this);

    if (typeof window !== 'undefined') {
      window.addEventListener('gamepadconnected', this._onConnected);
      window.addEventListener('gamepaddisconnected', this._onDisconnected);
    }
  }

  _isSupported(gp) {
    if (!gp) return false;
    return gp.mapping === 'standard' && gp.axes && gp.axes.length >= 2 && gp.buttons && gp.buttons.length >= 4;
  }

  _refreshRoster() {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const std = [];
    const unsup = [];
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (!gp || !gp.connected) continue;
      if (this._isSupported(gp)) std.push(gp);
      else unsup.push(gp);
    }
    this.connectedStandard = std;
    this.connectedUnsupported = unsup;
    this.cursor.active = std.length > 0;
  }

  _onConnected(e) {
    const gp = e.gamepad;
    this._refreshRoster();
    if (!this._isSupported(gp)) {
      if (gp && !this.warnedIds.has(gp.id)) {
        this.warnedIds.add(gp.id);
        if (this.callbacks.onUnsupported) this.callbacks.onUnsupported(gp);
      }
      return;
    }
    if (this.callbacks.onStatusChange) {
      this.callbacks.onStatusChange(this.getStatus(), '已连接蓝牙手柄（摇杆控光 · A打铁花 · X烟花 · Y放灯）');
    }
  }

  _onDisconnected() {
    this._refreshRoster();
    if (this.callbacks.onStatusChange) {
      this.callbacks.onStatusChange(this.getStatus(), '蓝牙手柄已断开，可继续使用触屏交互');
    }
  }

  getStatus() {
    return {
      standardCount: this.connectedStandard.length,
      unsupportedCount: this.connectedUnsupported.length,
    };
  }

  _wasPressed(gp, idx) {
    const pressed = Boolean(gp.buttons[idx] && gp.buttons[idx].pressed);
    const key = `${gp.index}_${idx}`;
    const prev = this.prevButtons.get(key) || false;
    this.prevButtons.set(key, pressed);
    return pressed && !prev;
  }

  _readStick(gp) {
    let x = gp.axes[0] || 0;
    let y = gp.axes[1] || 0;
    if (gp.buttons[14]?.pressed) x = -1;
    if (gp.buttons[15]?.pressed) x = 1;
    if (gp.buttons[12]?.pressed) y = -1;
    if (gp.buttons[13]?.pressed) y = 1;
    const mag = Math.hypot(x, y);
    if (mag < DEADZONE) return { x: 0, y: 0 };
    const norm = Math.min(1, (mag - DEADZONE) / (1 - DEADZONE));
    return { x: (x / mag) * norm, y: (y / mag) * norm };
  }

  poll(dt, stageRect, modalOpen) {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const prevStd = this.connectedStandard.length;
    const prevUnsup = this.connectedUnsupported.length;
    this._refreshRoster();

    if (this.connectedStandard.length !== prevStd || this.connectedUnsupported.length !== prevUnsup) {
      if (this.connectedUnsupported.length > prevUnsup && this.callbacks.onUnsupported) {
        const latest = this.connectedUnsupported[this.connectedUnsupported.length - 1];
        if (latest && !this.warnedIds.has(latest.id)) {
          this.warnedIds.add(latest.id);
          this.callbacks.onUnsupported(latest);
        }
      }
      if (this.callbacks.onStatusChange) {
        this.callbacks.onStatusChange(this.getStatus(), null);
      }
    }

    if (this.connectedStandard.length === 0 || !stageRect) return;

    const gp = this.connectedStandard[0];

    if (this._wasPressed(gp, 9) && this.callbacks.onToggleSettings) {
      this.callbacks.onToggleSettings();
      return;
    }

    if (modalOpen) {
      if ((this._wasPressed(gp, 1) || this._wasPressed(gp, 0)) && this.callbacks.onCloseSettings) {
        this.callbacks.onCloseSettings();
      }
      return;
    }

    // 场景切换
    if (this._wasPressed(gp, 4) && this.callbacks.onStepScene) this.callbacks.onStepScene(-1);
    if (this._wasPressed(gp, 5) && this.callbacks.onStepScene) this.callbacks.onStepScene(1);

    // 移动星光光标
    const vec = this._readStick(gp);
    this.cursor.prevX = this.cursor.x;
    this.cursor.prevY = this.cursor.y;
    this.cursor.x = Math.max(0.06, Math.min(0.94, this.cursor.x + vec.x * 0.62 * dt));
    this.cursor.y = Math.max(0.12, Math.min(0.84, this.cursor.y + vec.y * 0.68 * dt));

    const px = stageRect.x + this.cursor.x * stageRect.w;
    const py = stageRect.y + this.cursor.y * stageRect.h;
    const vx = ((this.cursor.x - this.cursor.prevX) * stageRect.w) / Math.max(dt, 0.016);
    const vy = ((this.cursor.y - this.cursor.prevY) * stageRect.h) / Math.max(dt, 0.016);

    // 按住 RT(7) 或 A(0) 并移动摇杆 -> 持续泼洒非遗打铁花
    const holdingIron = Boolean(gp.buttons[7]?.pressed || gp.buttons[0]?.pressed);
    if (this._wasPressed(gp, 0) && this.callbacks.onIronBurst) {
      this.callbacks.onIronBurst(px, py, vx, vy);
    } else if (holdingIron && Math.hypot(vec.x, vec.y) > 0.25 && this.callbacks.onIronDrag) {
      this.callbacks.onIronDrag(px, py, vx, vy);
    }

    // X(2) -> 放烟花；Y(3) -> 放孔明灯；B(1) -> 盛典齐放
    if (this._wasPressed(gp, 2) && this.callbacks.onFirework) {
      this.callbacks.onFirework(px, py);
    }
    if (this._wasPressed(gp, 3) && this.callbacks.onLantern) {
      this.callbacks.onLantern(px, stageRect.y + stageRect.h * 0.78);
    }
    if (this._wasPressed(gp, 1) && this.callbacks.onGrandShow) {
      this.callbacks.onGrandShow();
    }
  }
}
