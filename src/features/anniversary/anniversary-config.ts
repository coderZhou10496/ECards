/**
 * 恋爱纪念日 · 时光纪念册（love-v4）模板配置。
 *
 * 所有姓名、日期、文案、章节图片都集中在这里：
 * - 模板示例页直接使用本文件的演示配置；
 * - 正式交付某个客户时，复制配置后替换 couple / 日期 / 情书 / 图片即可；
 * - 图片统一来自 public/templates/love（由 material/恋爱纪念 中 24 张素材压缩而来）。
 */

import type { AnniversaryTarget } from "@/lib/anniversary-target";
import { bgmPublicUrl, DEFAULT_BGM_ID, type BgmIconStyle } from "@/lib/bgm";

export type AnniversaryImageRatio = "landscape" | "portrait";

export type AnniversaryPhotoMoment = {
  image: string;
  /** 是否展示这张图片（默认展示） */
  showImage?: boolean;
  caption: string;
  ratio: AnniversaryImageRatio;
  enabled?: boolean;
};

export type AnniversaryTravelMoment = AnniversaryPhotoMoment & {
  /** 选填：未配置时不展示地点 */
  location?: string;
  /** 选填：未配置时不展示旅行日期 */
  date?: string;
};

export type AnniversaryDateItem = {
  image: string;
  /** 是否展示这张图片（默认展示） */
  showImage?: boolean;
  title: string;
  /** 选填：未配置时不显示日期 */
  date?: string;
  description: string;
  ratio: AnniversaryImageRatio;
  enabled?: boolean;
};

export type AnniversaryConfig = {
  /** 网页展示的纪念日目标（按周年或自定义天数）；为空时按一周年展示 */
  anniversaryTarget?: AnniversaryTarget;
  couple: {
    maleName: string;
    femaleName: string;
    /** 正式恋爱日期，用于动态计算相爱天数和周年 */
    relationshipStartDate: string;
    /** 初次相遇日期（选填；空字符串时页面隐藏） */
    firstMeetingDate: string;
  };
  page: {
    title: string;
    subtitle: string;
    theme: "warm-romantic";
    /** 预览提示条文案（模板示例页使用；正式交付传空字符串即可隐藏） */
    showcaseBadge?: string;
  };
  hero: {
    image: string;
    /** 是否展示首页封面图（默认展示） */
    showImage?: boolean;
    /** 首屏顶部小字（选填；为空时使用模板默认文案） */
    brandLine?: string;
    buttonText: string;
  };
  meeting: {
    enabled: boolean;
    image: string;
    /** 是否展示相遇图片（默认展示） */
    showImage?: boolean;
    ratio: AnniversaryImageRatio;
    /** 章节顶部英文小字（选填） */
    chapterMark?: string;
    /** 章节标题（选填） */
    sectionTitle?: string;
    tag: string;
    title: string;
    /** 选填：客户提供的相识故事；为空时使用 defaultBody */
    story: string;
    defaultBody: string[];
  };
  daily: {
    chapterMark?: string;
    title: string;
    intro: string;
    items: AnniversaryPhotoMoment[];
  };
  dating: {
    chapterMark?: string;
    title: string;
    intro: string;
    /** 手机端左右滑动提示（选填） */
    swipeHint?: string;
    items: AnniversaryPhotoMoment[];
  };
  travel: {
    chapterMark?: string;
    title: string;
    intro: string;
    items: AnniversaryTravelMoment[];
  };
  dates: {
    chapterMark?: string;
    title: string;
    intro: string;
    items: AnniversaryDateItem[];
  };
  anniversary: {
    chapterMark?: string;
    title: string;
    mainImage: string;
    /** 是否展示纪念日主图（默认展示） */
    showMainImage?: boolean;
    /** 主图预览说明（选填） */
    mainCaption?: string;
    secondaryImage: string;
    /** 是否展示纪念日辅图（默认展示） */
    showSecondaryImage?: boolean;
    /** 辅图预览说明（选填） */
    secondaryCaption?: string;
    body: string;
  };
  letter: {
    enabled: boolean;
    chapterMark?: string;
    title: string;
    buttonText: string;
    /** 信封展开中的提示文案（选填） */
    openingText?: string;
    greeting: string;
    body: string;
    signature: string;
    closing: string;
    /** 展开后「再看一遍」按钮文案（选填） */
    reopenText?: string;
    /** 展开后「回到顶部」按钮文案（选填） */
    backToTopText?: string;
  };
  music: {
    enabled: boolean;
    src: string;
    style?: BgmIconStyle;
  };
};

const LOVE_IMAGE_BASE = "/templates/love";
const loveImage = (name: string) => `${LOVE_IMAGE_BASE}/${name}.webp`;

/** 24 张模板素材的集中映射（与 public/templates/love 下的真实文件一一对应） */
export const ANNIVERSARY_IMAGES = {
  // 日常恋爱（6 张）
  cooking: loveImage("cooking"),
  nightWalk: loveImage("night-walk"),
  sofaAfternoon: loveImage("sofa-afternoon"),
  morningWake: loveImage("morning-wake"),
  supermarket: loveImage("supermarket"),
  rainyUmbrella: loveImage("rainy-umbrella"),
  // 浪漫约会（6 张）
  cafeDate: loveImage("cafe-date"),
  rooftopNight: loveImage("rooftop-night"),
  ferrisWheelHug: loveImage("ferris-wheel-hug"),
  sunsetSeaside: loveImage("sunset-seaside"),
  amusementPark: loveImage("amusement-park"),
  candlelightDinner: loveImage("candlelight-dinner"),
  // 旅行记忆（6 张）
  ancientTown: loveImage("ancient-town"),
  mountainView: loveImage("mountain-view"),
  travelSelfie: loveImage("travel-selfie"),
  islandHoliday: loveImage("island-holiday"),
  seaSunrise: loveImage("sea-sunrise"),
  snowHug: loveImage("snow-hug"),
  // 重要纪念日（6 张）
  firstMeet: loveImage("first-meet"),
  birthdaySurprise: loveImage("birthday-surprise"),
  valentineFlowers: loveImage("valentine-flowers"),
  anniversary: loveImage("anniversary"),
  exchangeGifts: loveImage("exchange-gifts"),
  futureTogether: loveImage("future-together"),
} as const;

/** 模板示例页使用的完整演示配置（姓名、日期均为演示数据） */
export const anniversaryDemoConfig: AnniversaryConfig = {
  couple: {
    maleName: "林屿",
    femaleName: "苏念",
    relationshipStartDate: "2025-12-25",
    firstMeetingDate: "",
  },
  page: {
    title: "写给我们的每一天",
    subtitle: "从遇见你的那一天开始，平凡的日子也有了特别的意义。",
    theme: "warm-romantic",
    showcaseBadge: "模板示例 · 恋爱纪念日 · 时光纪念册 · 图片与文字可替换",
  },
  hero: {
    image: ANNIVERSARY_IMAGES.sunsetSeaside,
    buttonText: "翻开我们的恋爱纪念册",
  },
  meeting: {
    enabled: true,
    image: ANNIVERSARY_IMAGES.firstMeet,
    ratio: "portrait",
    tag: "我们的故事，从这里开始",
    title: "原来，最美好的故事，始于一次相遇。",
    story: "",
    defaultBody: [
      "还记得我们第一次相遇的那一天吗？",
      "那时的我不会想到，眼前这个人，后来会一点一点走进我的生活，成为我最想分享日常、最想牵着手一起走下去的人。",
      "后来才明白，有些相遇看起来平平无奇，却悄悄改变了往后的许多日子。",
      "从那一天起，我的故事里有了你。",
    ],
  },
  daily: {
    title: "幸福，其实藏在每一个普通的日子里。",
    intro:
      "不一定每一天都有惊喜，也不一定每一次出门都有目的地。但只要和你在一起，做饭、散步、发呆，连最平常的小事都值得被记住。",
    items: [
      {
        image: ANNIVERSARY_IMAGES.cooking,
        caption: "一起做饭的日子，连烟火气都变得浪漫。",
        ratio: "landscape",
      },
      {
        image: ANNIVERSARY_IMAGES.nightWalk,
        caption: "晚风、路灯，还有身边的你。",
        ratio: "landscape",
      },
      {
        image: ANNIVERSARY_IMAGES.sofaAfternoon,
        caption: "不用去哪里，和你待在一起就很好。",
        ratio: "landscape",
      },
      {
        image: ANNIVERSARY_IMAGES.morningWake,
        caption: "醒来时发现你在身边，就是很好的早晨。",
        ratio: "portrait",
      },
      {
        image: ANNIVERSARY_IMAGES.supermarket,
        caption: "连普通的采购清单，也因为有你变得有趣。",
        ratio: "landscape",
      },
      {
        image: ANNIVERSARY_IMAGES.rainyUmbrella,
        caption: "下雨也没关系，我们可以一起慢慢走。",
        ratio: "portrait",
      },
    ],
  },
  dating: {
    title: "每一次约会，都是值得珍藏的心动。",
    intro:
      "我们去过喜欢的地方，也一起创造了许多只属于我们的瞬间。有些画面已经留在照片里，有些心动一直留在心里。",
    items: [
      {
        image: ANNIVERSARY_IMAGES.cafeDate,
        caption: "一杯喜欢的饮品，一段不想结束的聊天。",
        ratio: "portrait",
      },
      {
        image: ANNIVERSARY_IMAGES.rooftopNight,
        caption: "站在城市的晚风里，想把这一刻留得久一点。",
        ratio: "landscape",
      },
      {
        image: ANNIVERSARY_IMAGES.ferrisWheelHug,
        caption: "希望每一次转动，都有你在身边。",
        ratio: "portrait",
      },
      {
        image: ANNIVERSARY_IMAGES.sunsetSeaside,
        caption: "夕阳很美，但比风景更重要的是和你一起看。",
        ratio: "landscape",
      },
      {
        image: ANNIVERSARY_IMAGES.amusementPark,
        caption: "和你一起，连快乐都变得简单。",
        ratio: "landscape",
      },
      {
        image: ANNIVERSARY_IMAGES.candlelightDinner,
        caption: "浪漫不需要理由，只要今晚有你。",
        ratio: "portrait",
      },
    ],
  },
  travel: {
    title: "世界很大，幸好旅途中有你。",
    intro:
      "一起走过的路、看过的风景、拍下的照片，都成了我们故事的一部分。以后还想和你去更多地方，把地图上的空白慢慢填满。",
    items: [
      {
        image: ANNIVERSARY_IMAGES.ancientTown,
        caption: "慢慢走过古镇的街巷，和你一起感受时光。",
        ratio: "landscape",
      },
      {
        image: ANNIVERSARY_IMAGES.mountainView,
        caption: "走过一段路，终于和你看见同一片风景。",
        ratio: "landscape",
      },
      {
        image: ANNIVERSARY_IMAGES.travelSelfie,
        caption: "每到一个地方，都想留下我们一起的模样。",
        ratio: "portrait",
      },
      {
        image: ANNIVERSARY_IMAGES.islandHoliday,
        caption: "把日子放慢一点，和你一起看海。",
        ratio: "landscape",
      },
      {
        image: ANNIVERSARY_IMAGES.seaSunrise,
        caption: "一起迎接日出，也一起期待新的明天。",
        ratio: "landscape",
      },
      {
        image: ANNIVERSARY_IMAGES.snowHug,
        caption: "天气很冷，但有你的拥抱就很温暖。",
        ratio: "portrait",
      },
    ],
  },
  dates: {
    title: "每一个重要的日子，都因为你而特别。",
    intro:
      "有些日子值得被圈起来，有些瞬间值得被反复想起。我把它们认真收藏，因为每一个节点，都有我们共同的回忆。",
    items: [
      {
        image: ANNIVERSARY_IMAGES.firstMeet,
        title: "第一次相遇",
        date: "",
        description: "从这一天开始，我们的故事有了开头。",
        ratio: "portrait",
      },
      {
        image: ANNIVERSARY_IMAGES.birthdaySurprise,
        title: "你的生日",
        date: "",
        description: "想把所有温柔和祝福，都送给特别的你。",
        ratio: "portrait",
      },
      {
        image: ANNIVERSARY_IMAGES.valentineFlowers,
        title: "情人节",
        date: "",
        description: "每一个表达爱意的日子，都想认真对待。",
        ratio: "portrait",
      },
      {
        image: ANNIVERSARY_IMAGES.anniversary,
        title: "恋爱周年",
        date: "",
        description: "又一起走过了一年，未来也请多多指教。",
        ratio: "portrait",
      },
      {
        image: ANNIVERSARY_IMAGES.exchangeGifts,
        title: "交换礼物",
        date: "",
        description: "礼物会被收藏，但一起度过的时光更珍贵。",
        ratio: "portrait",
      },
      {
        image: ANNIVERSARY_IMAGES.futureTogether,
        title: "一起奔向未来",
        date: "",
        description: "希望未来的每一个重要时刻，都有我们。",
        ratio: "landscape",
      },
    ],
  },
  anniversary: {
    title: "亲爱的，恋爱一周年快乐。",
    mainImage: ANNIVERSARY_IMAGES.anniversary,
    secondaryImage: ANNIVERSARY_IMAGES.exchangeGifts,
    body: [
      "林屿和苏念，在一起的这一年。",
      "谢谢你出现在我的生命里，也谢谢你愿意和我一起，把普通的日子过成值得纪念的时光。",
      "这一年，我们一起分享快乐，也一起面对生活里的小烦恼。谢谢你的理解、包容和陪伴。",
      "一周年不是故事的终点，而是我们继续相爱的一个新起点。",
      "以后还有很多个一年，很多个春夏秋冬，我都想和你一起经历。",
    ].join("\n\n"),
  },
  letter: {
    enabled: true,
    title: "有些话，还是想认真地告诉你。",
    buttonText: "打开这封信",
    greeting: "亲爱的苏念：",
    body: [
      "不知不觉，我们已经一起走过了一年。",
      "回想这一年，脑海里出现的不是某一个特别宏大的瞬间，而是很多细碎又温暖的画面：一起吃过的饭、走过的夜路、分享过的心事，还有每一次见面时藏不住的开心。",
      "谢谢你成为我的恋人，也谢谢你愿意让我参与到你的生活里。和你在一起之后，我开始期待很多平凡的小事，因为我知道，那些日子里有你。",
      "我可能不是一个时时刻刻都很会表达的人，但我想让你知道，你对我来说一直都很重要。未来的日子里，我会继续认真爱你，认真倾听你，和你一起面对生活里的晴天与雨天。",
      "希望以后每一个值得纪念的日子，我们都能并肩度过。也希望很多年以后，再回头看今天，我们依然会为当初的相遇感到幸运。",
      "一周年快乐。",
    ].join("\n\n"),
    signature: "永远爱你的，林屿",
    closing: "愿往后的每一个春夏秋冬，都有你在身边；愿我们的故事，写满很多个值得纪念的日子。",
  },
  music: {
    enabled: true,
    src: bgmPublicUrl(DEFAULT_BGM_ID.LOVE),
    style: "C",
  },
};

/** 模板示例页需要的全部图片（用于确认 24 张素材完整配置） */
export function collectAnniversaryImages(config: AnniversaryConfig): string[] {
  const names = new Set<string>();
  names.add(config.hero.image);
  if (config.meeting.enabled) names.add(config.meeting.image);
  for (const item of config.daily.items) if (item.enabled !== false) names.add(item.image);
  for (const item of config.dating.items) if (item.enabled !== false) names.add(item.image);
  for (const item of config.travel.items) if (item.enabled !== false) names.add(item.image);
  for (const item of config.dates.items) if (item.enabled !== false) names.add(item.image);
  names.add(config.anniversary.mainImage);
  names.add(config.anniversary.secondaryImage);
  return [...names];
}
