/**
 * 离屏点阵文字烟花采样器
 * 将「2027」「平安」「顺遂」「福」「如意」「大吉」等新春祝福词转为高美感归一化粒子点集
 */

const cache = new Map();

export function sampleWordPoints(word) {
  if (cache.has(word)) return cache.get(word);

  const canvas = document.createElement('canvas');
  const w = 260;
  const h = 110;
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = word.length <= 1 ? 82 : word.length === 2 ? 68 : 60;
  ctx.font = `900 ${fontSize}px -apple-system, BlinkMacSystemFont, "PingFang SC", "STKaiti", "Kaiti SC", sans-serif`;
  ctx.fillText(word, w / 2, h / 2);

  const img = ctx.getImageData(0, 0, w, h).data;
  const step = 4;
  const raw = [];
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      const alpha = img[(y * w + x) * 4 + 3];
      if (alpha > 140) {
        raw.push({
          nx: (x - w / 2) / (w * 0.45),
          ny: (y - h / 2) / (h * 0.45),
        });
      }
    }
  }

  // 控制最大点数在 ~130 颗，保证多枚字样烟花同放也丝滑满帧
  const maxPoints = 135;
  let points = raw;
  if (raw.length > maxPoints) {
    const stride = raw.length / maxPoints;
    points = [];
    for (let i = 0; i < maxPoints; i++) {
      points.push(raw[Math.floor(i * stride)]);
    }
  }

  cache.set(word, points);
  return points;
}
