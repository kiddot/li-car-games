/**
 * 霓虹能量道具系统
 * 全景屏：中场上下双刷新位（发挥超宽屏空间优势）
 * 双联屏单屏：中场单刷新位（保持视野清爽不拥挤）
 */

import { POWERUP_TYPES } from './config.js';

const TYPE_KEYS = Object.keys(POWERUP_TYPES);

export class PowerupManager {
  constructor() {
    this.orbs = [];
    this.spawnTimer = 6.0;
    this.effects = {
      1: { shield: 0, giant: 0, freeze: 0, overdrive: 0 },
      2: { shield: 0, giant: 0, freeze: 0, overdrive: 0 },
    };
  }

  reset() {
    this.orbs = [];
    this.spawnTimer = 5.5;
    this.clearEffects();
  }

  clearEffects() {
    for (const side of [1, 2]) {
      this.effects[side].shield = 0;
      this.effects[side].giant = 0;
      this.effects[side].freeze = 0;
      this.effects[side].overdrive = 0;
    }
  }

  update(dt, enabled, court, isPanoramic, pucks, onActivate) {
    // 更新持续计时
    for (const side of [1, 2]) {
      const e = this.effects[side];
      if (e.shield > 0) e.shield = Math.max(0, e.shield - dt);
      if (e.giant > 0) e.giant = Math.max(0, e.giant - dt);
      if (e.freeze > 0) e.freeze = Math.max(0, e.freeze - dt);
      if (e.overdrive > 0) e.overdrive = Math.max(0, e.overdrive - dt);
    }

    if (!enabled) {
      this.orbs.length = 0;
      return;
    }

    // 更新现有道具球呼吸与生命周期
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const orb = this.orbs[i];
      orb.age += dt;
      orb.life -= dt;
      if (orb.life <= 0) {
        this.orbs.splice(i, 1);
      }
    }

    // 道具刷新逻辑
    const maxOrbs = isPanoramic ? 2 : 1;
    if (this.orbs.length < maxOrbs) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this._spawnOrb(court, isPanoramic, pucks.length);
        this.spawnTimer = isPanoramic ? 6.5 + Math.random() * 3.5 : 8.0 + Math.random() * 3.5;
      }
    }

    // 冰球触发拾取判定
    for (let oi = this.orbs.length - 1; oi >= 0; oi--) {
      const orb = this.orbs[oi];
      if (orb.age < 0.35) continue; // 刚出现 0.35s 渐入保护
      for (const puck of pucks) {
        const dx = puck.x - orb.x;
        const dy = puck.y - orb.y;
        const hitDist = puck.radius + orb.radius;
        if (dx * dx + dy * dy <= hitDist * hitDist) {
          const owner = puck.lastTouchedBy || (puck.vx >= 0 ? 1 : 2);
          this._applyPowerup(orb, owner, puck, onActivate);
          this.orbs.splice(oi, 1);
          break;
        }
      }
    }
  }

  _spawnOrb(court, isPanoramic, activePuckCount) {
    // 已有 3 球时不重复刷多球分裂
    const pool = activePuckCount >= 3 ? TYPE_KEYS.filter((k) => k !== 'multiball') : TYPE_KEYS;
    const typeKey = pool[Math.floor(Math.random() * pool.length)];
    const meta = POWERUP_TYPES[typeKey];

    const centerX = court.x + court.w * 0.5;
    const jitterX = (Math.random() - 0.5) * court.w * (isPanoramic ? 0.16 : 0.12);
    let y;

    if (isPanoramic) {
      // 上下双通道错开
      const hasTop = this.orbs.some((o) => o.y < court.y + court.h * 0.5);
      const hasBottom = this.orbs.some((o) => o.y >= court.y + court.h * 0.5);
      if (!hasTop && hasBottom) {
        y = court.y + court.h * (0.24 + Math.random() * 0.16);
      } else if (hasTop && !hasBottom) {
        y = court.y + court.h * (0.60 + Math.random() * 0.16);
      } else {
        y =
          Math.random() < 0.5
            ? court.y + court.h * (0.24 + Math.random() * 0.16)
            : court.y + court.h * (0.60 + Math.random() * 0.16);
      }
    } else {
      y = court.y + court.h * (0.28 + Math.random() * 0.44);
    }

    this.orbs.push({
      id: Math.random().toString(36).slice(2),
      type: typeKey,
      meta,
      x: centerX + jitterX,
      y,
      radius: Math.max(18, court.h * 0.056),
      age: 0,
      life: 13.5,
    });
  }

  _applyPowerup(orb, owner, triggerPuck, onActivate) {
    const opp = owner === 1 ? 2 : 1;
    const meta = orb.meta;

    switch (orb.type) {
      case 'shield':
        this.effects[owner].shield = meta.duration;
        break;
      case 'giant':
        this.effects[owner].giant = meta.duration;
        break;
      case 'freeze':
        this.effects[opp].freeze = meta.duration;
        break;
      case 'overdrive':
        this.effects[owner].overdrive = meta.duration;
        break;
      case 'multiball':
      default:
        break;
    }

    if (onActivate) {
      onActivate({ orb, owner, opp, triggerPuck });
    }
  }

  getActiveBadges(side) {
    const e = this.effects[side];
    const list = [];
    if (e.shield > 0) list.push({ type: 'shield', left: e.shield, meta: POWERUP_TYPES.shield });
    if (e.giant > 0) list.push({ type: 'giant', left: e.giant, meta: POWERUP_TYPES.giant });
    if (e.overdrive > 0) list.push({ type: 'overdrive', left: e.overdrive, meta: POWERUP_TYPES.overdrive });
    if (e.freeze > 0) list.push({ type: 'freeze', left: e.freeze, meta: POWERUP_TYPES.freeze });
    return list;
  }
}
