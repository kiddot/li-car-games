/**
 * 8x 子步进连续碰撞物理引擎
 * 特性：高速击球不穿模、门柱金属弹飞、护盾挡球、多球互撞、防卡死/防挤出界
 */

import { PHYSICS } from './config.js';

export function computeCourtGeometry(viewW, viewH, screenProfile) {
  const isPanoramic = screenProfile.isPanoramic;
  // 留出顶部悬浮比分条与四周防车机系统手势/圆角/挖孔安全边
  const topSafe = Math.max(64, Math.min(84, viewH * 0.115));
  const bottomSafe = screenProfile.isPortrait
    ? Math.max(64, Math.min(92, viewH * 0.1))
    : Math.max(22, Math.min(38, viewH * 0.05));
  const sideSafe = isPanoramic
    ? Math.max(42, Math.min(86, viewW * 0.034))
    : Math.max(20, Math.min(48, viewW * 0.032));

  const availW = Math.max(260, viewW - sideSafe * 2);
  const availH = Math.max(180, viewH - topSafe - bottomSafe);

  // 全景屏允许高达 2.78:1 的史诗宽球场；单屏/窄窗保持舒适横屏比例（绝不旋转90°也不竖拉伸变形）
  const maxAspect = isPanoramic ? 2.78 : 1.86;
  const minAspect = screenProfile.isPortrait ? 1.45 : 1.38;

  let w = availW;
  let h = availH;
  if (w / h > maxAspect) {
    w = h * maxAspect;
  } else if (w / h < minAspect) {
    h = w / minAspect;
  }

  const x = (viewW - w) * 0.5;
  const y = topSafe + (availH - h) * 0.5;

  const goalRatio = isPanoramic ? PHYSICS.goalRatioPanoramic : PHYSICS.goalRatioSingle;
  const goalHeight = h * goalRatio;
  const goalTop = y + (h - goalHeight) * 0.5;
  const goalBottom = goalTop + goalHeight;
  const goalDepth = Math.max(18, Math.min(38, w * 0.025));
  const postRadius = Math.max(6, h * PHYSICS.postRadiusRatio);

  const basePaddleRadius = Math.max(22, Math.min(54, h * PHYSICS.paddleRadiusRatio));
  const puckRadius = Math.max(13, Math.min(32, h * PHYSICS.puckRadiusRatio));

  return {
    x,
    y,
    w,
    h,
    left: x,
    right: x + w,
    top: y,
    bottom: y + h,
    centerX: x + w * 0.5,
    centerY: y + h * 0.5,
    goalTop,
    goalBottom,
    goalHeight,
    goalDepth,
    postRadius,
    cornerRadius: Math.max(18, h * 0.065),
    basePaddleRadius,
    puckRadius,
    posts: [
      { x, y: goalTop, r: postRadius, side: 1 },
      { x, y: goalBottom, r: postRadius, side: 1 },
      { x: x + w, y: goalTop, r: postRadius, side: 2 },
      { x: x + w, y: goalBottom, r: postRadius, side: 2 },
    ],
  };
}

export function createPaddle(side, court) {
  const x = side === 1 ? court.left + court.w * 0.14 : court.right - court.w * 0.14;
  const y = court.centerY;
  return {
    side,
    x,
    y,
    prevX: x,
    prevY: y,
    targetX: x,
    targetY: y,
    vx: 0,
    vy: 0,
    radius: court.basePaddleRadius,
    hitFlash: 0,
    isGrabbed: false,
  };
}

export function createPuck(court, x, y, vx = 0, vy = 0, isBonus = false) {
  return {
    x,
    y,
    vx,
    vy,
    radius: court.puckRadius,
    lastTouchedBy: 0,
    trail: [],
    superCharge: 0,
    stallTime: 0,
    isBonus,
    hitCooldown: 0,
  };
}

export function clampPaddleToHalf(paddle, x, y, court) {
  const r = paddle.radius;
  const pad = 4;
  let minX, maxX;
  if (paddle.side === 1) {
    minX = court.left + r + pad;
    maxX = court.centerX - r - 2;
  } else {
    minX = court.centerX + r + 2;
    maxX = court.right - r - pad;
  }
  const minY = court.top + r + pad;
  const maxY = court.bottom - r - pad;
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    y: Math.max(minY, Math.min(maxY, y)),
  };
}

/**
 * 执行一帧物理步进（内部拆分为 8 次连续子步）
 */
export function stepPhysics({
  dt,
  court,
  paddles,
  pucks,
  powerups,
  callbacks,
}) {
  const subSteps = PHYSICS.subSteps;
  const subDt = dt / subSteps;
  const maxSpeed = court.h * PHYSICS.maxSpeedRatio;
  const minSpeed = court.h * PHYSICS.minSpeedRatio;
  const superThresh = court.h * PHYSICS.superShotThreshold;

  // 平滑过渡球拍尺寸（巨无霸道具）
  for (const p of paddles) {
    const giantActive = powerups.effects[p.side].giant > 0;
    const targetR = court.basePaddleRadius * (giantActive ? PHYSICS.paddleGiantScale : 1);
    p.radius += (targetR - p.radius) * Math.min(1, dt * 10);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt * 4.2);

    // 应用寒冰减速限制球拍移动极速，同时保持平滑响应
    const frozen = powerups.effects[p.side].freeze > 0;
    const clampedTarget = clampPaddleToHalf(p, p.targetX, p.targetY, court);
    p.targetX = clampedTarget.x;
    p.targetY = clampedTarget.y;

    p.prevX = p.x;
    p.prevY = p.y;

    if (frozen) {
      const maxMove = court.h * 1.15 * dt;
      const dx = p.targetX - p.x;
      const dy = p.targetY - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist > maxMove && dist > 0.001) {
        p.targetX = p.x + (dx / dist) * maxMove;
        p.targetY = p.y + (dy / dist) * maxMove;
      }
    }

    p.vx = (p.targetX - p.prevX) / Math.max(dt, 0.001);
    p.vy = (p.targetY - p.prevY) / Math.max(dt, 0.001);
  }

  let scoredEvent = null;

  for (let s = 0; s < subSteps; s++) {
    const frac = (s + 1) / subSteps;
    // 子步插值推进球拍，避免快速甩手穿模
    for (const p of paddles) {
      p.x = p.prevX + (p.targetX - p.prevX) * frac;
      p.y = p.prevY + (p.targetY - p.prevY) * frac;
    }

    for (let pi = pucks.length - 1; pi >= 0; pi--) {
      const puck = pucks[pi];
      if (puck.hitCooldown > 0) puck.hitCooldown = Math.max(0, puck.hitCooldown - subDt);

      // 冰球推进与轻柔空气垫阻力
      puck.x += puck.vx * subDt;
      puck.y += puck.vy * subDt;
      const drag = Math.exp(-PHYSICS.frictionPerSec * subDt);
      puck.vx *= drag;
      puck.vy *= drag;
      if (puck.superCharge > 0) puck.superCharge = Math.max(0, puck.superCharge - subDt * 0.75);

      // 1. 球拍碰撞求解
      for (const paddle of paddles) {
        const dx = puck.x - paddle.x;
        const dy = puck.y - paddle.y;
        const distSq = dx * dx + dy * dy;
        const minDist = puck.radius + paddle.radius;

        if (distSq < minDist * minDist) {
          let dist = Math.sqrt(distSq);
          let nx, ny;
          if (dist < 0.0001) {
            nx = paddle.side === 1 ? 1 : -1;
            ny = 0;
            dist = 0.0001;
          } else {
            nx = dx / dist;
            ny = dy / dist;
          }

          // 分离重叠
          const overlap = minDist - dist;
          puck.x += nx * (overlap + 0.6);
          puck.y += ny * (overlap + 0.6);

          // 计算相对法向速度
          const rvx = puck.vx - paddle.vx;
          const rvy = puck.vy - paddle.vy;
          const velAlongNormal = rvx * nx + rvy * ny;

          if (velAlongNormal < 0) {
            const impulse = -(1 + PHYSICS.paddleRestitution) * velAlongNormal;
            puck.vx += impulse * nx;
            puck.vy += impulse * ny;

            // 额外赋予一部分球拍甩动速度，让抽球手感更爽脆
            puck.vx += paddle.vx * 0.24;
            puck.vy += paddle.vy * 0.24;

            // 极速过载加成
            const hasOverdrive = powerups.effects[paddle.side].overdrive > 0;
            if (hasOverdrive) {
              const curSpd = Math.hypot(puck.vx, puck.vy);
              const boostSpd = Math.min(maxSpeed, Math.max(curSpd * 1.38, superThresh * 1.2));
              const ang = Math.atan2(puck.vy, puck.vx);
              puck.vx = Math.cos(ang) * boostSpd;
              puck.vy = Math.sin(ang) * boostSpd;
              puck.superCharge = 1;
              powerups.effects[paddle.side].overdrive = 0;
            }

            // 限制最高与最低弹出速度
            let speed = Math.hypot(puck.vx, puck.vy);
            if (speed > maxSpeed) {
              puck.vx = (puck.vx / speed) * maxSpeed;
              puck.vy = (puck.vy / speed) * maxSpeed;
              speed = maxSpeed;
            } else if (speed < minSpeed * 1.35) {
              const kick = minSpeed * 1.45;
              puck.vx = nx * kick;
              puck.vy = ny * kick;
              speed = kick;
            }

            const isSuper = speed >= superThresh || hasOverdrive;
            if (isSuper) puck.superCharge = 1;

            const isExchange = puck.lastTouchedBy !== 0 && puck.lastTouchedBy !== paddle.side;
            puck.lastTouchedBy = paddle.side;
            paddle.hitFlash = 1;

            if (puck.hitCooldown <= 0 && callbacks.onPaddleHit) {
              puck.hitCooldown = 0.055;
              callbacks.onPaddleHit({
                puck,
                paddle,
                x: paddle.x + nx * paddle.radius,
                y: paddle.y + ny * paddle.radius,
                speed,
                intensity: Math.min(1, speed / maxSpeed),
                isSuper,
                isExchange,
                angle: Math.atan2(ny, nx),
              });
            }
          }
        }
      }

      // 2. 上下边界反弹
      if (puck.y - puck.radius < court.top) {
        puck.y = court.top + puck.radius;
        puck.vy = Math.abs(puck.vy) * PHYSICS.wallRestitution;
        if (callbacks.onWallBounce) {
          callbacks.onWallBounce({
            side: 'top',
            x: puck.x,
            y: court.top,
            puck,
            intensity: Math.min(1, Math.abs(puck.vy) / (maxSpeed * 0.7)),
          });
        }
      } else if (puck.y + puck.radius > court.bottom) {
        puck.y = court.bottom - puck.radius;
        puck.vy = -Math.abs(puck.vy) * PHYSICS.wallRestitution;
        if (callbacks.onWallBounce) {
          callbacks.onWallBounce({
            side: 'bottom',
            x: puck.x,
            y: court.bottom,
            puck,
            intensity: Math.min(1, Math.abs(puck.vy) / (maxSpeed * 0.7)),
          });
        }
      }

      // 3. 四个圆弧门柱碰撞（门柱金属弹飞！）
      for (const post of court.posts) {
        const dx = puck.x - post.x;
        const dy = puck.y - post.y;
        const distSq = dx * dx + dy * dy;
        const minDist = puck.radius + post.r;
        if (distSq < minDist * minDist && distSq > 0.0001) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;
          puck.x = post.x + nx * (minDist + 0.5);
          puck.y = post.y + ny * (minDist + 0.5);
          const dot = puck.vx * nx + puck.vy * ny;
          if (dot < 0) {
            puck.vx -= (1 + 0.94) * dot * nx;
            puck.vy -= (1 + 0.94) * dot * ny;
            if (callbacks.onPostClang) {
              callbacks.onPostClang({ x: post.x, y: post.y, side: post.side, puck });
            }
          }
        }
      }

      // 4. 能量护盾拦截检测（球门前激光屏障）
      const inGoalMouthY = puck.y > court.goalTop + 2 && puck.y < court.goalBottom - 2;
      if (inGoalMouthY) {
        const shieldOffset = court.postRadius * 1.45;
        if (powerups.effects[1].shield > 0 && puck.vx < 0 && puck.x - puck.radius <= court.left + shieldOffset) {
          puck.x = court.left + shieldOffset + puck.radius + 1;
          puck.vx = Math.max(Math.abs(puck.vx) * 1.08, court.h * 0.95);
          puck.lastTouchedBy = 1;
          powerups.effects[1].shield = 0; // 抵挡一次必进球
          if (callbacks.onShieldBlock) {
            callbacks.onShieldBlock({ side: 1, x: court.left + shieldOffset, y: puck.y, puck });
          }
        } else if (
          powerups.effects[2].shield > 0 &&
          puck.vx > 0 &&
          puck.x + puck.radius >= court.right - shieldOffset
        ) {
          puck.x = court.right - shieldOffset - puck.radius - 1;
          puck.vx = -Math.max(Math.abs(puck.vx) * 1.08, court.h * 0.95);
          puck.lastTouchedBy = 2;
          powerups.effects[2].shield = 0;
          if (callbacks.onShieldBlock) {
            callbacks.onShieldBlock({ side: 2, x: court.right - shieldOffset, y: puck.y, puck });
          }
        }
      }

      // 5. 左右边界反弹与进球判定
      if (!inGoalMouthY) {
        if (puck.x - puck.radius < court.left) {
          puck.x = court.left + puck.radius;
          puck.vx = Math.abs(puck.vx) * PHYSICS.wallRestitution;
          if (callbacks.onWallBounce) {
            callbacks.onWallBounce({
              side: 'left',
              x: court.left,
              y: puck.y,
              puck,
              intensity: Math.min(1, Math.abs(puck.vx) / (maxSpeed * 0.7)),
            });
          }
        } else if (puck.x + puck.radius > court.right) {
          puck.x = court.right - puck.radius;
          puck.vx = -Math.abs(puck.vx) * PHYSICS.wallRestitution;
          if (callbacks.onWallBounce) {
            callbacks.onWallBounce({
              side: 'right',
              x: court.right,
              y: puck.y,
              puck,
              intensity: Math.min(1, Math.abs(puck.vx) / (maxSpeed * 0.7)),
            });
          }
        }
      } else {
        // 球体中心越过门线 -> 判定进球！
        if (puck.x + puck.radius * 0.25 < court.left) {
          scoredEvent = { scorer: 2, conceded: 1, x: court.left, y: puck.y, puckIndex: pi };
          break;
        } else if (puck.x - puck.radius * 0.25 > court.right) {
          scoredEvent = { scorer: 1, conceded: 2, x: court.right, y: puck.y, puckIndex: pi };
          break;
        }
      }
    }

    if (scoredEvent) break;

    // 6. 多球模式：冰球之间的弹性碰撞
    if (pucks.length > 1) {
      for (let i = 0; i < pucks.length; i++) {
        for (let j = i + 1; j < pucks.length; j++) {
          const a = pucks[i];
          const b = pucks[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const distSq = dx * dx + dy * dy;
          const minDist = a.radius + b.radius;
          if (distSq < minDist * minDist && distSq > 0.0001) {
            const dist = Math.sqrt(distSq);
            const nx = dx / dist;
            const ny = dy / dist;
            const overlap = (minDist - dist) * 0.52;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const sepVel = rvx * nx + rvy * ny;
            if (sepVel < 0) {
              const imp = -sepVel * 0.96;
              a.vx -= imp * nx;
              a.vy -= imp * ny;
              b.vx += imp * nx;
              b.vy += imp * ny;
            }
          }
        }
      }
    }
  }

  // 更新冰球彗星拖尾与防死球检测
  for (const puck of pucks) {
    const speed = Math.hypot(puck.vx, puck.vy);
    puck.trail.push({ x: puck.x, y: puck.y, speed, superCharge: puck.superCharge });
    const maxTrail = puck.superCharge > 0.2 ? 22 : 14;
    while (puck.trail.length > maxTrail) puck.trail.shift();

    // 防中线或角落静止卡球
    if (speed < 28) {
      puck.stallTime += dt;
      if (puck.stallTime > 2.2) {
        puck.stallTime = 0;
        const toCenterX = court.centerX - puck.x;
        const toCenterY = court.centerY - puck.y;
        const ang = Math.atan2(toCenterY + (Math.random() - 0.5) * 60, toCenterX + (Math.random() - 0.5) * 80);
        const kick = court.h * 0.45;
        puck.vx = Math.cos(ang) * kick;
        puck.vy = Math.sin(ang) * kick;
      }
    } else {
      puck.stallTime = 0;
    }
  }

  return scoredEvent;
}
