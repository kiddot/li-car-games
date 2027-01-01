/**
 * 深浅双模式自适应霓虹冰球渲染器
 * - 深色模式：OLED 纯黑无界 + 霓虹辉光叠加（暗夜车内氛围拉满）
 * - 浅色模式：冰晶日光高对比冰场 + 饱满彩环与清晰描边（白天行车防反光）
 * - 后排友好：高对比关键标线、醒目道具图标与大号文字标签，后排坐姿清晰可读
 */

import {
  drawPlushPaddle,
  drawCandyStarPuck,
  drawArenaOuterBackdrop,
  drawCuteRinkStickers,
} from './mascot.js?v=1.6';

export class NeonRenderer {
  constructor() {
    this.glowCache = new Map();
    this.time = 0;
  }

  _getSoftGlow(color, alphaCore = 0.55) {
    const key = `${color}_${alphaCore}`;
    if (this.glowCache.has(key)) return this.glowCache.get(key);
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    const half = size / 2;
    const grad = gctx.createRadialGradient(half, half, 2, half, half, half);
    grad.addColorStop(0, this._withAlpha(color, alphaCore));
    grad.addColorStop(0.42, this._withAlpha(color, alphaCore * 0.42));
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, size, size);
    this.glowCache.set(key, c);
    return c;
  }

  _withAlpha(hex, alpha) {
    if (hex.startsWith('#') && hex.length === 7) {
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      return `rgba(${r},${g},${b},${alpha})`;
    }
    return hex;
  }

  render(ctx, state) {
    const {
      viewW,
      viewH,
      court,
      theme,
      paddles,
      pucks,
      powerups,
      effects,
      screenProfile,
      serveTimer,
      rallyCount,
      cheerSide = 0,
      cheerTimer = 0,
      dt,
    } = state;
    this.time += dt;

    // 1. 全背景铺满 + 场馆外围可爱梦幻光斑与四周毛绒啦啦队小公仔
    ctx.fillStyle = theme.bgOuter;
    ctx.fillRect(0, 0, viewW, viewH);
    drawArenaOuterBackdrop(ctx, viewW, viewH, court, theme, this.time, cheerSide, cheerTimer);

    const shake = effects.getShakeOffset();
    ctx.save();
    ctx.translate(shake.x, shake.y);

    // 2. 球台底面、微网格与动态环境光
    this._drawRinkSurface(ctx, court, theme, pucks, screenProfile);

    // 3. 球场标线与球门槽位/护盾
    this._drawRinkMarkings(ctx, court, theme, screenProfile, rallyCount);
    this._drawGoalPockets(ctx, court, theme, powerups);

    // 4. 中场能量道具球
    this._drawPowerups(ctx, powerups, theme);

    // 5. 冰球拖尾与本体
    for (const puck of pucks) {
      this._drawPuck(ctx, puck, theme);
    }

    // 6. 双方理想毛绒 IP 公仔球拍（实时追球大眼 + Q弹颜艺）
    const lookTarget = pucks.length > 0 ? pucks[0] : null;
    for (const paddle of paddles) {
      this._drawPaddle(ctx, paddle, theme, powerups, lookTarget);
    }

    // 7. 外框灯带与四个金属门柱
    this._drawRinkBorderAndPosts(ctx, court, theme);

    // 8. 粒子火花、冲击波纹、壁面高亮与提示浮字
    effects.render(ctx, theme);

    // 9. 发球倒计时能量环
    if (serveTimer > 0 && pucks.length > 0) {
      this._drawServeRing(ctx, pucks[0], serveTimer, theme);
    }

    ctx.restore();
  }

  _drawRinkSurface(ctx, court, theme, pucks, screenProfile) {
    const r = court.cornerRadius;
    const isLight = theme.isLight;
    ctx.save();
    this._roundedRectPath(ctx, court.x, court.y, court.w, court.h, r);
    const bgGrad = ctx.createLinearGradient(court.x, court.y, court.x, court.bottom);
    bgGrad.addColorStop(0, theme.bgRinkTop);
    bgGrad.addColorStop(0.5, theme.bgRinkMid);
    bgGrad.addColorStop(1, theme.bgRinkBottom);
    ctx.fillStyle = bgGrad;
    ctx.fill();
    ctx.clip();

    // 两侧阵营呼吸环境光
    const pulse = 0.85 + Math.sin(this.time * 2.1) * 0.15;
    const sideAlpha = isLight ? 0.12 : 0.16;
    const leftGrad = ctx.createRadialGradient(
      court.left,
      court.centerY,
      10,
      court.left,
      court.centerY,
      court.w * 0.34
    );
    leftGrad.addColorStop(0, this._withAlpha(theme.p1.primary, sideAlpha * pulse));
    leftGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = leftGrad;
    ctx.fillRect(court.x, court.y, court.w * 0.5, court.h);

    const rightGrad = ctx.createRadialGradient(
      court.right,
      court.centerY,
      10,
      court.right,
      court.centerY,
      court.w * 0.34
    );
    rightGrad.addColorStop(0, this._withAlpha(theme.p2.primary, sideAlpha * pulse));
    rightGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rightGrad;
    ctx.fillRect(court.centerX, court.y, court.w * 0.5, court.h);

    // 冰面科技网格
    const step = Math.max(36, Math.round(court.h / 11));
    ctx.strokeStyle = theme.gridColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = court.centerX; x <= court.right; x += step) {
      ctx.moveTo(x, court.top);
      ctx.lineTo(x, court.bottom);
    }
    for (let x = court.centerX - step; x >= court.left; x -= step) {
      ctx.moveTo(x, court.top);
      ctx.lineTo(x, court.bottom);
    }
    for (let y = court.centerY; y <= court.bottom; y += step) {
      ctx.moveTo(court.left, y);
      ctx.lineTo(court.right, y);
    }
    for (let y = court.centerY - step; y >= court.top; y -= step) {
      ctx.moveTo(court.left, y);
      ctx.lineTo(court.right, y);
    }
    ctx.stroke();

    // 冰球动态冰面反光斑
    ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';
    for (const puck of pucks) {
      const color = puck.superCharge > 0.25 ? theme.puckHot : theme.puckMid;
      const glow = this._getSoftGlow(color, isLight ? 0.16 : 0.24);
      const sz = puck.radius * (puck.superCharge > 0.25 ? 10 : 7);
      ctx.drawImage(glow, puck.x - sz / 2, puck.y - sz / 2, sz, sz);
    }

    // 顶部冰面柔光反射带
    ctx.globalCompositeOperation = 'source-over';
    const sheen = ctx.createLinearGradient(court.x, court.top, court.x, court.top + court.h * 0.22);
    sheen.addColorStop(0, isLight ? 'rgba(255, 255, 255, 0.45)' : 'rgba(255, 255, 255, 0.032)');
    sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(court.x, court.top, court.w, court.h * 0.22);

    // 全景屏专属：中场双能量槽虚线区
    if (screenProfile.isPanoramic) {
      ctx.strokeStyle = this._withAlpha(theme.accent, isLight ? 0.16 : 0.1);
      ctx.lineWidth = 1.5;
      ctx.setLineDash([8, 10]);
      const zoneW = court.w * 0.16;
      ctx.strokeRect(court.centerX - zoneW / 2, court.top + 16, zoneW, court.h - 32);
      ctx.setLineDash([]);
    }

    ctx.restore();
  }

  _drawRinkMarkings(ctx, court, theme, screenProfile, rallyCount) {
    const isLight = theme.isLight;
    ctx.save();
    // 中线
    ctx.strokeStyle = theme.lineColor;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(court.centerX, court.top + 6);
    ctx.lineTo(court.centerX, court.bottom - 6);
    ctx.stroke();

    // 中心开球圆环
    const centerR = court.h * 0.175;
    ctx.beginPath();
    ctx.arc(court.centerX, court.centerY, centerR, 0, Math.PI * 2);
    ctx.stroke();

    // 内环脉冲圈
    ctx.strokeStyle = this._withAlpha(theme.accent, (isLight ? 0.24 : 0.18) + Math.sin(this.time * 3) * 0.06);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(court.centerX, court.centerY, centerR * 0.68, 0, Math.PI * 2);
    ctx.stroke();

    // 连击回合数（>= 3 显示回合数；否则由中圈双公仔贴贴徽章装饰）
    if (rallyCount >= 3) {
      ctx.fillStyle = this._withAlpha(theme.accent, isLight ? 0.52 : 0.42);
      ctx.font = `900 ${Math.round(court.h * 0.072)}px -apple-system, BlinkMacSystemFont, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${rallyCount}x`, court.centerX, court.centerY);
    }

    // 左右球门半圆禁区弧线
    const creaseR = court.goalHeight * 0.56;
    ctx.strokeStyle = this._withAlpha(theme.p1.primary, isLight ? 0.42 : 0.36);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(court.left, court.centerY, creaseR, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();

    ctx.strokeStyle = this._withAlpha(theme.p2.primary, isLight ? 0.42 : 0.36);
    ctx.beginPath();
    ctx.arc(court.right, court.centerY, creaseR, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();

    // 萌趣冰面公仔双人徽章、软云、爪印贴纸水印
    drawCuteRinkStickers(ctx, court, theme, this.time, rallyCount < 3);

    ctx.restore();
  }

  _drawGoalPockets(ctx, court, theme, powerups) {
    const depth = court.goalDepth;
    const isLight = theme.isLight;
    ctx.save();

    // 左球门槽 + 激光球网网格
    const lg = ctx.createLinearGradient(court.left - depth, 0, court.left + 8, 0);
    lg.addColorStop(0, this._withAlpha(theme.p1.primary, isLight ? 0.08 : 0.06));
    lg.addColorStop(1, this._withAlpha(theme.p1.primary, isLight ? 0.28 : 0.34));
    ctx.fillStyle = lg;
    ctx.fillRect(court.left - depth, court.goalTop, depth, court.goalHeight);

    ctx.strokeStyle = this._withAlpha(theme.p1.primary, isLight ? 0.32 : 0.24);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    const netStep = Math.max(12, court.goalHeight / 10);
    for (let ny = court.goalTop + netStep; ny < court.goalBottom; ny += netStep) {
      ctx.moveTo(court.left - depth, ny);
      ctx.lineTo(court.left, ny);
    }
    ctx.stroke();

    ctx.strokeStyle = theme.p1.primary;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(court.left, court.goalTop);
    ctx.lineTo(court.left - depth, court.goalTop + 6);
    ctx.lineTo(court.left - depth, court.goalBottom - 6);
    ctx.lineTo(court.left, court.goalBottom);
    ctx.stroke();

    // 右球门槽 + 激光球网网格
    const rg = ctx.createLinearGradient(court.right + depth, 0, court.right - 8, 0);
    rg.addColorStop(0, this._withAlpha(theme.p2.primary, isLight ? 0.08 : 0.06));
    rg.addColorStop(1, this._withAlpha(theme.p2.primary, isLight ? 0.28 : 0.34));
    ctx.fillStyle = rg;
    ctx.fillRect(court.right, court.goalTop, depth, court.goalHeight);

    ctx.strokeStyle = this._withAlpha(theme.p2.primary, isLight ? 0.32 : 0.24);
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    for (let ny = court.goalTop + netStep; ny < court.goalBottom; ny += netStep) {
      ctx.moveTo(court.right, ny);
      ctx.lineTo(court.right + depth, ny);
    }
    ctx.stroke();

    ctx.strokeStyle = theme.p2.primary;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(court.right, court.goalTop);
    ctx.lineTo(court.right + depth, court.goalTop + 6);
    ctx.lineTo(court.right + depth, court.goalBottom - 6);
    ctx.lineTo(court.right, court.goalBottom);
    ctx.stroke();

    // 能量护盾激光屏障
    const shieldOffset = court.postRadius * 1.45;
    if (powerups.effects[1].shield > 0) {
      this._drawShieldBar(ctx, court.left + shieldOffset, court.goalTop, court.goalBottom, theme.p1.primary, isLight);
    }
    if (powerups.effects[2].shield > 0) {
      this._drawShieldBar(ctx, court.right - shieldOffset, court.goalTop, court.goalBottom, theme.p2.primary, isLight);
    }

    ctx.restore();
  }

  _drawShieldBar(ctx, x, y1, y2, color, isLight) {
    const pulse = 0.76 + Math.sin(this.time * 12) * 0.24;
    ctx.save();
    ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';
    ctx.strokeStyle = this._withAlpha(color, (isLight ? 0.36 : 0.48) * pulse);
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y1 + 4);
    ctx.lineTo(x, y2 - 4);
    ctx.stroke();

    ctx.strokeStyle = isLight ? color : '#ffffff';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(x, y1 + 4);
    ctx.lineTo(x, y2 - 4);
    ctx.stroke();

    // 萌系泡泡能量护盾圆点
    const bubCount = 6;
    for (let i = 0; i < bubCount; i++) {
      const frac = (i + 0.5) / bubCount;
      const by = y1 + (y2 - y1) * frac + Math.sin(this.time * 6 + i) * 4;
      ctx.fillStyle = isLight ? '#ffffff' : color;
      ctx.beginPath();
      ctx.arc(x, by, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawPowerups(ctx, powerups, theme) {
    const isLight = theme.isLight;
    for (const orb of powerups.orbs) {
      const fadeIn = Math.min(1, orb.age / 0.35);
      const fadeOut = orb.life < 2.2 ? (Math.sin(this.time * 18) > 0 ? 1 : 0.35) : 1;
      const alpha = fadeIn * fadeOut;
      const bob = Math.sin(this.time * 4 + orb.x) * 3;
      const y = orb.y + bob;
      const r = orb.radius * (0.94 + Math.sin(this.time * 5) * 0.06);
      const col = isLight ? orb.meta.color : orb.meta.darkColor || orb.meta.color;

      ctx.save();
      ctx.globalAlpha = alpha;

      // 柔和外光晕
      ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';
      const glow = this._getSoftGlow(col, isLight ? 0.28 : 0.52);
      const gsz = r * 4.2;
      ctx.drawImage(glow, orb.x - gsz / 2, y - gsz / 2, gsz, gsz);

      // 旋转虚线外环
      ctx.globalCompositeOperation = 'source-over';
      ctx.save();
      ctx.translate(orb.x, y);
      ctx.rotate(this.time * 1.8);
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.8;
      ctx.setLineDash([7, 5]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 内核玻璃球
      ctx.fillStyle = theme.orbBg;
      ctx.beginPath();
      ctx.arc(orb.x, y, r * 0.88, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = col;
      ctx.lineWidth = 3;
      ctx.stroke();

      // 图标与高对比度后排可读短标签
      ctx.fillStyle = isLight ? col : '#ffffff';
      ctx.font = `800 ${Math.round(r * 0.94)}px -apple-system, BlinkMacSystemFont, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(orb.meta.icon, orb.x, y - 1);

      const labelSize = Math.max(14, Math.round(r * 0.56));
      ctx.font = `800 ${labelSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`;
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = theme.calloutStroke;
      ctx.strokeText(orb.meta.short, orb.x, y + r * 1.66);
      ctx.fillStyle = col;
      ctx.fillText(orb.meta.short, orb.x, y + r * 1.66);

      ctx.restore();
    }
  }

  _drawPuck(ctx, puck, theme) {
    const isLight = theme.isLight;
    const isHot = puck.superCharge > 0.25;
    const primaryCol = isHot ? theme.puckHot : theme.puckMid;
    const rainbow = ['#5ce1e6', '#a78bfa', '#ff7eb6', '#fde047', '#34d399'];

    // 1. 梦幻糖果彩虹彗星拖尾
    if (puck.trail.length > 2) {
      ctx.save();
      ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';
      for (let i = 1; i < puck.trail.length; i++) {
        const prev = puck.trail[i - 1];
        const curr = puck.trail[i];
        const t = i / puck.trail.length;
        const segCol = isHot ? rainbow[i % rainbow.length] : primaryCol;
        ctx.strokeStyle = this._withAlpha(
          segCol,
          t * (isHot ? (isLight ? 0.58 : 0.72) : isLight ? 0.36 : 0.46)
        );
        ctx.lineWidth = puck.radius * 1.55 * t;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(prev.x, prev.y);
        ctx.lineTo(curr.x, curr.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. 糖果光晕
    ctx.save();
    ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';
    const glow = this._getSoftGlow(primaryCol, isHot ? (isLight ? 0.45 : 0.85) : isLight ? 0.3 : 0.6);
    const gSize = puck.radius * (isHot ? 5.6 : 4.2);
    ctx.drawImage(glow, puck.x - gSize / 2, puck.y - gSize / 2, gSize, gSize);
    ctx.restore();

    // 3. 萌趣星环糖果冰球本体
    drawCandyStarPuck(ctx, puck, theme, this.time);
  }

  _drawPaddle(ctx, paddle, theme, powerups, lookTarget) {
    const pal = paddle.side === 1 ? theme.p1 : theme.p2;
    const fx = powerups.effects[paddle.side];
    const isFrozen = fx.freeze > 0;
    const hasOverdrive = fx.overdrive > 0;
    const isGiant = fx.giant > 0;
    const glowCol = isFrozen ? '#38bdf8' : hasOverdrive ? '#ff7eb6' : pal.primary;
    const glowSprite = this._getSoftGlow(glowCol, (theme.isLight ? 0.34 : 0.58) + paddle.hitFlash * 0.3);

    drawPlushPaddle(ctx, paddle, {
      theme,
      isFrozen,
      hasOverdrive,
      isGiant,
      lookTarget,
      time: this.time,
      glowSprite,
    });
  }

  _drawRinkBorderAndPosts(ctx, court, theme) {
    const r = court.cornerRadius;
    const isLight = theme.isLight;
    ctx.save();

    const drawSegment = (drawFn, color) => {
      ctx.save();
      ctx.strokeStyle = this._withAlpha(color, isLight ? 0.24 : 0.35);
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      drawFn();
      ctx.stroke();

      ctx.strokeStyle = color;
      ctx.lineWidth = 3.4;
      ctx.stroke();

      if (!isLight) {
        ctx.strokeStyle = 'rgba(255,255,255,0.65)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    };

    // 左半场边界
    drawSegment(() => {
      ctx.moveTo(court.left, court.goalTop);
      ctx.lineTo(court.left, court.top + r);
      ctx.quadraticCurveTo(court.left, court.top, court.left + r, court.top);
      ctx.lineTo(court.centerX, court.top);
    }, theme.p1.primary);

    drawSegment(() => {
      ctx.moveTo(court.left, court.goalBottom);
      ctx.lineTo(court.left, court.bottom - r);
      ctx.quadraticCurveTo(court.left, court.bottom, court.left + r, court.bottom);
      ctx.lineTo(court.centerX, court.bottom);
    }, theme.p1.primary);

    // 右半场边界
    drawSegment(() => {
      ctx.moveTo(court.right, court.goalTop);
      ctx.lineTo(court.right, court.top + r);
      ctx.quadraticCurveTo(court.right, court.top, court.right - r, court.top);
      ctx.lineTo(court.centerX, court.top);
    }, theme.p2.primary);

    drawSegment(() => {
      ctx.moveTo(court.right, court.goalBottom);
      ctx.lineTo(court.right, court.bottom - r);
      ctx.quadraticCurveTo(court.right, court.bottom, court.right - r, court.bottom);
      ctx.lineTo(court.centerX, court.bottom);
    }, theme.p2.primary);

    // 四个高亮金属门柱
    for (const post of court.posts) {
      const col = post.side === 1 ? theme.p1.primary : theme.p2.primary;
      ctx.fillStyle = theme.postFill;
      ctx.beginPath();
      ctx.arc(post.x, post.y, post.r, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = col;
      ctx.lineWidth = 3.2;
      ctx.stroke();

      ctx.fillStyle = theme.postCenter;
      ctx.beginPath();
      ctx.arc(post.x, post.y, post.r * 0.42, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawServeRing(ctx, puck, serveTimer, theme) {
    const progress = Math.max(0, Math.min(1, serveTimer / 1.0));
    ctx.save();
    ctx.strokeStyle = this._withAlpha(theme.accent, 0.9);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(
      puck.x,
      puck.y,
      puck.radius + 14 + progress * 18,
      -Math.PI * 0.5,
      -Math.PI * 0.5 + (1 - progress) * Math.PI * 2
    );
    ctx.stroke();
    ctx.restore();
  }

  _roundedRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}
