/**
 * 《星环小车冲冲冲》童话星光多层视差渲染器
 * - 深浅双模式全场景重绘（暗夜星海极光 / 晴空糖果绘本）
 * - 炫酷星环彩虹桥编织光效、Q弹云朵蹦床、发光星环金币、5C 超级充电终点拱门、温柔安全气球
 */

import { drawHaloCar, drawPlushMascot } from './mascot.js';

export class AdventureRenderer {
  constructor() {
    this.time = 0;
    this.bgStars = [];
    for (let i = 0; i < 64; i++) {
      this.bgStars.push({
        nx: Math.random(),
        ny: Math.random() * 0.55,
        r: 1.2 + Math.random() * 2.2,
        p: Math.random() * Math.PI * 2,
      });
    }
  }

  computeStage(viewW, viewH, screenProfile) {
    if (screenProfile.isPortrait) {
      const pad = Math.max(8, viewW * 0.02);
      const w = Math.max(280, viewW - pad * 2);
      const h = Math.min(viewH * 0.62, w / 1.48);
      return { x: (viewW - w) * 0.5, y: (viewH - h) * 0.44, w, h };
    }
    return { x: 0, y: 0, w: viewW, h: viewH };
  }

  render(ctx, viewW, viewH, { world, palette, effects, screenProfile, dt }) {
    this.time += dt;
    const s = this.computeStage(viewW, viewH, screenProfile);
    const shake = effects.getShake();

    // 铺满背景避免全屏或窄窗露底
    ctx.fillStyle = palette.skyTop;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    ctx.beginPath();
    ctx.rect(s.x, s.y, s.w, s.h);
    ctx.clip();
    ctx.translate(shake.x, shake.y);

    // 1. 梦幻天空渐变 + 极光/软云 + 视差群山与童话剪影
    this._drawBackdrop(ctx, s, world, palette);

    // 2. 根据模式渲染单赛道亲子协作 or 上下双赛道竞速
    if (world.mode === 'coop') {
      this._drawCoopScene(ctx, s, world, palette);
    } else {
      this._drawRaceScene(ctx, s, world, palette);
    }

    // 3. 彩虹粒子、爱心、冲击波与夸奖浮字
    effects.render(ctx, palette);

    if (screenProfile.isPortrait) {
      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2);
    }

    ctx.restore();
  }

  _drawBackdrop(ctx, s, world, palette) {
    const skyGrad = ctx.createLinearGradient(0, s.y, 0, s.y + s.h);
    skyGrad.addColorStop(0, palette.skyTop);
    skyGrad.addColorStop(0.55, palette.skyMid);
    skyGrad.addColorStop(1, palette.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(s.x, s.y, s.w, s.h);

    const cam = world.cameraX;

    // 极光丝带（深色）或暖阳彩虹云（浅色）
    ctx.save();
    if (!palette.isLight) {
      for (const st of this.bgStars) {
        const tw = 0.4 + 0.6 * Math.sin(this.time * 2.4 + st.p);
        ctx.fillStyle = `rgba(255, 253, 240, ${tw * 0.8})`;
        ctx.beginPath();
        ctx.arc(s.x + st.nx * s.w, s.y + st.ny * s.h, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      // 丝滑柔和星河极光渐变光带
      const drawAurora = (offsetY, amp, col) => {
        const ribbonH = s.h * 0.14;
        const baseY = s.y + s.h * offsetY;
        const g = ctx.createLinearGradient(0, baseY - ribbonH, 0, baseY + ribbonH);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(0.5, col);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        const segs = 32;
        for (let i = 0; i <= segs; i++) {
          const px = s.x + (i / segs) * s.w;
          const py = baseY - ribbonH * 0.5 + Math.sin(i * 0.32 + this.time * 0.7 - cam * 0.0007) * amp;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        for (let i = segs; i >= 0; i--) {
          const px = s.x + (i / segs) * s.w;
          const py = baseY + ribbonH * 0.5 + Math.sin(i * 0.32 + this.time * 0.7 - cam * 0.0007 + 0.6) * amp;
          ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      };
      drawAurora(0.22, 20, palette.aurora1);
      drawAurora(0.32, 16, palette.aurora2);
    } else {
      // 晴空大太阳 + 缓慢飘过的棉花糖白云
      const sunX = s.x + s.w * 0.82;
      const sunY = s.y + s.h * 0.18;
      const sg = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 74);
      sg.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
      sg.addColorStop(0.45, 'rgba(253, 224, 71, 0.32)');
      sg.addColorStop(1, 'rgba(253, 224, 71, 0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 74, 0, Math.PI * 2);
      ctx.fill();

      for (let i = 0; i < 6; i++) {
        const cx = s.x + (((i * 290 - cam * 0.12) % (s.w + 260)) + s.w + 260) % (s.w + 260) - 130;
        const cy = s.y + s.h * (0.14 + (i % 3) * 0.09);
        this._drawFluffyCloud(ctx, cx, cy, 38 + (i % 2) * 14, 'rgba(255,255,255,0.86)');
      }
    }

    // 视差远山与童话小帐篷/棒棒糖树剪影
    const drawHillLayer = (baseYFrac, speed, amp, freq, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y + s.h);
      const base = s.y + s.h * baseYFrac;
      for (let px = 0; px <= s.w + 30; px += 30) {
        const wx = px + cam * speed;
        const py = base - Math.sin(wx * freq) * amp - Math.cos(wx * freq * 0.52) * amp * 0.5;
        ctx.lineTo(s.x + px, py);
      }
      ctx.lineTo(s.x + s.w, s.y + s.h);
      ctx.closePath();
      ctx.fill();
    };

    drawHillLayer(0.7, 0.16, s.h * 0.06, 0.0045, palette.hillFar);
    drawHillLayer(0.78, 0.3, s.h * 0.045, 0.0068, palette.hillNear);
    ctx.restore();
  }

  _drawCoopScene(ctx, s, world, palette) {
    const groundY = s.y + s.h * 0.72;
    const roadThickness = s.y + s.h - groundY;
    const cam = world.cameraX;
    const scale = Math.max(0.76, Math.min(1.15, s.h / 660));
    const toScreenX = (wx) => s.x + (wx - cam);

    // 1. 绘制连续路面段（在峡谷处留出绚丽发光断口！）
    ctx.save();
    let segStart = cam - 80;
    const visibleGaps = world.gaps.filter((g) => g.x + g.width >= cam - 100 && g.x <= cam + s.w + 160);

    const drawRoadChunk = (wx1, wx2) => {
      if (wx2 <= wx1) return;
      const sx1 = toScreenX(wx1);
      const sw = wx2 - wx1;
      const grad = ctx.createLinearGradient(0, groundY, 0, groundY + roadThickness);
      grad.addColorStop(0, palette.roadTop);
      grad.addColorStop(0.24, palette.roadBody);
      grad.addColorStop(1, palette.skyTop);
      ctx.fillStyle = grad;
      ctx.fillRect(sx1, groundY, sw, roadThickness);

      // 发光星环公路顶边线
      ctx.fillStyle = palette.roadStripe;
      ctx.fillRect(sx1, groundY, sw, 5);

      // 虚线车道标
      ctx.fillStyle = 'rgba(255,255,255,0.38)';
      const dashStep = 64;
      const firstDash = Math.floor(wx1 / dashStep) * dashStep;
      for (let dx = firstDash; dx < wx2 - 20; dx += dashStep) {
        if (dx < wx1 + 8) continue;
        ctx.fillRect(toScreenX(dx), groundY + 26, 30, 5);
      }
    };

    for (const g of visibleGaps) {
      drawRoadChunk(segStart, g.x);
      // 峡谷微光氛围 + 搭桥虚线引导或已编织的「星环彩虹桥」！
      this._drawGapAndBridge(ctx, toScreenX(g.x), groundY, g.width, roadThickness, g, palette);
      segStart = g.x + g.width;
    }
    drawRoadChunk(segStart, cam + s.w + 160);
    ctx.restore();

    // 2. 绘制「软绵云朵弹簧垫」点位与已召唤云朵
    for (const cs of world.cloudSpots) {
      const sx = toScreenX(cs.x);
      if (sx + cs.width < s.x - 100 || sx > s.x + s.w + 100) continue;
      this._drawCloudSpot(ctx, sx, groundY, cs, palette);
    }

    // 3. 绘制终点 5C 超充彩虹拱门
    const finishSX = toScreenX(world.finishX);
    if (finishSX > s.x - 180 && finishSX < s.x + s.w + 220) {
      this._drawFinishArch(ctx, finishSX, groundY, scale, palette);
    }

    // 4. 绘制发光星环金币、超级大星与 5C 能量闪电
    for (const item of world.items) {
      if (item.collected) continue;
      const sx = toScreenX(item.x);
      if (sx < s.x - 60 || sx > s.x + s.w + 60) continue;
      this._drawCollectible(ctx, sx, groundY + item.y, item.type, palette);
    }

    // 5. 小车彩虹星光拖尾 + 车本体 + 双毛绒公仔
    const c = world.car;
    if (c) {
      this._drawCarTrail(ctx, c.trail, cam, s.x, groundY, '#38bdf8', '#f472b6');
      const carSX = toScreenX(c.x);
      const carSY = groundY + c.y;

      // 气球托回动画时先画一只超可爱彩虹热气球吊着小车！
      if (c.rescueTimer > 0) {
        this._drawSafetyBalloon(ctx, carSX, carSY - 68 * scale, scale);
      }

      drawHaloCar(ctx, carSX, carSY, scale, {
        primaryColor: '#38bdf8',
        secondaryColor: '#0284c7',
        passengers: ['lizi', 'duck'],
        expression: c.expression,
        boostActive: c.boostTimer > 0,
        tilt: c.tilt,
        wheelAngle: c.wheelAngle,
        squashX: c.squashX,
        squashY: c.squashY,
        time: this.time,
      });
    }
  }

  _drawRaceScene(ctx, s, world, palette) {
    const lanes = [
      { y: s.y + s.h * 0.45, racer: world.racers[0], label: '1P 飞行员理子', color: '#38bdf8' },
      { y: s.y + s.h * 0.80, racer: world.racers[1], label: '2P 没鸭力萌鸭', color: '#f472b6' },
    ];
    const cam = world.cameraX;
    const scale = Math.max(0.66, Math.min(0.95, s.h / 740));
    const toScreenX = (wx) => s.x + (wx - cam);

    for (const lane of lanes) {
      const gy = lane.y;
      const roadH = Math.max(40, s.h * 0.11);

      // 跑道底板与霓虹边线
      ctx.fillStyle = palette.roadBody;
      ctx.fillRect(s.x, gy, s.w, roadH);
      ctx.fillStyle = lane.color;
      ctx.fillRect(s.x, gy, s.w, 4);

      // 流动车道虚线
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      const firstDash = Math.floor(cam / 64) * 64;
      for (let dx = firstDash; dx < cam + s.w + 64; dx += 64) {
        ctx.fillRect(toScreenX(dx), gy + roadH * 0.45, 28, 4);
      }

      // 终点拱门
      const finishSX = toScreenX(world.finishX);
      if (finishSX > s.x - 140 && finishSX < s.x + s.w + 140) {
        this._drawFinishArch(ctx, finishSX, gy, scale * 0.78, palette);
      }

      // 障碍与弹簧云
      for (const ob of lane.racer.obstacles) {
        const sx = toScreenX(ob.x);
        if (sx + ob.width < s.x - 80 || sx > s.x + s.w + 80) continue;
        if (ob.type === 'cloud') {
          this._drawCloudSpot(ctx, sx, gy, { active: true, width: ob.width, spawnAnim: 1, bounceSquash: ob.squash }, palette);
        } else {
          // 彩虹泡泡小水洼
          ctx.save();
          ctx.fillStyle = 'rgba(56, 189, 248, 0.55)';
          ctx.beginPath();
          ctx.ellipse(sx + ob.width * 0.5, gy + 5, ob.width * 0.5, 9, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
          // 小气泡点缀
          const bubY = gy - 4 - Math.abs(Math.sin(this.time * 4 + ob.x)) * 12;
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          ctx.beginPath();
          ctx.arc(sx + ob.width * 0.35, bubY, 4.5, 0, Math.PI * 2);
          ctx.arc(sx + ob.width * 0.68, bubY - 4, 3.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // 赛道星星与 5C 闪电
      for (const item of lane.racer.items) {
        if (item.collected) continue;
        const sx = toScreenX(item.x);
        if (sx < s.x - 50 || sx > s.x + s.w + 50) continue;
        this._drawCollectible(ctx, sx, gy + item.y, item.type, palette);
      }

      // 车尾轨迹 + 星环小车 + 毛绒公仔
      const r = lane.racer;
      this._drawCarTrail(ctx, r.trail, cam, s.x, gy, r.primaryColor, r.secondaryColor);
      drawHaloCar(ctx, toScreenX(r.x), gy + r.y, scale, {
        primaryColor: r.primaryColor,
        secondaryColor: r.secondaryColor,
        passengers: [r.character],
        expression: r.expression,
        boostActive: r.boostTimer > 0,
        tilt: r.tilt,
        wheelAngle: r.wheelAngle,
        squashX: r.squashX,
        squashY: r.squashY,
        time: this.time,
      });

      // 赛道左上角高对比身份小徽标（后排一眼分清谁是谁！）
      ctx.save();
      ctx.fillStyle = palette.isLight ? 'rgba(255,255,255,0.86)' : 'rgba(8, 12, 26, 0.72)';
      ctx.strokeStyle = lane.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(s.x + 18, gy - 118 * scale, 146, 30, 15);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = palette.textColor;
      ctx.font = '800 14px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${lane.label} ★${r.stars}`, s.x + 30, gy - 118 * scale + 15);
      ctx.restore();
    }
  }

  _drawGapAndBridge(ctx, sx, groundY, width, depth, gap, palette) {
    ctx.save();
    // 峡谷能量雾气
    const cg = ctx.createLinearGradient(0, groundY, 0, groundY + depth);
    cg.addColorStop(0, palette.canyonGlow);
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(sx, groundY, width, depth);

    if (!gap.bridged) {
      // 未搭桥时：炫酷闪烁虚线拱桥蓝图 + 「点右边搭桥」大字引导！
      const pulse = 0.55 + Math.sin(this.time * 7) * 0.35;
      ctx.strokeStyle = palette.accent;
      ctx.globalAlpha = pulse;
      ctx.lineWidth = 4;
      ctx.setLineDash([12, 9]);
      ctx.beginPath();
      ctx.moveTo(sx, groundY + 4);
      ctx.quadraticCurveTo(sx + width * 0.5, groundY - 22, sx + width, groundY + 4);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.globalAlpha = 0.92;
      ctx.font = '900 16px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = palette.strokeColor;
      ctx.strokeText('爸妈快搭彩虹桥!', sx + width * 0.5, groundY + 34);
      ctx.fillStyle = palette.accent;
      ctx.fillText('爸妈快搭彩虹桥!', sx + width * 0.5, groundY + 34);
    } else {
      // 已搭桥：从左向右炫酷粒子编织展开的「星环七彩能量虹桥」！
      const curW = width * gap.buildAnim;
      const rainbow = ['#38bdf8', '#34d399', '#fde047', '#fb7185', '#a78bfa'];
      rainbow.forEach((col, i) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, groundY + 3 + i * 3.2);
        ctx.lineTo(sx + curW, groundY + 3 + i * 3.2);
        ctx.stroke();
      });

      // 上方装饰星环拱门光弧
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(sx + 4, groundY + 2);
      ctx.quadraticCurveTo(sx + curW * 0.5, groundY - 34 * gap.buildAnim, sx + curW - 4, groundY + 2);
      ctx.stroke();

      // 小车驶过点亮的纯白音阶高光
      if (gap.litProgress > 0) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(sx, groundY + 4);
        ctx.lineTo(sx + width * Math.min(1, gap.litProgress), groundY + 4);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawCloudSpot(ctx, sx, groundY, cs, palette) {
    const cx = sx + cs.width * 0.5;
    ctx.save();
    if (!cs.active) {
      // 未吹起：发光虚线云朵引导
      const pulse = 0.5 + Math.sin(this.time * 6) * 0.35;
      ctx.globalAlpha = pulse;
      ctx.strokeStyle = palette.accent2;
      ctx.lineWidth = 3;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.ellipse(cx, groundY - 12, cs.width * 0.44, 18, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.globalAlpha = 0.9;
      ctx.font = '800 15px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = palette.strokeColor;
      ctx.strokeText('吹云朵弹飞!', cx, groundY - 40);
      ctx.fillStyle = palette.accent2;
      ctx.fillText('吹云朵弹飞!', cx, groundY - 40);
    } else {
      const sc = cs.spawnAnim;
      const sqX = 1 + cs.bounceSquash * 0.28;
      const sqY = 1 - cs.bounceSquash * 0.28;
      ctx.translate(cx, groundY - 10);
      ctx.scale(sc * sqX, sc * sqY);

      // 彩虹弹簧光圈底座
      ctx.strokeStyle = '#f472b6';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.ellipse(0, 6, 44, 10, 0, 0, Math.PI * 2);
      ctx.stroke();

      // 蓬松软绵绵发光大云朵
      this._drawFluffyCloud(ctx, 0, -6, 36, '#ffffff');
      ctx.fillStyle = '#f472b6';
      ctx.font = '900 15px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('▲', 0, -6);
    }
    ctx.restore();
  }

  _drawFluffyCloud(ctx, cx, cy, r, fill) {
    ctx.save();
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(cx - r * 0.65, cy + r * 0.12, r * 0.52, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.65, cy + r * 0.12, r * 0.52, 0, Math.PI * 2);
    ctx.arc(cx - r * 0.25, cy - r * 0.22, r * 0.62, 0, Math.PI * 2);
    ctx.arc(cx + r * 0.28, cy - r * 0.16, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawCollectible(ctx, x, y, type, palette) {
    const bob = Math.sin(this.time * 4.5 + x * 0.04) * 6;
    const py = y + bob;
    ctx.save();
    ctx.translate(x, py);

    if (type === 'bolt') {
      // 5C 超级闪电能量块
      const pulse = 1 + Math.sin(this.time * 8) * 0.08;
      ctx.scale(pulse, pulse);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(4, -18);
      ctx.lineTo(-10, 2);
      ctx.lineTo(0, 2);
      ctx.lineTo(-5, 18);
      ctx.lineTo(11, -3);
      ctx.lineTo(1, -3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.font = '900 11px -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = palette.isLight ? '#0369a1' : '#e0f2fe';
      ctx.fillText('5C', 0, 28);
    } else {
      const r = type === 'megaStar' ? 22 : 15;
      ctx.rotate(Math.sin(this.time * 3 + x) * 0.18);
      ctx.fillStyle = type === 'megaStar' ? 'rgba(251, 191, 36, 0.34)' : 'rgba(253, 224, 71, 0.24)';
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = type === 'megaStar' ? '#f59e0b' : '#fde047';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? r : r * 0.46;
        const ang = (i * Math.PI) / 5 - Math.PI / 2;
        const px = Math.cos(ang) * rad;
        const py2 = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py2);
        else ctx.lineTo(px, py2);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawFinishArch(ctx, sx, groundY, scale, palette) {
    const h = 165 * scale;
    const w = 104 * scale;
    ctx.save();
    // 两侧立柱
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(sx - w * 0.5, groundY - h, 14 * scale, h);
    ctx.fillRect(sx + w * 0.5 - 14 * scale, groundY - h, 14 * scale, h);

    // 发光星环拱顶
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 10 * scale;
    ctx.beginPath();
    ctx.arc(sx, groundY - h, w * 0.44, Math.PI, 0);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3.5 * scale;
    ctx.stroke();

    // 终点标牌
    ctx.fillStyle = palette.isLight ? '#0284c7' : '#fbbf24';
    ctx.font = `900 ${Math.round(16 * scale)}px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('5C 终点站', sx, groundY - h - w * 0.52);
    ctx.restore();
  }

  _drawSafetyBalloon(ctx, x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    // 吊绳
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10 * scale, 18 * scale);
    ctx.lineTo(-16 * scale, 50 * scale);
    ctx.moveTo(10 * scale, 18 * scale);
    ctx.lineTo(16 * scale, 50 * scale);
    ctx.stroke();

    // 彩虹热气球
    const g = ctx.createLinearGradient(0, -34 * scale, 0, 22 * scale);
    g.addColorStop(0, '#f472b6');
    g.addColorStop(0.5, '#fbbf24');
    g.addColorStop(1, '#38bdf8');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -8 * scale, 28 * scale, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  _drawCarTrail(ctx, trail, cam, stageX, groundY, c1, c2) {
    if (!trail || trail.length < 2) return;
    ctx.save();
    for (let i = 1; i < trail.length; i++) {
      const a = trail[i - 1];
      const b = trail[i];
      const t = i / trail.length;
      ctx.strokeStyle = b.boost ? (i % 2 === 0 ? '#fbbf24' : '#f472b6') : c1;
      ctx.globalAlpha = t * (b.boost ? 0.72 : 0.42);
      ctx.lineWidth = (b.boost ? 16 : 9) * t;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(stageX + (a.x - cam), groundY + a.y);
      ctx.lineTo(stageX + (b.x - cam), groundY + b.y);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export { drawPlushMascot };
