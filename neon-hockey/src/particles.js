/**
 * 高性能霓虹粒子、冲击波、壁面受击发光段、全息提示浮字系统
 * - 针对 6K/3K 车机大屏优化：预渲染发光贴图，锁定满帧流畅度
 * - 完整适配深浅模式：深色模式采用 lighter 霓虹光晕叠加，浅色模式采用高对比度清晰彩光与描边
 */

export class EffectsManager {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.wallFlashes = [];
    this.callouts = [];
    this.shakeTime = 0;
    this.shakeMagnitude = 0;
    this.spriteCache = new Map();
  }

  reset() {
    this.particles.length = 0;
    this.rings.length = 0;
    this.wallFlashes.length = 0;
    this.callouts.length = 0;
    this.shakeTime = 0;
    this.shakeMagnitude = 0;
  }

  getGlowSprite(color, isLight = false) {
    const key = `${color}_${isLight ? 'L' : 'D'}`;
    if (this.spriteCache.has(key)) return this.spriteCache.get(key);
    const size = 48;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const half = size / 2;
    const grad = ctx.createRadialGradient(half, half, 1, half, half, half);
    if (isLight) {
      grad.addColorStop(0, color);
      grad.addColorStop(0.42, this._withAlpha(color, 0.72));
      grad.addColorStop(0.75, this._withAlpha(color, 0.22));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.26, color);
      grad.addColorStop(0.62, this._withAlpha(color, 0.35));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    this.spriteCache.set(key, canvas);
    return canvas;
  }

  _withAlpha(hexOrRgb, alpha) {
    if (hexOrRgb.startsWith('#') && hexOrRgb.length === 7) {
      const r = parseInt(hexOrRgb.slice(1, 3), 16);
      const g = parseInt(hexOrRgb.slice(3, 5), 16);
      const b = parseInt(hexOrRgb.slice(5, 7), 16);
      return `rgba(${r},${g},${b},${alpha})`;
    }
    return hexOrRgb;
  }

  addShake(magnitude, duration = 0.2) {
    if (magnitude >= this.shakeMagnitude) {
      this.shakeMagnitude = magnitude;
      this.shakeTime = Math.max(this.shakeTime, duration);
    }
  }

  getShakeOffset() {
    if (this.shakeTime <= 0 || this.shakeMagnitude <= 0.1) return { x: 0, y: 0 };
    const amp = this.shakeMagnitude;
    return {
      x: (Math.random() * 2 - 1) * amp,
      y: (Math.random() * 2 - 1) * amp,
    };
  }

  spawnSparks(x, y, color, count = 16, speedMin = 120, speedMax = 460, dirAngle = null, spread = Math.PI * 2) {
    const cap = 260;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= cap) this.particles.shift();
      const angle =
        dirAngle === null
          ? Math.random() * Math.PI * 2
          : dirAngle + (Math.random() - 0.5) * spread;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      const life = 0.24 + Math.random() * 0.34;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: life,
        size: 3.8 + Math.random() * 5.2,
        color,
        shape: Math.random() < 0.34 ? 'star' : Math.random() < 0.16 ? 'heart' : 'dot',
        streak: true,
      });
    }
  }

  spawnRing(x, y, color, startR = 12, endR = 110, duration = 0.34, lineWidth = 4) {
    if (this.rings.length > 24) this.rings.shift();
    this.rings.push({
      x,
      y,
      color,
      startR,
      endR,
      life: duration,
      maxLife: duration,
      lineWidth,
    });
  }

  spawnWallFlash(x1, y1, x2, y2, color, duration = 0.36) {
    if (this.wallFlashes.length > 18) this.wallFlashes.shift();
    this.wallFlashes.push({
      x1,
      y1,
      x2,
      y2,
      color,
      life: duration,
      maxLife: duration,
    });
  }

  spawnGoalBurst(x, y, color, secondaryColor, directionX) {
    const baseAngle = directionX > 0 ? 0 : Math.PI;
    this.spawnSparks(x, y, color, 56, 220, 860, baseAngle, Math.PI * 0.92);
    this.spawnSparks(x, y, secondaryColor, 34, 160, 620, baseAngle, Math.PI * 0.72);
    this.spawnSparks(x, y, '#ffffff', 18, 280, 920, baseAngle, Math.PI * 0.5);
    this.spawnRing(x, y, color, 20, 260, 0.56, 7);
    this.spawnRing(x, y, secondaryColor, 10, 175, 0.42, 4);
    this.addShake(13, 0.34);
  }

  spawnCallout(text, x, y, color = '#ffffff', size = 30, duration = 1.05) {
    if (this.callouts.length > 6) this.callouts.shift();
    this.callouts.push({
      text,
      x,
      y,
      color,
      size,
      life: duration,
      maxLife: duration,
    });
  }

  update(dt) {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      this.shakeMagnitude *= Math.pow(0.06, dt);
      if (this.shakeTime === 0) this.shakeMagnitude = 0;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const drag = Math.pow(0.14, dt);
      p.vx *= drag;
      p.vy *= drag;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) this.rings.splice(i, 1);
    }

    for (let i = this.wallFlashes.length - 1; i >= 0; i--) {
      const w = this.wallFlashes[i];
      w.life -= dt;
      if (w.life <= 0) this.wallFlashes.splice(i, 1);
    }

    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      c.y -= 28 * dt;
      if (c.life <= 0) this.callouts.splice(i, 1);
    }
  }

  render(ctx, theme) {
    const isLight = Boolean(theme && theme.isLight);
    ctx.save();
    ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';

    // 1. 壁面受击高亮段
    for (const w of this.wallFlashes) {
      const t = w.life / w.maxLife;
      ctx.save();
      ctx.strokeStyle = this._withAlpha(w.color, t * (isLight ? 0.78 : 0.9));
      ctx.lineWidth = 8 * t + 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w.x1, w.y1);
      ctx.lineTo(w.x2, w.y2);
      ctx.stroke();

      ctx.strokeStyle = isLight ? this._withAlpha(w.color, t) : `rgba(255,255,255,${t * 0.85})`;
      ctx.lineWidth = 2.5 * t + 1;
      ctx.stroke();
      ctx.restore();
    }

    // 2. 扩张冲击波纹
    for (const r of this.rings) {
      const progress = 1 - r.life / r.maxLife;
      const ease = 1 - Math.pow(1 - progress, 3);
      const radius = r.startR + (r.endR - r.startR) * ease;
      const alpha = (1 - progress) * (isLight ? 0.75 : 0.85);
      ctx.strokeStyle = this._withAlpha(r.color, alpha);
      ctx.lineWidth = Math.max(1.5, r.lineWidth * (1 - progress * 0.6));
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3. 可爱星光、爱心与糖果粒子
    for (const p of this.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      const drawCol = isLight && p.color === '#ffffff' ? theme.accent : p.color;
      if (p.shape === 'star' || p.shape === 'heart') {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = alpha;
        ctx.fillStyle = drawCol;
        ctx.font = `900 ${Math.round(p.size * 2.5)}px -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.shape === 'star' ? '★' : '♥', p.x, p.y);
        ctx.restore();
      } else {
        const sprite = this.getGlowSprite(drawCol, isLight);
        const drawSize = p.size * (0.65 + alpha * 0.85) * (isLight ? 1.9 : 2.4);
        ctx.globalAlpha = alpha * (isLight ? 0.88 : 1);
        ctx.drawImage(sprite, p.x - drawSize / 2, p.y - drawSize / 2, drawSize, drawSize);

        if (p.streak) {
          ctx.strokeStyle = this._withAlpha(drawCol, alpha * 0.78);
          ctx.lineWidth = Math.max(1.4, p.size * 0.36);
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.028, p.y - p.vy * 0.028);
          ctx.stroke();
        }
      }
    }

    ctx.restore();

    // 4. 全息提示浮字（加大描边，兼顾后排远距离辨认与深浅双模式高对比度）
    if (this.callouts.length > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const strokeCol = (theme && theme.calloutStroke) || 'rgba(4, 7, 15, 0.88)';
      for (const c of this.callouts) {
        const progress = 1 - c.life / c.maxLife;
        const alpha = progress < 0.15 ? progress / 0.15 : Math.max(0, 1 - (progress - 0.55) / 0.45);
        const scale = progress < 0.14 ? 0.74 + (progress / 0.14) * 0.36 : 1.1 - progress * 0.08;
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.scale(scale, scale);
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.font = `900 ${c.size}px -apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", sans-serif`;
        ctx.lineWidth = 6;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = strokeCol;
        ctx.strokeText(c.text, 0, 0);
        ctx.fillStyle = isLight && c.color === '#ffffff' ? '#0f172a' : c.color;
        ctx.fillText(c.text, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }
  }
}
