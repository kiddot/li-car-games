/**
 * 彩虹粒子、星环光波、粉红亲子爱心、浮字夸奖特效系统
 * 针对深浅双模式自动适配高对比渲染，锁帧流畅不卡顿
 */

export class KidsEffects {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.popups = [];
    this.shakeTime = 0;
    this.shakeAmp = 0;
    this.spriteCache = new Map();
  }

  reset() {
    this.particles.length = 0;
    this.rings.length = 0;
    this.popups.length = 0;
    this.shakeTime = 0;
    this.shakeAmp = 0;
  }

  _getSprite(color, isLight) {
    const key = `${color}_${isLight ? 'L' : 'D'}`;
    if (this.spriteCache.has(key)) return this.spriteCache.get(key);
    const sz = 40;
    const c = document.createElement('canvas');
    c.width = sz;
    c.height = sz;
    const g = c.getContext('2d');
    const h = sz / 2;
    const grad = g.createRadialGradient(h, h, 1, h, h, h);
    if (isLight) {
      grad.addColorStop(0, color);
      grad.addColorStop(0.5, this._alpha(color, 0.65));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.3, color);
      grad.addColorStop(0.7, this._alpha(color, 0.3));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, sz, sz);
    this.spriteCache.set(key, c);
    return c;
  }

  _alpha(hex, a) {
    if (hex.startsWith('#') && hex.length === 7) {
      return `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${a})`;
    }
    return hex;
  }

  addShake(amp = 6, duration = 0.16) {
    this.shakeAmp = Math.max(this.shakeAmp, amp);
    this.shakeTime = Math.max(this.shakeTime, duration);
  }

  getShake() {
    if (this.shakeTime <= 0 || this.shakeAmp <= 0.1) return { x: 0, y: 0 };
    return {
      x: (Math.random() * 2 - 1) * this.shakeAmp,
      y: (Math.random() * 2 - 1) * this.shakeAmp,
    };
  }

  spawnRainbowBurst(x, y, count = 20, speedMin = 90, speedMax = 320) {
    const colors = ['#38bdf8', '#fbbf24', '#f472b6', '#34d399', '#a78bfa', '#fb7185'];
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 260) this.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      const life = 0.35 + Math.random() * 0.45;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 60,
        g: 260,
        life,
        maxLife: life,
        size: 4 + Math.random() * 5,
        color: colors[i % colors.length],
        shape: Math.random() < 0.35 ? 'star' : 'dot',
      });
    }
  }

  spawnColorBurst(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 260) this.particles.shift();
      const ang = Math.random() * Math.PI * 2;
      const spd = 70 + Math.random() * 220;
      const life = 0.3 + Math.random() * 0.35;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 45,
        g: 180,
        life,
        maxLife: life,
        size: 3.5 + Math.random() * 4.5,
        color,
        shape: 'dot',
      });
    }
  }

  spawnHearts(x, y, count = 5) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 260) this.particles.shift();
      const life = 0.8 + Math.random() * 0.4;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 44,
        y: y + (Math.random() - 0.5) * 20,
        vx: (Math.random() - 0.5) * 55,
        vy: -(75 + Math.random() * 75),
        g: -12,
        life,
        maxLife: life,
        size: 13 + Math.random() * 6,
        color: i % 2 === 0 ? '#fb7185' : '#f472b6',
        shape: 'heart',
      });
    }
  }

  spawnRing(x, y, color, endR = 96, duration = 0.36) {
    if (this.rings.length > 20) this.rings.shift();
    this.rings.push({ x, y, color, startR: 12, endR, life: duration, maxLife: duration });
  }

  spawnPopup(text, x, y, color = '#fbbf24', size = 26, duration = 1.0) {
    if (this.popups.length > 8) this.popups.shift();
    this.popups.push({ text, x, y, color, size, life: duration, maxLife: duration });
  }

  update(dt) {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      this.shakeAmp *= Math.pow(0.05, dt);
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.g * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) this.rings.splice(i, 1);
    }

    for (let i = this.popups.length - 1; i >= 0; i--) {
      const u = this.popups[i];
      u.life -= dt;
      u.y -= 42 * dt;
      if (u.life <= 0) this.popups.splice(i, 1);
    }
  }

  render(ctx, palette) {
    const isLight = Boolean(palette && palette.isLight);

    ctx.save();
    ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';
    for (const r of this.rings) {
      const p = 1 - r.life / r.maxLife;
      const rad = r.startR + (r.endR - r.startR) * (1 - Math.pow(1 - p, 3));
      ctx.strokeStyle = this._alpha(r.color, (1 - p) * (isLight ? 0.78 : 0.88));
      ctx.lineWidth = Math.max(1.5, 5 * (1 - p));
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (const p of this.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      if (p.shape === 'heart') {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = a;
        ctx.fillStyle = p.color;
        ctx.font = `900 ${Math.round(p.size)}px -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('❤', p.x, p.y);
        ctx.restore();
      } else {
        const sp = this._getSprite(p.color, isLight);
        const sz = p.size * (isLight ? 2.4 : 3.2) * (0.5 + a * 0.6);
        ctx.globalAlpha = a;
        ctx.drawImage(sp, p.x - sz / 2, p.y - sz / 2, sz, sz);
      }
    }
    ctx.restore();

    if (this.popups.length > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const strokeCol = (palette && palette.strokeColor) || 'rgba(4,7,18,0.88)';
      for (const u of this.popups) {
        const prog = 1 - u.life / u.maxLife;
        const alpha = prog < 0.15 ? prog / 0.15 : Math.max(0, 1 - (prog - 0.55) / 0.45);
        const sc = prog < 0.15 ? 0.7 + (prog / 0.15) * 0.4 : 1.1 - prog * 0.1;
        ctx.save();
        ctx.translate(u.x, u.y);
        ctx.scale(sc, sc);
        ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
        ctx.font = `900 ${u.size}px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`;
        ctx.lineWidth = 6;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = strokeCol;
        ctx.strokeText(u.text, 0, 0);
        ctx.fillStyle = u.color;
        ctx.fillText(u.text, 0, 0);
        ctx.restore();
      }
      ctx.restore();
    }
  }
}
