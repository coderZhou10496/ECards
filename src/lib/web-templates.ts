import {
  LOVE_ANNIVERSARY_SHOWCASE_OPTION,
  LOVE_CINEMATIC_SHOWCASE_OPTION,
  LOVE_TEMPLATE_OPTIONS,
} from "./love-templates";
import type { MaterialFormKey } from "./material-forms";

/**
 * 可下单的网页模板目录（订单选模板、按主题决定资料表单时共用）。
 *
 * 说明：
 * - 同一主题下的多套视觉风格共用一份资料表单（formKey 相同）；
 * - 新增主题时在这里登记模板，并在 material-forms.ts / material.schema.ts 增加对应表单；
 * - supportsPageCreation 表示该模板是否已接入商家后台「创建网页」的配置编辑器。
 */
export type WebTemplateTheme = "LOVE" | "PROPOSAL";

export type WebTemplateOption = {
  code: string;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  theme: WebTemplateTheme;
  themeLabel: string;
  formKey: MaterialFormKey;
  /** 是否已接入后台创建网页（配置编辑器按 loveConfigSchema 编辑） */
  supportsPageCreation: boolean;
};

const THEME_LABELS: Record<WebTemplateTheme, string> = {
  LOVE: "恋爱纪念日",
  PROPOSAL: "恋爱表白",
};

// 旧版恋爱纪念日模板（love-v1 ~ love-v3）已下线：不再进入可选目录，仅用于兼容历史订单/网页的展示与配置读取
const legacyLoveTemplates: WebTemplateOption[] = LOVE_TEMPLATE_OPTIONS.map((option) => ({
  code: option.code,
  name: option.name,
  shortName: option.shortName,
  tagline: option.tagline,
  description: option.description,
  theme: "LOVE",
  themeLabel: THEME_LABELS.LOVE,
  formKey: "LOVE",
  supportsPageCreation: true,
}));

// 恋爱纪念日 · 时光纪念册 / 时光放映厅：独立配置驱动的前端模板，后台配置编辑器暂未接入
const showcaseLoveTemplates: WebTemplateOption[] = [
  LOVE_ANNIVERSARY_SHOWCASE_OPTION,
  LOVE_CINEMATIC_SHOWCASE_OPTION,
].map((option) => ({
  code: option.code,
  name: option.name,
  shortName: option.shortName,
  tagline: option.tagline,
  description: option.description,
  theme: "LOVE" as const,
  themeLabel: THEME_LABELS.LOVE,
  formKey: "LOVE" as const,
  supportsPageCreation: option.supportsPageCreation,
}));

const proposalTemplates: WebTemplateOption[] = [
  {
    code: "confession-v1",
    name: "恋爱表白 · 电影告白",
    shortName: "电影告白",
    tagline: "电影感 · 双结局回应",
    description:
      "电影感恋爱表白网页：初遇、心动瞬间、心意、手写信、告白准备、正式告白与双结局回应，手机端优先。",
    theme: "PROPOSAL",
    themeLabel: THEME_LABELS.PROPOSAL,
    formKey: "PROPOSAL",
    // 支持从客户资料自动生成配置并在后台编辑
    supportsPageCreation: true,
  },
  {
    code: "confession-v2",
    name: "恋爱表白 · 一封写给你的信",
    shortName: "一封写给你的信",
    tagline: "复古信笺 · 手写情书",
    description:
      "复古信笺恋爱表白网页：从一枚信封拆开，经历相遇、心动便签、心意、完整情书、告白准备、正式告白与「我愿意 / 让我想想」双分支回信。",
    theme: "PROPOSAL",
    themeLabel: THEME_LABELS.PROPOSAL,
    formKey: "PROPOSAL",
    // 支持从客户资料自动生成配置并在后台编辑
    supportsPageCreation: true,
  },
];

/** 对外可选模板目录：恋爱纪念日（时光纪念册 / 时光放映厅）+ 恋爱表白 */
export const WEB_TEMPLATE_OPTIONS: readonly WebTemplateOption[] = [
  ...showcaseLoveTemplates,
  ...proposalTemplates,
];

/** 含历史下线模板的全量目录，仅用于兼容已有订单/网页的模板名称与主题解析 */
const ALL_WEB_TEMPLATE_OPTIONS: readonly WebTemplateOption[] = [
  ...legacyLoveTemplates,
  ...WEB_TEMPLATE_OPTIONS,
];

export const WEB_TEMPLATE_CODES = WEB_TEMPLATE_OPTIONS.map((option) => option.code) as [
  string,
  ...string[],
];

export function getWebTemplateOption(code: string | null | undefined): WebTemplateOption | null {
  if (!code) return null;
  return ALL_WEB_TEMPLATE_OPTIONS.find((option) => option.code === code) ?? null;
}

export function isWebTemplateCode(code: string): boolean {
  return WEB_TEMPLATE_OPTIONS.some((option) => option.code === code);
}

/** 按主题分组：订单表单和订单详情选择模板时使用 */
export function getWebTemplateGroups(): {
  theme: WebTemplateTheme;
  themeLabel: string;
  options: WebTemplateOption[];
}[] {
  const order: WebTemplateTheme[] = ["LOVE", "PROPOSAL"];
  return order
    .map((theme) => ({
      theme,
      themeLabel: THEME_LABELS[theme],
      options: WEB_TEMPLATE_OPTIONS.filter((option) => option.theme === theme),
    }))
    .filter((group) => group.options.length > 0);
}

export function webTemplateLabel(code: string | null | undefined): string | null {
  return getWebTemplateOption(code)?.name ?? null;
}