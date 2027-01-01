/**
 * 三档智能 AI 对手引擎（兼任开屏 Attract Mode 双 AI 实景演示）
 * - easy (亲子萌新)：温和护门、容错高，5 岁小朋友也能频频破门
 * - normal (进阶均衡)：带一次反弹预判，能攻善守
 * - pro (大师极限)：二次折线预判、绕后防乌龙、主动封角反抽
 */

import { AI_PROFILES } from './config.js';
import { clampPaddleToHalf } from './physics.js';

export class HockeyAI {
  constructor(side = 2) {
    this.side = side;
    this.thinkTimer = 0;
    this.aimNoiseY = 0;
    this.desiredX = 0;
    this.desiredY = 0;
  }

  reset(paddle) {
    this.thinkTimer = 0;
    this.aimNoiseY = 0;
    this.desiredX = paddle.x;
    this.desiredY = paddle.y;
  }

  update(dt, paddle, pucks, court, difficultyKey = 'normal', powerups = null) {
    const profile = AI_PROFILES[difficultyKey] || AI_PROFILES.normal;
    const isRight = this.side === 2;
    const dir = isRight ? -1 : 1; // 进攻方向（右方朝左 -1，左方朝右 +1）

    // 反应间隔刷新微弱瞄准抖动，模拟人类节奏
    this.thinkTimer -= dt;
    if (this.thinkTimer <= 0) {
      this.thinkTimer = Math.max(0.03, profile.reactionDelay + Math.random() * 0.04);
      this.aimNoiseY = (Math.random() - 0.5) * court.goalHeight * profile.aimError;
    }

    // 选择最具威胁的冰球
    const puck = this._pickTargetPuck(pucks, court, isRight);
    if (!puck) {
      this._moveToward(paddle, isRight ? court.right - court.w * 0.14 : court.left + court.w * 0.14, court.centerY, dt, court.h * profile.maxSpeedFactor, court);
      return;
    }

    const inMyHalf = isRight ? puck.x >= court.centerX - puck.radius : puck.x <= court.centerX + puck.radius;
    const comingToMe = isRight ? puck.vx > 15 : puck.vx < -15;
    const homeX = isRight ? court.right - court.w * 0.12 : court.left + court.w * 0.12;

    let targetX = homeX;
    let targetY = court.centerY;
    let moveSpeed = court.h * profile.maxSpeedFactor;

    if (inMyHalf) {
      const puckBehindMe = isRight ? puck.x > paddle.x + paddle.radius * 0.25 : puck.x < paddle.x - paddle.radius * 0.25;

      if (puckBehindMe) {
        // 球在球拍身后时先侧绕退防，绝不盲目撞乌龙球！
        targetX = isRight
          ? Math.min(court.right - paddle.radius - 6, puck.x + paddle.radius * 1.1)
          : Math.max(court.left + paddle.radius + 6, puck.x - paddle.radius * 1.1);
        const dodgeOffset = puck.y < court.centerY ? paddle.radius * 1.9 : -paddle.radius * 1.9;
        targetY = puck.y + dodgeOffset;
        moveSpeed = court.h * profile.attackSpeedFactor;
      } else {
        // 球在身前：计算进攻切球点，瞄准对方球门（或利用道具球方向）
        const oppGoalX = isRight ? court.left : court.right;
        let aimY = court.centerY + this.aimNoiseY;

        // Pro/Normal 若中场有道具球，倾向把球打过道具球
        if (powerups && powerups.orbs.length > 0 && Math.random() < profile.chasePowerup) {
          const orb = powerups.orbs[0];
          aimY = orb.y;
        }

        const predT = Math.min(0.18, Math.hypot(puck.x - paddle.x, puck.y - paddle.y) / (court.h * 2.2));
        const predPuckX = puck.x + puck.vx * predT * 0.55;
        const predPuckY = this._reflectY(puck.y + puck.vy * predT * 0.55, court, puck.radius);

        // 从目标瞄准线反推击球点
        const aimDx = oppGoalX - predPuckX;
        const aimDy = aimY - predPuckY;
        const aimDist = Math.max(1, Math.hypot(aimDx, aimDy));
        const hitOffset = (paddle.radius + puck.radius) * 0.62;

        // 判断距离够近则猛击抽射
        const distToPuck = Math.hypot(predPuckX - paddle.x, predPuckY - paddle.y);
        if (distToPuck < court.h * 0.42 || Math.hypot(puck.vx, puck.vy) < court.h * 0.65) {
          targetX = predPuckX - (aimDx / aimDist) * (hitOffset * 0.35);
          targetY = predPuckY - (aimDy / aimDist) * (hitOffset * 0.35);
          moveSpeed = court.h * profile.attackSpeedFactor;
        } else {
          // 拦截卡位
          targetX = predPuckX - dir * hitOffset;
          targetY = predPuckY;
          moveSpeed = court.h * profile.maxSpeedFactor * 1.15;
        }
      }
    } else if (comingToMe) {
      // 球正从对方半场飞来：预测落点，提前封线准备迎击
      const interceptX = isRight
        ? court.right - court.w * (0.14 + (1 - profile.aggressiveness) * 0.04)
        : court.left + court.w * (0.14 + (1 - profile.aggressiveness) * 0.04);
      const predictedY = this._predictYAtX(puck, interceptX, court, profile.predictBounces);
      targetX = interceptX;
      targetY = predictedY + this.aimNoiseY;
      moveSpeed = court.h * profile.maxSpeedFactor * 1.05;
    } else {
      // 球在对方半场远离：优雅回撤球门弧顶警戒
      targetX = homeX;
      const trackWeight = 0.38 + profile.aggressiveness * 0.25;
      targetY = court.centerY + (puck.y - court.centerY) * trackWeight;
      // 限制在球门保护高度内
      const guardSpan = court.goalHeight * 0.56;
      targetY = Math.max(court.centerY - guardSpan, Math.min(court.centerY + guardSpan, targetY));
      moveSpeed = court.h * profile.maxSpeedFactor * 0.85;
    }

    this._moveToward(paddle, targetX, targetY, dt, moveSpeed, court);
  }

  _pickTargetPuck(pucks, court, isRight) {
    if (!pucks || pucks.length === 0) return null;
    if (pucks.length === 1) return pucks[0];

    let best = pucks[0];
    let bestThreat = -Infinity;
    for (const p of pucks) {
      const distToGoal = isRight ? Math.max(10, court.right - p.x) : Math.max(10, p.x - court.left);
      const towardMe = isRight ? p.vx : -p.vx;
      const threat = towardMe * 0.7 + (court.w / distToGoal) * 260;
      if (threat > bestThreat) {
        bestThreat = threat;
        best = p;
      }
    }
    return best;
  }

  _predictYAtX(puck, targetX, court, maxBounces) {
    const vx = puck.vx;
    if (Math.abs(vx) < 12) return puck.y;
    const t = (targetX - puck.x) / vx;
    if (t <= 0 || t > 3.0) return puck.y;

    let rawY = puck.y + puck.vy * t;
    if (maxBounces <= 0) {
      return Math.max(court.top + puck.radius, Math.min(court.bottom - puck.radius, rawY));
    }
    return this._reflectY(rawY, court, puck.radius);
  }

  _reflectY(rawY, court, r) {
    const minY = court.top + r;
    const maxY = court.bottom - r;
    const span = Math.max(1, maxY - minY);
    let rel = rawY - minY;
    // 三角波反射折叠
    const period = span * 2;
    rel = ((rel % period) + period) % period;
    if (rel > span) rel = period - rel;
    return minY + rel;
  }

  _moveToward(paddle, tx, ty, dt, maxSpeed, court) {
    const clamped = clampPaddleToHalf(paddle, tx, ty, court);
    const dx = clamped.x - paddle.x;
    const dy = clamped.y - paddle.y;
    const dist = Math.hypot(dx, dy);
    const step = maxSpeed * dt;
    if (dist <= step || dist < 0.001) {
      paddle.targetX = clamped.x;
      paddle.targetY = clamped.y;
    } else {
      paddle.targetX = paddle.x + (dx / dist) * step;
      paddle.targetY = paddle.y + (dy / dist) * step;
    }
  }
}
