/**
 * 《萌宠冰球 · 极速对决》核心配置
 * - 赛事合规：原创作者信息统一在此配置，展示于「设置」菜单中
 * - 可爱萌趣升级：3 套理想公仔主题皮肤（萌宠糖果 / 新春福宠 / 星环露营），均支持系统深浅模式实时切换
 */

export const CREATOR_INFO = {
  title: '萌宠冰球 · 理想公仔极速对决',
  subtitle: 'CUTE PLUSH AIR HOCKEY',
  // 请替换为你的理想社区投稿账号昵称（需与理想社区发帖账号完全一致）
  nickname: '理想同学',
  eventTag: '理想大屏原创作品',
  track: 'A赛道 · 互动游戏方向',
  version: 'v1.3',
  description:
    '融合理想毛绒 IP 公仔（飞行员理子 & 没鸭力萌鸭）与可爱糖果星环视觉的车载本地同屏多点触控冰球对战游戏，支持三屏自适应、深浅模式实时跟随与蓝牙手柄。',
};

export const THEMES = {
  cute: {
    id: 'cute',
    name: '萌宠糖果',
    tag: '粉蓝星河 · 推荐',
    dark: {
      isLight: false,
      bgOuter: '#0c081a',
      bgRinkTop: '#191133',
      bgRinkMid: '#120d27',
      bgRinkBottom: '#1a1130',
      gridColor: 'rgba(196, 181, 253, 0.08)',
      lineColor: 'rgba(244, 184, 224, 0.3)',
      borderGlow: '#a78bfa',
      p1: {
        primary: '#5ce1e6',
        secondary: '#0ea5e9',
        glow: 'rgba(92, 225, 230, 0.85)',
        soft: 'rgba(92, 225, 230, 0.18)',
        label: '理子队',
      },
      p2: {
        primary: '#ff7eb6',
        secondary: '#ec4899',
        glow: 'rgba(255, 126, 182, 0.85)',
        soft: 'rgba(255, 126, 182, 0.18)',
        label: '没鸭力',
      },
      puckCore: '#ffffff',
      puckBody: '#1e1038',
      puckMid: '#fde047',
      puckRim: '#f59e0b',
      puckHot: '#ff6b9d',
      accent: '#a78bfa',
      calloutStroke: 'rgba(15, 8, 34, 0.9)',
      postFill: '#221342',
      postCenter: '#ffffff',
      orbBg: 'rgba(24, 15, 48, 0.92)',
    },
    light: {
      isLight: true,
      bgOuter: '#fdf2f8',
      bgRinkTop: '#f0f9ff',
      bgRinkMid: '#fff7fb',
      bgRinkBottom: '#fefce8',
      gridColor: 'rgba(168, 85, 247, 0.07)',
      lineColor: 'rgba(168, 85, 247, 0.24)',
      borderGlow: '#8b5cf6',
      p1: {
        primary: '#0ea5e9',
        secondary: '#0284c7',
        glow: 'rgba(14, 165, 233, 0.45)',
        soft: 'rgba(14, 165, 233, 0.14)',
        label: '理子队',
      },
      p2: {
        primary: '#ec4899',
        secondary: '#db2777',
        glow: 'rgba(236, 72, 153, 0.45)',
        soft: 'rgba(236, 72, 153, 0.14)',
        label: '没鸭力',
      },
      puckCore: '#ffffff',
      puckBody: '#4c1d95',
      puckMid: '#f59e0b',
      puckRim: '#d97706',
      puckHot: '#ec4899',
      accent: '#8b5cf6',
      calloutStroke: 'rgba(255, 255, 255, 0.96)',
      postFill: '#ffffff',
      postCenter: '#7c3aed',
      orbBg: 'rgba(255, 255, 255, 0.96)',
    },
  },
  spring: {
    id: 'spring',
    name: '新春福宠',
    tag: '公仔戴福帽',
    dark: {
      isLight: false,
      bgOuter: '#14060b',
      bgRinkTop: '#260b14',
      bgRinkMid: '#1c0810',
      bgRinkBottom: '#240b12',
      gridColor: 'rgba(253, 224, 71, 0.075)',
      lineColor: 'rgba(253, 224, 71, 0.28)',
      borderGlow: '#fbbf24',
      p1: {
        primary: '#ffd166',
        secondary: '#f59e0b',
        glow: 'rgba(255, 209, 102, 0.88)',
        soft: 'rgba(255, 209, 102, 0.18)',
        label: '福星理子',
      },
      p2: {
        primary: '#ff5c7a',
        secondary: '#e11d48',
        glow: 'rgba(255, 92, 122, 0.88)',
        soft: 'rgba(255, 92, 122, 0.18)',
        label: '喜气鸭鸭',
      },
      puckCore: '#fffbeb',
      puckBody: '#2b0b12',
      puckMid: '#fde047',
      puckRim: '#d97706',
      puckHot: '#ff4d6d',
      accent: '#fbbf24',
      calloutStroke: 'rgba(24, 6, 12, 0.9)',
      postFill: '#2f0e18',
      postCenter: '#fffbeb',
      orbBg: 'rgba(34, 10, 18, 0.94)',
    },
    light: {
      isLight: true,
      bgOuter: '#fff5e6',
      bgRinkTop: '#fffaf0',
      bgRinkMid: '#fff3e0',
      bgRinkBottom: '#ffe4e6',
      gridColor: 'rgba(217, 119, 6, 0.08)',
      lineColor: 'rgba(217, 119, 6, 0.26)',
      borderGlow: '#d97706',
      p1: {
        primary: '#d97706',
        secondary: '#b45309',
        glow: 'rgba(217, 119, 6, 0.45)',
        soft: 'rgba(217, 119, 6, 0.14)',
        label: '福星理子',
      },
      p2: {
        primary: '#e11d48',
        secondary: '#be123c',
        glow: 'rgba(225, 29, 72, 0.45)',
        soft: 'rgba(225, 29, 72, 0.14)',
        label: '喜气鸭鸭',
      },
      puckCore: '#ffffff',
      puckBody: '#450a0a',
      puckMid: '#f59e0b',
      puckRim: '#b45309',
      puckHot: '#e11d48',
      accent: '#d97706',
      calloutStroke: 'rgba(255, 250, 240, 0.96)',
      postFill: '#fffbeb',
      postCenter: '#b45309',
      orbBg: 'rgba(255, 250, 242, 0.96)',
    },
  },
  picnic: {
    id: 'picnic',
    name: '星环露营',
    tag: '薄荷野餐草坪',
    dark: {
      isLight: false,
      bgOuter: '#061412',
      bgRinkTop: '#0d2622',
      bgRinkMid: '#091d1a',
      bgRinkBottom: '#0d2420',
      gridColor: 'rgba(110, 231, 183, 0.08)',
      lineColor: 'rgba(167, 243, 208, 0.28)',
      borderGlow: '#34d399',
      p1: {
        primary: '#34d399',
        secondary: '#059669',
        glow: 'rgba(52, 211, 153, 0.85)',
        soft: 'rgba(52, 211, 153, 0.18)',
        label: '薄荷理子',
      },
      p2: {
        primary: '#fbbf24',
        secondary: '#f59e0b',
        glow: 'rgba(251, 191, 36, 0.85)',
        soft: 'rgba(251, 191, 36, 0.18)',
        label: '露营鸭鸭',
      },
      puckCore: '#ffffff',
      puckBody: '#062620',
      puckMid: '#fde047',
      puckRim: '#10b981',
      puckHot: '#fb7185',
      accent: '#34d399',
      calloutStroke: 'rgba(6, 20, 18, 0.9)',
      postFill: '#0e2d28',
      postCenter: '#ffffff',
      orbBg: 'rgba(9, 30, 26, 0.92)',
    },
    light: {
      isLight: true,
      bgOuter: '#ecfdf5',
      bgRinkTop: '#f0fdf4',
      bgRinkMid: '#ecfdf5',
      bgRinkBottom: '#fefce8',
      gridColor: 'rgba(16, 185, 129, 0.09)',
      lineColor: 'rgba(16, 185, 129, 0.28)',
      borderGlow: '#10b981',
      p1: {
        primary: '#10b981',
        secondary: '#059669',
        glow: 'rgba(16, 185, 129, 0.42)',
        soft: 'rgba(16, 185, 129, 0.14)',
        label: '薄荷理子',
      },
      p2: {
        primary: '#f59e0b',
        secondary: '#d97706',
        glow: 'rgba(245, 158, 11, 0.44)',
        soft: 'rgba(245, 158, 11, 0.14)',
        label: '露营鸭鸭',
      },
      puckCore: '#ffffff',
      puckBody: '#064e3b',
      puckMid: '#f59e0b',
      puckRim: '#d97706',
      puckHot: '#f43f5e',
      accent: '#10b981',
      calloutStroke: 'rgba(240, 253, 244, 0.96)',
      postFill: '#ffffff',
      postCenter: '#059669',
      orbBg: 'rgba(255, 255, 255, 0.96)',
    },
  },
};

export function normalizeThemeId(themeId) {
  if (themeId === 'cute' || themeId === 'spring' || themeId === 'picnic') return themeId;
  if (themeId === 'aurora') return 'picnic';
  return 'cute';
}

export function getResolvedTheme(themeId = 'cute', colorMode = 'dark') {
  const safeId = normalizeThemeId(themeId);
  const family = THEMES[safeId] || THEMES.cute;
  const palette = colorMode === 'light' ? family.light : family.dark;
  return {
    id: family.id,
    name: family.name,
    colorMode,
    ...palette,
  };
}

export const AI_PROFILES = {
  easy: {
    id: 'easy',
    name: '亲子萌新',
    desc: '适合小朋友体验',
    maxSpeedFactor: 0.72,
    attackSpeedFactor: 0.92,
    reactionDelay: 0.13,
    aimError: 0.22,
    predictBounces: 0,
    aggressiveness: 0.42,
    chasePowerup: 0.18,
  },
  normal: {
    id: 'normal',
    name: '进阶均衡',
    desc: '轻松有来有回',
    maxSpeedFactor: 1.15,
    attackSpeedFactor: 1.38,
    reactionDelay: 0.06,
    aimError: 0.09,
    predictBounces: 1,
    aggressiveness: 0.68,
    chasePowerup: 0.55,
  },
  pro: {
    id: 'pro',
    name: '大师极限',
    desc: '折线预判反抽',
    maxSpeedFactor: 1.62,
    attackSpeedFactor: 1.95,
    reactionDelay: 0.015,
    aimError: 0.025,
    predictBounces: 2,
    aggressiveness: 0.9,
    chasePowerup: 0.85,
  },
};

export const MATCH_RULES = {
  score5: { id: 'score5', label: '5分速战', type: 'score', targetScore: 5, timeLimit: 0 },
  score7: { id: 'score7', label: '7分经典', type: 'score', targetScore: 7, timeLimit: 0 },
  score11: { id: 'score11', label: '11分锦标', type: 'score', targetScore: 11, timeLimit: 0 },
  time120: { id: 'time120', label: '2分钟限时', type: 'time', targetScore: 99, timeLimit: 120 },
};

export const POWERUP_TYPES = {
  multiball: {
    id: 'multiball',
    name: '糖果双球',
    short: '多球',
    icon: '★',
    color: '#d97706',
    darkColor: '#fde047',
    duration: 0,
  },
  shield: {
    id: 'shield',
    name: '泡泡护盾',
    short: '护盾',
    icon: '🫧',
    color: '#0284c7',
    darkColor: '#5ce1e6',
    duration: 12,
  },
  giant: {
    id: 'giant',
    name: '巨萌变大',
    short: '变大',
    icon: '♥',
    color: '#059669',
    darkColor: '#34d399',
    duration: 8,
  },
  freeze: {
    id: 'freeze',
    name: '雪糕冰冻',
    short: '冰冻',
    icon: '❄',
    color: '#0891b2',
    darkColor: '#67e8f9',
    duration: 5.5,
  },
  overdrive: {
    id: 'overdrive',
    name: '5C 彩虹炮',
    short: '5C炮',
    icon: '⚡',
    color: '#db2777',
    darkColor: '#ff7eb6',
    duration: 6,
  },
};

export const PHYSICS = {
  subSteps: 8,
  paddleRadiusRatio: 0.092,
  paddleGiantScale: 1.4,
  puckRadiusRatio: 0.05,
  goalRatioPanoramic: 0.37,
  goalRatioSingle: 0.39,
  postRadiusRatio: 0.017,
  frictionPerSec: 0.24,
  wallRestitution: 0.96,
  paddleRestitution: 0.92,
  minSpeedRatio: 0.28,
  maxSpeedRatio: 3.15,
  superShotThreshold: 1.85,
  serveSpeedRatio: 0.55,
};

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
        ? '全景屏超宽模式'
        : '单屏 / 后排屏模式',
    badge: isNarrowOrPortrait
      ? 'NARROW · 保持横屏版式'
      : mode === 'panoramic'
        ? 'PANORAMIC · 超宽双区'
        : 'SINGLE · 16:9 标准横屏',
  };
}
