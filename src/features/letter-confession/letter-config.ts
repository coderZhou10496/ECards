/**
 * 恋爱表白模板二 · 一封写给你的信（confession-v2 / letter-paper）可定制配置。
 *
 * 所有客户可变内容（姓名、文案、图片、主题色、音乐与开关）都集中在这里：
 * - 页面组件只负责读取配置渲染；
 * - 文案中的 {sender} / {recipient} 会由 resolveLetterCopy 自动替换为 people 中的姓名；
 * - 图片沿用现有 public/images/confession 下的 12 张表白素材，不重复创建目录；
 * - 背景音乐：theme/open options.musicUrl 填有使用授权的音频地址，留空则不显示音乐按钮。
 */
import { bgmPublicUrl, bgmTitle, DEFAULT_BGM_ID, type BgmIconStyle } from "@/lib/bgm";

export type LetterImage = {
  src: string;
  alt: string;
  /** CSS object-position，避免人物脸部与关键动作被裁切 */
  position?: string;
  /** 是否在网页中展示这张图片；false 时隐藏图片 */
  show?: boolean;
  /** 客户在资料收集页填写的照片配文（用于新增的第 4-6 张心动瞬间） */
  caption?: string;
};

export type LetterConfessionConfig = {
  template: "letter-paper";
  people: {
    senderName: string;
    recipientName: string;
  };
  theme: {
    paper: string;
    paperDeep: string;
    ink: string;
    accent: string;
    muted: string;
    sage: string;
    blush: string;
  };
  images: {
    opening: LetterImage; // 01 海边日落
    rose: LetterImage; // 02 藏在身后的玫瑰
    starry: LetterImage; // 03 星空下的心事
    preparation: LetterImage; // 04 花园准备告白
    bouquet: LetterImage; // 05 送你一朵玫瑰
    writing: LetterImage; // 06 认真写信
    meeting: LetterImage; // 07 咖啡馆初见
    /** 客户上传的第 2 张相遇故事照片（可选） */
    meetingExtra?: LetterImage;
    park: LetterImage; // 08 公园散步
    seaside: LetterImage; // 09 海边看风景
    garden: LetterImage; // 10 花园告白布置
    /** 客户上传的第 4-6 张心动瞬间照片（可选） */
    momentExtras?: LetterImage[];
    courage: LetterImage; // 11 鼓起勇气面对你
    confession: LetterImage; // 12 递出花束等待回应
  };
  copy: {
    hero: {
      eyebrow: string;
      title: string;
      subtitle: string;
      recipientLabel: string;
      senderLabel: string;
      seal: string;
      button: string;
      continueButton: string;
      skipButton: string;
      openingText: string;
      hint: string;
    };
    opening: {
      label: string;
      title: string;
      /** 选填：真实相识故事；留空使用 paragraphs 默认文案 */
      story?: string;
      paragraphs: string[];
      /** 选填：初次相遇日期 YYYY-MM-DD；空值或非法日期隐藏 */
      date?: string;
      highlight: string;
      footer: string;
    };
    moments: {
      label: string;
      title: string;
      intro: string[];
      captions: {
        park: string;
        seaside: string;
        starry: string;
      };
      /** 每张心动瞬间照片对应的文案（最多 6 组）；存在时优先按照片逐组展示 */
      items?: { paragraphs: string[] }[];
      closing: string;
    };
    feelings: {
      label: string;
      title: string;
      paragraphs: string[];
      highlight: string;
      afterParagraphs: string[];
      aside: string;
      /** 选填：便笺日期 YYYY-MM-DD；空值隐藏 */
      date?: string;
    };
    letter: {
      label: string;
      title: string;
      prompt: string;
      openButton: string;
      skipButton: string;
      openingText: string;
      closeButton: string;
      /** 完整告白信，段落用空行分隔，可用 **文字** 标记重点句 */
      content: string;
      /** 选填：写信日期 YYYY-MM-DD；空值隐藏右上角日期邮戳 */
      date?: string;
      stamp: string;
      footerNote: string;
    };
    preparation: {
      label: string;
      title: string;
      /** 选填：告白准备故事；留空使用 intro 默认文案 */
      story?: string;
      intro: string;
      captions: {
        preparation: string;
        bouquet: string;
        garden: string;
      };
      closing: string;
      continueButton: string;
    };
    confession: {
      label: string;
      title: string;
      prelude: string[];
      core: string[];
      highlight: string;
      question: string;
      acceptButton: string;
      thinkButton: string;
      hint: string;
      chosenNote: string;
    };
    ending: {
      accepted: {
        stamp: string;
        title: string;
        paragraphs: string[];
        signature: string;
        closing: string;
        replayButton: string;
        anniversary: {
          title: string;
          description: string;
          setButton: string;
          skipButton: string;
          pickerLabel: string;
          confirmButton: string;
          blessing: string;
        };
      };
      thinking: {
        title: string;
        paragraphs: string[];
        signature: string;
        closing: string;
        backButton: string;
      };
    };
    footer: {
      brand: string;
      note: string;
      backToTop: string;
    };
  };
  options: {
    showMusic: boolean;
    musicUrl?: string;
    musicTitle?: string;
    musicStyle?: BgmIconStyle;
    showReadingProgress: boolean;
    enableEnvelopeAnimation: boolean;
    enablePaperAnimation: boolean;
  };
};

const img = (name: string) => `/images/confession/${name}.webp`;

/** 12 张表白素材集中映射（与 public/images/confession 下真实文件一一对应） */
export const LETTER_CONFESSION_IMAGES = {
  opening: img("01-opening-seaside"),
  rose: img("02-rose-behind-back"),
  starry: img("03-starry-thoughts"),
  preparation: img("04-garden-preparation"),
  bouquet: img("05-first-bouquet"),
  writing: img("06-love-letter-writing"),
  meeting: img("07-first-meeting-cafe"),
  park: img("08-walking-in-park"),
  seaside: img("09-seaside-view"),
  garden: img("10-garden-surprise"),
  courage: img("11-gathering-courage"),
  confession: img("12-confession-bouquet"),
} as const;

/** 模板二完整演示配置（林屿写给苏念的一封信） */
export const letterConfessionDemoConfig: LetterConfessionConfig = {
  template: "letter-paper",
  people: {
    senderName: "林屿",
    recipientName: "苏念",
  },
  theme: {
    paper: "#F6F0E5",
    paperDeep: "#EFE5D6",
    ink: "#51463D",
    accent: "#9B625D",
    muted: "#8C7F73",
    sage: "#8B9D83",
    blush: "#D7B5AE",
  },
  images: {
    opening: {
      src: LETTER_CONFESSION_IMAGES.opening,
      alt: "落日余晖里，男生独自站在海边，望着远方的海面",
      position: "72% center",
    },
    rose: {
      src: LETTER_CONFESSION_IMAGES.rose,
      alt: "男生把一束红玫瑰藏在身后，认真准备着心意",
      position: "50% 28%",
    },
    starry: {
      src: LETTER_CONFESSION_IMAGES.starry,
      alt: "夜空下，男生坐在城市夜景前安静地想心事",
      position: "50% center",
    },
    preparation: {
      src: LETTER_CONFESSION_IMAGES.preparation,
      alt: "夜晚的花园挂满灯串和鲜花，男生捧着花束站在其中",
      position: "50% center",
    },
    bouquet: {
      src: LETTER_CONFESSION_IMAGES.bouquet,
      alt: "男生面带微笑，手捧一朵粉色玫瑰",
      position: "50% 38%",
    },
    writing: {
      src: LETTER_CONFESSION_IMAGES.writing,
      alt: "暖光里，男生坐在桌前低头认真写信",
      position: "50% 32%",
    },
    meeting: {
      src: LETTER_CONFESSION_IMAGES.meeting,
      alt: "男生和女生在明亮的咖啡馆里面对面聊天",
      position: "50% center",
    },
    park: {
      src: LETTER_CONFESSION_IMAGES.park,
      alt: "男生和女生在开满花的公园里并肩散步、轻松聊天",
      position: "50% 28%",
    },
    seaside: {
      src: LETTER_CONFESSION_IMAGES.seaside,
      alt: "男生和女生站在海边的栏杆旁一起看远处的风景",
      position: "50% center",
    },
    garden: {
      src: LETTER_CONFESSION_IMAGES.garden,
      alt: "铺满粉色鲜花、蜡烛与礼物的花园告白布置",
      position: "50% center",
    },
    courage: {
      src: LETTER_CONFESSION_IMAGES.courage,
      alt: "男生捧着花站在女生面前，女生略显惊讶",
      position: "50% 25%",
    },
    confession: {
      src: LETTER_CONFESSION_IMAGES.confession,
      alt: "花园灯光下，男生向女生递出一束花，女生还没有接过",
      position: "50% center",
    },
  },
  copy: {
    hero: {
      eyebrow: "PRIVATE LETTER · 001",
      title: "有一封信，想亲手交给你。",
      subtitle: "{recipient}，这里面有一些我想了很久的话。",
      recipientLabel: "致：{recipient}",
      senderLabel: "来自：{sender}",
      seal: "FOR YOU",
      button: "拆开这封信",
      continueButton: "继续阅读",
      skipButton: "跳过动画，直接阅读",
      openingText: "信封正在轻轻展开…",
      hint: "请慢慢读，不用着急。",
    },
    opening: {
      label: "LETTER PAGE 01 · THE BEGINNING",
      title: "故事的开始，是一次普通的相遇。",
      story: "",
      paragraphs: [
        "还记得我们第一次见面吗？",
        "那时的我并没有想到，眼前这个看起来平常的人，后来会一点一点走进我的生活，成为我很想认真了解的人。",
        "我们聊着一些简单的话题，没有刻意安排，也没有特别的仪式。",
        "只是从那一次开始，我渐渐记住了你的样子。",
      ],
      date: "",
      highlight: "有些故事，是从一次再普通不过的相遇开始的。",
      footer: "PAGE 01 / TO BE CONTINUED",
    },
    moments: {
      label: "LETTER PAGE 02 · LITTLE MOMENTS",
      title: "后来，我开始期待每一次见面。",
      intro: [
        "后来，我们有了更多交集。",
        "一起聊过天，也分享过生活里的小事。每一次普通的相处，都让我比之前更期待下一次见面。",
      ],
      captions: {
        park: "那些普通的散步和聊天，也成了我想反复记起的片段。",
        seaside: "有时候，只是一起看看风景，我也会觉得这样的时光很难得。",
        starry: "我不知道你有没有察觉，但我的心意，好像已经越来越清晰。",
      },
      items: [
        {
          paragraphs: [
            "后来，我们有了更多交集。",
            "一起聊过天，也分享过生活里的小事。\n每一次普通的相处，\n都让我比之前更期待下一次见面。",
          ],
        },
        {
          paragraphs: [
            "有时候，只是一起看看风景，\n聊聊最近发生的事情，\n我也会觉得这样的时光很难得。",
            "我开始发现，\n见到你这件事，本身就足够让人开心。",
          ],
        },
        {
          paragraphs: [
            "我不知道你有没有察觉，\n但我的心意，\n好像已经在一次次相处中变得越来越清晰。",
          ],
        },
        {
          paragraphs: [
            "慢慢地，我开始记住你的很多小习惯。\n记得你喜欢什么，\n记得你说过的每一句话。",
            "原来，喜欢一个人，\n就是会不自觉地把对方放在心上。",
          ],
        },
        {
          paragraphs: [
            "有时候，我也会偷偷期待，\n下一次见面会是什么样子。",
            "期待和你一起走过熟悉的街道，\n期待听你说说最近的生活。",
          ],
        },
        {
          paragraphs: [
            "直到现在，我才慢慢明白，\n真正的心动，不一定轰轰烈烈。",
            "它可能藏在一次次聊天里，\n藏在每一次见面时的笑容里。",
          ],
        },
      ],
      closing: "原来，喜欢一个人，会让平凡的瞬间也变得特别。",
    },
    feelings: {
      label: "A PRIVATE NOTE · 03",
      title: "有句话，我在心里想了很久。",
      paragraphs: [
        "其实，有些话我已经在心里练习过很多次。",
        "想过很多种开口的方式，也担心过说出来以后，会不会让你觉得突然。",
        "但我不想一直把这份心意藏起来。",
      ],
      highlight: "我喜欢你。",
      afterParagraphs: [
        "喜欢和你聊天时轻松的感觉，喜欢每一次见面时的期待，也喜欢那个因为你出现，而变得更认真一点的自己。",
        "这不是一时兴起，而是我认真想过之后，想告诉你的答案。",
      ],
      aside: "这一次，我想勇敢一点。",
      date: "",
    },
    letter: {
      label: "LETTER PAGE 03 · FROM MY HEART",
      title: "有些话，还是想认真写给你。",
      prompt: "这封信，我想让你慢慢读完。",
      openButton: "展开信件",
      skipButton: "直接阅读",
      openingText: "信纸正在慢慢展开…",
      closeButton: "收起信件",
      content: [
        "{recipient}：",
        "你好像不知道，你已经在我的生活里留下了多少特别的瞬间。",
        "有时候是一次简单的聊天，有时候是见面时不经意的笑容，也可能只是某个普通的日子里，突然想起你时，嘴角不自觉扬起的那一点开心。",
        "我曾经犹豫过，要不要把这些感受告诉你。怕太突然，也怕打扰到你现在的生活。",
        "但后来我想，喜欢一个人，至少应该认真、坦诚地表达一次。",
        "所以今天，我想郑重地告诉你：",
        "**我喜欢你。**",
        "我不想用漂亮的话给你压力，也不期待你一定要给我某个答案。我只是希望你能知道，有一个人，是真心欣赏你，也真心想靠近你。",
        "如果你愿意，我希望我们能有机会从现在开始，更认真地了解彼此。",
        "{sender}",
      ].join("\n\n"),
      date: "",
      stamp: "手写完成",
      footerNote: "写于一个想把心意说出口的夜晚。",
    },
    preparation: {
      label: "ENCLOSURE · JUST FOR YOU",
      title: "为了今天，我准备了很久。",
      story: "",
      intro: "不是为了多么盛大的场面，而是因为这份心意值得被认真对待。",
      captions: {
        preparation: "我想让今天变得特别一点。",
        bouquet:
          "我挑了一束花，想亲手把它交到你手里。希望它能替我，先把那句有些难以开口的话说出来。",
        garden: "所有的小小准备，\n都只为了这一刻。",
      },
      closing: "这封信快写到最后了，还有一句话，我想当面告诉你。",
      continueButton: "继续阅读最后一页",
    },
    confession: {
      label: "THE LAST PAGE · MY CONFESSION",
      title: "写到这里，还有一句话想亲口告诉你。",
      prelude: ["{recipient}，", "我有一点紧张，因为接下来要说的话，对我来说真的很重要。"],
      core: [
        "不是想了几天的冲动，而是经过认真思考后，依然想要告诉你的心意。",
        "我想更了解你，想和你分享生活里的快乐与烦恼，也想有机会，成为那个可以陪在你身边的人。",
      ],
      highlight: "我喜欢你。",
      question: "{recipient}，你愿意给我一个机会吗？",
      acceptButton: "我愿意",
      thinkButton: "让我想想",
      hint: "不用有压力，按照你真实的想法选择就好。",
      chosenNote: "你的回应已经轻轻收好了，往下看看回信吧。",
    },
    ending: {
      accepted: {
        stamp: "已送达",
        title: "谢谢你，愿意给我们一个开始。",
        paragraphs: [
          "从这一刻起，我们的故事有了新的篇章。",
          "谢谢你愿意回应这份心意。未来的日子里，我会认真对待每一次相处，也会珍惜我们一起创造的每一个瞬间。",
        ],
        signature: "{sender} & {recipient}",
        closing: "这封信终于收到了回信。愿接下来的每一天，都值得期待。",
        replayButton: "再读一遍这封信",
        anniversary: {
          title: "记住这个特别的日子",
          description: "如果你愿意，可以把这个特别的日子设为我们的恋爱纪念日。",
          setButton: "设置纪念日",
          skipButton: "以后再说",
          pickerLabel: "选择恋爱纪念日",
          confirmButton: "确认纪念日",
          blessing: "愿往后的每一天，都值得纪念。",
        },
      },
      thinking: {
        title: "谢谢你，愿意认真读完这封信。",
        paragraphs: [
          "没关系，不用急着回答。",
          "我很珍惜你愿意花时间看完这些话，也尊重你此刻真实的想法。",
          "这份心意已经认真地告诉你了。接下来，就按照你舒服的节奏来。",
        ],
        signature: "{sender}",
        closing: "愿你一直开心，也愿每一次相遇都被温柔以待。",
        backButton: "回到信件开头",
      },
    },
    footer: {
      brand: "SHIYU · A LETTER FOR YOU",
      note: "一封慢慢写、也慢慢读的信。",
      backToTop: "回到顶部",
    },
  },
  options: {
    showMusic: true,
    musicUrl: bgmPublicUrl(DEFAULT_BGM_ID.PROPOSAL),
    musicTitle: bgmTitle(DEFAULT_BGM_ID.PROPOSAL),
    musicStyle: "A",
    showReadingProgress: true,
    enableEnvelopeAnimation: true,
    enablePaperAnimation: true,
  },
};

/** 按模块顺序收集配置中的 12 张图片（去重前），便于测试与灯箱复用 */
export function collectLetterImages(config: LetterConfessionConfig): LetterImage[] {
  const { images } = config;
  return [
    images.opening,
    images.meeting,
    ...(images.meetingExtra ? [images.meetingExtra] : []),
    images.park,
    images.seaside,
    images.starry,
    ...(images.momentExtras ?? []),
    images.rose,
    images.writing,
    images.preparation,
    images.bouquet,
    images.garden,
    images.courage,
    images.confession,
  ];
}