/**
 * 《星环小车冲冲冲 · 亲子双人搭桥》核心配置
 * - 赛事合规：A赛道互动游戏，原创作者信息展示于「设置」菜单中
 * - 车机适配：完整支持全景屏/双联屏/后排屏，与系统深浅模式（暗夜星海 / 晴空绘本）实时跟随
 */

export const CREATOR_INFO = {
  title: '星环小车冲冲冲 · 亲子双人搭桥',
  subtitle: 'HALO CAR & FLUFFY FRIENDS',
  // 请替换为你的理想社区投稿账号昵称（需与理想社区发帖账号完全一致）
  nickname: '理想同学',
  eventTag: '#理想大屏AI创意大赛',
  track: 'A赛道 · 互动游戏方向',
  version: 'v1.0',
  description:
    '专为低龄小朋友（3-7岁）与爸妈打造的理想车机亲子双人游戏：毛绒理子与没鸭力小鸭驾乘星环小车，宝宝负责彩虹跳跃吃星星、爸妈负责一键架星环彩虹桥与云朵蹦床，支持协作闯关与双车竞速。',
};

export const GAME_MODES = {
  coop: {
    id: 'coop',
    name: '亲子搭桥闯关',
    tag: '低龄强推 · 暖心协作',
    desc: '宝宝点左边彩虹跳跃吃星星，爸妈点右边架星环彩虹桥与云朵蹦床，零失败感一起冲终点！',
  },
  race: {
    id: 'race',
    name: '双车彩虹竞速',
    tag: '欢乐对抗 · 上下双道',
    desc: '毛绒理子 vs 没鸭力小鸭上下双跑道同屏冲刺，吃 5C 闪电变身彩虹火箭飞驰，双方都有奖牌礼花！',
  },
};

export const SPEED_PROFILES = {
  slow: { id: 'slow', label: '3岁+ 悠游', speedMul: 0.76, gapScale: 0.85 },
  normal: { id: 'normal', label: '4-6岁 快乐', speedMul: 1.0, gapScale: 1.0 },
  fast: { id: 'fast', label: '6岁+ 极速', speedMul: 1.24, gapScale: 1.1 },
};

export const WORLDS = {
  starlight: {
    id: 'starlight',
    name: '星光露营道',
    badge: '梦幻星空',
    length: 4800,
    dark: {
      isLight: false,
      skyTop: '#050817',
      skyMid: '#0d1633',
      skyBottom: '#1a244d',
      aurora1: 'rgba(0, 240, 255, 0.22)',
      aurora2: 'rgba(192, 132, 252, 0.2)',
      hillFar: '#111b3d',
      hillNear: '#0b122b',
      roadTop: '#1e294f',
      roadBody: '#0c1328',
      roadStripe: '#38bdf8',
      canyonGlow: 'rgba(56, 189, 248, 0.22)',
      textColor: '#f8fafc',
      strokeColor: 'rgba(4, 7, 18, 0.88)',
      accent: '#38bdf8',
      accent2: '#f472b6',
    },
    light: {
      isLight: true,
      skyTop: '#bae6fd',
      skyMid: '#e0f2fe',
      skyBottom: '#fef9c3',
      aurora1: 'rgba(56, 189, 248, 0.25)',
      aurora2: 'rgba(251, 191, 36, 0.22)',
      hillFar: '#86efac',
      hillNear: '#4ade80',
      roadTop: '#64748b',
      roadBody: '#475569',
      roadStripe: '#fde047',
      canyonGlow: 'rgba(14, 165, 233, 0.24)',
      textColor: '#0f172a',
      strokeColor: 'rgba(255, 255, 255, 0.94)',
      accent: '#0284c7',
      accent2: '#db2777',
    },
  },
  candy: {
    id: 'candy',
    name: '糖果彩虹城',
    badge: '萌趣童话',
    length: 5200,
    dark: {
      isLight: false,
      skyTop: '#140826',
      skyMid: '#261042',
      skyBottom: '#3b1854',
      aurora1: 'rgba(244, 114, 182, 0.26)',
      aurora2: 'rgba(251, 191, 36, 0.2)',
      hillFar: '#2e164c',
      hillNear: '#1c0e33',
      roadTop: '#4c1d6e',
      roadBody: '#240f3b',
      roadStripe: '#f472b6',
      canyonGlow: 'rgba(244, 114, 182, 0.26)',
      textColor: '#fff7fb',
      strokeColor: 'rgba(20, 8, 38, 0.88)',
      accent: '#f472b6',
      accent2: '#fbbf24',
    },
    light: {
      isLight: true,
      skyTop: '#fbcfe8',
      skyMid: '#fce7f3',
      skyBottom: '#fef3c7',
      aurora1: 'rgba(244, 114, 182, 0.25)',
      aurora2: 'rgba(167, 139, 250, 0.24)',
      hillFar: '#f9a8d4',
      hillNear: '#f472b6',
      roadTop: '#7c3aed',
      roadBody: '#5b21b6',
      roadStripe: '#fde047',
      canyonGlow: 'rgba(236, 72, 153, 0.22)',
      textColor: '#3b0764',
      strokeColor: 'rgba(255, 255, 255, 0.94)',
      accent: '#db2777',
      accent2: '#7c3aed',
    },
  },
  spring: {
    id: 'spring',
    name: '新春烟火道',
    badge: '2027 节日',
    length: 5400,
    dark: {
      isLight: false,
      skyTop: '#0b040a',
      skyMid: '#1e0914',
      skyBottom: '#331018',
      aurora1: 'rgba(251, 191, 36, 0.25)',
      aurora2: 'rgba(251, 113, 133, 0.22)',
      hillFar: '#2b0f18',
      hillNear: '#19080e',
      roadTop: '#4a171f',
      roadBody: '#240b10',
      roadStripe: '#ffd166',
      canyonGlow: 'rgba(251, 191, 36, 0.28)',
      textColor: '#fffbeb',
      strokeColor: 'rgba(16, 4, 8, 0.9)',
      accent: '#fbbf24',
      accent2: '#ff4d5a',
    },
    light: {
      isLight: true,
      skyTop: '#fde68a',
      skyMid: '#fef3c7',
      skyBottom: '#fee2e2',
      aurora1: 'rgba(251, 191, 36, 0.28)',
      aurora2: 'rgba(239, 68, 68, 0.2)',
      hillFar: '#fca5a5',
      hillNear: '#f87171',
      roadTop: '#9a3412',
      roadBody: '#7c2d12',
      roadStripe: '#fde047',
      canyonGlow: 'rgba(217, 119, 6, 0.24)',
      textColor: '#451a03',
      strokeColor: 'rgba(255, 251, 235, 0.95)',
      accent: '#d97706',
      accent2: '#dc2626',
    },
  },
};

export function getResolvedWorldPalette(worldId = 'starlight', colorMode = 'dark') {
  const w = WORLDS[worldId] || WORLDS.starlight;
  const pal = colorMode === 'light' ? w.light : w.dark;
  return {
    id: w.id,
    name: w.name,
    length: w.length,
    colorMode,
    ...pal,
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
      ? '窄窗横版保持模式'
      : mode === 'panoramic'
        ? '全景屏超宽视野'
        : '单屏 / 后排屏模式',
    badge: isNarrowOrPortrait
      ? 'NARROW · 保持横屏版式'
      : mode === 'panoramic'
        ? 'PANORAMIC · 超长前瞻视野'
        : 'SINGLE · 16:9 标准横屏',
  };
}
