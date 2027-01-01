/**
 * 《火树银花 · 非遗打铁花》核心配置
 * - 赛事合规：B赛道氛围场景方向，原创作者信息展示于「设置」菜单中
 * - 车机适配：完整支持全景屏/双联屏/后排屏与系统深浅模式（墨夜鎏金 / 丹青宣纸）实时切换
 */

export const CREATOR_INFO = {
  title: '火树银花 · 非遗打铁花',
  subtitle: 'IRON FLOWER & NEW YEAR PANORAMA',
  // 请替换为你的理想社区投稿账号昵称（需与理想社区发帖账号完全一致）
  nickname: '理想同学',
  eventTag: '#理想大屏AI创意大赛',
  track: 'B赛道 · 氛围场景方向',
  version: 'v1.0',
  description:
    '专为理想汽车车机大屏打造的沉浸式非遗打铁花与新春全景交互画卷：指尖滑屏泼洒千度铁花、点击绽放祝福烟花、上滑放飞祈福孔明灯，支持深浅模式实时跟随与蓝牙手柄操控。',
};

export const SCENE_MODES = {
  iron: {
    id: 'iron',
    name: '铁花盛典',
    short: '打铁花',
    hint: '滑屏泼洒千度铁花 · 点击放烟花 · 底部上滑放孔明灯',
    autoInterval: 3.4,
  },
  fireworks: {
    id: 'fireworks',
    name: '烟火长卷',
    short: '祝福烟火',
    hint: '点击任意夜空绽放国风礼花与 2027 祝福字烟花',
    autoInterval: 2.1,
  },
  lanterns: {
    id: 'lanterns',
    name: '祈福灯海',
    short: '孔明灯海',
    hint: '上滑或点击放飞祈福孔明灯 · 滑屏撒下金色星河',
    autoInterval: 2.8,
  },
  countdown: {
    id: 'countdown',
    name: '新年倒计时',
    short: '跨年时钟',
    hint: '大屏仪式感倒计时 · 随时滑屏打铁花与点放礼花',
    autoInterval: 3.8,
  },
};

export const BLESSINGS = [
  '岁岁平安',
  '万事顺遂',
  '阖家团圆',
  '出行平安',
  '一路生花',
  '2027大吉',
];

export const TEXT_FIREWORK_WORDS = ['2027', '平安', '顺遂', '福', '如意', '大吉'];

export const COLOR_PALETTES = {
  dark: {
    isLight: false,
    bgTop: '#020308',
    bgMid: '#070b18',
    bgHorizon: '#13162b',
    waterTop: '#090c1a',
    waterBottom: '#020308',
    mountainFar: '#0c1124',
    mountainNear: '#060813',
    roofSilhouette: '#04050c',
    starColor: '#fffbeb',
    moonGlow: 'rgba(255, 224, 150, 0.22)',
    moonCore: '#fff7d6',
    goldPrimary: '#ffd166',
    goldHot: '#fffdf2',
    goldOrange: '#ff7b29',
    goldDeep: '#e03e2d',
    lanternBodyTop: '#ff6b35',
    lanternBodyBottom: '#b91c1c',
    lanternGlow: '#ff9e2c',
    lanternText: '#fff3c4',
    hudStroke: 'rgba(2, 4, 10, 0.85)',
    countdownTitle: '#fde68a',
    countdownDigits: '#fffdf5',
    countdownGlow: 'rgba(251, 191, 36, 0.55)',
    fireworkPalettes: [
      ['#fffdf2', '#ffd166', '#ff7b29'],
      ['#fff1f2', '#fb7185', '#e11d48'],
      ['#ecfeff', '#38bdf8', '#818cf8'],
      ['#fefce8', '#facc15', '#f97316'],
      ['#f5f3ff', '#c084fc', '#f472b6'],
      ['#ecfdf5', '#34d399', '#38bdf8'],
    ],
  },
  light: {
    // 浅色日光模式：丹青宣纸 × 故宫朱金昼景画卷（白天阳光下防反光且色彩饱满高级）
    isLight: true,
    bgTop: '#f6efe2',
    bgMid: '#f2e5d0',
    bgHorizon: '#ead4b3',
    waterTop: '#e3d2bc',
    waterBottom: '#d6c1a6',
    mountainFar: '#c8b6a0',
    mountainNear: '#9b8670',
    roofSilhouette: '#4a3525',
    starColor: '#b45309',
    moonGlow: 'rgba(217, 119, 6, 0.22)',
    moonCore: '#d97706',
    goldPrimary: '#b45309',
    goldHot: '#dc2626',
    goldOrange: '#ea580c',
    goldDeep: '#991b1b',
    lanternBodyTop: '#ef4444',
    lanternBodyBottom: '#991b1b',
    lanternGlow: '#d97706',
    lanternText: '#fffbeb',
    hudStroke: 'rgba(246, 239, 226, 0.94)',
    countdownTitle: '#9a3412',
    countdownDigits: '#3b1c0e',
    countdownGlow: 'rgba(180, 83, 9, 0.25)',
    fireworkPalettes: [
      ['#dc2626', '#d97706', '#9a3412'],
      ['#be123c', '#e11d48', '#f59e0b'],
      ['#0369a1', '#0284c7', '#4f46e5'],
      ['#b45309', '#ea580c', '#dc2626'],
      ['#7c3aed', '#db2777', '#be185d'],
      ['#0f766e', '#059669', '#0284c7'],
    ],
  },
};

/**
 * 计算倒计时目标（自动适配 2027 元旦 -> 2027 丁未春节 2月6日 -> 实时时钟）
 */
export function getCountdownInfo(targetMode = 'auto', now = new Date()) {
  const ny2027 = new Date(2027, 0, 1, 0, 0, 0).getTime();
  const cny2027 = new Date(2027, 1, 6, 0, 0, 0).getTime();
  const nowMs = now.getTime();

  let mode = targetMode;
  if (mode === 'auto') {
    if (nowMs < ny2027) mode = 'newyear';
    else if (nowMs < cny2027) mode = 'spring';
    else mode = 'clock';
  }

  if (mode === 'newyear') {
    const diff = ny2027 - nowMs;
    if (diff <= 0) {
      return {
        mode: 'celebrate',
        title: '2027 元旦快乐 · 岁启新章',
        subtitle: 'HAPPY NEW YEAR 2027',
        digits: '2027',
        isClock: false,
      };
    }
    return _formatDiff(diff, '距离 2027 元旦跨年', 'NEW YEAR COUNTDOWN');
  }

  if (mode === 'spring') {
    const diff = cny2027 - nowMs;
    if (diff <= 0) {
      return {
        mode: 'celebrate',
        title: '丁未新春大吉 · 阖家团圆',
        subtitle: 'HAPPY SPRING FESTIVAL',
        digits: '新春大吉',
        isClock: false,
      };
    }
    return _formatDiff(diff, '距离 2027 丁未春节', 'SPRING FESTIVAL COUNTDOWN');
  }

  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const dateStr = `${now.getFullYear()}年${now.getMonth() + 1}月${now.getDate()}日`;
  return {
    mode: 'clock',
    title: `${dateStr} · 车内鎏金时刻`,
    subtitle: 'FIREWORKS & IRON FLOWER',
    digits: `${hh}:${mm}:${ss}`,
    isClock: true,
  };
}

function _formatDiff(diffMs, title, subtitle) {
  const totalSec = Math.max(0, Math.floor(diffMs / 1000));
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  const digits =
    days > 0 ? `${days}天 ${pad(hours)}:${pad(mins)}:${pad(secs)}` : `${pad(hours)}:${pad(mins)}:${pad(secs)}`;
  return {
    mode: 'countdown',
    title,
    subtitle,
    digits,
    isClock: false,
  };
}

export function detectScreenProfile(width, height, overrideMode = 'auto') {
  const safeW = Math.max(1, width);
  const safeH = Math.max(1, height);
  const aspect = safeW / safeH;
  const isNarrowOrPortrait = safeW <= safeH;

  let mode;
  if (overrideMode === 'panoramic' || overrideMode === 'single') {
    mode = overrideMode;
  } else {
    mode = aspect >= 2.12 ? 'panoramic' : 'single';
  }

  return {
    mode,
    isPanoramic: mode === 'panoramic' && !isNarrowOrPortrait,
    isPortrait: isNarrowOrPortrait,
    aspect,
    label: isNarrowOrPortrait
      ? '窄窗横卷保持模式'
      : mode === 'panoramic'
        ? '全景屏超宽长卷'
        : '单屏 / 后排屏模式',
    badge: isNarrowOrPortrait
      ? 'NARROW · 保持横版画卷'
      : mode === 'panoramic'
        ? 'PANORAMIC · 29寸超宽长卷'
        : 'SINGLE · 16:9 标准横屏',
  };
}
