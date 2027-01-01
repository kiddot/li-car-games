/**
 * 《火树银花 · 非遗打铁花》实时交互渲染引擎
 * 核心视觉层：
 * 1. 深邃夜空星河 / 浅色丹青宣纸双模式天幕 + 远山层峦 + 古建飞檐 + 摇曳宫灯
 * 2. 非遗打铁花（千度铁水热色温渐变：炽白 -> 流金 -> 赤橙 -> 暗红 + 空中二次劈啪分叉火星 + 落水涟漪）
 * 3. 六大形态国风物理烟花（鎏金牡丹 / 垂柳金丝 / 双环锦簇 / 二次星雨 / 心形礼花 / 汉字祝福烟花）
 * 4. 3D 暖光祈福孔明灯（自带祝福语、微风摇曳、可点击点亮星尘）
 * 5. 湖面实时流光水波倒影（低开销高性能，29 寸 6K 屏稳锁流畅帧率）
 */

import { COLOR_PALETTES, TEXT_FIREWORK_WORDS, getCountdownInfo } from './config.js';
import { sampleWordPoints } from './textSampler.js';

export class IronFlowerEngine {
  constructor() {
    this.time = 0;
    this.sparks = []; // 打铁花与烟花粒子统一高性能池
    this.rockets = []; // 升空礼花弹
    this.lanterns = []; // 祈福孔明灯
    this.ripples = []; // 铁花落水金色涟漪
    this.trails = []; // 指尖划痕鎏金残影
    this.stars = [];
    this.glowCache = new Map();
    this.wordCursor = 0;
    this.styleCursor = 0;
    this.autoTimer = 1.6;
    this.grandShowTimers = [];

    this.stage = { x: 0, y: 0, w: 1280, h: 720, horizonY: 560 };
    this._initStars();
  }

  _initStars() {
    this.stars = [];
    for (let i = 0; i < 95; i++) {
      this.stars.push({
        nx: Math.random(),
        ny: Math.random() * 0.68,
        size: 0.9 + Math.random() * 1.9,
        phase: Math.random() * Math.PI * 2,
        speed: 1.2 + Math.random() * 2.4,
      });
    }
  }

  computeStage(viewW, viewH, screenProfile) {
    if (screenProfile.isPortrait) {
      // 宽 <= 高 时严格保持横屏画卷比例（居中不黑屏、不旋转90°）
      const padX = Math.max(10, viewW * 0.025);
      const w = Math.max(260, viewW - padX * 2);
      const h = Math.min(viewH * 0.68, w / 1.48);
      const x = (viewW - w) * 0.5;
      const y = (viewH - h) * 0.44;
      this.stage = { x, y, w, h, horizonY: y + h * 0.78 };
    } else {
      // 横屏（中控全景屏、副驾单屏、后排屏）100% 铺满整个内容区
      this.stage = {
        x: 0,
        y: 0,
        w: viewW,
        h: viewH,
        horizonY: viewH * 0.79,
      };
    }
    return this.stage;
  }

  remapEntities(prevStage, nextStage) {
    if (!prevStage || prevStage.w <= 0 || prevStage.h <= 0) return;
    const mapX = (x) => nextStage.x + ((x - prevStage.x) / prevStage.w) * nextStage.w;
    const mapY = (y) => nextStage.y + ((y - prevStage.y) / prevStage.h) * nextStage.h;

    for (const s of this.sparks) {
      s.x = mapX(s.x);
      s.y = mapY(s.y);
      s.px = s.x;
      s.py = s.y;
    }
    for (const r of this.rockets) {
      r.x = mapX(r.x);
      r.y = mapY(r.y);
      r.tx = mapX(r.tx);
      r.ty = mapY(r.ty);
    }
    for (const l of this.lanterns) {
      l.x = mapX(l.x);
      l.y = mapY(l.y);
    }
    for (const rp of this.ripples) {
      rp.x = mapX(rp.x);
      rp.y = mapY(rp.y);
    }
  }

  _getGlowSprite(color, isLight = false) {
    const key = `${color}_${isLight ? 'L' : 'D'}`;
    if (this.glowCache.has(key)) return this.glowCache.get(key);
    const size = 44;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const half = size / 2;
    const grad = g.createRadialGradient(half, half, 1, half, half, half);
    if (isLight) {
      grad.addColorStop(0, color);
      grad.addColorStop(0.42, this._withAlpha(color, 0.65));
      grad.addColorStop(0.78, this._withAlpha(color, 0.18));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.24, color);
      grad.addColorStop(0.6, this._withAlpha(color, 0.34));
      grad.addColorStop(1, 'rgba(0,0,0,0)');
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    this.glowCache.set(key, c);
    return c;
  }

  _withAlpha(hex, alpha) {
    if (hex && hex.startsWith('#') && hex.length === 7) {
      const r = parseInt(hex.slice(1, 3), 16);
      const g = parseInt(hex.slice(3, 5), 16);
      const b = parseInt(hex.slice(5, 7), 16);
      return `rgba(${r},${g},${b},${alpha})`;
    }
    return hex || `rgba(255,209,102,${alpha})`;
  }

  _pushSpark(spark, maxParticles) {
    if (this.sparks.length >= maxParticles) {
      this.sparks.shift();
    }
    this.sparks.push(spark);
  }

  /**
   * 核心非遗打铁花：指尖划动泼洒千度铁水星雨
   */
  spawnIronSpray(x, y, vx, vy, { densityScale = 1, maxParticles = 1000, palette }) {
    const speed = Math.hypot(vx, vy);
    const baseAngle = speed > 40 ? Math.atan2(vy, vx) : -Math.PI * 0.5;
    const count = Math.round((12 + Math.min(20, speed / 95)) * densityScale);

    // 指尖流金拖痕
    this.trails.push({ x, y, life: 0.34, maxLife: 0.34, r: 10 + Math.min(12, speed / 150) });
    if (this.trails.length > 48) this.trails.shift();

    for (let i = 0; i < count; i++) {
      // 主扇形沿指尖甩动方向喷射，附加向上的热气抛物弧
      const spread = (Math.random() - 0.5) * 1.65;
      const angle = baseAngle + spread;
      const impulse = (140 + Math.random() * 440 + Math.min(340, speed * 0.32)) * (0.75 + Math.random() * 0.45);
      const life = 0.72 + Math.random() * 1.15;

      this._pushSpark(
        {
          kind: 'iron',
          x: x + (Math.random() - 0.5) * 10,
          y: y + (Math.random() - 0.5) * 10,
          px: x,
          py: y,
          vx: Math.cos(angle) * impulse,
          vy: Math.sin(angle) * impulse - (70 + Math.random() * 140),
          gravity: 340 + Math.random() * 190,
          drag: 0.985,
          life,
          maxLife: life,
          size: 2.0 + Math.random() * 3.1,
          colorHot: palette.goldHot,
          colorMid: palette.goldPrimary,
          colorCool: palette.goldOrange,
          colorEnd: palette.goldDeep,
          canFork: Math.random() < 0.24, // 24% 铁花在半空二次劈啪分叉！
          forked: false,
          flickerPhase: Math.random() * 12,
        },
        maxParticles
      );
    }
  }

  /**
   * 宏大打铁花喷泉（从底部左右/定点冲天击打，开场与齐放盛典专属！）
   */
  spawnIronFountain(originX, originY, { densityScale = 1, maxParticles = 1000, palette, angleBias = -Math.PI * 0.5 }) {
    const count = Math.round(78 * densityScale);
    for (let i = 0; i < count; i++) {
      const spread = (Math.random() - 0.5) * 1.38;
      const ang = angleBias + spread;
      const spd = this.stage.h * (0.58 + Math.random() * 0.82);
      const life = 1.05 + Math.random() * 1.35;
      this._pushSpark(
        {
          kind: 'iron',
          x: originX + (Math.random() - 0.5) * 18,
          y: originY,
          px: originX,
          py: originY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          gravity: this.stage.h * 0.62 + Math.random() * 140,
          drag: 0.986,
          life,
          maxLife: life,
          size: 2.2 + Math.random() * 3.3,
          colorHot: palette.goldHot,
          colorMid: palette.goldPrimary,
          colorCool: palette.goldOrange,
          colorEnd: palette.goldDeep,
          canFork: Math.random() < 0.3,
          forked: false,
          flickerPhase: Math.random() * 12,
        },
        maxParticles
      );
    }
  }

  /**
   * 发射一枚国风礼花弹飞向目标点 (tx, ty)
   */
  launchFirework(tx, ty, { forceText = false, word = null, palette, onLaunch }) {
    const startX = tx + (Math.random() - 0.5) * this.stage.w * 0.14;
    const clampedStartX = Math.max(this.stage.x + 40, Math.min(this.stage.x + this.stage.w - 40, startX));
    const startY = this.stage.horizonY + 8;
    const clampedTy = Math.max(this.stage.y + this.stage.h * 0.14, Math.min(this.stage.horizonY - this.stage.h * 0.18, ty));

    const styles = ['willow', 'peony', 'doubleRing', 'crossette', 'heart', 'text'];
    const style = forceText ? 'text' : styles[this.styleCursor++ % styles.length];
    const chosenWord = word || TEXT_FIREWORK_WORDS[this.wordCursor++ % TEXT_FIREWORK_WORDS.length];
    const colors = palette.fireworkPalettes[Math.floor(Math.random() * palette.fireworkPalettes.length)];

    const duration = 0.44 + Math.random() * 0.2;
    this.rockets.push({
      x: clampedStartX,
      y: startY,
      sx: clampedStartX,
      sy: startY,
      tx,
      ty: clampedTy,
      elapsed: 0,
      duration,
      style,
      word: chosenWord,
      colors,
    });

    if (onLaunch) {
      const pan = ((tx - (this.stage.x + this.stage.w * 0.5)) / (this.stage.w * 0.5)) * 0.85;
      onLaunch(pan);
    }
  }

  _detonateRocket(rocket, { densityScale = 1, maxParticles = 1000, onBurst }) {
    const { tx: x, ty: y, style, word, colors } = rocket;
    const scaleH = Math.max(360, this.stage.h);

    if (style === 'text') {
      const pts = sampleWordPoints(word);
      const spreadX = Math.min(this.stage.w * 0.26, scaleH * 0.34);
      const spreadY = scaleH * 0.17;
      for (const pt of pts) {
        const life = 1.65 + Math.random() * 0.45;
        this._pushSpark(
          {
            kind: 'text',
            x,
            y,
            px: x,
            py: y,
            vx: pt.nx * spreadX * 2.15 + (Math.random() - 0.5) * 14,
            vy: pt.ny * spreadY * 2.15 + (Math.random() - 0.5) * 14,
            gravity: 34,
            drag: 0.92, // 迅速刹停定格成清晰发光汉字，再缓缓飘落！
            life,
            maxLife: life,
            size: 3.1 + Math.random() * 1.4,
            colorHot: colors[0],
            colorMid: colors[1],
            colorCool: colors[2],
            colorEnd: colors[2],
            canFork: false,
            forked: true,
            flickerPhase: Math.random() * 12,
          },
          maxParticles
        );
      }
      // 外围加一圈柔和礼花光星陪衬
      const haloCount = Math.round(28 * densityScale);
      for (let i = 0; i < haloCount; i++) {
        const ang = (Math.PI * 2 * i) / haloCount + Math.random() * 0.12;
        const spd = scaleH * (0.35 + Math.random() * 0.18);
        const life = 0.95 + Math.random() * 0.45;
        this._pushSpark(
          {
            kind: 'firework',
            x,
            y,
            px: x,
            py: y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            gravity: 135,
            drag: 0.96,
            life,
            maxLife: life,
            size: 2.2,
            colorHot: colors[0],
            colorMid: colors[1],
            colorCool: colors[2],
            colorEnd: colors[2],
            canFork: false,
            forked: true,
            flickerPhase: Math.random() * 10,
          },
          maxParticles
        );
      }
    } else if (style === 'heart') {
      const count = Math.round(88 * densityScale);
      const heartScale = scaleH * 0.022;
      for (let i = 0; i < count; i++) {
        const t = (Math.PI * 2 * i) / count;
        const hx = 16 * Math.pow(Math.sin(t), 3);
        const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        const life = 1.25 + Math.random() * 0.45;
        this._pushSpark(
          {
            kind: 'firework',
            x,
            y,
            px: x,
            py: y,
            vx: hx * heartScale * (1.1 + Math.random() * 0.14),
            vy: hy * heartScale * (1.1 + Math.random() * 0.14),
            gravity: 78,
            drag: 0.945,
            life,
            maxLife: life,
            size: 2.8 + Math.random() * 1.4,
            colorHot: colors[0],
            colorMid: colors[1],
            colorCool: colors[2],
            colorEnd: colors[2],
            canFork: false,
            forked: true,
            flickerPhase: Math.random() * 12,
          },
          maxParticles
        );
      }
    } else if (style === 'doubleRing') {
      const rings = [
        { count: Math.round(52 * densityScale), speed: scaleH * 0.38, col: colors[1] },
        { count: Math.round(34 * densityScale), speed: scaleH * 0.22, col: colors[2] },
      ];
      for (const ring of rings) {
        for (let i = 0; i < ring.count; i++) {
          const ang = (Math.PI * 2 * i) / ring.count + (Math.random() - 0.5) * 0.05;
          const spd = ring.speed * (0.94 + Math.random() * 0.12);
          const life = 1.15 + Math.random() * 0.45;
          this._pushSpark(
            {
              kind: 'firework',
              x,
              y,
              px: x,
              py: y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              gravity: 110,
              drag: 0.96,
              life,
              maxLife: life,
              size: 2.8 + Math.random() * 1.4,
              colorHot: colors[0],
              colorMid: ring.col,
              colorCool: colors[2],
              colorEnd: colors[2],
              canFork: false,
              forked: true,
              flickerPhase: Math.random() * 12,
            },
            maxParticles
          );
        }
      }
    } else {
      // willow（垂柳金丝）/ peony（鎏金牡丹）/ crossette（二次炸星）
      const isWillow = style === 'willow';
      const isCrossette = style === 'crossette';
      const count = Math.round((isWillow ? 96 : isCrossette ? 64 : 84) * densityScale);
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = scaleH * (isWillow ? 0.18 + Math.random() * 0.38 : 0.16 + Math.random() * 0.42);
        const life = isWillow ? 1.5 + Math.random() * 0.85 : 1.05 + Math.random() * 0.55;
        this._pushSpark(
          {
            kind: isWillow ? 'iron' : 'firework',
            x,
            y,
            px: x,
            py: y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            gravity: isWillow ? 210 : 125,
            drag: isWillow ? 0.974 : 0.962,
            life,
            maxLife: life,
            size: isWillow ? 2.4 + Math.random() * 2.0 : 2.6 + Math.random() * 1.8,
            colorHot: colors[0],
            colorMid: colors[1],
            colorCool: colors[2],
            colorEnd: colors[2],
            canFork: isCrossette && Math.random() < 0.35,
            forked: false,
            flickerPhase: Math.random() * 12,
          },
          maxParticles
        );
      }
    }

    if (onBurst) {
      const pan = ((x - (this.stage.x + this.stage.w * 0.5)) / (this.stage.w * 0.5)) * 0.85;
      onBurst(pan, style === 'text' || style === 'willow');
    }
  }

  /**
   * 放飞一盏祈福孔明灯
   */
  spawnLantern(x, y, text, { maxLanterns = 18 } = {}) {
    if (this.lanterns.length >= maxLanterns) {
      this.lanterns.shift();
    }
    const scale = 0.72 + Math.random() * 0.46;
    const clampedX = Math.max(this.stage.x + 52, Math.min(this.stage.x + this.stage.w - 52, x));
    const startY = Math.min(this.stage.horizonY - 12, Math.max(this.stage.y + this.stage.h * 0.3, y));

    this.lanterns.push({
      x: clampedX,
      y: startY,
      vx: (Math.random() - 0.5) * 18,
      vy: -(28 + Math.random() * 24) * (0.85 + scale * 0.2),
      scale,
      swayPhase: Math.random() * Math.PI * 2,
      swayAmp: 12 + Math.random() * 16,
      text: text || '岁岁平安',
      glowBoost: 1.0,
      age: 0,
    });
  }

  /**
   * 点击空中孔明灯触发点亮与星尘飞散
   */
  tryTapLantern(x, y, palette, maxParticles) {
    for (let i = this.lanterns.length - 1; i >= 0; i--) {
      const l = this.lanterns[i];
      const hitW = 36 * l.scale;
      const hitH = 44 * l.scale;
      if (Math.abs(x - l.x) <= hitW && Math.abs(y - l.y) <= hitH) {
        l.glowBoost = 2.0;
        l.vy = Math.min(l.vy - 18, -58);
        for (let k = 0; k < 22; k++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 45 + Math.random() * 130;
          const life = 0.65 + Math.random() * 0.55;
          this._pushSpark(
            {
              kind: 'firework',
              x: l.x,
              y: l.y,
              px: l.x,
              py: l.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 35,
              gravity: 40,
              drag: 0.96,
              life,
              maxLife: life,
              size: 2.2 + Math.random() * 1.8,
              colorHot: palette.goldHot,
              colorMid: palette.goldPrimary,
              colorCool: palette.goldOrange,
              colorEnd: palette.goldDeep,
              canFork: false,
              forked: true,
              flickerPhase: Math.random() * 10,
            },
            maxParticles
          );
        }
        return l;
      }
    }
    return null;
  }

  /**
   * 触发「火树银花 · 盛典齐放」（开场 & 一键高潮大秀，拍视频最出片！）
   */
  triggerGrandShow({ densityScale, maxParticles, palette, blessing, onIron, onLaunch }) {
    const s = this.stage;
    // 第一波：左右对称千度铁花冲天泼洒
    this.spawnIronFountain(s.x + s.w * 0.24, s.horizonY - 4, {
      densityScale,
      maxParticles,
      palette,
      angleBias: -Math.PI * 0.44,
    });
    this.spawnIronFountain(s.x + s.w * 0.76, s.horizonY - 4, {
      densityScale,
      maxParticles,
      palette,
      angleBias: -Math.PI * 0.56,
    });
    if (onIron) onIron(0.95, 0);

    // 后续节奏化礼花齐放（使用内部计时队列，切后台可自动暂停不乱爆）
    this.grandShowTimers.push(
      {
        delay: 0.35,
        fn: () =>
          this.launchFirework(s.x + s.w * 0.5, s.y + s.h * 0.28, {
            forceText: true,
            word: '2027',
            palette,
            onLaunch,
          }),
      },
      {
        delay: 0.75,
        fn: () => {
          this.launchFirework(s.x + s.w * 0.22, s.y + s.h * 0.26, { palette, onLaunch });
          this.launchFirework(s.x + s.w * 0.78, s.y + s.h * 0.26, { palette, onLaunch });
        },
      },
      {
        delay: 1.2,
        fn: () => {
          this.spawnIronFountain(s.x + s.w * 0.5, s.horizonY - 4, {
            densityScale: densityScale * 1.1,
            maxParticles,
            palette,
            angleBias: -Math.PI * 0.5,
          });
          if (onIron) onIron(1.0, 0);
          this.spawnLantern(s.x + s.w * 0.34, s.horizonY - 16, blessing);
          this.spawnLantern(s.x + s.w * 0.66, s.horizonY - 16, blessing);
        },
      }
    );
  }

  clearStage() {
    this.sparks.length = 0;
    this.rockets.length = 0;
    this.lanterns.length = 0;
    this.ripples.length = 0;
    this.trails.length = 0;
    this.grandShowTimers.length = 0;
  }

  update(dt, options) {
    const { sceneMode, autoShow, densityScale, maxParticles, colorMode, blessing, onIron, onLaunch, onBurst } =
      options;
    const palette = COLOR_PALETTES[colorMode] || COLOR_PALETTES.dark;
    this.time += dt;

    // 1. 盛典编排队列
    for (let i = this.grandShowTimers.length - 1; i >= 0; i--) {
      this.grandShowTimers[i].delay -= dt;
      if (this.grandShowTimers[i].delay <= 0) {
        const task = this.grandShowTimers.splice(i, 1)[0];
        task.fn();
      }
    }

    // 2. 自动氛围节奏（车内停靠时即使不伸手也有呼吸流动感）
    if (autoShow) {
      this.autoTimer -= dt;
      if (this.autoTimer <= 0) {
        const s = this.stage;
        if (sceneMode === 'iron') {
          const side = Math.random() < 0.5 ? 0.25 + Math.random() * 0.18 : 0.57 + Math.random() * 0.18;
          this.spawnIronFountain(s.x + s.w * side, s.horizonY - 4, {
            densityScale: densityScale * 0.78,
            maxParticles,
            palette,
            angleBias: -Math.PI * (0.43 + Math.random() * 0.14),
          });
          if (onIron) onIron(0.65, (side - 0.5) * 1.4);
          if (Math.random() < 0.45) {
            this.launchFirework(s.x + s.w * (0.18 + Math.random() * 0.64), s.y + s.h * (0.2 + Math.random() * 0.24), {
              palette,
              onLaunch,
            });
          }
          this.autoTimer = 2.8 + Math.random() * 1.9;
        } else if (sceneMode === 'fireworks') {
          const tx = s.x + s.w * (0.15 + Math.random() * 0.7);
          const ty = s.y + s.h * (0.18 + Math.random() * 0.28);
          this.launchFirework(tx, ty, {
            forceText: Math.random() < 0.34,
            palette,
            onLaunch,
          });
          this.autoTimer = 1.45 + Math.random() * 1.2;
        } else if (sceneMode === 'lanterns') {
          this.spawnLantern(s.x + s.w * (0.1 + Math.random() * 0.8), s.horizonY - 12, blessing);
          if (this.lanterns.length < 6) {
            this.spawnLantern(s.x + s.w * (0.12 + Math.random() * 0.76), s.horizonY - 12, blessing);
          }
          this.autoTimer = 1.9 + Math.random() * 1.4;
        } else {
          // 倒计时模式：舒缓高雅的左右侧礼花与孔明灯，不挡中央鎏金数字
          const sideX = Math.random() < 0.5 ? 0.16 + Math.random() * 0.14 : 0.7 + Math.random() * 0.14;
          if (Math.random() < 0.6) {
            this.launchFirework(s.x + s.w * sideX, s.y + s.h * (0.22 + Math.random() * 0.24), {
              palette,
              onLaunch,
            });
          } else {
            this.spawnIronFountain(s.x + s.w * sideX, s.horizonY - 4, {
              densityScale: densityScale * 0.65,
              maxParticles,
              palette,
            });
          }
          this.autoTimer = 2.8 + Math.random() * 1.8;
        }
      }
    }

    // 3. 更新升空礼花弹
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.elapsed += dt;
      const t = Math.min(1, r.elapsed / r.duration);
      const ease = 1 - Math.pow(1 - t, 2.2);
      const prevX = r.x;
      const prevY = r.y;
      r.x = r.sx + (r.tx - r.sx) * ease;
      r.y = r.sy + (r.ty - r.sy) * ease;

      // 尾焰星尘
      if (Math.random() < 0.7) {
        this._pushSpark(
          {
            kind: 'trail',
            x: prevX,
            y: prevY,
            px: prevX,
            py: prevY,
            vx: (Math.random() - 0.5) * 32,
            vy: 30 + Math.random() * 45,
            gravity: 60,
            drag: 0.94,
            life: 0.26,
            maxLife: 0.26,
            size: 2.0,
            colorHot: r.colors[0],
            colorMid: r.colors[1],
            colorCool: r.colors[2],
            colorEnd: r.colors[2],
            canFork: false,
            forked: true,
            flickerPhase: 0,
          },
          maxParticles
        );
      }

      if (t >= 1) {
        this._detonateRocket(r, { densityScale, maxParticles, onBurst });
        this.rockets.splice(i, 1);
      }
    }

    // 4. 更新火花粒子物理、二次分叉劈啪与落水涟漪
    const horizonY = this.stage.horizonY;
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const p = this.sparks[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.sparks.splice(i, 1);
        continue;
      }
      p.px = p.x;
      p.py = p.y;
      const dragPow = Math.pow(p.drag, dt * 60);
      p.vx *= dragPow;
      p.vy = p.vy * dragPow + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // 非遗打铁花 / 二次炸星：在生命后段劈啪分裂 3 颗细小金星
      const lifeRatio = p.life / p.maxLife;
      if (p.canFork && !p.forked && lifeRatio < 0.48 && p.y < horizonY - 20) {
        p.forked = true;
        for (let k = 0; k < 3; k++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 65 + Math.random() * 145;
          const subLife = 0.24 + Math.random() * 0.26;
          this._pushSpark(
            {
              kind: 'fork',
              x: p.x,
              y: p.y,
              px: p.x,
              py: p.y,
              vx: p.vx * 0.35 + Math.cos(ang) * spd,
              vy: p.vy * 0.35 + Math.sin(ang) * spd,
              gravity: 220,
              drag: 0.96,
              life: subLife,
              maxLife: subLife,
              size: 1.8,
              colorHot: p.colorHot,
              colorMid: p.colorMid,
              colorCool: p.colorCool,
              colorEnd: p.colorEnd,
              canFork: false,
              forked: true,
              flickerPhase: Math.random() * 10,
            },
            maxParticles
          );
        }
      }

      // 铁花坠入湖面：激起金色椭圆水波涟漪！
      if (p.kind === 'iron' && p.vy > 0 && p.y >= horizonY) {
        if (this.ripples.length < 36 && Math.random() < 0.38) {
          this.ripples.push({
            x: p.x,
            y: horizonY + 4 + Math.random() * (this.stage.y + this.stage.h - horizonY) * 0.45,
            r: 4,
            maxR: 26 + Math.random() * 28,
            life: 0.65,
            maxLife: 0.65,
            color: p.colorMid,
          });
        }
        this.sparks.splice(i, 1);
      }
    }

    // 5. 更新孔明灯
    for (let i = this.lanterns.length - 1; i >= 0; i--) {
      const l = this.lanterns[i];
      l.age += dt;
      l.glowBoost = Math.max(1.0, l.glowBoost - dt * 1.4);
      const wind = Math.sin(this.time * 0.8 + l.swayPhase) * l.swayAmp;
      l.x += (l.vx + wind) * dt;
      l.y += l.vy * dt;
      if (l.y < this.stage.y - 90) {
        this.lanterns.splice(i, 1);
      }
    }

    // 6. 更新水波涟漪与指尖残影
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const rp = this.ripples[i];
      rp.life -= dt;
      if (rp.life <= 0) this.ripples.splice(i, 1);
    }
    for (let i = this.trails.length - 1; i >= 0; i--) {
      const tr = this.trails[i];
      tr.life -= dt;
      if (tr.life <= 0) this.trails.splice(i, 1);
    }
  }

  render(ctx, viewW, viewH, options) {
    const { colorMode, sceneMode, countdownTarget, screenProfile, gamepadCursor } = options;
    const palette = COLOR_PALETTES[colorMode] || COLOR_PALETTES.dark;
    const isLight = palette.isLight;
    const s = this.stage;

    // 1. 铺满底层背景（确保全屏及窄窗四角不露底）
    ctx.fillStyle = palette.bgTop;
    ctx.fillRect(0, 0, viewW, viewH);

    ctx.save();
    // 窄窗模式优雅裁切在横版画卷框内，横屏模式铺满全屏
    ctx.beginPath();
    ctx.rect(s.x, s.y, s.w, s.h);
    ctx.clip();

    // 2. 天空渐变幕布
    const skyGrad = ctx.createLinearGradient(0, s.y, 0, s.horizonY);
    skyGrad.addColorStop(0, palette.bgTop);
    skyGrad.addColorStop(0.65, palette.bgMid);
    skyGrad.addColorStop(1, palette.bgHorizon);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(s.x, s.y, s.w, s.horizonY - s.y);

    // 3. 星空与明月/赤日
    this._drawSkyDecor(ctx, s, palette, screenProfile);

    // 4. 远山剪影、古建飞檐与左右摇曳宫灯
    this._drawMountainsAndArchitecture(ctx, s, palette, screenProfile);

    // 5. 湖面底色与实时流光倒影
    this._drawLakeAndReflections(ctx, s, palette);

    // 6. 新年倒计时居中鎏金视觉（仅倒计时模式）
    if (sceneMode === 'countdown') {
      this._drawCountdownCenterpiece(ctx, s, palette, countdownTarget);
    }

    // 7. 祈福孔明灯（空中层）
    this._drawLanterns(ctx, palette);

    // 8. 升空礼花弹 + 打铁花/烟花粒子主光层
    this._drawRocketsAndSparks(ctx, palette);

    // 9. 落水金色涟漪 & 指尖划痕鎏金残影
    this._drawRipplesAndTrails(ctx, palette);

    // 10. 蓝牙手柄星光光标（仅连接手柄时显示）
    if (gamepadCursor && gamepadCursor.active) {
      this._drawGamepadReticle(
        ctx,
        s.x + gamepadCursor.x * s.w,
        s.y + gamepadCursor.y * s.h,
        palette
      );
    }

    // 窄窗模式添加精致鎏金细画框
    if (screenProfile.isPortrait) {
      ctx.strokeStyle = this._withAlpha(palette.goldPrimary, isLight ? 0.5 : 0.35);
      ctx.lineWidth = 2;
      ctx.strokeRect(s.x + 1, s.y + 1, s.w - 2, s.h - 2);
    }

    ctx.restore();
  }

  _drawSkyDecor(ctx, s, palette, screenProfile) {
    const isLight = palette.isLight;
    // 闪烁微星（深色模式主繁星，浅色模式为若隐若现金箔微尘）
    ctx.save();
    for (const st of this.stars) {
      const tw = 0.35 + 0.65 * Math.sin(this.time * st.speed + st.phase);
      ctx.fillStyle = this._withAlpha(palette.starColor, tw * (isLight ? 0.25 : 0.72));
      ctx.beginPath();
      ctx.arc(s.x + st.nx * s.w, s.y + st.ny * (s.horizonY - s.y), st.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // 远空明月/暖日（偏左上黄金分割位，全景屏更舒展）
    const mx = s.x + s.w * (screenProfile.isPanoramic ? 0.16 : 0.18);
    const my = s.y + (s.horizonY - s.y) * 0.24;
    const mr = Math.max(16, Math.min(34, s.h * 0.048));
    const mg = ctx.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 4.5);
    mg.addColorStop(0, palette.moonGlow);
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, mr * 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = this._withAlpha(palette.moonCore, isLight ? 0.45 : 0.9);
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _drawMountainsAndArchitecture(ctx, s, palette, screenProfile) {
    const hy = s.horizonY;
    ctx.save();

    // 远山层峦
    ctx.fillStyle = palette.mountainFar;
    ctx.beginPath();
    ctx.moveTo(s.x, hy);
    const steps = 14;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = s.x + t * s.w;
      const ridge =
        Math.sin(t * Math.PI * 3.2 + 0.6) * s.h * 0.055 +
        Math.cos(t * Math.PI * 6.5) * s.h * 0.026 +
        s.h * 0.085;
      ctx.lineTo(px, hy - ridge);
    }
    ctx.lineTo(s.x + s.w, hy);
    ctx.closePath();
    ctx.fill();

    // 近岸黛山
    ctx.fillStyle = palette.mountainNear;
    ctx.beginPath();
    ctx.moveTo(s.x, hy);
    for (let i = 0; i <= 18; i++) {
      const t = i / 18;
      const px = s.x + t * s.w;
      const ridge =
        Math.sin(t * Math.PI * 4.4 + 2.1) * s.h * 0.032 +
        Math.cos(t * Math.PI * 9.0) * s.h * 0.014 +
        s.h * 0.042;
      ctx.lineTo(px, hy - ridge);
    }
    ctx.lineTo(s.x + s.w, hy);
    ctx.closePath();
    ctx.fill();

    // 古建飞檐剪影（右侧或全景左右呼应）
    const drawPavilion = (cx, scale) => {
      const pw = 56 * scale;
      const ph = 28 * scale;
      ctx.fillStyle = palette.roofSilhouette;
      // 底座柱廊
      ctx.fillRect(cx - pw * 0.36, hy - ph * 0.85, pw * 0.72, ph * 0.85);
      // 下檐飞翘
      ctx.beginPath();
      ctx.moveTo(cx - pw * 0.65, hy - ph * 0.72);
      ctx.quadraticCurveTo(cx, hy - ph * 1.12, cx + pw * 0.65, hy - ph * 0.72);
      ctx.lineTo(cx + pw * 0.45, hy - ph * 1.12);
      ctx.lineTo(cx - pw * 0.45, hy - ph * 1.12);
      ctx.closePath();
      ctx.fill();
      // 顶檐宝顶
      ctx.beginPath();
      ctx.moveTo(cx - pw * 0.46, hy - ph * 1.18);
      ctx.quadraticCurveTo(cx, hy - ph * 1.75, cx + pw * 0.46, hy - ph * 1.18);
      ctx.closePath();
      ctx.fill();
      // 亭内暖灯微光
      ctx.fillStyle = this._withAlpha(palette.lanternGlow, 0.72);
      ctx.fillRect(cx - pw * 0.06, hy - ph * 0.56, pw * 0.12, ph * 0.24);
    };

    const pavScale = Math.max(0.75, Math.min(1.25, s.h / 660));
    drawPavilion(s.x + s.w * 0.86, pavScale);
    if (screenProfile.isPanoramic) {
      drawPavilion(s.x + s.w * 0.12, pavScale * 0.88);
    }

    // 角落轻摇的迎春宫灯剪影（点缀非遗年味，不抢视野）
    const sway = Math.sin(this.time * 1.4) * 0.07;
    const drawCornerLantern = (ax, ay, sz) => {
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(sway);
      // 挂绳
      ctx.strokeStyle = this._withAlpha(palette.goldPrimary, 0.55);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, sz * 0.8);
      ctx.stroke();

      // 暖光晕
      const gl = this._getGlowSprite(palette.lanternGlow, palette.isLight);
      ctx.drawImage(gl, -sz * 2.1, sz * 0.8 - sz * 1.4, sz * 4.2, sz * 4.2);

      // 灯笼椭圆主体
      const lg = ctx.createLinearGradient(0, sz * 0.7, 0, sz * 2.2);
      lg.addColorStop(0, palette.lanternBodyTop);
      lg.addColorStop(1, palette.lanternBodyBottom);
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.ellipse(0, sz * 1.45, sz * 0.68, sz * 0.82, 0, 0, Math.PI * 2);
      ctx.fill();

      // 金色上下盖与流苏
      ctx.fillStyle = palette.goldPrimary;
      ctx.fillRect(-sz * 0.28, sz * 0.6, sz * 0.56, sz * 0.14);
      ctx.fillRect(-sz * 0.24, sz * 2.22, sz * 0.48, sz * 0.12);
      ctx.strokeStyle = palette.goldPrimary;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, sz * 2.34);
      ctx.lineTo(0, sz * 3.05);
      ctx.stroke();
      ctx.restore();
    };

    const lSize = Math.max(12, Math.min(18, s.h * 0.026));
    const lanternAnchorY = s.y + (screenProfile.isPortrait ? 8 : 66);
    drawCornerLantern(s.x + s.w * 0.032, lanternAnchorY, lSize);
    drawCornerLantern(s.x + s.w * 0.968, lanternAnchorY, lSize);

    ctx.restore();
  }

  _drawLakeAndReflections(ctx, s, palette) {
    const hy = s.horizonY;
    const waterH = s.y + s.h - hy;
    const isLight = palette.isLight;

    ctx.save();
    // 1. 镜面湖水渐变
    const wg = ctx.createLinearGradient(0, hy, 0, s.y + s.h);
    wg.addColorStop(0, palette.waterTop);
    wg.addColorStop(1, palette.waterBottom);
    ctx.fillStyle = wg;
    ctx.fillRect(s.x, hy, s.w, waterH);

    // 水岸微光分隔线
    ctx.strokeStyle = this._withAlpha(palette.goldPrimary, isLight ? 0.3 : 0.22);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(s.x, hy);
    ctx.lineTo(s.x + s.w, hy);
    ctx.stroke();

    // 2. 实时水波流光倒影（映射亮火花、礼花弹与孔明灯到湖面，带水平正弦波纹荡漾）
    ctx.beginPath();
    ctx.rect(s.x, hy, s.w, waterH);
    ctx.clip();
    ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';

    // 映射孔明灯暖光倒影
    for (const l of this.lanterns) {
      const dist = hy - l.y;
      if (dist <= 0 || dist > s.h * 0.72) continue;
      const ry = hy + dist * 0.32;
      if (ry > s.y + s.h + 20) continue;
      const shimmer = Math.sin(this.time * 4.5 + l.x * 0.05) * 6;
      const alpha = Math.max(0.05, (1 - dist / (s.h * 0.75)) * (isLight ? 0.24 : 0.32));
      ctx.fillStyle = this._withAlpha(palette.lanternGlow, alpha);
      ctx.beginPath();
      ctx.ellipse(l.x + shimmer, ry, 26 * l.scale, 5 * l.scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 抽样映射火花倒影（步长 2，既绚丽又极致省 GPU！）
    for (let i = 0; i < this.sparks.length; i += 2) {
      const p = this.sparks[i];
      const dist = hy - p.y;
      if (dist <= 0 || dist > s.h * 0.78) continue;
      const ry = hy + dist * 0.28;
      if (ry > s.y + s.h) continue;
      const t = Math.max(0, p.life / p.maxLife);
      const shimmer = Math.sin(this.time * 7 + ry * 0.16) * (3 + dist * 0.015);
      const col = t > 0.65 ? p.colorHot : t > 0.3 ? p.colorMid : p.colorCool;
      ctx.fillStyle = this._withAlpha(col, t * (isLight ? 0.24 : 0.34));
      const w = p.size * (3.2 + (1 - t) * 2.5);
      ctx.fillRect(p.x + shimmer - w * 0.5, ry, w, Math.max(1.5, p.size * 0.75));
    }

    ctx.restore();
  }

  _drawCountdownCenterpiece(ctx, s, palette, countdownTarget) {
    const info = getCountdownInfo(countdownTarget);
    const cx = s.x + s.w * 0.5;
    const cy = s.y + (s.horizonY - s.y) * 0.48;
    const digitsSize = Math.max(36, Math.min(86, s.h * 0.135, s.w * 0.092));
    const titleSize = Math.max(16, Math.min(28, digitsSize * 0.34));

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // 柔和背光板提升后排与浅色模式下清晰度
    const plateW = Math.min(s.w * 0.76, digitsSize * (info.digits.length * 0.68 + 1.4));
    const plateH = digitsSize * 2.25;
    const rg = ctx.createRadialGradient(cx, cy, 10, cx, cy, plateW * 0.55);
    rg.addColorStop(0, palette.isLight ? 'rgba(255, 250, 240, 0.74)' : 'rgba(6, 9, 20, 0.58)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, plateW * 0.55, plateH * 0.65, 0, 0, Math.PI * 2);
    ctx.fill();

    // 英文副标
    ctx.font = `700 ${Math.max(11, Math.round(titleSize * 0.56))}px -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.fillStyle = this._withAlpha(palette.countdownTitle, 0.75);
    ctx.fillText(info.subtitle, cx, cy - digitsSize * 0.88);

    // 中文主标题
    ctx.font = `800 ${Math.round(titleSize)}px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = palette.hudStroke;
    ctx.strokeText(info.title, cx, cy - digitsSize * 0.56);
    ctx.fillStyle = palette.countdownTitle;
    ctx.fillText(info.title, cx, cy - digitsSize * 0.56);

    // 超大鎏金数字（后排 1.5 米清晰可读！）
    ctx.font = `900 ${Math.round(digitsSize)}px -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif`;
    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = palette.hudStroke;
    ctx.strokeText(info.digits, cx, cy + digitsSize * 0.16);
    ctx.fillStyle = palette.countdownDigits;
    ctx.fillText(info.digits, cx, cy + digitsSize * 0.16);

    ctx.restore();
  }

  _drawLanterns(ctx, palette) {
    const isLight = palette.isLight;
    for (const l of this.lanterns) {
      const fadeIn = Math.min(1, l.age / 0.45);
      const sway = Math.sin(this.time * 1.9 + l.swayPhase) * 0.08;
      const w = 44 * l.scale;
      const h = 56 * l.scale;

      ctx.save();
      ctx.globalAlpha = fadeIn;
      ctx.translate(l.x, l.y);
      ctx.rotate(sway);

      // 外围暖橙光晕
      ctx.save();
      ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';
      const glow = this._getGlowSprite(palette.lanternGlow, isLight);
      const gsz = h * (2.6 + (l.glowBoost - 1) * 1.4);
      ctx.globalAlpha = fadeIn * (isLight ? 0.35 : 0.62);
      ctx.drawImage(glow, -gsz / 2, -gsz / 2, gsz, gsz);
      ctx.restore();

      // 3D 渐变梯形穹顶灯身
      const bodyGrad = ctx.createLinearGradient(0, -h * 0.5, 0, h * 0.5);
      bodyGrad.addColorStop(0, palette.lanternBodyBottom);
      bodyGrad.addColorStop(0.42, palette.lanternBodyTop);
      bodyGrad.addColorStop(0.86, palette.goldPrimary);
      bodyGrad.addColorStop(1, palette.goldHot);

      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.moveTo(-w * 0.34, -h * 0.5);
      ctx.quadraticCurveTo(0, -h * 0.64, w * 0.34, -h * 0.5);
      ctx.quadraticCurveTo(w * 0.58, -h * 0.08, w * 0.3, h * 0.46);
      ctx.lineTo(-w * 0.3, h * 0.46);
      ctx.quadraticCurveTo(-w * 0.58, -h * 0.08, -w * 0.34, -h * 0.5);
      ctx.closePath();
      ctx.fill();

      // 细金框与底部炉火心
      ctx.strokeStyle = this._withAlpha(palette.goldPrimary, 0.72);
      ctx.lineWidth = 1.4;
      ctx.stroke();

      ctx.fillStyle = '#fffef2';
      ctx.beginPath();
      ctx.ellipse(0, h * 0.44, w * 0.16, h * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();

      // 竖排祝福词（大号清晰）
      const chars = Array.from(l.text).slice(0, 4);
      const fontSz = Math.max(10, Math.round(11.5 * l.scale));
      ctx.fillStyle = palette.lanternText;
      ctx.font = `800 ${fontSz}px -apple-system, BlinkMacSystemFont, "PingFang SC", "STKaiti", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const stepY = (h * 0.64) / Math.max(1, chars.length);
      const startY = -h * 0.28 + stepY * 0.4;
      chars.forEach((ch, idx) => {
        ctx.fillText(ch, 0, startY + idx * stepY);
      });

      ctx.restore();
    }
  }

  _drawRocketsAndSparks(ctx, palette) {
    const isLight = palette.isLight;
    ctx.save();
    ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';

    // 1. 升空礼花弹亮头
    for (const r of this.rockets) {
      const sp = this._getGlowSprite(r.colors[1], isLight);
      ctx.drawImage(sp, r.x - 16, r.y - 16, 32, 32);
    }

    // 2. 打铁花与烟花火星（热色温四段演变 + 速度拉丝拖尾）
    for (const p of this.sparks) {
      const t = Math.max(0, p.life / p.maxLife);
      let col;
      if (t > 0.84) col = p.colorHot;
      else if (t > 0.45) col = p.colorMid;
      else if (t > 0.18) col = p.colorCool;
      else col = p.colorEnd;

      const flicker = p.kind === 'text' ? 0.86 + 0.14 * Math.sin(this.time * 24 + p.flickerPhase) : 0.72 + 0.28 * Math.sin(this.time * 32 + p.flickerPhase);
      const alpha = Math.min(1, t * 1.25) * flicker;

      // 炽热拉丝弧线（非遗打铁花的灵魂！）
      const tailMul = p.kind === 'iron' ? 2.4 : p.kind === 'text' ? 0.75 : 1.5;
      const dx = (p.x - p.px) * tailMul;
      const dy = (p.y - p.py) * tailMul;
      if (Math.abs(dx) + Math.abs(dy) > 0.4) {
        ctx.strokeStyle = this._withAlpha(col, alpha * (isLight ? 0.86 : 0.92));
        ctx.lineWidth = Math.max(1.2, p.size * (0.42 + t * 0.55));
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - dx, p.y - dy);
        ctx.stroke();
      }

      // 发光核心点
      const sprite = this._getGlowSprite(col, isLight);
      const drawSz = p.size * (p.kind === 'text' ? 2.05 : 2.8) * (0.55 + t * 0.65);
      ctx.globalAlpha = alpha * (isLight ? 0.92 : 1);
      ctx.drawImage(sprite, p.x - drawSz * 0.5, p.y - drawSz * 0.5, drawSz, drawSz);
    }

    ctx.restore();
  }

  _drawRipplesAndTrails(ctx, palette) {
    const isLight = palette.isLight;
    ctx.save();
    ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';

    // 铁花落水金色涟漪
    for (const rp of this.ripples) {
      const progress = 1 - rp.life / rp.maxLife;
      const r = rp.r + (rp.maxR - rp.r) * progress;
      const alpha = (1 - progress) * (isLight ? 0.55 : 0.65);
      ctx.strokeStyle = this._withAlpha(rp.color, alpha);
      ctx.lineWidth = Math.max(1, 2.4 * (1 - progress));
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, r, r * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 指尖滑过残留流金微光
    for (const tr of this.trails) {
      const t = tr.life / tr.maxLife;
      const sp = this._getGlowSprite(palette.goldPrimary, isLight);
      const sz = tr.r * 3.4 * t;
      ctx.globalAlpha = t * (isLight ? 0.45 : 0.65);
      ctx.drawImage(sp, tr.x - sz * 0.5, tr.y - sz * 0.5, sz, sz);
    }

    ctx.restore();
  }

  _drawGamepadReticle(ctx, x, y, palette) {
    ctx.save();
    const r = 16 + Math.sin(this.time * 6) * 2.5;
    ctx.strokeStyle = palette.goldPrimary;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = palette.goldHot;
    ctx.beginPath();
    ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
