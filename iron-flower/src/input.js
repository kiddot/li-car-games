/**
 * 车机多点触控手势交互处理器（零 UA 判断、三指系统手势 100% 放行）
 * 支持手势：
 * - 单指/多指滑屏 -> 按速度方向泼洒千度非遗打铁花
 * - 从下往上轻推（底部 35% 区域起手向上滑） -> 亲手放飞一盏祈福孔明灯
 * - 轻点天空 -> 在指尖精准绽放国风/祝福字烟花（若点中孔明灯则点亮星尘）
 */

export class SceneInputController {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.pointers = new Map();
    this.activeTouchPointers = new Set();

    this._onDown = this._onDown.bind(this);
    this._onMove = this._onMove.bind(this);
    this._onUp = this._onUp.bind(this);
    this._preventTouch = (e) => {
      if (e.target !== this.canvas) return;
      // 严禁拦截三指及以上的车机系统手势（三指下滑等原生放行）
      if (e.touches && e.touches.length >= 3) {
        this.clear();
        return;
      }
      e.preventDefault();
    };

    canvas.addEventListener('pointerdown', this._onDown, { passive: false });
    window.addEventListener('pointermove', this._onMove, { passive: false });
    window.addEventListener('pointerup', this._onUp);
    window.addEventListener('pointercancel', this._onUp);
    canvas.addEventListener('touchstart', this._preventTouch, { passive: false });
    canvas.addEventListener('touchmove', this._preventTouch, { passive: false });
  }

  clear() {
    this.pointers.clear();
    this.activeTouchPointers.clear();
  }

  _pos(e) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  _onDown(e) {
    if (this.callbacks.onAnyInteract) this.callbacks.onAnyInteract();
    if (this.callbacks.isModalOpen && this.callbacks.isModalOpen()) return;

    if (e.pointerType === 'touch') {
      this.activeTouchPointers.add(e.pointerId);
      if (this.activeTouchPointers.size >= 3) {
        this.clear();
        return;
      }
    }

    e.preventDefault();
    const p = this._pos(e);
    const now = performance.now();
    this.pointers.set(e.pointerId, {
      startX: p.x,
      startY: p.y,
      lastX: p.x,
      lastY: p.y,
      lastTime: now,
      totalDist: 0,
      isDragging: false,
      lanternTriggered: false,
    });
  }

  _onMove(e) {
    if (e.pointerType === 'touch' && this.activeTouchPointers.size >= 3) return;
    const state = this.pointers.get(e.pointerId);
    if (!state) return;
    e.preventDefault();

    const p = this._pos(e);
    const now = performance.now();
    const dt = Math.max(0.008, (now - state.lastTime) / 1000);
    const dx = p.x - state.lastX;
    const dy = p.y - state.lastY;
    const step = Math.hypot(dx, dy);
    if (step < 3) return;

    state.totalDist += step;
    const vx = dx / dt;
    const vy = dy / dt;

    const stage = this.callbacks.getStage ? this.callbacks.getStage() : null;
    const startedInLowerZone = stage && state.startY >= stage.y + stage.h * 0.66;
    const netDy = p.y - state.startY;
    const netDx = Math.abs(p.x - state.startX);

    // 底部区域垂直向上滑出一段距离 -> 放飞孔明灯！
    if (startedInLowerZone && !state.lanternTriggered && netDy < -56 && netDx < Math.abs(netDy) * 0.85) {
      state.lanternTriggered = true;
      state.isDragging = true;
      if (this.callbacks.onLanternSwipe) {
        this.callbacks.onLanternSwipe(p.x, p.y);
      }
    } else if (state.totalDist >= 12 && !state.lanternTriggered) {
      // 任意方向滑屏 -> 持续泼洒非遗打铁花！
      state.isDragging = true;
      if (this.callbacks.onIronDrag) {
        this.callbacks.onIronDrag(p.x, p.y, vx, vy);
      }
    }

    state.lastX = p.x;
    state.lastY = p.y;
    state.lastTime = now;
  }

  _onUp(e) {
    this.activeTouchPointers.delete(e.pointerId);
    const state = this.pointers.get(e.pointerId);
    if (!state) return;
    this.pointers.delete(e.pointerId);

    // 短按/轻点 -> 触发点放烟花或点亮孔明灯
    if (!state.isDragging && state.totalDist < 16) {
      const p = this._pos(e);
      if (this.callbacks.onTap) {
        this.callbacks.onTap(p.x, p.y);
      }
    }
  }
}
