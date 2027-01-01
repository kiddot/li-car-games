/**
 * 蓝牙手柄输入控制器（适配理想二排/后排屏远距离操作）
 * 支持协议：标准 Web Gamepad API（标准蓝牙 HID / XInput / Standard Mapping）
 * - 单手柄控制 1P，双手柄同时支持 1P + 2P 离线同屏对战
 * - 检测到非标准映射手柄时主动给出提示，不影响触屏操作
 * - 手柄断开时自动提示并无缝保留触屏操作
 */

import { clampPaddleToHalf } from './physics.js';

const DEADZONE = 0.16;

export class GamepadController {
  constructor(callbacks = {}) {
    this.callbacks = callbacks; // { onStatusChange, onUnsupported, onConfirm, onBack, onPause, onModeSwitch }
    this.prevButtons = new Map();
    this.connectedStandard = [];
    this.connectedUnsupported = [];
    this.warnedIds = new Set();

    this._onConnected = this._onConnected.bind(this);
    this._onDisconnected = this._onDisconnected.bind(this);

    if (typeof window !== 'undefined') {
      window.addEventListener('gamepadconnected', this._onConnected);
      window.addEventListener('gamepaddisconnected', this._onDisconnected);
    }
  }

  _isSupported(gp) {
    if (!gp) return false;
    // 标准映射或具备完整双轴+基础按键的主流蓝牙手柄
    return gp.mapping === 'standard' && gp.axes && gp.axes.length >= 2 && gp.buttons && gp.buttons.length >= 4;
  }

  _onConnected(e) {
    const gp = e.gamepad;
    this._refreshRoster();
    if (!this._isSupported(gp)) {
      if (gp && !this.warnedIds.has(gp.id)) {
        this.warnedIds.add(gp.id);
        if (this.callbacks.onUnsupported) {
          this.callbacks.onUnsupported(gp);
        }
      }
      return;
    }
    if (this.callbacks.onStatusChange) {
      this.callbacks.onStatusChange(this.getStatus(), `已连接蓝牙手柄（${this.connectedStandard.length}P 就绪）`);
    }
  }

  _onDisconnected() {
    this._refreshRoster();
    if (this.callbacks.onStatusChange) {
      this.callbacks.onStatusChange(this.getStatus(), '蓝牙手柄已断开，可继续使用触屏游玩');
    }
  }

  _refreshRoster() {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const standard = [];
    const unsupported = [];
    for (let i = 0; i < pads.length; i++) {
      const gp = pads[i];
      if (!gp || !gp.connected) continue;
      if (this._isSupported(gp)) {
        standard.push(gp);
      } else {
        unsupported.push(gp);
      }
    }
    this.connectedStandard = standard;
    this.connectedUnsupported = unsupported;
  }

  getStatus() {
    return {
      standardCount: this.connectedStandard.length,
      unsupportedCount: this.connectedUnsupported.length,
      names: this.connectedStandard.map((g) => g.id),
      unsupportedNames: this.connectedUnsupported.map((g) => g.id),
    };
  }

  _wasPressed(gp, btnIdx) {
    const pressed = Boolean(gp.buttons[btnIdx] && gp.buttons[btnIdx].pressed);
    const key = `${gp.index}_${btnIdx}`;
    const prev = this.prevButtons.get(key) || false;
    this.prevButtons.set(key, pressed);
    return pressed && !prev;
  }

  _readAxes(gp) {
    let x = gp.axes[0] || 0;
    let y = gp.axes[1] || 0;

    // 十字键（标准映射：12上 13下 14左 15右）
    if (gp.buttons[14]?.pressed) x = -1;
    if (gp.buttons[15]?.pressed) x = 1;
    if (gp.buttons[12]?.pressed) y = -1;
    if (gp.buttons[13]?.pressed) y = 1;

    const mag = Math.hypot(x, y);
    if (mag < DEADZONE) return { x: 0, y: 0 };
    const norm = Math.min(1, (mag - DEADZONE) / (1 - DEADZONE));
    return { x: (x / mag) * norm, y: (y / mag) * norm };
  }

  /**
   * 每帧轮询手柄摇杆与菜单快捷键
   */
  poll(dt, ctx) {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const prevStdCount = this.connectedStandard.length;
    const prevUnsupCount = this.connectedUnsupported.length;
    this._refreshRoster();

    if (
      this.connectedStandard.length !== prevStdCount ||
      this.connectedUnsupported.length !== prevUnsupCount
    ) {
      if (this.connectedUnsupported.length > prevUnsupCount && this.callbacks.onUnsupported) {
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

    if (this.connectedStandard.length === 0) return;

    const { court, paddles, mode, isPlaying, state } = ctx;
    const speed = court ? court.h * 1.65 * dt : 0;

    this.connectedStandard.forEach((gp, slot) => {
      // 标准按钮：0=A(确认), 1=B(返回), 4=LB, 5=RB, 9=Start/Menu(暂停)
      if (this._wasPressed(gp, 0) && this.callbacks.onConfirm) {
        this.callbacks.onConfirm();
      }
      if (this._wasPressed(gp, 1) && this.callbacks.onBack) {
        this.callbacks.onBack();
      }
      if (this._wasPressed(gp, 9) && this.callbacks.onPause) {
        this.callbacks.onPause();
      }
      if (state === 'attract' && (this._wasPressed(gp, 4) || this._wasPressed(gp, 5))) {
        if (this.callbacks.onModeSwitch) this.callbacks.onModeSwitch();
      }

      if (!isPlaying || !court || !paddles) return;

      // 槽位 0 控制 1P；槽位 1 在双人模式下控制 2P
      const paddleIdx = slot === 0 ? 0 : mode === '2p' ? 1 : -1;
      if (paddleIdx < 0 || !paddles[paddleIdx]) return;

      const vec = this._readAxes(gp);
      if (vec.x === 0 && vec.y === 0) return;

      const paddle = paddles[paddleIdx];
      // 按住 RT/RB(5或7) 或 A(0) 时提供轻微冲刺速度，方便后排手柄精准抽射
      const boost = gp.buttons[5]?.pressed || gp.buttons[7]?.pressed ? 1.28 : 1.0;
      const next = clampPaddleToHalf(
        paddle,
        paddle.targetX + vec.x * speed * boost,
        paddle.targetY + vec.y * speed * boost,
        court
      );
      paddle.targetX = next.x;
      paddle.targetY = next.y;
    });
  }
}
