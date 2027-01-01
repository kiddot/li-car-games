/**
 * 理想毛绒 IP 公仔 & Q 版星环能量小车原创矢量画师模块
 * 角色设定（纯代码原创手绘，可爱治愈、绝不丑化、无任何第三方版权风险）：
 * 1. 「星环飞行员理子」：蓬松云朵蓝毛绒圆团子、头顶发光迷你星环、飞行员护目镜、灵动颜艺大眼
 * 2. 「没鸭力萌鸭」：奶黄绒毛胖小鸭、可爱橘色小嘴、头顶呆毛与迷你星环发卡、摇摆小翅膀
 * 3. 「Q 版星环能量小车」：车头标志性贯穿星环灯带、Q 弹软悬挂、霓虹发光车轮、5C 彩虹飞行光翼
 */

export function drawPlushMascot(ctx, x, y, radius, opts = {}) {
  const {
    character = 'lizi', // 'lizi' | 'duck'
    expression = 'happy', // 'happy' | 'cheer' | 'starry' | 'sunglasses'
    time = 0,
    squashX = 1,
    squashY = 1,
    facing = 1,
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(squashX * facing, squashY);

  // 1. 头顶悬浮发光迷你理想「星环光圈」
  const haloY = -radius * 1.24 + Math.sin(time * 5.2) * 2.5;
  ctx.save();
  ctx.strokeStyle = character === 'lizi' ? '#38bdf8' : '#fbbf24';
  ctx.lineWidth = Math.max(2.6, radius * 0.14);
  ctx.beginPath();
  ctx.ellipse(0, haloY, radius * 0.62, radius * 0.17, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(1.1, radius * 0.06);
  ctx.stroke();
  ctx.restore();

  // 2. 毛绒蓬松身体轮廓（多瓣柔和波浪圆，营造 3D 毛绒玩偶质感！）
  const bodyGrad = ctx.createRadialGradient(-radius * 0.25, -radius * 0.3, radius * 0.12, 0, 0, radius * 1.12);
  if (character === 'lizi') {
    bodyGrad.addColorStop(0, '#e0f7ff');
    bodyGrad.addColorStop(0.5, '#7dd3fc');
    bodyGrad.addColorStop(1, '#0284c7');
  } else {
    bodyGrad.addColorStop(0, '#fef9c3');
    bodyGrad.addColorStop(0.52, '#fde047');
    bodyGrad.addColorStop(1, '#f59e0b');
  }

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  const puffs = 14;
  for (let i = 0; i <= puffs; i++) {
    const a1 = (i / puffs) * Math.PI * 2;
    const a2 = ((i + 0.5) / puffs) * Math.PI * 2;
    const rOut = radius * 1.07;
    const rIn = radius * 0.96;
    const x1 = Math.cos(a1) * rIn;
    const y1 = Math.sin(a1) * rIn;
    const cx = Math.cos(a2) * rOut;
    const cy = Math.sin(a2) * rOut;
    const a3 = ((i + 1) / puffs) * Math.PI * 2;
    const x2 = Math.cos(a3) * rIn;
    const y2 = Math.sin(a3) * rIn;
    if (i === 0) ctx.moveTo(x1, y1);
    ctx.quadraticCurveTo(cx, cy, x2, y2);
  }
  ctx.closePath();
  ctx.fill();

  // 绒毛柔和外描边
  ctx.strokeStyle = character === 'lizi' ? 'rgba(255,255,255,0.72)' : 'rgba(255,251,235,0.85)';
  ctx.lineWidth = Math.max(1.8, radius * 0.08);
  ctx.stroke();

  // 3. 角色专属配饰
  if (character === 'lizi') {
    // 可爱毛绒小耳朵
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(side * radius * 0.64, -radius * 0.72, radius * 0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f9a8d4';
      ctx.beginPath();
      ctx.arc(side * radius * 0.64, -radius * 0.72, radius * 0.14, 0, Math.PI * 2);
      ctx.fill();
    }
    // 飞行员酷炫小护目镜（挂在额头上）
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-radius * 0.78, -radius * 0.56, radius * 1.56, radius * 0.16);
    for (const gx of [-0.32, 0.32]) {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(gx * radius, -radius * 0.52, radius * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(gx * radius, -radius * 0.52, radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
      // 镜片高光
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(gx * radius - radius * 0.05, -radius * 0.57, radius * 0.05, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // 没鸭力呆萌头顶小翘毛
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = Math.max(2.5, radius * 0.14);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -radius * 0.94);
    ctx.quadraticCurveTo(-radius * 0.16, -radius * 1.24, radius * 0.12, -radius * 1.18);
    ctx.stroke();
  }

  // 4. 举起欢呼的小短手 / 小翅膀
  const wave = expression === 'cheer' || expression === 'starry' ? Math.sin(time * 18) * 0.45 - 0.55 : Math.sin(time * 4) * 0.12;
  ctx.fillStyle = character === 'lizi' ? '#7dd3fc' : '#facc15';
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * radius * 0.92, radius * 0.08);
    ctx.rotate(side * wave);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.26, radius * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 5. 粉嫩脸颊腮红
  ctx.fillStyle = 'rgba(251, 113, 133, 0.52)';
  ctx.beginPath();
  ctx.ellipse(-radius * 0.48, radius * 0.18, radius * 0.18, radius * 0.11, 0, 0, Math.PI * 2);
  ctx.ellipse(radius * 0.48, radius * 0.18, radius * 0.18, radius * 0.11, 0, 0, Math.PI * 2);
  ctx.fill();

  // 6. 灵动表情大眼（支持自动眨眼、弯弯笑眼、星星眼、5C 炫酷墨镜！）
  const isBlinking = expression === 'happy' && Math.sin(time * 2.1) > 0.96;
  const eyeY = radius * 0.02;

  if (expression === 'sunglasses') {
    // 5C 彩虹超充炫酷墨镜
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-radius * 0.62, eyeY - radius * 0.16, radius * 0.54, radius * 0.34);
    ctx.fillRect(radius * 0.08, eyeY - radius * 0.16, radius * 0.54, radius * 0.34);
    ctx.fillRect(-radius * 0.12, eyeY - radius * 0.06, radius * 0.24, radius * 0.08);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(-radius * 0.62, eyeY - radius * 0.16, radius * 0.54, radius * 0.34);
    ctx.strokeRect(radius * 0.08, eyeY - radius * 0.16, radius * 0.54, radius * 0.34);
  } else if (expression === 'cheer' || isBlinking) {
    // 弯弯开心笑眼 ^ ^
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(2.2, radius * 0.1);
    ctx.lineCap = 'round';
    for (const ex of [-0.32, 0.32]) {
      ctx.beginPath();
      ctx.arc(ex * radius, eyeY + radius * 0.05, radius * 0.15, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  } else if (expression === 'starry') {
    // 吃到星星时的闪烁星星眼 ★ ★
    for (const ex of [-0.32, 0.32]) {
      _drawTinyStar(ctx, ex * radius, eyeY, radius * 0.2, '#f59e0b');
    }
  } else {
    // 水灵大眼睛
    for (const ex of [-0.32, 0.32]) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(ex * radius, eyeY, radius * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex * radius + radius * 0.05, eyeY - radius * 0.05, radius * 0.065, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 7. 嘴巴 / 没鸭力橙色小扁嘴
  if (character === 'duck') {
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.ellipse(radius * 0.06, radius * 0.24, radius * 0.24, radius * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c2410c';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  } else {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(2, radius * 0.09);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, radius * 0.2, radius * 0.14, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * 绘制 Q 版理想星环能量小车 + 车内毛绒公仔
 */
export function drawHaloCar(ctx, x, y, scale, opts = {}) {
  const {
    primaryColor = '#38bdf8',
    secondaryColor = '#0284c7',
    passengers = ['lizi', 'duck'], // 协作模式坐两只，竞速模式各坐一只
    expression = 'happy',
    boostActive = false,
    tilt = 0,
    wheelAngle = 0,
    squashX = 1,
    squashY = 1,
    time = 0,
  } = opts;

  const w = 112 * scale;
  const h = 44 * scale;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  ctx.scale(squashX, squashY);

  // 1. 5C 超充彩虹飞行光翼与旋转星环护盾
  if (boostActive) {
    ctx.save();
    const shieldGrad = ctx.createRadialGradient(0, -h * 0.55, w * 0.25, 0, -h * 0.55, w * 0.92);
    shieldGrad.addColorStop(0, 'rgba(56, 189, 248, 0.05)');
    shieldGrad.addColorStop(0.75, 'rgba(56, 189, 248, 0.24)');
    shieldGrad.addColorStop(1, 'rgba(244, 114, 182, 0.0)');
    ctx.fillStyle = shieldGrad;
    ctx.beginPath();
    ctx.ellipse(0, -h * 0.52, w * 0.9, h * 1.48, 0, 0, Math.PI * 2);
    ctx.fill();

    // 彩虹尾焰喷射
    const flameLen = w * (0.65 + Math.sin(time * 28) * 0.16);
    const rainbow = ['#38bdf8', '#a78bfa', '#f472b6', '#fbbf24'];
    rainbow.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(-w * 0.48, -h * (0.28 + i * 0.14));
      ctx.lineTo(-w * 0.48 - flameLen * (1 - i * 0.1), -h * (0.35 + i * 0.14));
      ctx.lineTo(-w * 0.48, -h * (0.42 + i * 0.14));
      ctx.closePath();
      ctx.fill();
    });
    ctx.restore();
  }

  // 2. 车内探出头的毛绒公仔（先画在敞篷车厢上，被车身下半部分温柔包住！）
  const mascotR = 20 * scale;
  if (passengers.length >= 2) {
    drawPlushMascot(ctx, -w * 0.16, -h * 0.96, mascotR * 0.94, {
      character: passengers[0],
      expression: boostActive ? 'sunglasses' : expression,
      time,
    });
    drawPlushMascot(ctx, w * 0.14, -h * 0.92, mascotR * 0.88, {
      character: passengers[1],
      expression: boostActive ? 'sunglasses' : expression,
      time: time + 0.7,
    });
  } else {
    drawPlushMascot(ctx, 0, -h * 0.98, mascotR * 1.04, {
      character: passengers[0] || 'lizi',
      expression: boostActive ? 'sunglasses' : expression,
      time,
    });
  }

  // 3. 敞篷星环流线车身（圆润奶萌新能源车造型）
  const bodyGrad = ctx.createLinearGradient(0, -h, 0, 0);
  bodyGrad.addColorStop(0, '#ffffff');
  bodyGrad.addColorStop(0.28, primaryColor);
  bodyGrad.addColorStop(1, secondaryColor);

  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-w * 0.46, -h * 0.18);
  ctx.quadraticCurveTo(-w * 0.52, -h * 0.75, -w * 0.34, -h * 0.82);
  ctx.lineTo(w * 0.24, -h * 0.82);
  ctx.quadraticCurveTo(w * 0.52, -h * 0.74, w * 0.52, -h * 0.25);
  ctx.quadraticCurveTo(w * 0.5, -h * 0.08, w * 0.36, -h * 0.08);
  ctx.lineTo(-w * 0.38, -h * 0.08);
  ctx.quadraticCurveTo(-w * 0.48, -h * 0.08, -w * 0.46, -h * 0.18);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = Math.max(1.8, 2.2 * scale);
  ctx.stroke();

  // 4. 标志性车头「贯穿式发光星环灯带」（理想灵魂标志！）
  ctx.save();
  const haloCol = boostActive ? '#fde047' : '#ffffff';
  ctx.strokeStyle = boostActive ? '#fbbf24' : '#7dd3fc';
  ctx.lineWidth = Math.max(5, 7 * scale);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(w * 0.28, -h * 0.56);
  ctx.quadraticCurveTo(w * 0.47, -h * 0.54, w * 0.5, -h * 0.4);
  ctx.stroke();

  ctx.strokeStyle = haloCol;
  ctx.lineWidth = Math.max(2.2, 3 * scale);
  ctx.stroke();
  ctx.restore();

  // 车尾红色小星环尾灯
  ctx.strokeStyle = '#ff4d6d';
  ctx.lineWidth = Math.max(3, 4 * scale);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-w * 0.47, -h * 0.44);
  ctx.lineTo(-w * 0.38, -h * 0.52);
  ctx.stroke();

  // 5. 两个旋转霓虹发光车轮
  const wheelR = 14.5 * scale;
  for (const wx of [-w * 0.28, w * 0.28]) {
    ctx.save();
    ctx.translate(wx, -wheelR * 0.18);
    ctx.rotate(wheelAngle);

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = Math.max(2.4, 3 * scale);
    ctx.stroke();

    // 旋转轮辐
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * wheelR * 0.62, Math.sin(a) * wheelR * 0.62);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

function _drawTinyStar(ctx, cx, cy, r, color) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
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
