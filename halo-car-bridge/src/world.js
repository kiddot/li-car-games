/**
 * 《星环小车冲冲冲》双模式关卡生成器与物理引擎
 * 模式 1 (coop)：亲子双人搭桥大闯关（宝宝跳跃吃星 + 爸妈架星环彩虹桥/吹云朵蹦床 + 零挫败气球温柔托回）
 * 模式 2 (race)：亲子双车彩虹竞速（上下双跑道同屏冲刺，吃 5C 闪电变身彩虹火箭）
 */

import { SPEED_PROFILES, WORLDS } from './config.js';

export class AdventureWorld {
  constructor() {
    this.mode = 'coop';
    this.worldId = 'starlight';
    this.speedId = 'normal';
    this.autoParentAssist = false;
    this.finishX = 4800;

    // Co-op 状态
    this.car = null;
    this.gaps = [];
    this.cloudSpots = [];
    this.items = []; // { x, y, type: 'star' | 'bolt' | 'megaStar', collected }
    this.coopBridgesBuilt = 0;
    this.coopCloudsUsed = 0;
    this.coopCombo = 0;
    this.starsCollected = 0;
    this.rescueCount = 0;

    // Race 状态（上下双跑道两辆车）
    this.racers = [];
    this.raceFinished = false;
    this.raceWinner = 0;

    this.cameraX = 0;
    this.time = 0;
    this.completed = false;
  }

  init({ mode = 'coop', worldId = 'starlight', speedId = 'normal', autoParentAssist = false }) {
    this.mode = mode;
    this.worldId = worldId;
    this.speedId = speedId;
    this.autoParentAssist = autoParentAssist;
    this.time = 0;
    this.completed = false;
    this.raceFinished = false;
    this.raceWinner = 0;
    this.coopBridgesBuilt = 0;
    this.coopCloudsUsed = 0;
    this.coopCombo = 0;
    this.starsCollected = 0;
    this.rescueCount = 0;

    const worldCfg = WORLDS[worldId] || WORLDS.starlight;
    const speedCfg = SPEED_PROFILES[speedId] || SPEED_PROFILES.normal;
    this.finishX = mode === 'race' ? Math.round(worldCfg.length * 0.85) : worldCfg.length;

    if (mode === 'coop') {
      this._buildCoopLevel(speedCfg);
    } else {
      this._buildRaceLevel(speedCfg);
    }
  }

  _buildCoopLevel(speedCfg) {
    this.car = {
      x: 180,
      y: 0, // 相对地面的高度（0 = 路面，负值 = 空中，正值 = 跌入峡谷）
      vy: 0,
      vx: 270 * speedCfg.speedMul,
      baseSpeed: 270 * speedCfg.speedMul,
      jumpsLeft: 2,
      onGround: true,
      wheelAngle: 0,
      squashX: 1,
      squashY: 1,
      tilt: 0,
      energy: 0, // 0..100 -> 满100自动或一键触发5C彩虹飞行
      boostTimer: 0,
      expression: 'happy',
      exprTimer: 0,
      rescueTimer: 0,
      rescueFromX: 0,
      rescueToX: 0,
      rescueFromY: 0,
      trail: [],
    };
    this.cameraX = 0;

    this.gaps = [];
    this.cloudSpots = [];
    this.items = [];

    // 开局一段暖身星星弧
    for (let i = 0; i < 6; i++) {
      this.items.push({
        x: 340 + i * 56,
        y: -46 - Math.sin((i / 5) * Math.PI) * 58,
        type: i === 5 ? 'bolt' : 'star',
        collected: false,
      });
    }

    let cursor = 780;
    let segIdx = 0;
    while (cursor < this.finishX - 480) {
      if (segIdx % 2 === 0) {
        // 峡谷断桥段（爸妈点一下架起星环彩虹桥！）
        const width = Math.round((195 + (segIdx % 3) * 32) * speedCfg.gapScale);
        this.gaps.push({
          id: segIdx,
          x: cursor,
          width,
          bridged: false,
          buildAnim: 0, // 0..1 编织展开动画
          crossed: false,
          litProgress: 0,
        });

        // 彩虹桥正上方的弧形星星奖励
        const arcCount = 5;
        for (let k = 0; k < arcCount; k++) {
          const frac = (k + 0.5) / arcCount;
          this.items.push({
            x: cursor + frac * width,
            y: -52 - Math.sin(frac * Math.PI) * 76,
            type: k === 2 ? 'bolt' : 'star',
            collected: false,
          });
        }

        cursor += width + 340;
      } else {
        // 云朵蹦床高空星海段（爸妈点一下吹起云朵垫，弹飞吃整排超级黄金大星！）
        const spotX = cursor + 60;
        this.cloudSpots.push({
          id: segIdx,
          x: spotX,
          width: 112,
          active: false,
          spawnAnim: 0,
          bounceSquash: 0,
          used: false,
        });

        // 低空普通星 + 高空豪华大星星弧
        for (let k = 0; k < 6; k++) {
          const frac = k / 5;
          this.items.push({
            x: spotX + 75 + k * 58,
            y: -158 - Math.sin(frac * Math.PI) * 86,
            type: k === 2 || k === 3 ? 'megaStar' : k === 5 ? 'bolt' : 'star',
            collected: false,
          });
        }
        // 地面也有几颗基础星星，即使没踩云朵宝宝也能跳着吃
        for (let k = 0; k < 3; k++) {
          this.items.push({
            x: spotX + 120 + k * 75,
            y: -44,
            type: 'star',
            collected: false,
          });
        }

        cursor += 490;
      }
      segIdx += 1;
    }

    // 冲刺前最后一段欢呼星道
    for (let i = 0; i < 6; i++) {
      this.items.push({
        x: this.finishX - 360 + i * 50,
        y: -48 - (i % 2) * 32,
        type: i === 3 ? 'megaStar' : 'star',
        collected: false,
      });
    }
  }

  _buildRaceLevel(speedCfg) {
    const baseSpeed = 285 * speedCfg.speedMul;
    const buildLaneObstacles = () => {
      const obstacles = [];
      const items = [];
      let cx = 540;
      let idx = 0;
      while (cx < this.finishX - 360) {
        if (idx % 3 === 1) {
          // 彩虹弹簧云（踩上自动冲高+加速！）
          obstacles.push({ x: cx, width: 78, type: 'cloud', triggered: false, squash: 0 });
          for (let k = 0; k < 4; k++) {
            items.push({ x: cx + 65 + k * 48, y: -115 - Math.sin((k / 3) * Math.PI) * 45, type: k === 2 ? 'bolt' : 'star', collected: false });
          }
          cx += 390;
        } else {
          // 调皮泡泡水洼（跳过去给冲刺加速火花，踩进去仅溅起可爱水花减速0.35s）
          obstacles.push({ x: cx, width: 84, type: 'puddle', triggered: false, cleared: false });
          items.push({ x: cx + 42, y: -96, type: idx % 2 === 0 ? 'bolt' : 'star', collected: false });
          items.push({ x: cx + 170, y: -42, type: 'star', collected: false });
          cx += 360;
        }
        idx += 1;
      }
      return { obstacles, items };
    };

    const lane1 = buildLaneObstacles();
    const lane2 = buildLaneObstacles();

    const makeRacer = (id, character, primaryColor, secondaryColor, laneData) => ({
      id,
      character,
      primaryColor,
      secondaryColor,
      x: 160,
      y: 0,
      vy: 0,
      vx: baseSpeed,
      baseSpeed,
      jumpsLeft: 2,
      onGround: true,
      wheelAngle: 0,
      squashX: 1,
      squashY: 1,
      tilt: 0,
      energy: 0,
      boostTimer: 0,
      slowTimer: 0,
      stars: 0,
      expression: 'happy',
      exprTimer: 0,
      finished: false,
      finishTime: 0,
      obstacles: laneData.obstacles,
      items: laneData.items,
      trail: [],
    });

    this.racers = [
      makeRacer(1, 'lizi', '#38bdf8', '#0284c7', lane1),
      makeRacer(2, 'duck', '#fbbf24', '#f472b6', lane2),
    ];
    this.cameraX = 0;
  }

  /**
   * 宝宝 / 1P 跳跃（支持二段跳，低龄极高容错）
   */
  triggerJump(playerId = 1, callbacks = {}) {
    if (this.completed) return false;

    if (this.mode === 'coop') {
      const c = this.car;
      if (!c || c.rescueTimer > 0) return false;
      if (c.jumpsLeft > 0) {
        const isDouble = !c.onGround;
        c.vy = isDouble ? -540 : -610;
        c.onGround = false;
        c.jumpsLeft -= 1;
        c.squashX = 0.84;
        c.squashY = 1.22;
        c.expression = 'cheer';
        c.exprTimer = 0.55;
        if (callbacks.onJump) callbacks.onJump(c.x, c.y, isDouble, 1);
        return true;
      }
      return false;
    }

    // Race 模式
    const racer = this.racers[playerId - 1];
    if (!racer || racer.finished) return false;
    if (racer.jumpsLeft > 0) {
      const isDouble = !racer.onGround;
      racer.vy = isDouble ? -500 : -570;
      racer.onGround = false;
      racer.jumpsLeft -= 1;
      racer.squashX = 0.84;
      racer.squashY = 1.2;
      racer.expression = 'cheer';
      racer.exprTimer = 0.5;
      if (callbacks.onJump) callbacks.onJump(racer.x, racer.y, isDouble, playerId);
      return true;
    }
    return false;
  }

  /**
   * 爸妈操作 1：在前方最近的未搭峡谷架起「星环彩虹桥」
   */
  triggerBuildBridge(callbacks = {}) {
    if (this.mode !== 'coop' || this.completed || !this.car) return false;
    // 查找前方（或车下）最近的未搭桥峡谷，搜索窗口宽大，绝不苛刻时机！
    const target = this.gaps.find(
      (g) => !g.bridged && g.x + g.width >= this.car.x - 40 && g.x <= this.car.x + 860
    );
    if (!target) {
      // 如果前方暂时没有断桥，就自动帮宝宝触发一次 5C 充能小加速（点按永不落空！）
      this.car.energy = Math.min(100, this.car.energy + 12);
      if (callbacks.onCheerBoost) callbacks.onCheerBoost(this.car.x, this.car.y);
      return false;
    }
    target.bridged = true;
    target.buildAnim = 0.01;
    this.coopBridgesBuilt += 1;
    if (callbacks.onBridgeBuilt) callbacks.onBridgeBuilt(target);
    return true;
  }

  /**
   * 爸妈操作 2：在前方吹起「软绵绵云朵弹簧垫」
   */
  triggerSpawnCloud(callbacks = {}) {
    if (this.mode !== 'coop' || this.completed || !this.car) return false;
    const spot = this.cloudSpots.find(
      (cs) => !cs.active && cs.x + cs.width >= this.car.x - 20 && cs.x <= this.car.x + 820
    );
    if (spot) {
      spot.active = true;
      spot.spawnAnim = 0.01;
      if (callbacks.onCloudSpawned) callbacks.onCloudSpawned(spot);
      return true;
    }
    // 即使附近没有预设云点，也可以直接在小车前方 110px 现吹一朵自由彩虹云朵垫！（超好玩！）
    const dynamicCloud = {
      id: Date.now(),
      x: this.car.x + 95,
      width: 108,
      active: true,
      spawnAnim: 0.01,
      bounceSquash: 0,
      used: false,
      dynamic: true,
    };
    this.cloudSpots.push(dynamicCloud);
    if (callbacks.onCloudSpawned) callbacks.onCloudSpawned(dynamicCloud);
    return true;
  }

  /**
   * 右半屏智能一键搭桥/吹云（如果前方最近是峡谷就搭桥，如果最近是云朵点就吹云，爸妈闭眼单键也能带娃！）
   */
  triggerSmartParentAction(callbacks = {}) {
    if (this.mode !== 'coop' || !this.car) return;
    const nextGap = this.gaps.find((g) => !g.bridged && g.x + g.width >= this.car.x - 30 && g.x <= this.car.x + 760);
    const nextCloud = this.cloudSpots.find((cs) => !cs.active && cs.x + cs.width >= this.car.x - 20 && cs.x <= this.car.x + 760);

    if (nextGap && (!nextCloud || nextGap.x <= nextCloud.x)) {
      this.triggerBuildBridge(callbacks);
    } else if (nextCloud) {
      this.triggerSpawnCloud(callbacks);
    } else {
      this.triggerSpawnCloud(callbacks);
    }
  }

  update(dt, callbacks = {}, isAttract = false) {
    this.time += dt;
    if (this.completed) return;

    if (this.mode === 'coop') {
      this._updateCoop(dt, callbacks, isAttract);
    } else {
      this._updateRace(dt, callbacks);
    }
  }

  _updateCoop(dt, callbacks, isAttract) {
    const c = this.car;
    if (!c) return;

    // 大厅演示模式或开启自动搭桥护航：自动在接近峡谷/云点时帮搭桥和起跳
    if (isAttract || this.autoParentAssist) {
      const soonGap = this.gaps.find((g) => !g.bridged && g.x - c.x < 300 && g.x - c.x > 60);
      if (soonGap) this.triggerBuildBridge(callbacks);
      const soonCloud = this.cloudSpots.find((cs) => !cs.active && cs.x - c.x < 260 && cs.x - c.x > 60);
      if (soonCloud) this.triggerSpawnCloud(callbacks);
      if (isAttract && c.onGround && Math.sin(this.time * 2.4) > 0.94) {
        this.triggerJump(1, {});
      }
    }

    // 1. 温柔气球托回动画（绝不 Game Over，低龄零哭泣）
    if (c.rescueTimer > 0) {
      c.rescueTimer -= dt;
      const t = 1 - Math.max(0, c.rescueTimer) / 1.15;
      const ease = 1 - Math.pow(1 - t, 3);
      c.x = c.rescueFromX + (c.rescueToX - c.rescueFromX) * ease;
      c.y = c.rescueFromY * (1 - ease) - Math.sin(t * Math.PI) * 95;
      c.tilt = Math.sin(this.time * 6) * 0.08;
      if (c.rescueTimer <= 0) {
        c.y = 0;
        c.vy = 0;
        c.onGround = true;
        c.jumpsLeft = 2;
        c.tilt = 0;
      }
      this.cameraX = Math.max(0, c.x - 240);
      return;
    }

    // 2. 更新桥与云朵展开弹性动画
    for (const g of this.gaps) {
      if (g.bridged && g.buildAnim < 1) {
        g.buildAnim = Math.min(1, g.buildAnim + dt * 4.5);
      }
    }
    for (const cs of this.cloudSpots) {
      if (cs.active && cs.spawnAnim < 1) cs.spawnAnim = Math.min(1, cs.spawnAnim + dt * 5);
      if (cs.bounceSquash > 0) cs.bounceSquash = Math.max(0, cs.bounceSquash - dt * 4.2);
    }

    // 3. 5C 超充彩虹无敌飞驰计时
    if (c.energy >= 100 && c.boostTimer <= 0) {
      c.energy = 0;
      c.boostTimer = 4.6;
      c.expression = 'sunglasses';
      if (callbacks.onBoost5C) callbacks.onBoost5C(c.x, c.y);
    }
    if (c.boostTimer > 0) {
      c.boostTimer = Math.max(0, c.boostTimer - dt);
    }

    if (c.exprTimer > 0) {
      c.exprTimer -= dt;
      if (c.exprTimer <= 0) c.expression = 'happy';
    }

    // 4. 水平前进与速度插值
    const targetVx = c.boostTimer > 0 ? c.baseSpeed * 1.48 : c.baseSpeed;
    c.vx += (targetVx - c.vx) * Math.min(1, dt * 6);
    c.x += c.vx * dt;
    c.wheelAngle += (c.vx * dt) / 14;

    // 5. 检查脚下是否有路面、彩虹桥或处于 5C 飞行状态
    const activeGap = this.gaps.find((g) => c.x > g.x + 14 && c.x < g.x + g.width - 14);
    const hasSupport =
      c.boostTimer > 0 || !activeGap || (activeGap && activeGap.bridged && activeGap.buildAnim > 0.3);

    // 垂直重力物理
    const gravity = 1480;
    c.vy += gravity * dt;
    c.y += c.vy * dt;

    if (hasSupport && c.y >= 0 && c.vy >= 0) {
      if (!c.onGround && c.vy > 180) {
        // Q 弹落地回弹
        c.squashX = 1.18;
        c.squashY = 0.84;
      }
      c.y = 0;
      c.vy = 0;
      c.onGround = true;
      c.jumpsLeft = 2;

      // 驶过爸妈搭的彩虹桥 -> 实时点亮桥面 & 触发亲子默契爱心！
      if (activeGap && activeGap.bridged) {
        activeGap.litProgress = Math.max(activeGap.litProgress, (c.x - activeGap.x) / activeGap.width);
        if (!activeGap.crossed && c.x > activeGap.x + activeGap.width * 0.55) {
          activeGap.crossed = true;
          this.coopCombo += 1;
          c.energy = Math.min(100, c.energy + 16);
          c.expression = 'cheer';
          c.exprTimer = 0.9;
          if (callbacks.onBridgeCrossed) callbacks.onBridgeCrossed(c.x, c.y, this.coopCombo);
        }
      }
    } else if (!hasSupport) {
      c.onGround = false;
      // 跌入峡谷 -> 立即启动温暖安全气球托回对岸（零挫败！）
      if (c.y > 118 && activeGap) {
        this.rescueCount += 1;
        this.coopCombo = 0;
        c.rescueTimer = 1.15;
        c.rescueFromX = c.x;
        c.rescueToX = activeGap.x + activeGap.width + 45;
        c.rescueFromY = c.y;
        c.vy = 0;
        if (callbacks.onGentleRescue) callbacks.onGentleRescue(c.x, c.y);
        return;
      }
    }

    // 6. 踩中爸妈吹起的「云朵弹簧垫」-> 弹向高空云端吃满大星星！
    for (const cs of this.cloudSpots) {
      if (!cs.active || cs.used) continue;
      if (Math.abs(c.x - (cs.x + cs.width * 0.5)) < cs.width * 0.62 && c.y >= -46 && c.y <= 18 && c.vy >= -80) {
        cs.used = true;
        cs.bounceSquash = 1;
        c.vy = -820;
        c.onGround = false;
        c.jumpsLeft = 2;
        c.squashX = 0.78;
        c.squashY = 1.28;
        c.expression = 'starry';
        c.exprTimer = 1.0;
        this.coopCloudsUsed += 1;
        this.coopCombo += 1;
        c.energy = Math.min(100, c.energy + 14);
        if (callbacks.onCloudBounce) callbacks.onCloudBounce(cs.x + cs.width * 0.5, -18, this.coopCombo);
      }
    }

    // 7. 吃星星与 5C 闪电（5C 飞行态附带超大范围彩虹磁铁吸星！）
    const magnetRadius = c.boostTimer > 0 ? 220 : 72;
    for (const item of this.items) {
      if (item.collected) continue;
      const dx = c.x - item.x;
      const dy = c.y - 34 - item.y;
      const dist = Math.hypot(dx, dy);
      if (c.boostTimer > 0 && dist < magnetRadius && dist > 48) {
        item.x += (dx / dist) * 520 * dt;
        item.y += (dy / dist) * 520 * dt;
      }
      if (dist < 56) {
        item.collected = true;
        const pts = item.type === 'megaStar' ? 3 : item.type === 'bolt' ? 2 : 1;
        this.starsCollected += pts;
        c.energy = Math.min(100, c.energy + (item.type === 'bolt' ? 24 : item.type === 'megaStar' ? 14 : 6));
        c.expression = 'starry';
        c.exprTimer = 0.45;
        if (callbacks.onItemPickup) callbacks.onItemPickup(item, 1);
      }
    }

    // Q 弹形变回正 & 倾角 & 彩虹拖尾
    c.squashX += (1 - c.squashX) * Math.min(1, dt * 11);
    c.squashY += (1 - c.squashY) * Math.min(1, dt * 11);
    const targetTilt = c.onGround ? 0 : Math.max(-0.28, Math.min(0.24, c.vy / 1500));
    c.tilt += (targetTilt - c.tilt) * Math.min(1, dt * 10);

    c.trail.push({ x: c.x - 42, y: c.y - 24, boost: c.boostTimer > 0 });
    while (c.trail.length > (c.boostTimer > 0 ? 24 : 12)) c.trail.shift();

    this.cameraX = Math.max(0, c.x - 240);

    // 8. 冲过 5C 终点拱门！
    if (c.x >= this.finishX) {
      if (isAttract) {
        this._buildCoopLevel(SPEED_PROFILES[this.speedId] || SPEED_PROFILES.normal);
      } else {
        this.completed = true;
        if (callbacks.onFinish) callbacks.onFinish({ mode: 'coop' });
      }
    }
  }

  _updateRace(dt, callbacks) {
    let leadX = 0;
    for (const r of this.racers) {
      if (r.exprTimer > 0) {
        r.exprTimer -= dt;
        if (r.exprTimer <= 0) r.expression = 'happy';
      }
      if (r.boostTimer > 0) r.boostTimer = Math.max(0, r.boostTimer - dt);
      if (r.slowTimer > 0) r.slowTimer = Math.max(0, r.slowTimer - dt);

      if (r.energy >= 100 && r.boostTimer <= 0) {
        r.energy = 0;
        r.boostTimer = 3.8;
        r.expression = 'sunglasses';
        if (callbacks.onBoost5C) callbacks.onBoost5C(r.x, r.y, r.id);
      }

      if (r.finished) {
        r.vx *= Math.pow(0.15, dt);
        r.x += r.vx * dt;
        r.wheelAngle += (r.vx * dt) / 14;
        leadX = Math.max(leadX, r.x);
        continue;
      }

      const speedFactor = r.boostTimer > 0 ? 1.38 : r.slowTimer > 0 ? 0.72 : 1.0;
      const targetVx = r.baseSpeed * speedFactor;
      r.vx += (targetVx - r.vx) * Math.min(1, dt * 7);
      r.x += r.vx * dt;
      r.wheelAngle += (r.vx * dt) / 14;

      // 垂直跳跃
      r.vy += 1520 * dt;
      r.y += r.vy * dt;
      if (r.y >= 0) {
        if (!r.onGround && r.vy > 180) {
          r.squashX = 1.16;
          r.squashY = 0.86;
        }
        r.y = 0;
        r.vy = 0;
        r.onGround = true;
        r.jumpsLeft = 2;
      }

      // 赛道道具与泡泡水洼/云朵弹簧
      for (const ob of r.obstacles) {
        if (ob.squash > 0) ob.squash = Math.max(0, ob.squash - dt * 4);
        const cx = ob.x + ob.width * 0.5;
        if (Math.abs(r.x - cx) < ob.width * 0.52) {
          if (ob.type === 'cloud' && !ob.triggered && r.y >= -30) {
            ob.triggered = true;
            ob.squash = 1;
            r.vy = -680;
            r.onGround = false;
            r.jumpsLeft = 2;
            r.energy = Math.min(100, r.energy + 18);
            if (callbacks.onCloudBounce) callbacks.onCloudBounce(cx, -14, r.id);
          } else if (ob.type === 'puddle' && !ob.triggered && r.y > -20 && r.boostTimer <= 0) {
            ob.triggered = true;
            r.slowTimer = 0.55;
            r.squashX = 1.14;
            r.squashY = 0.86;
            if (callbacks.onPuddleSplash) callbacks.onPuddleSplash(cx, 0, r.id);
          }
        } else if (ob.type === 'puddle' && !ob.triggered && !ob.cleared && r.x > ob.x + ob.width + 20) {
          ob.cleared = true;
          r.energy = Math.min(100, r.energy + 10);
        }
      }

      for (const item of r.items) {
        if (item.collected) continue;
        const dist = Math.hypot(r.x - item.x, r.y - 30 - item.y);
        if (dist < 54) {
          item.collected = true;
          r.stars += item.type === 'bolt' ? 2 : 1;
          r.energy = Math.min(100, r.energy + (item.type === 'bolt' ? 28 : 12));
          r.expression = 'starry';
          r.exprTimer = 0.45;
          if (callbacks.onItemPickup) callbacks.onItemPickup(item, r.id);
        }
      }

      r.squashX += (1 - r.squashX) * Math.min(1, dt * 10);
      r.squashY += (1 - r.squashY) * Math.min(1, dt * 10);
      const targetTilt = r.onGround ? 0 : Math.max(-0.24, Math.min(0.2, r.vy / 1500));
      r.tilt += (targetTilt - r.tilt) * Math.min(1, dt * 10);

      r.trail.push({ x: r.x - 36, y: r.y - 20, boost: r.boostTimer > 0 });
      while (r.trail.length > (r.boostTimer > 0 ? 18 : 10)) r.trail.shift();

      if (r.x >= this.finishX) {
        r.finished = true;
        r.finishTime = this.time;
        if (!this.raceWinner) {
          this.raceWinner = r.id;
        }
      }
      leadX = Math.max(leadX, r.x);
    }

    this.cameraX = Math.max(0, leadX - 280);

    // 任一车冲线后稍等 0.7 秒结束庆祝（双方均有可爱勋章）
    if (this.raceWinner && !this.completed) {
      const winnerObj = this.racers[this.raceWinner - 1];
      if (this.time - winnerObj.finishTime > 0.75 || this.racers.every((r) => r.finished)) {
        this.completed = true;
        if (callbacks.onFinish) callbacks.onFinish({ mode: 'race', winner: this.raceWinner });
      }
    }
  }
}
