/**
 * 网页背景音乐曲库（与 OSS 上 musicbgm/ 文件夹中的 MP3 一一对应）。
 * - 客户在资料收集页按主题选择背景音乐，默认不选择；
 * - 网页配置中只保存安全 ID 与公开播放地址 /api/public/music/<id>；
 * - 真实文件放在 OSS 私有 Bucket 的 musicbgm/ 目录，由服务端签名后下发。
 */
export type MaterialBgmTheme = "LOVE" | "PROPOSAL";

export type BgmTrack = {
  /** 对外稳定 ID，同时用于公开播放地址 /api/public/music/<id> */
  id: string;
  /** 下拉框展示名称 */
  title: string;
  /** 源文件名（与客户提供的音频一致） */
  fileName: string;
  /** OSS 对象 Key */
  objectKey: string;
};

export const BGM_OSS_PREFIX = "musicbgm";

function track(id: string, title: string, fileName: string): BgmTrack {
  return {
    id,
    title,
    fileName,
    objectKey: `${BGM_OSS_PREFIX}/${fileName}`,
  };
}

export const BGM_TRACKS: Record<MaterialBgmTheme, readonly BgmTrack[]> = {
  LOVE: [
    track("wang-hou-yu-sheng", "往后余生 - 王贰浪", "往后余生-王贰浪.mp3"),
    track("yue-ding", "約定 - 王菲", "約定-王菲.mp3"),
    track("zui-lang-man-de-shi", "最浪漫的事 - 赵咏华", "最浪漫的事-赵咏华.mp3"),
    track(
      "yue-liang-dai-biao-wo-de-xin",
      "月亮代表我的心 - 邓丽君",
      "月亮代表我的心-邓丽君.mp3",
    ),
    track(
      "pei-ni-du-guo-man-chang-sui-yue",
      "陪你度过漫长岁月 - 陈奕迅",
      "陪你度过漫长岁月-陈奕迅.mp3",
    ),
    track("nuan-nuan", "暖暖 - 梁静茹", "暖暖-梁静茹mp3.mp3"),
    track("canon-in-d", "Canon in D（纯音乐）", "Canon in D-纯音乐.mp3"),
    track(
      "comptine-dun-autre",
      "Comptine d'un autre - Yann Tiersen（纯音乐）",
      "Yann Tiersen-Comptine d'un autre-纯音乐.mp3",
    ),
  ],
  PROPOSAL: [
    track("jiu-shi-ai-ni", "就是爱你 - 陶喆", "就是爱你-陶喆.mp3"),
    track("xiao-qing-ge", "小情歌 - 苏打绿", "小情歌-苏打绿.mp3"),
    track("man-man-xi-huan-ni", "慢慢喜欢你 - 莫文蔚", "慢慢喜欢你-莫文蔚.mp3"),
    track("gao-bai-qi-qiu", "告白气球", "告白气球-告白气球.mp3"),
    track("you-dian-tian", "有点甜 - 汪苏泷 & BY2", "有点甜-汪苏泷&BY2.mp3"),
    track(
      "a-thousand-years",
      "A Thousand Years - Christina Perri",
      "a thousand years-christina perri.mp3",
    ),
    track("river-flows-in-you", "River Flows in You（纯音乐）", "River Flows In You-纯音乐.mp3"),
  ],
};


/** 网页背景音乐按钮图标方案 */
export type BgmIconStyle = "A" | "B" | "C";

export const DEFAULT_BGM_ICON_STYLE: BgmIconStyle = "A";

export const BGM_ICON_STYLE_OPTIONS: readonly {
  value: BgmIconStyle;
  label: string;
  description: string;
}[] = [
  { value: "A", label: "声波律动", description: "未播放为静音音符，播放时变成律动声波" },
  { value: "B", label: "黑胶唱片", description: "未播放为唱片角标，播放时唱片缓慢旋转" },
  { value: "C", label: "极简音符", description: "未播放为半透明音符，播放时变色并带呼吸光环" },
];

export function normalizeBgmIconStyle(value: string | null | undefined): BgmIconStyle {
  return value === "B" || value === "C" ? value : DEFAULT_BGM_ICON_STYLE;
}

/** 官网/模板示例页默认使用的背景音乐 */
export const DEFAULT_BGM_ID: Record<MaterialBgmTheme, string> = {
  LOVE: "wang-hou-yu-sheng",
  PROPOSAL: "jiu-shi-ai-ni",
};

export function bgmTracksForTheme(theme: MaterialBgmTheme): readonly BgmTrack[] {
  return BGM_TRACKS[theme];
}

export function findBgmTrack(id: string | null | undefined): {
  track: BgmTrack;
  theme: MaterialBgmTheme;
} | null {
  const key = (id ?? "").trim();
  if (!key) return null;
  for (const theme of ["LOVE", "PROPOSAL"] as const) {
    const track = BGM_TRACKS[theme].find((item) => item.id === key);
    if (track) return { track, theme };
  }
  return null;
}

export function findBgmTrackInTheme(
  theme: MaterialBgmTheme,
  id: string | null | undefined,
): BgmTrack | null {
  const key = (id ?? "").trim();
  if (!key) return null;
  return BGM_TRACKS[theme].find((item) => item.id === key) ?? null;
}

export function bgmPublicUrl(id: string | null | undefined): string {
  const key = (id ?? "").trim();
  return key ? `/api/public/music/${encodeURIComponent(key)}` : "";
}

export function bgmTitle(id: string | null | undefined): string {
  return findBgmTrack(id)?.track.title ?? "";
}