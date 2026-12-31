/**
 * 客户资料 → 四套模板配置的自动生成器。
 *
 * 输入：客户提交的 MaterialSubmissionData + 该订单已上传的照片（顺序已按客户排序）。
 * 输出：可直接写入 CustomPage.config 并通过 validatePageConfig 校验的完整模板配置。
 *
 * 原则：
 * - 以模板演示配置为底稿，补全所有模板渲染需要的文案字段；
 * - 客户姓名、日期、故事、告白等全部覆盖为真实资料，不把演示情侣「林屿 & 苏念」留在页面里；
 * - 客户上传的照片以公开素材地址写入模板图片字段；某章节客户没有填写/上传任何内容时，
 *   该章节不展示，也不使用模板自带演示图兜底；
 * - 不虚构客户未提供的日期或事件。
 */
import {
  anniversaryDemoConfig,
  type AnniversaryConfig,
  type AnniversaryImageRatio,
  type AnniversaryPhotoMoment,
  type AnniversaryTravelMoment,
} from "@/features/anniversary/anniversary-config";
import {
  cinematicDemoConfig,
  type CinematicAnniversaryConfig,
  type CinematicImageRatio,
  type CinematicPhotoMoment,
  type CinematicTravelMoment,
} from "@/features/cinematic-anniversary/cinematic-config";
import {
  confessionDemoConfig,
  type ConfessionPageConfig,
} from "@/features/confession/confession-config";
import {
  letterConfessionDemoConfig,
  type LetterConfessionConfig,
} from "@/features/letter-confession/letter-config";
import {
  LOVE_PHOTO_GROUPS,
  MATERIAL_PHOTO_GROUP_MAX,
  type LovePhotoGroup,
  type MaterialPhotoMeta,
  type MaterialSubmissionData,
} from "@/lib/material-forms";
import type { GeneratedTemplateCode } from "@/lib/validators/page-config.schema";
import {
  normalizeAnniversaryTarget,
  type AnniversaryTarget,
} from "@/lib/anniversary-target";
import { bgmPublicUrl, findBgmTrackInTheme, normalizeBgmIconStyle } from "@/lib/bgm";

export type GeneratorPhoto = {
  id: string;
  width?: number | null;
  height?: number | null;
};

type Ratio = "landscape" | "portrait";

const DEMO_SENDER = "林屿";
const DEMO_RECIPIENT = "苏念";

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/** 把演示配置里残留的演示情侣姓名统一替换为客户姓名 */
function replaceDemoNames<T>(value: T, senderName: string, recipientName: string): T {
  if (typeof value === "string") {
    return value
      .split(DEMO_SENDER)
      .join(senderName)
      .split(DEMO_RECIPIENT)
      .join(recipientName) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => replaceDemoNames(item, senderName, recipientName)) as T;
  }
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      result[key] = replaceDemoNames(item, senderName, recipientName);
    }
    return result as T;
  }
  return value;
}

function splitParagraphs(text: string | undefined, max = 20): string[] {
  if (!text) return [];
  // 仅以空行作为段落分隔，段落内部的单换行保留给模板按行展示
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean);
  return paragraphs.slice(0, max);
}

function formatDateCN(date: string | undefined): string {
  if (!date) return "";
  const [year, month, day] = date.split("-");
  if (!year || !month || !day) return date;
  return `${year}年${month}月${day}日`;
}

function photoRatio(photo: GeneratorPhoto): Ratio {
  if (photo.width && photo.height) {
    return photo.width >= photo.height ? "landscape" : "portrait";
  }
  return "landscape";
}

function publicAssetUrl(slug: string, photoId: string): string {
  return `/api/public/love/${slug}/assets/${photoId}`;
}

type LovePhotoBucket = Record<LovePhotoGroup, GeneratorPhoto[]>;

function bucketLovePhotos(
  photos: GeneratorPhoto[],
  photosMeta: MaterialPhotoMeta[] | undefined,
): LovePhotoBucket {
  const metaById = new Map((photosMeta ?? []).map((item) => [item.photoId, item]));
  const explicit = Object.fromEntries(
    LOVE_PHOTO_GROUPS.map((group) => [group, [] as GeneratorPhoto[]]),
  ) as LovePhotoBucket;
  const unassigned: GeneratorPhoto[] = [];

  for (const photo of photos) {
    const group = metaById.get(photo.id)?.group;
    if (group && (LOVE_PHOTO_GROUPS as readonly string[]).includes(group)) {
      explicit[group as LovePhotoGroup].push(photo);
    } else unassigned.push(photo);
  }

  // 兼容旧资料里没有章节分组的照片：按网页 8 章中前 7 章的配图顺序，依次补到章节空位
  const queue = [...unassigned];
  for (const group of LOVE_PHOTO_GROUPS) {
    while (explicit[group].length < MATERIAL_PHOTO_GROUP_MAX[group] && queue.length > 0) {
      const next = queue.shift();
      if (next) explicit[group].push(next);
    }
  }
  return explicit;
}

function mergedLovePhotos(
  bucket: LovePhotoBucket,
  slug: string,
  metaById: Map<string, MaterialPhotoMeta>,
): Map<LovePhotoGroup, { photo: GeneratorPhoto; url: string; meta?: MaterialPhotoMeta }[]> {
  const result = new Map<
    LovePhotoGroup,
    { photo: GeneratorPhoto; url: string; meta?: MaterialPhotoMeta }[]
  >();
  for (const group of LOVE_PHOTO_GROUPS) {
    result.set(
      group,
      bucket[group].slice(0, MATERIAL_PHOTO_GROUP_MAX[group]).map((photo) => ({
        photo,
        url: publicAssetUrl(slug, photo.id),
        meta: metaById.get(photo.id),
      })),
    );
  }
  return result;
}


function generatedLoveMusic(data: MaterialSubmissionData): {
  enabled: boolean;
  src: string;
  style: "A" | "B" | "C";
} {
  const track = findBgmTrackInTheme("LOVE", data.musicKey);
  const style = normalizeBgmIconStyle(data.musicStyle);
  return track
    ? { enabled: true, src: bgmPublicUrl(track.id), style }
    : { enabled: false, src: "", style };
}

function applyGeneratedProposalMusic(config: {
  theme: { musicUrl?: string; musicTitle?: string; musicStyle?: "A" | "B" | "C" };
  options: { showMusic: boolean };
}, data: MaterialSubmissionData): void {
  const track = findBgmTrackInTheme("PROPOSAL", data.musicKey);
  config.theme.musicUrl = track ? bgmPublicUrl(track.id) : "";
  config.theme.musicTitle = track?.title ?? "";
  config.theme.musicStyle = normalizeBgmIconStyle(data.musicStyle);
  config.options.showMusic = Boolean(track);
}

function buildTimelineItems(
  data: MaterialSubmissionData,
): { date?: string; title: string; description?: string }[] {
  // 只使用客户在「重要时刻」章节填写的时间轴，并保持填写顺序，确保与逐条上传的照片一一对应
  return (data.timeline ?? []).map((item) => ({
    date: item.date,
    title: item.title,
    description: item.description,
  }));
}

function applyAnniversaryConfig(
  base: AnniversaryConfig,
  data: MaterialSubmissionData,
  photos: GeneratorPhoto[],
  slug: string,
  anniversaryTarget?: AnniversaryTarget | null,
): AnniversaryConfig {
  const config = clone(base);
  replaceDemoNames(config, data.senderName, data.recipientName);
  config.anniversaryTarget = normalizeAnniversaryTarget(anniversaryTarget);

  const metaById = new Map((data.photosMeta ?? []).map((item) => [item.photoId, item]));
  const bucket = bucketLovePhotos(photos, data.photosMeta);
  const merged = mergedLovePhotos(bucket, slug, metaById);
  const allCustom = photos.map((photo) => ({
    photo,
    url: publicAssetUrl(slug, photo.id),
    meta: metaById.get(photo.id),
  }));

  const cover =
    allCustom.find((item) => item.photo.id === data.coverPhotoId) ??
    merged.get("opening")?.[0] ??
    null;

  config.couple = {
    maleName: data.senderName,
    femaleName: data.recipientName,
    relationshipStartDate: data.importantDate ?? config.couple.relationshipStartDate,
    firstMeetingDate: data.firstMeetingDate ?? "",
  };

  config.page.title = `${data.senderName} & ${data.recipientName} 的每一天`;
  config.page.subtitle = data.importantDate
    ? `从 ${formatDateCN(data.importantDate)} 开始，我们的故事还在继续。`
    : "从遇见你的那一天开始，平凡的日子也有了特别的意义。";
  config.page.showcaseBadge = "";

  // 没有客户首页开场/封面照片时不使用模板默认图
  config.hero.image = cover?.url ?? "";

  if (data.story) config.meeting.story = data.story;
  // 初次相遇章节只有在客户填写了相遇日期/故事或上传了照片时才展示
  const meetingCustom = merged.get("meeting")?.[0] ?? null;
  config.meeting.enabled = Boolean(
    meetingCustom || data.story?.trim() || data.firstMeetingDate?.trim(),
  );
  config.meeting.image = meetingCustom?.url ?? "";
  if (meetingCustom) config.meeting.ratio = photoRatio(meetingCustom.photo);

  const applyMoments = (
    section: { items: AnniversaryPhotoMoment[] },
    group: LovePhotoGroup,
  ) => {
    const custom = merged.get(group) ?? [];
    // 客户没有上传本章节照片时，整个章节不展示，不使用模板默认图
    section.items = custom.map((replacement) => {
      return {
        image: replacement.url,
        // 客户上传的照片未填写配文时保持为空，不继承模板演示配文
        caption: replacement.meta?.caption ?? "",
        ratio: photoRatio(replacement.photo),
      };
    });
  };

  applyMoments(config.daily, "daily");
  applyMoments(config.dating, "dating");

  // 旅行章节支持地点与日期
  {
    const custom = merged.get("travel") ?? [];
    config.travel.items = custom.map((replacement) => {
      const next: AnniversaryTravelMoment = {
        image: replacement.url,
        caption: replacement.meta?.caption ?? "",
        ratio: photoRatio(replacement.photo),
        ...(replacement.meta?.location ? { location: replacement.meta.location } : {}),
        ...(replacement.meta?.date ? { date: replacement.meta.date } : {}),
      };
      return next;
    });
  }

  // 重要日子 / 时间轴：有客户时间轴时使用客户内容，没有时不虚构日期
  const timelineItems = buildTimelineItems(data);
  const milestoneCustom = merged.get("milestone") ?? [];
  if (timelineItems.length > 0) {
    config.dates.items = timelineItems.map((item, index) => {
      const replacement = milestoneCustom[index];
      return {
        // 只有客户为这个重要时刻上传了对应照片时才显示图片
        image: replacement?.url ?? "",
        title: item.title,
        date: item.date ?? "",
        description: item.description ?? "",
        ratio: replacement ? photoRatio(replacement.photo) : "portrait",
        enabled: true,
      };
    });
    // 多出来的重要时刻照片也展示，避免客户上传的图片丢失
    for (const replacement of milestoneCustom.slice(timelineItems.length)) {
      config.dates.items.push({
        image: replacement.url,
        title: "重要时刻",
        description: "",
        ratio: photoRatio(replacement.photo),
        enabled: true,
      });
    }
  } else if (milestoneCustom.length > 0) {
    // 客户只上传了重要时刻照片、没有填写时间轴时，按照片生成卡片
    config.dates.items = milestoneCustom.map((replacement) => ({
      image: replacement.url,
      title: "重要时刻",
      description: "",
      ratio: photoRatio(replacement.photo),
      enabled: true,
    }));
  } else {
    // 这一章没有任何客户内容时不展示，不使用模板默认内容
    config.dates.items = [];
  }

  const anniversaryCustom = merged.get("anniversary") ?? [];
  const mainAnniversary = anniversaryCustom[0];
  const secondAnniversary = anniversaryCustom[1];
  config.anniversary.title = `亲爱的${data.recipientName}，我们的故事还在继续。`;
  config.anniversary.body = [
    `${data.senderName} 和 ${data.recipientName}，从 ${formatDateCN(data.importantDate ?? config.couple.relationshipStartDate)} 开始的故事。`,
    data.story?.trim() || "谢谢你出现在我的生命里，也谢谢你愿意和我一起，把普通的日子过成值得纪念的时光。",
    "以后还有很多个春夏秋冬，我都想和你一起经历。",
  ].join("\n\n");
  // 客户没有上传对应照片时不显示图片，不使用模板默认图
  config.anniversary.mainImage = mainAnniversary?.url ?? "";
  config.anniversary.secondaryImage = secondAnniversary?.url ?? "";

  // 「写给你的信」章节始终展示；客户没有填写文案时使用模板默认信件文案
  const defaultLetterBody = config.letter.body;
  const defaultLetterClosing = config.letter.closing;
  config.letter.enabled = true;
  config.letter.body = data.message?.trim() || defaultLetterBody;
  config.letter.greeting = `亲爱的${data.recipientName}：`;
  config.letter.signature = `永远爱你的，${data.senderName}`;
  config.letter.closing = data.ending?.trim() || defaultLetterClosing;
  // 「写给你的信」章节只保留文字，不再配置图片
  config.music = generatedLoveMusic(data);
  return config;
}

function applyCinematicConfig(
  base: CinematicAnniversaryConfig,
  data: MaterialSubmissionData,
  photos: GeneratorPhoto[],
  slug: string,
  anniversaryTarget?: AnniversaryTarget | null,
): CinematicAnniversaryConfig {
  const config = clone(base);
  replaceDemoNames(config, data.senderName, data.recipientName);
  config.anniversaryTarget = normalizeAnniversaryTarget(anniversaryTarget);

  const metaById = new Map((data.photosMeta ?? []).map((item) => [item.photoId, item]));
  const bucket = bucketLovePhotos(photos, data.photosMeta);
  const merged = mergedLovePhotos(bucket, slug, metaById);
  const allCustom = photos.map((photo) => ({
    photo,
    url: publicAssetUrl(slug, photo.id),
    meta: metaById.get(photo.id),
  }));

  const cover =
    allCustom.find((item) => item.photo.id === data.coverPhotoId) ??
    merged.get("opening")?.[0] ??
    null;

  config.couple = {
    maleName: data.senderName,
    femaleName: data.recipientName,
    relationshipStartDate: data.importantDate ?? config.couple.relationshipStartDate,
    firstMeetingDate: data.firstMeetingDate ?? "",
  };

  config.page.title = `${data.senderName} & ${data.recipientName} 的故事，正在放映`;
  config.page.subtitle = data.importantDate
    ? `从 ${formatDateCN(data.importantDate)} 开始，每一天都值得被珍藏。`
    : "从遇见你的那一天起，每一天都值得被珍藏。";
  config.page.showcaseBadge = "";
  // 恋爱纪念日模板固定使用模板主题色，不再读取客户填写的颜色偏好

  // 没有客户首页开场/封面照片时不使用模板默认图
  config.hero.image = cover?.url ?? "";
  config.hero.footerNote = `一部关于 ${data.senderName} 与 ${data.recipientName} 的爱情短片`;

  if (data.story) config.meeting.story = data.story;
  config.meeting.date = data.firstMeetingDate ?? "";
  // 初次相遇章节只有在客户填写了相遇日期/故事或上传了照片时才展示
  const meetingCustom = merged.get("meeting")?.[0] ?? null;
  config.meeting.enabled = Boolean(
    meetingCustom || data.story?.trim() || data.firstMeetingDate?.trim(),
  );
  config.meeting.image = meetingCustom?.url ?? "";
  if (meetingCustom) {
    config.meeting.ratio = photoRatio(meetingCustom.photo) as CinematicImageRatio;
  }

  const applyMoments = (
    section: { items: CinematicPhotoMoment[] },
    group: LovePhotoGroup,
  ) => {
    const custom = merged.get(group) ?? [];
    // 客户没有上传本章节照片时，整个章节不展示，不使用模板默认图
    section.items = custom.map((replacement) => {
      return {
        image: replacement.url,
        // 客户上传的照片未填写配文时保持为空，不继承模板演示配文
        caption: replacement.meta?.caption ?? "",
        ratio: photoRatio(replacement.photo),
      };
    });
  };

  applyMoments(config.daily, "daily");
  applyMoments(config.dating, "dating");
  {
    const custom = merged.get("travel") ?? [];
    config.travel.items = custom.map((replacement) => {
      const next: CinematicTravelMoment = {
        image: replacement.url,
        caption: replacement.meta?.caption ?? "",
        ratio: photoRatio(replacement.photo),
        ...(replacement.meta?.location ? { location: replacement.meta.location } : {}),
        ...(replacement.meta?.date ? { date: replacement.meta.date } : {}),
      };
      return next;
    });
  }

  const timelineItems = buildTimelineItems(data);
  const milestoneCustom = merged.get("milestone") ?? [];
  if (timelineItems.length > 0) {
    config.milestones.items = timelineItems.map((item, index) => {
      const replacement = milestoneCustom[index];
      return {
        // 只有客户为这个重要时刻上传了对应照片时才显示图片
        image: replacement?.url ?? "",
        title: item.title,
        date: item.date ?? "",
        description: item.description ?? "",
        ratio: replacement
          ? (photoRatio(replacement.photo) as CinematicImageRatio)
          : ("portrait" as CinematicImageRatio),
        enabled: true,
      };
    });
    // 多出来的重要时刻照片也展示，避免客户上传的图片丢失
    for (const replacement of milestoneCustom.slice(timelineItems.length)) {
      config.milestones.items.push({
        image: replacement.url,
        title: "重要时刻",
        description: "",
        ratio: photoRatio(replacement.photo) as CinematicImageRatio,
        enabled: true,
      });
    }
  } else if (milestoneCustom.length > 0) {
    // 客户只上传了重要时刻照片、没有填写时间轴时，按照片生成卡片
    config.milestones.items = milestoneCustom.map((replacement) => ({
      image: replacement.url,
      title: "重要时刻",
      description: "",
      ratio: photoRatio(replacement.photo) as CinematicImageRatio,
      enabled: true,
    }));
  } else {
    // 这一章没有任何客户内容时不展示，不使用模板默认内容
    config.milestones.items = [];
  }

  const anniversaryCustom = merged.get("anniversary") ?? [];
  const mainAnniversary = anniversaryCustom[0];
  const secondAnniversary = anniversaryCustom[1];
  config.anniversary.title = `亲爱的${data.recipientName}，我们的故事还在继续。`;
  config.anniversary.body = [
    `${data.senderName} 和 ${data.recipientName}，从 ${formatDateCN(data.importantDate ?? config.couple.relationshipStartDate)} 开始的故事。`,
    data.story?.trim() || "谢谢你出现在我的生命里，也谢谢你愿意和我一起，把普通的日子过成值得纪念的时光。",
    "以后还有很多个春夏秋冬，我都想和你一起经历。",
  ].join("\n\n");
  // 客户没有上传对应照片时不显示图片，不使用模板默认图
  config.anniversary.mainImage = mainAnniversary?.url ?? "";
  config.anniversary.secondaryImage = secondAnniversary?.url ?? "";
  if (mainAnniversary) {
    config.anniversary.mainRatio = photoRatio(mainAnniversary.photo) as CinematicImageRatio;
  }
  if (secondAnniversary) {
    config.anniversary.secondaryRatio = photoRatio(secondAnniversary.photo) as CinematicImageRatio;
  }

  // 「写给你的信」章节始终展示；客户没有填写文案时使用模板默认信件文案
  const defaultLetterBody = config.letter.body;
  const defaultLetterClosing = config.letter.closing;
  config.letter.enabled = true;
  config.letter.body = data.message?.trim() || defaultLetterBody;
  config.letter.greeting = `亲爱的${data.recipientName}：`;
  config.letter.signature = `永远爱你的，${data.senderName}`;
  // 结尾祝福用于信件末尾；客户未填写时沿用模板默认祝福
  config.letter.closing = data.ending?.trim() || defaultLetterClosing || "";
  // 「写给你的信」章节只保留文字，不再配置图片
  config.music = generatedLoveMusic(data);
  return config;
}

function appendSignature(content: string, senderName: string): string {
  const trimmed = content.trim();
  if (!trimmed) return senderName;
  if (trimmed.includes(senderName)) return trimmed;
  return `${trimmed}\n\n${senderName}`;
}

/** 信笺模板顶部已固定展示「致：收件人」，正文开头重复写的收件人称呼需要去掉，避免多次出现同一姓名 */
function stripLeadingRecipientSalutation(content: string, recipientName: string): string {
  const name = recipientName.trim();
  if (!name) return content;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(
    `^(?:致\\s*)?(?:亲爱的\\s*)?(?:${escaped}|\\{recipient\\})\\s*[：:，,]\\s*`,
  );
  let result = content;
  while (pattern.test(result)) {
    result = result.replace(pattern, "");
  }
  return result.trimStart();
}

type ProposalGroupPhoto = { url: string; caption: string };

function proposalGroupPhotos(
  photos: GeneratorPhoto[],
  slug: string,
  data: MaterialSubmissionData,
  group: string,
  max: number,
): ProposalGroupPhoto[] {
  const metaById = new Map((data.photosMeta ?? []).map((item) => [item.photoId, item]));
  return photos
    .filter((photo) => metaById.get(photo.id)?.group === group)
    .slice(0, max)
    .map((photo) => ({
      url: publicAssetUrl(slug, photo.id),
      caption: metaById.get(photo.id)?.caption?.trim() ?? "",
    }));
}

function proposalPhotoUrls(
  photos: GeneratorPhoto[],
  slug: string,
  data: MaterialSubmissionData,
  group: string,
  max: number,
): string[] {
  return proposalGroupPhotos(photos, slug, data, group, max).map((item) => item.url);
}

function splitProposalTextBlocks(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

/** 读取逐张照片填写的告白准备故事；兼容旧版整章填写的单个文本字段 */
function proposalPreparationTexts(data: MaterialSubmissionData): string[] {
  if (data.preparationStories?.some((item) => item.trim())) {
    return data.preparationStories.map((item) => item.trim());
  }
  const legacy = data.preparation?.trim();
  return legacy ? [legacy] : [];
}

/** 告白准备故事的默认文案统一取「电影告白」模板的 3 组准备文案 */
function proposalPreparationDefaults(): string[] {
  return confessionDemoConfig.copy.preparation.items
    .slice(0, 3)
    .map((item) => item.paragraphs.join("\n\n"));
}

/** 优先读取逐张照片填写的心动文案；兼容旧版单个多行文本字段 */
function proposalHeartbeatTexts(data: MaterialSubmissionData): string[] {
  if (data.heartbeatMomentsItems?.some((item) => item.trim())) {
    return data.heartbeatMomentsItems.map((item) => item.trim());
  }
  return splitParagraphs(data.heartbeatMoments, 20).map((item) => item.trim());
}

function mergeProposalMomentItems(
  defaults: { paragraphs: string[] }[],
  heartbeats: string[],
): { paragraphs: string[] }[] {
  return Array.from({ length: 6 }, (_, index) => {
    const text = heartbeats[index]?.trim();
    if (text) return { paragraphs: splitProposalTextBlocks(text) };
    return defaults[index] ?? { paragraphs: [] };
  });
}

function applyProposalPhotoList(
  targets: { src: string; show?: boolean }[],
  urls: string[],
): void {
  targets.forEach((target, index) => {
    const url = urls[index];
    if (url) {
      target.src = url;
      target.show = true;
    } else {
      // 客户没有为该位置上传照片时不使用模板默认图
      target.src = "";
      target.show = false;
    }
  });
}

function applyConfessionConfig(
  base: ConfessionPageConfig,
  data: MaterialSubmissionData,
  photos: GeneratorPhoto[],
  slug: string,
): ConfessionPageConfig {
  const config = clone(base);
  replaceDemoNames(config, data.senderName, data.recipientName);
  config.people = {
    senderName: data.senderName,
    recipientName: data.recipientName,
  };

  // 恋爱表白模板固定使用模板主题色，不再读取客户填写的颜色偏好

  // 按 8 个章节对应关系替换客户上传的照片；客户没有上传的位置不使用模板默认图；客户没有上传的位置不使用模板默认图
  applyProposalPhotoList(
    [config.images.opening],
    proposalPhotoUrls(photos, slug, data, "proposalOpening", 1),
  );
  const meetingPhotos = proposalGroupPhotos(
    photos,
    slug,
    data,
    "proposalMeeting",
    MATERIAL_PHOTO_GROUP_MAX.proposalMeeting,
  );
  applyProposalPhotoList(
    [config.images.firstMeeting],
    meetingPhotos.slice(0, 1).map((item) => item.url),
  );
  if (meetingPhotos[0]?.caption) config.images.firstMeeting.caption = meetingPhotos[0].caption;
  else delete config.images.firstMeeting.caption;
  if (meetingPhotos[1]) {
    config.images.firstMeetingExtra = {
      src: meetingPhotos[1].url,
      alt: "相遇故事照片 2",
      show: true,
      ...(meetingPhotos[1].caption ? { caption: meetingPhotos[1].caption } : {}),
    };
  } else {
    delete config.images.firstMeetingExtra;
  }

  const momentPhotosV1 = proposalGroupPhotos(
    photos,
    slug,
    data,
    "proposalMoments",
    MATERIAL_PHOTO_GROUP_MAX.proposalMoments,
  );
  const momentTargetsV1 = [config.images.parkWalk, config.images.seaside, config.images.starry];
  applyProposalPhotoList(
    momentTargetsV1,
    momentPhotosV1.slice(0, 3).map((item) => item.url),
  );
  momentPhotosV1.slice(0, 3).forEach((item, index) => {
    const target = momentTargetsV1[index];
    if (target) {
      if (item.caption) target.caption = item.caption;
      else delete target.caption;
    }
  });
  if (momentPhotosV1.length > 3) {
    config.images.momentExtras = momentPhotosV1.slice(3).map((item, index) => ({
      src: item.url,
      alt: `心动瞬间照片 ${index + 4}`,
      show: true,
      ...(item.caption ? { caption: item.caption } : {}),
    }));
  } else {
    delete config.images.momentExtras;
  }

  applyProposalPhotoList(
    [config.images.rose],
    proposalPhotoUrls(photos, slug, data, "proposalFeelings", 1),
  );
  const letterPhotosV1 = proposalGroupPhotos(photos, slug, data, "proposalLetter", 1);
  applyProposalPhotoList(
    [config.images.letter],
    letterPhotosV1.map((item) => item.url),
  );
  if (letterPhotosV1[0]?.caption) config.images.letter.caption = letterPhotosV1[0].caption;
  else delete config.images.letter.caption;

  const preparationPhotosV1 = proposalGroupPhotos(
    photos,
    slug,
    data,
    "proposalPreparation",
    3,
  );
  const preparationTargetsV1 = [
    config.images.preparation,
    config.images.bouquet,
    config.images.surprise,
  ];
  applyProposalPhotoList(
    preparationTargetsV1,
    preparationPhotosV1.map((item) => item.url),
  );
  preparationPhotosV1.forEach((item, index) => {
    const target = preparationTargetsV1[index];
    if (target) {
      if (item.caption) target.caption = item.caption;
      else delete target.caption;
    }
  });

  const confessionPhotosV1 = proposalGroupPhotos(
    photos,
    slug,
    data,
    "proposalConfession",
    2,
  );
  const confessionTargetsV1 = [config.images.courage, config.images.confession];
  applyProposalPhotoList(
    confessionTargetsV1,
    confessionPhotosV1.map((item) => item.url),
  );
  confessionPhotosV1.forEach((item, index) => {
    const target = confessionTargetsV1[index];
    if (target) {
      if (item.caption) target.caption = item.caption;
      else delete target.caption;
    }
  });

  const meetingParagraphs: string[] = [];
  if (data.firstMeetingDate) {
    meetingParagraphs.push(`我们第一次见面，是在${formatDateCN(data.firstMeetingDate)}。`);
  }
  meetingParagraphs.push(...splitParagraphs(data.story));
  if (meetingParagraphs.length > 0) config.copy.meeting.paragraphs = meetingParagraphs;

  const heartbeats = proposalHeartbeatTexts(data);
  config.copy.moments.items = mergeProposalMomentItems(
    config.copy.moments.items,
    heartbeats,
  );

  const feelings = splitParagraphs(data.feelings);
  if (feelings.length > 0) {
    config.copy.feelings.paragraphs = feelings;
  } else {
    const extraFeelings = heartbeats.slice(6);
    if (extraFeelings.length > 0) config.copy.feelings.paragraphs = extraFeelings;
  }

  const preparationStories = proposalPreparationTexts(data);
  if (data.preparationStories?.some((item) => item.trim())) {
    preparationStories.forEach((text, index) => {
      const item = config.copy.preparation.items[index];
      if (item && text) item.paragraphs = splitProposalTextBlocks(text);
    });
  } else {
    const legacyPreparation = splitParagraphs(data.preparation);
    if (legacyPreparation.length > 0 && config.copy.preparation.items[0]) {
      config.copy.preparation.items[0] = { paragraphs: legacyPreparation };
    }
  }

  const letterContent = (data.letter ?? data.message ?? "").trim();
  if (letterContent) {
    config.copy.letter.content = appendSignature(letterContent, data.senderName);
    config.copy.confession.core = splitParagraphs(data.message ?? letterContent).join("\n\n");
  }
  if (data.ending?.trim()) config.copy.ending.accepted.closing = data.ending.trim();
  applyGeneratedProposalMusic(config, data);
  return config;
}

function applyLetterConfig(
  base: LetterConfessionConfig,
  data: MaterialSubmissionData,
  photos: GeneratorPhoto[],
  slug: string,
): LetterConfessionConfig {
  const config = clone(base);
  replaceDemoNames(config, data.senderName, data.recipientName);
  config.people = {
    senderName: data.senderName,
    recipientName: data.recipientName,
  };
  // 恋爱表白模板固定使用模板主题色，不再读取客户填写的颜色偏好

  // 按 8 个章节对应关系替换客户上传的照片；客户没有上传的位置不使用模板默认图
  applyProposalPhotoList(
    [config.images.opening],
    proposalPhotoUrls(photos, slug, data, "proposalOpening", 1),
  );
  const meetingPhotosV2 = proposalGroupPhotos(
    photos,
    slug,
    data,
    "proposalMeeting",
    MATERIAL_PHOTO_GROUP_MAX.proposalMeeting,
  );
  applyProposalPhotoList(
    [config.images.meeting],
    meetingPhotosV2.slice(0, 1).map((item) => item.url),
  );
  if (meetingPhotosV2[1]) {
    config.images.meetingExtra = {
      src: meetingPhotosV2[1].url,
      alt: "相遇故事照片 2",
      show: true,
      ...(meetingPhotosV2[1].caption ? { caption: meetingPhotosV2[1].caption } : {}),
    };
  } else {
    delete config.images.meetingExtra;
  }

  const momentPhotos = proposalGroupPhotos(
    photos,
    slug,
    data,
    "proposalMoments",
    MATERIAL_PHOTO_GROUP_MAX.proposalMoments,
  );
  applyProposalPhotoList(
    [config.images.park, config.images.seaside, config.images.starry],
    momentPhotos.slice(0, 3).map((item) => item.url),
  );
  ["park", "seaside", "starry"].forEach((key, index) => {
    config.copy.moments.captions[key as keyof typeof config.copy.moments.captions] =
      momentPhotos[index]?.caption ?? "";
  });
  if (momentPhotos.length > 3) {
    config.images.momentExtras = momentPhotos.slice(3).map((item, index) => ({
      src: item.url,
      alt: `心动瞬间照片 ${index + 4}`,
      show: true,
      ...(item.caption ? { caption: item.caption } : {}),
    }));
  } else {
    delete config.images.momentExtras;
  }
  applyProposalPhotoList(
    [config.images.rose],
    proposalPhotoUrls(photos, slug, data, "proposalFeelings", 1),
  );
  applyProposalPhotoList(
    [config.images.writing],
    proposalPhotoUrls(photos, slug, data, "proposalLetter", 1),
  );
  const preparationPhotos = proposalGroupPhotos(
    photos,
    slug,
    data,
    "proposalPreparation",
    3,
  );
  applyProposalPhotoList(
    [config.images.preparation, config.images.bouquet, config.images.garden],
    preparationPhotos.map((item) => item.url),
  );
  const hasPreparationStories = Boolean(
    data.preparationStories?.some((item) => item.trim()),
  );
  const preparationStoryDefaults = proposalPreparationDefaults();
  ["preparation", "bouquet", "garden"].forEach((key, index) => {
    const captionKey = key as keyof typeof config.copy.preparation.captions;
    if (hasPreparationStories) {
      const story = data.preparationStories?.[index]?.trim() ?? "";
      config.copy.preparation.captions[captionKey] = story || preparationStoryDefaults[index] || "";
    } else {
      config.copy.preparation.captions[captionKey] = preparationPhotos[index]?.caption ?? "";
    }
  });
  applyProposalPhotoList(
    [config.images.courage, config.images.confession],
    proposalPhotoUrls(photos, slug, data, "proposalConfession", 2),
  );

  if (data.story) config.copy.opening.story = data.story;
  config.copy.opening.date = data.firstMeetingDate ?? "";

  const heartbeats = proposalHeartbeatTexts(data);
  config.copy.moments.items = mergeProposalMomentItems(
    (config.copy.moments.items ?? []).filter((item) => item.paragraphs.length > 0),
    heartbeats,
  );
  const feelings = splitParagraphs(data.feelings);
  if (feelings.length > 0) {
    config.copy.feelings.paragraphs = feelings;
  } else if (heartbeats.length > 0) {
    config.copy.feelings.paragraphs = heartbeats.slice(0, 5);
  }
  if (!hasPreparationStories && data.preparation?.trim()) {
    config.copy.preparation.story = data.preparation.trim();
  }

  const letterContent = (data.letter ?? data.message ?? "").trim();
  if (letterContent) {
    const body = stripLeadingRecipientSalutation(letterContent, data.recipientName);
    config.copy.letter.content = appendSignature(body, data.senderName);
    config.copy.confession.core = splitParagraphs(data.message ?? letterContent);
  }
  config.copy.letter.date = data.letterDate ?? "";
  if (data.ending?.trim()) config.copy.ending.accepted.closing = data.ending.trim();
  const track = findBgmTrackInTheme("PROPOSAL", data.musicKey);
  config.options.showMusic = Boolean(track);
  config.options.musicUrl = track ? bgmPublicUrl(track.id) : undefined;
  config.options.musicTitle = track?.title;
  config.options.musicStyle = normalizeBgmIconStyle(data.musicStyle);
  return config;
}

/** 该模板是否由客户资料自动生成 */
export function buildGeneratedTemplateConfig(input: {
  templateCode: GeneratedTemplateCode;
  slug: string;
  data: MaterialSubmissionData;
  photos: GeneratorPhoto[];
  /** 订单选择的纪念日目标（周年/天数）；为空默认一周年 */
  anniversaryTarget?: AnniversaryTarget | null;
}): Record<string, unknown> {
  const { templateCode, slug, data, photos, anniversaryTarget } = input;
  switch (templateCode) {
    case "love-v4":
      return applyAnniversaryConfig(
        anniversaryDemoConfig,
        data,
        photos,
        slug,
        anniversaryTarget,
      ) as unknown as Record<string, unknown>;
    case "love-v5":
      return applyCinematicConfig(
        cinematicDemoConfig,
        data,
        photos,
        slug,
        anniversaryTarget,
      ) as unknown as Record<string, unknown>;
    case "confession-v1":
      return applyConfessionConfig(
        confessionDemoConfig,
        data,
        photos,
        slug,
      ) as unknown as Record<string, unknown>;
    case "confession-v2":
      return applyLetterConfig(
        letterConfessionDemoConfig,
        data,
        photos,
        slug,
      ) as unknown as Record<string, unknown>;
  }
}

export function defaultGeneratedPageTitle(data: MaterialSubmissionData): string {
  return `${data.senderName} & ${data.recipientName} 的专属网页`;
}

export type GeneratedTemplatePhoto = GeneratorPhoto;
export type GeneratedPhotoRatio = AnniversaryImageRatio;
