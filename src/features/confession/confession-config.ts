/**
 * 恋爱表白模板（confession-v1）的可定制配置。
 * 所有客户可变内容（姓名、图片、文案、音乐、主题色、开关）都集中在这里，
 * 页面组件只负责读取配置渲染；换客户时只改本文件即可。
 *
 * 文案中的 {sender} / {recipient} 会自动替换为 people.senderName / recipientName，
 * 其余文案里不要再写死姓名。
 * 背景音乐：theme.musicUrl 填可访问的音频地址（需客户确认有使用授权），留空则隐藏音乐按钮。
 */
import { bgmPublicUrl, bgmTitle, DEFAULT_BGM_ID, type BgmIconStyle } from "@/lib/bgm";

export type ConfessionImage = {
  src: string;
  alt: string;
  position?: string;
  show?: boolean;
  /** 客户在资料收集页填写的照片配文 */
  caption?: string;
};

export type ConfessionPageConfig = {
  theme: {
    accentColor: string;
    accentDeepColor: string;
    backgroundColor: string;
    textColor: string;
    mutedColor: string;
    /** 可选背景音乐；为空或 options.showMusic=false 时隐藏音乐按钮 */
    musicUrl?: string;
    musicTitle?: string;
    musicStyle?: BgmIconStyle;
  };
  people: {
    senderName: string;
    recipientName: string;
  };
  images: {
    opening: ConfessionImage;
    rose: ConfessionImage;
    starry: ConfessionImage;
    /** 客户上传的第 4-6 张心动瞬间照片（可选） */
    momentExtras?: ConfessionImage[];
    preparation: ConfessionImage;
    bouquet: ConfessionImage;
    letter: ConfessionImage;
    firstMeeting: ConfessionImage;
    /** 客户上传的第 2 张相遇故事照片（可选） */
    firstMeetingExtra?: ConfessionImage;
    parkWalk: ConfessionImage;
    seaside: ConfessionImage;
    surprise: ConfessionImage;
    courage: ConfessionImage;
    confession: ConfessionImage;
  };
  copy: {
    hero: { eyebrow: string; title: string; subtitle: string; button: string; hint: string };
    meeting: { label: string; title: string; paragraphs: string[]; highlight: string };
    moments: {
      label: string;
      title: string;
      items: { paragraphs: string[] }[];
    };
    feelings: {
      label: string;
      title: string;
      paragraphs: string[];
      highlight: string;
      afterParagraphs: string[];
      aside: string;
      continueHint: string;
    };
    letter: {
      label: string;
      title: string;
      prompt: string;
      openButton: string;
      closeButton: string;
      content: string;
      footerNote: string;
    };
    preparation: {
      label: string;
      title: string;
      items: { paragraphs: string[] }[];
      petalsOnLabel: string;
      petalsOffLabel: string;
    };
    confession: {
      label: string;
      title: string;
      prelude: string;
      core: string;
      highlight: string;
      question: string;
      acceptButton: string;
      thinkButton: string;
      hint: string;
    };
    ending: {
      accepted: {
        title: string;
        paragraphs: string[];
        closing: string;
        replayButton: string;
        /** 非强制的纪念日邀请流程：邀请 → 选择日期 → 已记住 / 以后再说 */
        anniversary: {
          inviteTitle: string;
          inviteDescription: string;
          setButton: string;
          skipButton: string;
          pickerLabel: string;
          confirmButton: string;
          savedLabel: string;
          blessing: string;
          note: string;
        };
      };
      thinking: {
        title: string;
        paragraphs: string[];
        closing: string;
        backButton: string;
      };
    };
    footer: { backToTop: string; brand: string };
  };
  options: {
    showMusic: boolean;
    showPetals: boolean;
    showChapterProgress: boolean;
  };
};

const img = (name: string) => `/images/confession/${name}.webp`;

export const confessionDemoConfig: ConfessionPageConfig = {
  theme: {
    accentColor: "#b76e79",
    accentDeepColor: "#96505a",
    backgroundColor: "#fbf7f2",
    textColor: "#2e2623",
    mutedColor: "#7a6c66",
    musicUrl: bgmPublicUrl(DEFAULT_BGM_ID.PROPOSAL),
    musicTitle: bgmTitle(DEFAULT_BGM_ID.PROPOSAL),
    musicStyle: "A",
  },
  people: {
    senderName: "林屿",
    recipientName: "苏念",
  },
  images: {
    opening: {
      src: img("01-opening-seaside"),
      alt: "落日余晖里，男生独自站在海边，望着远方的海面",
      position: "72% center",
    },
    rose: {
      src: img("02-rose-behind-back"),
      alt: "男生把一束红玫瑰藏在身后，站在街边等心爱的女生",
      position: "50% 30%",
    },
    starry: {
      src: img("03-starry-thoughts"),
      alt: "夜空下，男生坐在城市夜景前安静地想心事",
      position: "50% center",
    },
    preparation: {
      src: img("04-garden-preparation"),
      alt: "夜晚的花园挂满灯串和鲜花，男生捧着花束站在其中",
      position: "50% center",
    },
    bouquet: {
      src: img("05-first-bouquet"),
      alt: "男生面带微笑，手捧一朵粉色玫瑰",
      position: "50% 40%",
    },
    letter: {
      src: img("06-love-letter-writing"),
      alt: "暖光里，男生坐在桌前低头认真写信",
      position: "50% 35%",
    },
    firstMeeting: {
      src: img("07-first-meeting-cafe"),
      alt: "男生和女生在明亮的咖啡馆里面对面聊天",
      position: "50% center",
    },
    parkWalk: {
      src: img("08-walking-in-park"),
      alt: "男生和女生在开满花的公园里并肩散步、轻松聊天",
      position: "50% 30%",
    },
    seaside: {
      src: img("09-seaside-view"),
      alt: "男生和女生站在海边的栏杆旁一起看远处的风景",
      position: "50% center",
    },
    surprise: {
      src: img("10-garden-surprise"),
      alt: "铺满粉色鲜花、蜡烛与礼物的花园告白布置",
      position: "50% center",
    },
    courage: {
      src: img("11-gathering-courage"),
      alt: "男生捧着花站在女生面前，女生略显惊讶",
      position: "50% 30%",
    },
    confession: {
      src: img("12-confession-bouquet"),
      alt: "花园灯光下，男生向女生递出一束花，女生还没有接过",
      position: "50% center",
    },
  },
  copy: {
    hero: {
      eyebrow: "TO SOMEONE SPECIAL",
      title: "有些心动，想认真告诉你",
      subtitle: "{recipient}，\n有一段藏在心里的话，\n我想用一种特别的方式告诉你。",
      button: "开启这段故事",
      hint: "请给我几分钟，听我慢慢说。",
    },
    meeting: {
      label: "01 / OUR FIRST MEETING",
      title: "故事的开始，是一次普通的相遇",
      paragraphs: [
        "还记得我们第一次见面吗？",
        "那时的我并没有想到，\n这个看起来平常的瞬间，\n后来会变成我心里一段特别的回忆。",
        "我们聊着一些简单的话题，\n没有刻意安排，也没有特别的仪式。\n只是从那一次开始，\n我渐渐记住了你的样子。",
      ],
      highlight: "原来，有些故事从相遇的那一刻，就已经悄悄开始了。",
    },
    moments: {
      label: "02 / LITTLE MOMENTS",
      title: "喜欢，好像就是从这些小事开始的",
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
    },
    feelings: {
      label: "03 / WHAT I FEEL",
      title: "有句话，我在心里想了很久",
      paragraphs: [
        "其实，有些话我已经在心里练习过很多次。",
        "想过很多种开口的方式，\n也担心过说出来以后，会不会让你觉得突然。",
        "但我不想一直把这份心意藏起来。",
      ],
      highlight: "我喜欢你。",
      afterParagraphs: [
        "喜欢和你聊天时轻松的感觉，\n喜欢每一次见面时的期待，\n也喜欢那个因为你出现，而变得更认真一点的自己。",
        "这不是一时兴起，\n而是我认真想过之后，想告诉你的答案。",
      ],
      aside: "这一次，我想勇敢一点。",
      continueHint: "继续看看",
    },
    letter: {
      label: "04 / A LETTER FOR YOU",
      title: "有些话，想写下来给你看",
      prompt: "我把想说的话写在了这封信里。\n点开它，好吗？",
      openButton: "拆开这封信",
      closeButton: "收起信件",
      content:
        "{recipient}：\n\n你好像不知道，\n你已经在我的生活里留下了多少特别的瞬间。\n\n有时候是一次简单的聊天，\n有时候是见面时不经意的笑容，\n也可能只是某个普通的日子里，\n突然想起你时，嘴角不自觉扬起的那一点开心。\n\n我曾经犹豫过，要不要把这些感受告诉你。\n怕太突然，也怕打扰到你现在的生活。\n\n但后来我想，\n喜欢一个人，至少应该认真、坦诚地表达一次。\n\n所以今天，我想郑重地告诉你：\n我喜欢你。\n\n我不想用漂亮的话给你压力，\n也不期待你一定要给我某个答案。\n我只是希望你能知道，\n有一个人，是真心欣赏你，也真心想靠近你。\n\n如果你愿意，\n我希望我们能有机会从现在开始，\n更认真地了解彼此。\n\n{sender}",
      footerNote: "写于一个想把心意说出口的夜晚",
    },
    preparation: {
      label: "05 / JUST FOR YOU",
      title: "为了今天，我准备了很久",
      items: [
        {
          paragraphs: [
            "我想让今天变得特别一点。",
            "不是因为需要多么盛大的场面，\n而是因为这份心意值得被认真对待。",
          ],
        },
        {
          paragraphs: [
            "我挑了一束花，\n想亲手把它交到你手里。",
            "希望它能替我，\n先把那句有些难以开口的话说出来。",
          ],
        },
        {
          paragraphs: ["所有的小小准备，\n都只为了这一刻。"],
        },
      ],
      petalsOnLabel: "关闭花瓣动画",
      petalsOffLabel: "开启花瓣动画",
    },
    confession: {
      label: "06 / THE CONFESSION",
      title: "今天，我想认真地告诉你",
      prelude:
        "{recipient}，\n\n我有一点紧张，\n因为接下来要说的话，对我来说真的很重要。",
      core: "不是想了几天的冲动，\n而是经过认真思考后，\n依然想要告诉你的心意。\n\n我想更了解你，\n想和你分享生活里的快乐与烦恼，\n也想有机会，成为那个可以陪在你身边的人。",
      highlight: "我喜欢你。",
      question: "{recipient}，你愿意给我一个机会吗？",
      acceptButton: "我愿意",
      thinkButton: "让我想想",
      hint: "不用有压力，按照你真实的想法选择就好。",
    },
    ending: {
      accepted: {
        title: "谢谢你，愿意给我们一个开始 ❤️",
        paragraphs: [
          "从这一刻起，我们的故事有了新的篇章。谢谢你愿意回应这份心意。",
          "未来的日子里，我会认真对待每一次相处，也会珍惜我们一起创造的每一个瞬间。",
        ],
        closing: "愿接下来的每一天，都值得期待。",
        replayButton: "再看一次这份告白",
        anniversary: {
          inviteTitle: "记住这个特别的日子",
          inviteDescription: "如果你愿意，可以把这个特别的日子设为我们的恋爱纪念日。",
          setButton: "设置纪念日",
          skipButton: "以后再说",
          pickerLabel: "选择我们的恋爱纪念日",
          confirmButton: "确认纪念日",
          savedLabel: "恋爱纪念日",
          blessing: "愿往后的每一天，都值得纪念。",
          note: "仅在本页展示，不会上传或保存到后台。",
        },
      },
      thinking: {
        title: "谢谢你，愿意认真听我说完",
        paragraphs: [
          "没关系，不用急着回答。",
          "我很珍惜你愿意花时间看完这些话，\n也尊重你此刻真实的想法。",
          "这份心意已经认真地告诉你了。\n接下来，就按照你舒服的节奏来。",
        ],
        closing: "愿你一直开心，也愿每一次相遇都被温柔以待。",
        backButton: "回到故事开头",
      },
    },
    footer: {
      backToTop: "回到顶部",
      brand: "时屿 · 为你们保存这一刻",
    },
  },
  options: {
    showMusic: true,
    showPetals: true,
    showChapterProgress: true,
  },
};

type People = ConfessionPageConfig["people"];

/** 把文案中的 {sender} / {recipient} 替换为配置姓名 */
export function fillPeopleTokens(text: string, people: People): string {
  return text
    .replaceAll("{sender}", people.senderName)
    .replaceAll("{recipient}", people.recipientName);
}

/** 递归解析全部文案中的姓名占位符，组件直接使用解析后的配置 */
export function resolveConfessionConfig(
  config: ConfessionPageConfig,
): ConfessionPageConfig {
  const walk = <T,>(value: T): T => {
    if (typeof value === "string") {
      return fillPeopleTokens(value, config.people) as T;
    }
    if (Array.isArray(value)) {
      return value.map((item) => walk(item)) as T;
    }
    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, walk(item)]),
      ) as T;
    }
    return value;
  };
  return walk({ ...config, copy: walk(config.copy) });
}