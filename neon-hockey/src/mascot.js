/**
 * 理想毛绒 IP 公仔球拍、场馆背景萌宠装饰 & 啦啦队小公仔渲染模块
 * - 1P 球拍：「飞行员毛绒理子」（蓬松绒毛轮廓 + 飞行员护目镜 + 实时追球大眼睛）
 * - 2P 球拍：「没鸭力萌鸭」（奶黄毛绒轮廓 + 呆毛 + 粉色星环发卡 + 橘色扁嘴 + 实时追球大眼睛）
 * - 场馆背景装饰：中圈双公仔贴贴萌徽章、冰面半场公仔剪影与云朵爪印水印、四周毛绒啦啦队小观众！
 */

export function drawPlushPaddle(ctx, paddle, opts) {
  const {
    theme,
    isFrozen = false,
    hasOverdrive = false,
    isGiant = false,
    lookTarget = null,
    time = 0,
    glowSprite = null,
  } = opts;

  const isLight = theme.isLight;
  const pal = paddle.side === 1 ? theme.p1 : theme.p2;
  const character = paddle.side === 1 ? 'lizi' : 'duck';
  const r = paddle.radius;

  const flash = paddle.hitFlash || 0;
  const squashX = 1 + Math.sin(flash * Math.PI) * 0.14;
  const squashY = 1 - Math.sin(flash * Math.PI) * 0.11;

  if (glowSprite) {
    ctx.save();
    ctx.globalCompositeOperation = isLight ? 'source-over' : 'lighter';
    const gSize = r * (3.6 + flash * 0.95);
    ctx.globalAlpha = isLight ? 0.52 : 0.86;
    ctx.drawImage(glowSprite, paddle.x - gSize / 2, paddle.y - gSize / 2, gSize, gSize);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(paddle.x, paddle.y);
  ctx.scale(squashX, squashY);

  // 外圈发光星环底座（精准匹配碰撞边界）
  ctx.fillStyle = isLight ? 'rgba(255,255,255,0.92)' : 'rgba(15, 23, 42, 0.88)';
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = flash > 0.35 ? '#ffffff' : pal.primary;
  ctx.lineWidth = Math.max(4.5, r * 0.14);
  ctx.stroke();

  let lookX = 0;
  let lookY = 0;
  if (lookTarget) {
    const dx = lookTarget.x - paddle.x;
    const dy = lookTarget.y - paddle.y;
    const d = Math.hypot(dx, dy);
    if (d > 1) {
      lookX = (dx / d) * r * 0.06;
      lookY = (dy / d) * r * 0.06;
    }
  }

  const expr = isFrozen
    ? 'dizzy'
    : hasOverdrive || isGiant
      ? 'starry'
      : flash > 0.2
        ? 'happy'
        : 'normal';

  drawMiniPlushFace(ctx, 0, 0, r * 0.82, {
    character,
    theme,
    pal,
    expr,
    lookX,
    lookY,
    time: time + paddle.side * 1.4,
  });

  // 冰冻透明冰晶泡泡罩 / 暴走彩虹光圈
  if (isFrozen) {
    ctx.fillStyle = 'rgba(103, 232, 249, 0.24)';
    ctx.beginPath();
    ctx.arc(0, 0, r + 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, r + 6, time * 2, time * 2 + Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (hasOverdrive) {
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.arc(0, 0, r + 7 + Math.sin(time * 16) * 2.2, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 复用型毛绒公仔萌脸绘制（供球拍、中圈徽章、四周啦啦队共用）
 */
export function drawMiniPlushFace(ctx, cx, cy, faceR, opts = {}) {
  const {
    character = 'lizi',
    theme,
    pal,
    expr = 'normal', // normal | happy | starry | dizzy
    lookX = 0,
    lookY = 0,
    time = 0,
    showHalo = false,
  } = opts;

  ctx.save();
  ctx.translate(cx, cy);

  // 可选头顶悬浮小星环
  if (showHalo) {
    ctx.strokeStyle = character === 'lizi' ? '#5ce1e6' : '#fbbf24';
    ctx.lineWidth = Math.max(2, faceR * 0.12);
    ctx.beginPath();
    ctx.ellipse(0, -faceR * 1.18, faceR * 0.56, faceR * 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 蓬松毛绒身体
  const bodyGrad = ctx.createRadialGradient(-faceR * 0.25, -faceR * 0.28, faceR * 0.1, 0, 0, faceR * 1.12);
  if (character === 'lizi') {
    bodyGrad.addColorStop(0, theme && theme.id === 'picnic' ? '#ecfdf5' : '#e0f7ff');
    bodyGrad.addColorStop(0.55, theme && theme.id === 'picnic' ? '#6ee7b7' : '#7dd3fc');
    bodyGrad.addColorStop(1, (pal && pal.secondary) || '#0ea5e9');
  } else {
    bodyGrad.addColorStop(0, '#fefce8');
    bodyGrad.addColorStop(0.55, '#fde047');
    bodyGrad.addColorStop(1, '#f59e0b');
  }

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  const puffs = 14;
  for (let i = 0; i < puffs; i++) {
    const a1 = (i / puffs) * Math.PI * 2;
    const aMid = ((i + 0.5) / puffs) * Math.PI * 2;
    const a2 = ((i + 1) / puffs) * Math.PI * 2;
    const rIn = faceR * 0.94;
    const rOut = faceR * 1.05;
    if (i === 0) ctx.moveTo(Math.cos(a1) * rIn, Math.sin(a1) * rIn);
    ctx.quadraticCurveTo(Math.cos(aMid) * rOut, Math.sin(aMid) * rOut, Math.cos(a2) * rIn, Math.sin(a2) * rIn);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.78)';
  ctx.lineWidth = Math.max(1.4, faceR * 0.055);
  ctx.stroke();

  // 角色专属萌配饰
  if (character === 'lizi') {
    for (const s of [-1, 1]) {
      ctx.fillStyle = theme && theme.id === 'picnic' ? '#34d399' : '#38bdf8';
      ctx.beginPath();
      ctx.arc(s * faceR * 0.62, -faceR * 0.64, faceR * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbcfe8';
      ctx.beginPath();
      ctx.arc(s * faceR * 0.62, -faceR * 0.64, faceR * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
    // 飞行员护目镜
    ctx.fillStyle = '#334155';
    ctx.fillRect(-faceR * 0.66, -faceR * 0.56, faceR * 1.32, faceR * 0.13);
    for (const gx of [-0.28, 0.28]) {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(gx * faceR, -faceR * 0.52, faceR * 0.21, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(gx * faceR, -faceR * 0.52, faceR * 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(gx * faceR - faceR * 0.04, -faceR * 0.56, faceR * 0.045, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // 没鸭力头顶小翘毛 + 粉色星环发卡
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = Math.max(2.2, faceR * 0.11);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -faceR * 0.86);
    ctx.quadraticCurveTo(-faceR * 0.18, -faceR * 1.16, faceR * 0.14, -faceR * 1.08);
    ctx.stroke();

    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = Math.max(1.8, faceR * 0.08);
    ctx.beginPath();
    ctx.ellipse(faceR * 0.36, -faceR * 0.66, faceR * 0.22, faceR * 0.09, 0.35, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 新春福宠皮肤专属红金小福帽
  if (theme && theme.id === 'spring') {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(0, -faceR * 0.72, faceR * 0.42, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = Math.max(1.6, faceR * 0.07);
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -faceR * 1.12, faceR * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  // 腮红
  ctx.fillStyle = 'rgba(251, 113, 133, 0.56)';
  ctx.beginPath();
  ctx.ellipse(-faceR * 0.46, faceR * 0.22, faceR * 0.18, faceR * 0.11, 0, 0, Math.PI * 2);
  ctx.ellipse(faceR * 0.46, faceR * 0.22, faceR * 0.18, faceR * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();

  // 眼睛
  const eyeY = faceR * 0.04;
  const isBlink = expr === 'normal' && Math.sin(time * 1.9) > 0.965;
  if (expr === 'dizzy') {
    ctx.strokeStyle = '#0369a1';
    ctx.lineWidth = Math.max(1.8, faceR * 0.085);
    for (const ex of [-0.3, 0.3]) {
      ctx.beginPath();
      ctx.arc(ex * faceR, eyeY, faceR * 0.13, 0, Math.PI * 1.65);
      ctx.stroke();
    }
  } else if (expr === 'starry') {
    for (const ex of [-0.3, 0.3]) {
      _drawStarShape(ctx, ex * faceR, eyeY, faceR * 0.2, '#f59e0b');
    }
  } else if (expr === 'happy' || isBlink) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(2, faceR * 0.095);
    ctx.lineCap = 'round';
    for (const ex of [-0.3, 0.3]) {
      ctx.beginPath();
      ctx.arc(ex * faceR, eyeY + faceR * 0.06, faceR * 0.15, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  } else {
    for (const ex of [-0.3, 0.3]) {
      const exPos = ex * faceR;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(exPos + lookX, eyeY + lookY, faceR * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(exPos + lookX + faceR * 0.05, eyeY + lookY - faceR * 0.05, faceR * 0.065, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 嘴巴
  if (character === 'duck') {
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(0, faceR * 0.27, faceR * 0.24, faceR * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c2410c';
    ctx.lineWidth = Math.max(1, faceR * 0.045);
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(1.8, faceR * 0.085);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, faceR * 0.22, faceR * 0.14, 0.12 * Math.PI, 0.88 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 萌趣星环糖果冰球
 */
export function drawCandyStarPuck(ctx, puck, theme, time) {
  const isHot = puck.superCharge > 0.25;
  const primaryCol = isHot ? theme.puckHot : theme.puckMid;
  const r = puck.radius;

  ctx.save();
  ctx.translate(puck.x, puck.y);

  const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.28, r * 0.1, 0, 0, r);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.45, primaryCol);
  grad.addColorStop(1, isHot ? '#e11d48' : theme.puckRim || '#d97706');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = theme.isLight ? '#0f172a' : '#ffffff';
  ctx.lineWidth = Math.max(2.6, r * 0.16);
  ctx.stroke();

  ctx.save();
  ctx.rotate(time * (isHot ? 9 : 3.2));
  _drawStarShape(ctx, 0, 0, r * 0.54, '#ffffff');
  ctx.restore();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.34, -r * 0.34, r * 0.22, r * 0.12, -0.6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * 场馆外围梦幻气泡星空背景 + 四角啦啦队小公仔（进球时还会欢呼蹦跳！）
 */
export function drawArenaOuterBackdrop(ctx, viewW, viewH, court, theme, time, cheerSide = 0, cheerTimer = 0) {
  const isLight = theme.isLight;
  ctx.save();

  // 1. 柔和梦幻糖果光斑气泡（让球场外围区域充满萌趣氛围）
  const bokehSpots = [
    { x: viewW * 0.06, y: viewH * 0.22, r: 64, col: theme.p1.primary },
    { x: viewW * 0.09, y: viewH * 0.82, r: 52, col: theme.accent },
    { x: viewW * 0.94, y: viewH * 0.24, r: 64, col: theme.p2.primary },
    { x: viewW * 0.91, y: viewH * 0.80, r: 54, col: theme.puckMid },
    { x: viewW * 0.28, y: viewH * 0.06, r: 36, col: theme.p1.primary },
    { x: viewW * 0.72, y: viewH * 0.06, r: 36, col: theme.p2.primary },
  ];
  for (let i = 0; i < bokehSpots.length; i++) {
    const b = bokehSpots[i];
    const dy = Math.sin(time * 1.1 + i * 1.4) * 8;
    const g = ctx.createRadialGradient(b.x, b.y + dy, 2, b.x, b.y + dy, b.r);
    g.addColorStop(0, _withAlpha(b.col, isLight ? 0.2 : 0.16));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(b.x, b.y + dy, b.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. 顶部球台边框上方探出头的「迷你毛绒啦啦队小公仔」（全景与单屏都能看到！）
  const cheerR = Math.max(15, Math.min(24, court.h * 0.038));
  const topEdgeY = court.top - cheerR * 0.45;
  const cheerPositions = [
    { x: court.left + court.w * 0.11, y: topEdgeY, char: 'lizi', side: 1, phase: 0 },
    { x: court.left + court.w * 0.22, y: topEdgeY, char: 'lizi', side: 1, phase: 1.4 },
    { x: court.right - court.w * 0.22, y: topEdgeY, char: 'duck', side: 2, phase: 0.7 },
    { x: court.right - court.w * 0.11, y: topEdgeY, char: 'duck', side: 2, phase: 2.1 },
  ];

  // 如果两侧留白宽裕（全景屏）：非新春皮肤放左右外缘助威公仔；新春皮肤把外缘留给大红春联与鞭炮！
  if (court.left > cheerR * 3.1 && theme.id !== 'spring') {
    cheerPositions.push(
      { x: court.left - cheerR * 1.55, y: court.top + court.h * 0.16, char: 'lizi', side: 1, phase: 0.9 },
      { x: court.left - cheerR * 1.55, y: court.bottom - court.h * 0.16, char: 'lizi', side: 1, phase: 2.4 },
      { x: court.right + cheerR * 1.55, y: court.top + court.h * 0.16, char: 'duck', side: 2, phase: 1.6 },
      { x: court.right + cheerR * 1.55, y: court.bottom - court.h * 0.16, char: 'duck', side: 2, phase: 3.1 }
    );
  }

  // 新春福宠专属：左右喜庆大红春联、红金灯笼、动态火星串联鞭炮与福字中国结！
  if (theme.id === 'spring') {
    _drawSpringFestivalDecor(ctx, viewW, viewH, court, theme, time, cheerTimer > 0);
  }

  for (const ch of cheerPositions) {
    const isCheering = cheerTimer > 0 && cheerSide === ch.side;
    const bounce = isCheering
      ? Math.abs(Math.sin(time * 14 + ch.phase)) * 14
      : Math.sin(time * 2.8 + ch.phase) * 3;
    const pal = ch.side === 1 ? theme.p1 : theme.p2;

    // 挥舞的可爱小应援星星棒 / 粉红彩球
    ctx.save();
    const wandWave = Math.sin(time * (isCheering ? 16 : 4.2) + ch.phase) * 0.35;
    ctx.translate(ch.x + (ch.side === 1 ? cheerR * 0.95 : -cheerR * 0.95), ch.y - bounce + cheerR * 0.1);
    ctx.rotate(wandWave);
    _drawStarShape(ctx, 0, -cheerR * 0.55, cheerR * 0.34, isCheering ? '#fde047' : pal.primary);
    ctx.restore();

    drawMiniPlushFace(ctx, ch.x, ch.y - bounce, cheerR, {
      character: ch.char,
      theme,
      pal,
      expr: isCheering ? 'happy' : 'normal',
      time: time + ch.phase,
      showHalo: true,
    });

    if (isCheering) {
      ctx.fillStyle = '#fb7185';
      ctx.font = `900 ${Math.round(cheerR * 0.72)}px -apple-system, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('♥', ch.x, ch.y - bounce - cheerR * 1.55);
    }
  }

  ctx.restore();
}

/**
 * 冰场内可爱背景装饰：中圈双公仔贴贴徽章 + 半场萌宠气泡水印 + 软云小爪印
 */
export function drawCuteRinkStickers(ctx, court, theme, time, showCenterBadge = true) {
  const isLight = theme.isLight;
  ctx.save();

  // 1. 中圈「理子 × 没鸭力」贴贴双公仔萌徽章（新春皮肤附带金边大红福字斗方底纹！）
  if (showCenterBadge) {
    const centerR = court.h * 0.175;
    const miniR = centerR * 0.36;

    if (theme.id === 'spring') {
      ctx.save();
      ctx.translate(court.centerX, court.centerY);
      ctx.rotate(Math.PI / 4);
      const sq = centerR * 1.05;
      ctx.globalAlpha = isLight ? 0.24 : 0.28;
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-sq / 2, -sq / 2, sq, sq);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.strokeRect(-sq / 2, -sq / 2, sq, sq);
      ctx.restore();

      ctx.save();
      ctx.globalAlpha = isLight ? 0.28 : 0.3;
      ctx.fillStyle = '#fde047';
      ctx.font = `400 ${Math.round(centerR * 0.8)}px "SpringCoupletCalligraphy", "Xingkai SC", "Kaiti SC", "STKaiti", "Songti SC", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('福', court.centerX, court.centerY - centerR * 0.14);
      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = isLight ? 0.36 : 0.32;
    drawMiniPlushFace(ctx, court.centerX - miniR * 0.72, court.centerY + miniR * 0.16, miniR, {
      character: 'lizi',
      theme,
      pal: theme.p1,
      expr: 'happy',
      time,
    });
    drawMiniPlushFace(ctx, court.centerX + miniR * 0.72, court.centerY + miniR * 0.16, miniR, {
      character: 'duck',
      theme,
      pal: theme.p2,
      expr: 'happy',
      time: time + 1.2,
    });
    ctx.fillStyle = theme.id === 'spring' ? '#fde047' : '#ff7eb6';
    ctx.font = `900 ${Math.round(miniR * 0.78)}px -apple-system, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('♥', court.centerX, court.centerY - miniR * 1.0 + Math.sin(time * 3) * 2);
    ctx.restore();
  }

  // 2. 四角争球区升级为「星环软云 + 迷你萌宠水印」
  const spots = [
    { x: court.left + court.w * 0.22, y: court.top + court.h * 0.24, col: theme.p1.primary, char: 'lizi' },
    { x: court.left + court.w * 0.22, y: court.top + court.h * 0.76, col: theme.p1.primary, char: 'paw' },
    { x: court.left + court.w * 0.78, y: court.top + court.h * 0.24, col: theme.p2.primary, char: 'paw' },
    { x: court.left + court.w * 0.78, y: court.top + court.h * 0.76, col: theme.p2.primary, char: 'duck' },
  ];

  const r = court.h * 0.062;
  for (let i = 0; i < spots.length; i++) {
    const sp = spots[i];
    const dy = Math.sin(time * 1.8 + i) * 2.5;
    ctx.save();
    ctx.globalAlpha = isLight ? 0.2 : 0.16;

    // 柔光外圈
    ctx.strokeStyle = sp.col;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(sp.x, sp.y + dy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    if (sp.char === 'lizi' || sp.char === 'duck') {
      drawMiniPlushFace(ctx, sp.x, sp.y + dy, r * 0.62, {
        character: sp.char,
        theme,
        pal: sp.char === 'lizi' ? theme.p1 : theme.p2,
        expr: 'happy',
        time: time + i,
      });
    } else {
      // 可爱萌爪印水印
      _drawCutePaw(ctx, sp.x, sp.y + dy, r * 0.48, sp.col);
    }
    ctx.restore();
  }

  // 3. 冰面轻盈点缀（新春皮肤显示祥云 + 金元宝 + 迷你红灯笼；其余皮肤显示软云 + 小星星）
  const doodles = [
    { x: court.left + court.w * 0.36, y: court.top + court.h * 0.16, col: theme.p1.primary, kind: 'cloud' },
    { x: court.left + court.w * 0.64, y: court.top + court.h * 0.84, col: theme.p2.primary, kind: 'cloud' },
    { x: court.left + court.w * 0.38, y: court.top + court.h * 0.83, col: theme.puckMid, kind: 'star' },
    { x: court.left + court.w * 0.62, y: court.top + court.h * 0.17, col: theme.puckMid, kind: 'star' },
  ];
  for (let i = 0; i < doodles.length; i++) {
    const d = doodles[i];
    ctx.save();
    ctx.globalAlpha = isLight ? 0.2 : 0.17;
    if (theme.id === 'spring') {
      if (d.kind === 'cloud') {
        _drawMiniIngot(ctx, d.x, d.y + Math.sin(time * 1.5 + i) * 2.5, court.h * 0.032);
      } else {
        _drawMiniCloud(ctx, d.x, d.y + Math.sin(time * 1.4 + i) * 2, court.h * 0.034, '#fbbf24');
      }
    } else if (d.kind === 'cloud') {
      _drawMiniCloud(ctx, d.x, d.y + Math.sin(time * 1.4 + i) * 2, court.h * 0.036, d.col);
    } else {
      _drawStarShape(ctx, d.x, d.y, court.h * 0.024, d.col);
    }
    ctx.restore();
  }

  // 新春福宠单屏窄边距兜底：若外侧不足以挂大鞭炮，在球台左右上角内侧垂挂精致版豪华鞭炮串
  if (theme.id === 'spring' && court.left < 112) {
    ctx.save();
    ctx.globalAlpha = isLight ? 0.56 : 0.62;
    _drawFirecrackerString(ctx, court.left + 38, court.top + 12, 0.74, time, false);
    _drawFirecrackerString(ctx, court.right - 38, court.top + 12, 0.74, time + 1.1, false);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * 新春福宠专属春节场景外围装饰：万年红洒金书法春联、迎春红灯笼、豪华3D立体爆竹串、福字中国结
 */
function _drawSpringFestivalDecor(ctx, viewW, viewH, court, theme, time, excited) {
  const wideSide = court.left >= 112;
  const safeLeftSpace = court.left - court.goalDepth - 6;

  // 1. 左右万年红洒金毛笔书法春联
  if (safeLeftSpace >= 30) {
    const coupletW = wideSide ? Math.min(50, safeLeftSpace * 0.44) : Math.min(34, safeLeftSpace * 0.78);
    const coupletH = Math.min(court.h * 0.66, coupletW * 7.0);
    const cy = court.centerY + (wideSide ? 20 : 0);
    const leftX = wideSide ? Math.max(coupletW * 0.68, safeLeftSpace * 0.31) : safeLeftSpace * 0.5;
    const rightX = viewW - leftX;

    _drawSpringCouplet(ctx, leftX, cy, coupletW, coupletH, '福满理想家', theme.isLight);
    _drawSpringCouplet(ctx, rightX, cy, coupletW, coupletH, '欢歌迎新春', theme.isLight);

    // 春联正上方挂喜庆红金宫灯
    const lanternScale = wideSide ? 0.96 : 0.72;
    _drawFestiveLantern(ctx, leftX, cy - coupletH * 0.5 - 32 * lanternScale, lanternScale, time);
    _drawFestiveLantern(ctx, rightX, cy - coupletH * 0.5 - 32 * lanternScale, lanternScale, time + 0.9);
  }

  // 2. 豪华 3D 立体大红爆竹串（全景屏挂在春联内侧上方，带如意中国结、双层圆柱炮筒、爆裂星芒与红纸屑！）
  if (wideSide) {
    const fcXLeft = court.left - court.goalDepth - 28;
    const fcXRight = viewW - fcXLeft;
    _drawFirecrackerString(ctx, fcXLeft, court.top + 6, 0.96, time, excited);
    _drawFirecrackerString(ctx, fcXRight, court.top + 6, 0.96, time + 1.3, excited);

    // 下方左右挂书法「福」字中国结挂饰，上下呼应
    _drawFuKnotOrnament(ctx, fcXLeft, court.bottom - 76, 0.98, time);
    _drawFuKnotOrnament(ctx, fcXRight, court.bottom - 76, 0.98, time + 0.8);
  }

  // 3. 顶部左右空位点缀摇曳红金小宫灯
  const topLanternY = Math.max(24, court.top * 0.38);
  _drawFestiveLantern(ctx, court.left + court.w * 0.035, topLanternY, 0.62, time + 0.4);
  _drawFestiveLantern(ctx, court.right - court.w * 0.035, topLanternY, 0.62, time + 1.5);
}

/**
 * 万年红洒金宣纸 + 雕花木纹金卷轴 + 真实毛笔楷书立体描金春联
 */
function _drawSpringCouplet(ctx, cx, cy, w, h, text, isLight) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  const r = Math.min(7, w * 0.16);

  ctx.save();
  // 顶部丝绸挂绳
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.28, y - 3);
  ctx.lineTo(cx, y - 16);
  ctx.lineTo(cx + w * 0.28, y - 3);
  ctx.stroke();

  // 柔和红色暖光底影
  ctx.shadowColor = isLight ? 'rgba(153, 27, 27, 0.28)' : 'rgba(220, 38, 38, 0.48)';
  ctx.shadowBlur = 18;

  // 万年红宣纸渐变底
  const paperGrad = ctx.createLinearGradient(x, y, x + w, y + h);
  paperGrad.addColorStop(0, '#d92626');
  paperGrad.addColorStop(0.45, '#b91c1c');
  paperGrad.addColorStop(1, '#8c1117');
  ctx.fillStyle = paperGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.shadowBlur = 0;

  // 裁剪到联身内部绘制洒金金箔碎片 + 团花圆纹暗纹 + 烫金回纹角花
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.clip();

  // 1) 宣纸洒金金箔碎片（确定性分布，闪亮典雅不闪烁杂乱）
  for (let i = 0; i < 34; i++) {
    const fx = x + ((i * 37 + 13) % 100) * 0.01 * w;
    const fy = y + ((i * 61 + 7) % 100) * 0.01 * h;
    const fs = 1.4 + (i % 3) * 0.9;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(254, 240, 138, 0.42)' : 'rgba(251, 191, 36, 0.3)';
    ctx.save();
    ctx.translate(fx, fy);
    ctx.rotate((i * 1.1) % Math.PI);
    ctx.fillRect(-fs * 0.5, -fs * 0.35, fs, fs * 0.7);
    ctx.restore();
  }

  // 2) 每个字背后的古风团花圆形淡金暗纹
  const chars = Array.from(text);
  const padY = 18;
  const stepY = (h - padY * 2) / chars.length;
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.16)';
  ctx.lineWidth = 1.2;
  chars.forEach((_, idx) => {
    const charY = y + padY + stepY * (idx + 0.5);
    ctx.beginPath();
    ctx.arc(cx, charY, Math.min(w * 0.38, stepY * 0.42), 0, Math.PI * 2);
    ctx.stroke();
  });

  // 3) 内层双线鎏金边框与四角回纹饰边
  ctx.strokeStyle = 'rgba(254, 240, 138, 0.65)';
  ctx.lineWidth = 1.3;
  ctx.strokeRect(x + 4.5, y + 5, w - 9, h - 10);

  const cSz = Math.min(9, w * 0.22);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.6;
  const corners = [
    [x + 4.5, y + 5, 1, 1],
    [x + w - 4.5, y + 5, -1, 1],
    [x + 4.5, y + h - 5, 1, -1],
    [x + w - 4.5, y + h - 5, -1, -1],
  ];
  for (const [bx, by, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(bx, by + sy * cSz);
    ctx.lineTo(bx + sx * cSz, by + sy * cSz);
    ctx.lineTo(bx + sx * cSz, by);
    ctx.stroke();
  }
  ctx.restore();

  // 外缘主金边
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.stroke();

  // 上下雕花红木鎏金卷轴端头
  const drawRoller = (ry) => {
    const rw = w + 12;
    const rg = ctx.createLinearGradient(cx - rw / 2, ry, cx + rw / 2, ry);
    rg.addColorStop(0, '#92400e');
    rg.addColorStop(0.18, '#fde047');
    rg.addColorStop(0.5, '#7c2d12');
    rg.addColorStop(0.82, '#fde047');
    rg.addColorStop(1, '#92400e');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.roundRect(cx - rw / 2, ry - 4.5, rw, 9, 4.5);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1;
    ctx.stroke();
  };
  drawRoller(y);
  drawRoller(y + h);

  // 真实毛笔楷书春联鎏金大字（多层立体描金+深红墨影）
  const fontSz = Math.max(18, Math.min(w * 0.78, stepY * 0.84));
  ctx.font = `400 ${Math.round(fontSz)}px "SpringCoupletCalligraphy", "Xingkai SC", "Kaiti SC", "STKaiti", "Songti SC", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  chars.forEach((ch, idx) => {
    const charY = y + padY + stepY * (idx + 0.5);
    // 1) 深绛红立体字底影
    ctx.fillStyle = 'rgba(58, 4, 8, 0.78)';
    ctx.fillText(ch, cx + 1.6, charY + 2.2);

    // 2) 细金外描边增强笔锋饱胀感
    ctx.strokeStyle = 'rgba(124, 45, 18, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.strokeText(ch, cx, charY);

    // 3) 鎏金渐变毛笔笔触填充
    const inkGrad = ctx.createLinearGradient(cx, charY - fontSz * 0.45, cx, charY + fontSz * 0.45);
    inkGrad.addColorStop(0, '#fffef2');
    inkGrad.addColorStop(0.45, '#fde047');
    inkGrad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = inkGrad;
    ctx.fillText(ch, cx, charY);
  });

  // 底部精致金珠 + 红色双股穗子
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(cx, y + h + 8, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx, y + h + 11);
  ctx.lineTo(cx, y + h + 26);
  ctx.moveTo(cx - 3, y + h + 13);
  ctx.lineTo(cx - 5, y + h + 24);
  ctx.moveTo(cx + 3, y + h + 13);
  ctx.lineTo(cx + 5, y + h + 24);
  ctx.stroke();

  ctx.restore();
}

/**
 * 豪华立体双层大红爆竹串（如意中国结 + 烫金吉字牌 + 18枚3D圆柱红金炮筒 + 动态爆裂电光与飞舞红纸屑！）
 */
function _drawFirecrackerString(ctx, ax, ay, scale, time, excited) {
  const sway = Math.sin(time * (excited ? 14 : 2.1)) * (excited ? 0.13 : 0.045);
  ctx.save();
  ctx.translate(ax, ay);
  ctx.rotate(sway);
  ctx.scale(scale, scale);

  // 1. 顶部金色挂环 + 精致立体如意中国结
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(0, 5, 5.5, 0, Math.PI * 2);
  ctx.stroke();

  // 如意结左右圆耳
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 3.2;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(s * 12, 22, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 3.2;
  }

  // 中央烫金「吉」字小红菱牌
  ctx.save();
  ctx.translate(0, 22);
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(-10.5, -10.5, 21, 21);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2;
  ctx.strokeRect(-10.5, -10.5, 21, 21);
  ctx.restore();

  ctx.fillStyle = '#fef08a';
  ctx.font = '400 13px "SpringCoupletCalligraphy", "Xingkai SC", "Kaiti SC", "STKaiti", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('吉', 0, 23);

  // 金珠过渡饰件
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(0, 38, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // 2. 编织麻绳主引线（微波形蜿蜒向下）
  const rows = 9;
  const startY = 44;
  const rowStep = 13.5;
  const spineEnd = startY + rows * rowStep + 10;

  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 39);
  for (let y = 44; y <= spineEnd; y += 8) {
    ctx.lineTo(Math.sin(y * 0.25) * 2.2, y);
  }
  ctx.stroke();
  ctx.strokeStyle = '#fef08a';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // 辅助绘制单枚 3D 圆柱质感大红爆竹筒
  const drawCylinder = (ox, oy, angle, len, thick, isBack) => {
    ctx.save();
    ctx.translate(ox, oy);
    ctx.rotate(angle);

    // 弯曲的浅金小引信连接到主绳
    ctx.strokeStyle = '#fde68a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-len * 0.52, 0);
    ctx.quadraticCurveTo(-len * 0.68, -3, -len * 0.78, 1);
    ctx.stroke();

    // 3D 圆柱立体明暗渐变炮身
    const cylGrad = ctx.createLinearGradient(0, -thick / 2, 0, thick / 2);
    if (isBack) {
      cylGrad.addColorStop(0, '#991b1b');
      cylGrad.addColorStop(0.35, '#dc2626');
      cylGrad.addColorStop(1, '#6b0f12');
    } else {
      cylGrad.addColorStop(0, '#b91c1c');
      cylGrad.addColorStop(0.28, '#ff5252');
      cylGrad.addColorStop(0.45, '#fca5a5'); // 饱满圆柱高光条
      cylGrad.addColorStop(0.65, '#ef4444');
      cylGrad.addColorStop(1, '#7f1d1d');
    }
    ctx.fillStyle = cylGrad;
    ctx.beginPath();
    ctx.roundRect(-len / 2, -thick / 2, len, thick, 3.2);
    ctx.fill();

    // 两端烫金封口 + 中央细金纹环
    const goldGrad = ctx.createLinearGradient(0, -thick / 2, 0, thick / 2);
    goldGrad.addColorStop(0, '#b45309');
    goldGrad.addColorStop(0.4, '#fef08a');
    goldGrad.addColorStop(1, '#92400e');
    ctx.fillStyle = goldGrad;
    ctx.fillRect(-len / 2, -thick / 2, 3.6, thick);
    ctx.fillRect(len / 2 - 3.6, -thick / 2, 3.6, thick);
    if (!isBack) {
      ctx.fillRect(-1.2, -thick / 2, 2.4, thick);
    }

    // 炮口椭圆截面阴影（增加真实圆柱立体感）
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.ellipse(len / 2 - 0.5, 0, 1.5, thick * 0.36, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  };

  // 3. 后排饱满衬底炮筒（营造整串蓬松丰厚体积感！）
  for (let i = 0; i < rows; i++) {
    const py = startY + i * rowStep + 4;
    const s = i % 2 === 0 ? 1 : -1;
    drawCylinder(s * 12, py, s * 0.65, 22, 8.2, true);
  }

  // 4. 前排高光立体大红爆竹（左右对称交错盛放，越靠上越丰满！）
  for (let i = 0; i < rows; i++) {
    const py = startY + i * rowStep;
    const flare = 1 - i * 0.015;
    drawCylinder(-11 * flare, py, Math.PI - 0.42 - (i % 2) * 0.14, 24 * flare, 9.2, false);
    drawCylinder(11 * flare, py + 5.5, 0.42 + (i % 2) * 0.14, 24 * flare, 9.2, false);
  }

  // 5. 底部动态「噼里啪啦」爆裂闪光、金火花弧线与飘舞红炮纸屑！
  const burstY = spineEnd + 6;
  const popPulse = 0.65 + 0.35 * Math.sin(time * (excited ? 28 : 16));

  // 暖橙红火光晕
  const glowR = (excited ? 34 : 24) * popPulse;
  const bg = ctx.createRadialGradient(0, burstY, 2, 0, burstY, glowR);
  bg.addColorStop(0, 'rgba(255, 255, 235, 0.95)');
  bg.addColorStop(0.35, 'rgba(253, 224, 71, 0.72)');
  bg.addColorStop(0.7, 'rgba(239, 68, 68, 0.32)');
  bg.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, burstY, glowR, 0, Math.PI * 2);
  ctx.fill();

  // 多射线耀眼爆裂星芒
  const rays = excited ? 12 : 8;
  ctx.strokeStyle = '#fef08a';
  ctx.lineCap = 'round';
  for (let r = 0; r < rays; r++) {
    const ang = (r / rays) * Math.PI * 2 + time * 3.5;
    const len = (excited ? 18 : 12) * (0.55 + 0.45 * Math.sin(time * 22 + r * 2.3));
    ctx.lineWidth = r % 2 === 0 ? 2.2 : 1.3;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * 3, burstY + Math.sin(ang) * 3);
    ctx.lineTo(Math.cos(ang) * len, burstY + Math.sin(ang) * len);
    ctx.stroke();
  }

  // 四溅曲线金火星
  const sparks = excited ? 10 : 6;
  for (let k = 0; k < sparks; k++) {
    const phase = (time * 2.4 + k * 0.37) % 1;
    const dir = ((k % 2 === 0 ? 1 : -1) * (0.4 + (k % 3) * 0.45));
    const sx = dir * phase * (excited ? 32 : 22);
    const sy = burstY - Math.sin(phase * Math.PI) * 12 + phase * phase * 22;
    ctx.globalAlpha = Math.max(0, 1 - phase);
    ctx.fillStyle = k % 2 === 0 ? '#fffbeb' : '#fb923c';
    ctx.beginPath();
    ctx.arc(sx, sy, (1 - phase * 0.5) * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // 飞舞飘落的喜庆红炮纸屑！
  for (let c = 0; c < 6; c++) {
    const phase = (time * 1.15 + c * 0.19) % 1;
    const cx = Math.sin(c * 2.4 + phase * 5) * (12 + phase * 18);
    const cy = burstY - 6 + phase * 34;
    ctx.save();
    ctx.globalAlpha = Math.max(0, (1 - phase) * 0.88);
    ctx.translate(cx, cy);
    ctx.rotate(time * 5 + c * 1.7);
    ctx.fillStyle = c % 3 === 0 ? '#fde047' : '#ef4444';
    ctx.fillRect(-3.2, -1.8, 6.4, 3.6);
    ctx.restore();
  }

  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, burstY, 4.2 * popPulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function _drawFestiveLantern(ctx, cx, cy, scale, time) {
  const sway = Math.sin(time * 1.9 + cx) * 0.07;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(sway);
  ctx.scale(scale, scale);

  const g = ctx.createRadialGradient(0, 6, 3, 0, 6, 34);
  g.addColorStop(0, 'rgba(251, 191, 36, 0.36)');
  g.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 6, 34, 0, Math.PI * 2);
  ctx.fill();

  const lg = ctx.createLinearGradient(0, -14, 0, 22);
  lg.addColorStop(0, '#ef4444');
  lg.addColorStop(1, '#b91c1c');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.ellipse(0, 4, 17, 14, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(0, 4, 8, 14, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-8, -12, 16, 4);
  ctx.fillRect(-7, 16, 14, 4);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 20);
  ctx.lineTo(0, 32);
  ctx.stroke();
  ctx.restore();
}

function _drawFuKnotOrnament(ctx, cx, cy, scale, time) {
  const sway = Math.sin(time * 2.1 + cx) * 0.06;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(sway);
  ctx.scale(scale, scale);

  ctx.save();
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(-16, -16, 32, 32);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 2.2;
  ctx.strokeRect(-16, -16, 32, 32);
  ctx.restore();

  ctx.fillStyle = '#fef08a';
  ctx.font = '400 20px "SpringCoupletCalligraphy", "Xingkai SC", "Kaiti SC", "STKaiti", "Songti SC", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('福', 0, 1);

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 23);
  ctx.lineTo(0, 42);
  ctx.moveTo(-4, 28);
  ctx.lineTo(-6, 40);
  ctx.moveTo(4, 28);
  ctx.lineTo(6, 40);
  ctx.stroke();
  ctx.restore();
}

function _drawMiniIngot(ctx, cx, cy, r) {
  ctx.save();
  ctx.translate(cx, cy);
  // 元宝船身
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.moveTo(-r * 1.1, -r * 0.15);
  ctx.quadraticCurveTo(0, r * 0.95, r * 1.1, -r * 0.15);
  ctx.quadraticCurveTo(0, r * 0.2, -r * 1.1, -r * 0.15);
  ctx.closePath();
  ctx.fill();
  // 中央金锭圆顶
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.2, r * 0.56, r * 0.34, 0, Math.PI, 0);
  ctx.fill();
  ctx.restore();
}

function _drawCutePaw(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.22, r * 0.52, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  const toes = [
    { x: -0.52, y: -0.22 },
    { x: -0.18, y: -0.48 },
    { x: 0.18, y: -0.48 },
    { x: 0.52, y: -0.22 },
  ];
  for (const t of toes) {
    ctx.beginPath();
    ctx.arc(cx + t.x * r, cy + t.y * r, r * 0.21, 0, Math.PI * 2);
    ctx.fill();
  }
}

function _drawMiniCloud(ctx, cx, cy, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx - r * 0.6, cy + r * 0.12, r * 0.48, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.6, cy + r * 0.12, r * 0.48, 0, Math.PI * 2);
  ctx.arc(cx - r * 0.2, cy - r * 0.2, r * 0.56, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.24, cy - r * 0.14, r * 0.5, 0, Math.PI * 2);
  ctx.fill();
}

function _drawStarShape(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.46;
    const ang = (i * Math.PI) / 5 - Math.PI / 2;
    const px = cx + Math.cos(ang) * rad;
    const py = cy + Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function _withAlpha(hex, alpha) {
  if (hex && hex.startsWith('#') && hex.length === 7) {
    return `rgba(${parseInt(hex.slice(1, 3), 16)},${parseInt(hex.slice(3, 5), 16)},${parseInt(hex.slice(5, 7), 16)},${alpha})`;
  }
  return hex;
}
