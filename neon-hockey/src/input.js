/**
 * 车机多点触控 & 桌面端键鼠交互管理器
 * - 纯触屏能力适配（不按 UA 判断是否触屏或隐藏触屏入口）
 * - 真多点触控（PointerEvent），主驾与副驾可同时快速滑动对战
 * - 绝不拦截三指及以上的车机系统手势（三指下滑等原生放行）
 */

import { clampPaddleToHalf } from './physics.js';

export class InputController {
  constructor(canvas, getContext) {
    this.canvas = canvas;
    this.getContext = getContext; // () => { court, paddles, mode, isPlaying, onFirstInteract }
    this.pointerToSide = new Map(); // pointerId -> { side, offsetX, offsetY }
    this.activeTouchPointers = new Set();
    this.keys = new Set();

    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._preventTouch = (e) => {
      if (e.target !== this.canvas) return;
      // 严禁拦截三指及以上的系统手势（如三指下滑切后台/截屏）
      if (e.touches && e.touches.length >= 3) {
        this.clear();
        return;
      }
      e.preventDefault();
    };

    canvas.addEventListener('pointerdown', this._onPointerDown, { passive: false });
    window.addEventListener('pointermove', this._onPointerMove, { passive: false });
    window.addEventListener('pointerup', this._onPointerUp);
    window.addEventListener('pointercancel', this._onPointerUp);
    canvas.addEventListener('touchstart', this._preventTouch, { passive: false });
    canvas.addEventListener('touchmove', this._preventTouch, { passive: false });
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  clear() {
    this.pointerToSide.clear();
    this.activeTouchPointers.clear();
    const { paddles } = this.getContext();
    if (paddles) {
      paddles.forEach((p) => {
        p.isGrabbed = false;
      });
    }
  }

  _toCanvasCoords(e) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  _onPointerDown(e) {
    const ctx = this.getContext();
    if (ctx.onFirstInteract) ctx.onFirstInteract();
    if (!ctx.isPlaying || !ctx.court) return;

    if (e.pointerType === 'touch') {
      this.activeTouchPointers.add(e.pointerId);
      // 检测到三指及以上触控立即放行，不拦截车机系统手势
      if (this.activeTouchPointers.size >= 3) {
        this.clear();
        return;
      }
    }

    e.preventDefault();
    const pos = this._toCanvasCoords(e);
    const { court, paddles, mode } = ctx;

    const side = pos.x < court.centerX ? 1 : 2;
    if (mode === '1p' && side === 2) {
      return;
    }

    for (const [pid, info] of this.pointerToSide.entries()) {
      if (info.side === side) {
        this.pointerToSide.delete(pid);
      }
    }

    const paddle = paddles[side - 1];
    const dx = paddle.x - pos.x;
    const dy = paddle.y - pos.y;
    const dist = Math.hypot(dx, dy);
    const maxOffset = paddle.radius * 0.65;
    const offsetX = dist < paddle.radius * 1.6 ? Math.max(-maxOffset, Math.min(maxOffset, dx * 0.35)) : 0;
    const offsetY = dist < paddle.radius * 1.6 ? Math.max(-maxOffset, Math.min(maxOffset, dy * 0.35)) : 0;

    this.pointerToSide.set(e.pointerId, { side, offsetX, offsetY });
    paddle.isGrabbed = true;

    const clamped = clampPaddleToHalf(paddle, pos.x + offsetX, pos.y + offsetY, court);
    paddle.targetX = clamped.x;
    paddle.targetY = clamped.y;

    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch (_) {
      // 忽略不支持 pointer capture 的环境
    }
  }

  _onPointerMove(e) {
    if (e.pointerType === 'touch' && this.activeTouchPointers.size >= 3) {
      return;
    }
    const info = this.pointerToSide.get(e.pointerId);
    if (!info) return;
    const ctx = this.getContext();
    if (!ctx.isPlaying || !ctx.court) return;

    e.preventDefault();
    const pos = this._toCanvasCoords(e);
    const paddle = ctx.paddles[info.side - 1];
    const clamped = clampPaddleToHalf(paddle, pos.x + info.offsetX, pos.y + info.offsetY, ctx.court);
    paddle.targetX = clamped.x;
    paddle.targetY = clamped.y;
  }

  _onPointerUp(e) {
    this.activeTouchPointers.delete(e.pointerId);
    const info = this.pointerToSide.get(e.pointerId);
    if (!info) return;
    this.pointerToSide.delete(e.pointerId);
    const ctx = this.getContext();
    if (ctx.paddles && ctx.paddles[info.side - 1]) {
      ctx.paddles[info.side - 1].isGrabbed = false;
    }
  }

  _onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
      this.keys.add(e.code);
    }
  }

  _onKeyUp(e) {
    this.keys.delete(e.code);
  }

  applyKeyboard(dt) {
    if (this.keys.size === 0) return;
    const ctx = this.getContext();
    if (!ctx.isPlaying || !ctx.court) return;
    const speed = ctx.court.h * 1.45 * dt;

    const p1 = ctx.paddles[0];
    let dx1 = 0,
      dy1 = 0;
    if (this.keys.has('KeyA')) dx1 -= 1;
    if (this.keys.has('KeyD')) dx1 += 1;
    if (this.keys.has('KeyW')) dy1 -= 1;
    if (this.keys.has('KeyS')) dy1 += 1;
    if (dx1 !== 0 || dy1 !== 0) {
      const len = Math.hypot(dx1, dy1);
      const next = clampPaddleToHalf(p1, p1.targetX + (dx1 / len) * speed, p1.targetY + (dy1 / len) * speed, ctx.court);
      p1.targetX = next.x;
      p1.targetY = next.y;
    }

    if (ctx.mode === '2p') {
      const p2 = ctx.paddles[1];
      let dx2 = 0,
        dy2 = 0;
      if (this.keys.has('ArrowLeft')) dx2 -= 1;
      if (this.keys.has('ArrowRight')) dx2 += 1;
      if (this.keys.has('ArrowUp')) dy2 -= 1;
      if (this.keys.has('ArrowDown')) dy2 += 1;
      if (dx2 !== 0 || dy2 !== 0) {
        const len = Math.hypot(dx2, dy2);
        const next = clampPaddleToHalf(p2, p2.targetX + (dx2 / len) * speed, p2.targetY + (dy2 / len) * speed, ctx.court);
        p2.targetX = next.x;
        p2.targetY = next.y;
      }
    }
  }
}
