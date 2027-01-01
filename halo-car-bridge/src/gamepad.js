/**
 * 蓝牙手柄控制器（适配理想二排/后排屏远距离亲子游玩）
 * 支持协议：标准 Web Gamepad API（标准蓝牙 HID / XInput / Standard Mapping）
 * - 协作模式：1只手柄即可玩（A跳 / X或RB架彩虹桥 / Y或LB吹云朵）；2只手柄则1P跳、2P架桥吹云！
 * - 竞速模式：1P手柄 A 跳，2P手柄 A 跳！
 */

export class AdventureGamepadController {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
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
    return Boolean(gp && gp.mapping === 'standard' && gp.buttons && gp.buttons.length >= 4);
  }

  _refresh() {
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
  }

  _onConnected(e) {
    const gp = e.gamepad;
    this._refresh();
    if (!this._isSupported(gp)) {
      if (gp && !this.warnedIds.has(gp.id)) {
        this.warnedIds.add(gp.id);
        if (this.callbacks.onUnsupported) this.callbacks.onUnsupported(gp);
      }
      return;
    }
    if (this.callbacks.onStatusChange) {
      this.callbacks.onStatusChange(
        this.getStatus(),
        `已连接蓝牙手柄（${this.connectedStandard.length}P 就绪，A跳 · X搭桥 · Y吹云）`
      );
    }
  }

  _onDisconnected() {
    this._refresh();
    if (this.callbacks.onStatusChange) {
      this.callbacks.onStatusChange(this.getStatus(), '蓝牙手柄已断开，可继续使用触屏游玩');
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

  poll(ctx) {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const prevStd = this.connectedStandard.length;
    const prevUnsup = this.connectedUnsupported.length;
    this._refresh();

    if (this.connectedStandard.length !== prevStd || this.connectedUnsupported.length !== prevUnsup) {
      if (this.connectedUnsupported.length > prevUnsup && this.callbacks.onUnsupported) {
        const latest = this.connectedUnsupported[this.connectedUnsupported.length - 1];
        if (latest && !this.warnedIds.has(latest.id)) {
          this.warnedIds.add(latest.id);
          this.callbacks.onUnsupported(latest);
        }
      }
      if (this.callbacks.onStatusChange) this.callbacks.onStatusChange(this.getStatus(), null);
    }

    if (this.connectedStandard.length === 0) return;

    this.connectedStandard.forEach((gp, slot) => {
      if (this._wasPressed(gp, 9) && this.callbacks.onPause) {
        this.callbacks.onPause();
        return;
      }

      if (ctx.state !== 'playing') {
        if (this._wasPressed(gp, 0) && this.callbacks.onConfirm) this.callbacks.onConfirm();
        if (this._wasPressed(gp, 1) && this.callbacks.onBack) this.callbacks.onBack();
        return;
      }

      if (ctx.mode === 'coop') {
        if (slot === 0) {
          if (this._wasPressed(gp, 0) && this.callbacks.onJump) this.callbacks.onJump(1);
          if ((this._wasPressed(gp, 2) || this._wasPressed(gp, 5)) && this.callbacks.onBridge) {
            this.callbacks.onBridge();
          }
          if ((this._wasPressed(gp, 3) || this._wasPressed(gp, 4)) && this.callbacks.onCloud) {
            this.callbacks.onCloud();
          }
        } else if (slot === 1) {
          // 2号手柄作为爸妈搭桥/吹云专属手！
          if ((this._wasPressed(gp, 0) || this._wasPressed(gp, 2) || this._wasPressed(gp, 5)) && this.callbacks.onBridge) {
            this.callbacks.onBridge();
          }
          if ((this._wasPressed(gp, 3) || this._wasPressed(gp, 4) || this._wasPressed(gp, 1)) && this.callbacks.onCloud) {
            this.callbacks.onCloud();
          }
        }
      } else {
        // 双车竞速模式：1号手柄控1P，2号手柄控2P
        if (slot === 0 && (this._wasPressed(gp, 0) || this._wasPressed(gp, 4)) && this.callbacks.onJump) {
          this.callbacks.onJump(1);
        }
        if (slot === 0 && this.connectedStandard.length === 1 && (this._wasPressed(gp, 1) || this._wasPressed(gp, 5)) && this.callbacks.onJump) {
          // 单手柄也可以左右手一起体验双车竞速（A=1P, B/RB=2P）
          this.callbacks.onJump(2);
        }
        if (slot === 1 && (this._wasPressed(gp, 0) || this._wasPressed(gp, 5)) && this.callbacks.onJump) {
          this.callbacks.onJump(2);
        }
      }
    });
  }
}
