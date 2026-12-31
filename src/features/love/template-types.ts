import type { LoveConfig } from "@/lib/validators/page-config.schema";

/** 展示端三套模板公共入参（与 LoveExperienceProps 对齐，方便按模板切换组件） */
export type LoveTemplateProps = {
  config: LoveConfig;
  coverUrl: string | null;
  musicUrl: string | null;
  days: number;
  photos: { url: string; caption: string }[];
  preview?: boolean;
};