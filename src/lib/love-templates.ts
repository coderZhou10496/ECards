/**
 * 恋爱纪念日主题的旧版可配置模板（love-v1 ~ love-v3）。
 * 已从模板管理、下单模板选择与模板示例页下线，仅保留给历史网页渲染与后台配置校验兼容使用；
 * 当前对外提供的恋爱纪念日模板只有「时光纪念册」（love-v4）与「时光放映厅」（love-v5），见下方常量。
 */
export const LOVE_TEMPLATE_OPTIONS = [
  {
    code: "love-v1",
    name: "恋爱纪念日 · 经典心动",
    shortName: "经典心动",
    tagline: "粉调情书 · 开场封面",
    description: "玫瑰粉调，点击封面的心形按钮开启回忆：相册轮播 + 时间轴 + 手写情书，温柔耐看。",
  },
  {
    code: "love-v2",
    name: "恋爱纪念日 · 温柔画册",
    shortName: "温柔画册",
    tagline: "奶油杂志 · 分章节排版",
    description: "奶油纸色配酒红衬线，像一本翻开的杂志：大图封面、拼贴相册、目录式时间轴与信笺。",
  },
  {
    code: "love-v3",
    name: "恋爱纪念日 · 胶片电影",
    shortName: "胶片电影",
    tagline: "暗调胶片 · 电影感分镜",
    description: "黑金胶片质感，把回忆排成电影分镜：海报封面、SCENE 分镜、胶卷横掠、片尾字幕。",
  },
] as const;

export type LoveTemplateCode = (typeof LOVE_TEMPLATE_OPTIONS)[number]["code"];

export const LOVE_TEMPLATE_CODES = LOVE_TEMPLATE_OPTIONS.map((option) => option.code) as [
  LoveTemplateCode,
  ...LoveTemplateCode[],
];

export function isLoveTemplateCode(value: string): value is LoveTemplateCode {
  return LOVE_TEMPLATE_OPTIONS.some((option) => option.code === value);
}

export function loveTemplateOption(code: string) {
  return LOVE_TEMPLATE_OPTIONS.find((option) => option.code === code) ?? null;
}

/**
 * 恋爱纪念日 · 时光纪念册（love-v4）：
 * 按《时屿-恋爱纪念日网页内容实现说明-精简版》实现的纯前端配置驱动模板，
 * 有独立的 8 章节配置（anniversary-config.ts），支持从客户资料自动生成配置并在后台编辑。
 */
export const LOVE_ANNIVERSARY_SHOWCASE_OPTION = {
  code: "love-v4",
  name: "恋爱纪念日 · 时光纪念册",
  shortName: "时光纪念册",
  tagline: "奶油暖调 · 纵向电影纪念册",
  description:
    "奶油白与香槟色，像一本向下翻阅的爱情纪念册：海边夕阳开场、相遇、平凡日常、浪漫约会、旅行记忆、重要日子、动态相爱天数与周年花瓣，最后一封可展开的信收尾。",
  supportsPageCreation: true,
} as const;

/**
 * 恋爱纪念日 · 时光放映厅（love-v5 / cinematic-dark）：
 * 按《恋爱纪念日网页模板：时光放映厅》实现的纯前端电影叙事模板，
 * 有独立的 8 章节配置（cinematic-config.ts），支持从客户资料自动生成配置并在后台编辑。
 */
export const LOVE_CINEMATIC_SHOWCASE_OPTION = {
  code: "love-v5",
  name: "恋爱纪念日 · 时光放映厅",
  shortName: "时光放映厅",
  tagline: "深色电影 · 私人放映厅",
  description:
    "炭黑、暗酒红与香槟金，一间只放映两个人故事的私人影院：电影片头、章节标题卡、宽幅剧照、胶片画廊、时间轴、动态相爱天数与一封可展开的信。",
  supportsPageCreation: true,
} as const;

/** 已下线的恋爱纪念日旧版模板编码：模板列表、下单选项等对外入口不再展示 */
export const RETIRED_LOVE_TEMPLATE_CODES = LOVE_TEMPLATE_OPTIONS.map(
  (option) => option.code,
) as readonly string[];

/** 模板切换导航使用：仅保留时光纪念册 + 时光放映厅 */
export const LOVE_TEMPLATE_NAV_OPTIONS = [
  LOVE_ANNIVERSARY_SHOWCASE_OPTION,
  LOVE_CINEMATIC_SHOWCASE_OPTION,
] as const;