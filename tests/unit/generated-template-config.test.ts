import { describe, expect, it } from "vitest";
import { buildGeneratedTemplateConfig } from "@/lib/generated-template-config";
import { MATERIAL_FORM_DEFINITIONS } from "@/lib/material-forms";
import { CONFIG_SCHEMAS } from "@/lib/validators/page-config.schema";
import {
  materialLoveSubmissionSchema,
  materialProposalSubmissionSchema,
} from "@/lib/validators/material.schema";

const slug = "abcdefghijklmnopqrstuv";
const photos = [
  { id: "photo000001", width: 1600, height: 1000 },
  { id: "photo000002", width: 900, height: 1400 },
  { id: "photo000003", width: 1200, height: 800 },
  { id: "photo000004", width: 1200, height: 800 },
];

const loveData = materialLoveSubmissionSchema.parse({
  yourName: "小王",
  senderName: "阿岛",
  recipientName: "小屿",
  importantDate: "2023-05-20",
  firstMeetingDate: "2021-09-01",
  story: "我们是在朋友的生日聚会上认识的。\n后来慢慢熟悉起来。",
  message: "谢谢你出现在我的生活里。\n往后也请多指教。",
  timeline: [
    { date: "2022-10-01", title: "第一次一起旅行", description: "去了青岛" },
    { date: "", title: "一起搬进新家", description: "日期记不清了" },
  ],
  ending: "愿我们一直走在彼此身边。",
  accentColor: "温柔粉",
  extraNote: "",
  coverPhotoId: "photo000001",
  photosMeta: [
    {
      photoId: "photo000001",
      group: "travel",
      caption: "第一次看海",
      location: "青岛",
      date: "2022-10-01",
    },
    { photoId: "photo000002", group: "daily", caption: "一起做饭" },
    { photoId: "photo000003", caption: "普通的一天" },
  ],
  photoIds: ["photo000001", "photo000002", "photo000003", "photo000004"],
});

const proposalData = materialProposalSubmissionSchema.parse({
  yourName: "小王",
  senderName: "阿岛",
  recipientName: "小屿",
  firstMeetingDate: "2021-09-01",
  letterDate: "2026-12-20",
  story: "第一次见面是在朋友的生日聚会上。",
  heartbeatMoments: "你笑起来很好看。\n下雨天你把伞让给了我。",
  heartbeatMomentsItems: [
    "第一张照片的心动。\n还有第二行。",
    "",
    "第三张照片的心动。",
    "第四张照片的心动。\n\n第二段。",
    "第五张照片的心动。",
    "第六张照片的心动。",
  ],
  message: "认识你之后，很多普通的日子都变得值得期待。我喜欢你。",
  letter: "认识你之后，很多普通的日子都变得值得期待。我想认真地告诉你，我喜欢你。",
  accentColor: "#B76E79",
  photoIds: [],
});

describe("客户资料校验扩展", () => {
  it("资料收集支持可选时间轴日期、照片分组封面与完整表白字段", () => {
    expect(loveData.photoIds).toHaveLength(4);
    expect(loveData.timeline?.[1]?.date).toBeUndefined();
    expect(loveData.photosMeta?.[0]?.location).toBe("青岛");
    expect(proposalData.letterDate).toBe("2026-12-20");
    expect(proposalData.heartbeatMoments).toContain("下雨天");
    expect(proposalData.heartbeatMomentsItems).toHaveLength(6);
    expect(
      materialProposalSubmissionSchema.safeParse({
        ...proposalData,
        heartbeatMomentsItems: Array.from({ length: 7 }, (_, index) => `第 ${index + 1} 段`),
      }).success,
    ).toBe(false);
    expect(
      materialProposalSubmissionSchema.safeParse({
        ...proposalData,
        preparationStories: ["第一张故事", "第二张故事", "第三张故事"],
      }).success,
    ).toBe(true);
    expect(
      materialProposalSubmissionSchema.safeParse({
        ...proposalData,
        preparationStories: ["一", "二", "三", "四"],
      }).success,
    ).toBe(false);
  });

  it("封面照片必须属于本次提交照片；封面不能引用不存在的照片", () => {
    const bad = materialLoveSubmissionSchema.safeParse({
      ...loveData,
      photoIds: ["photo000002"],
      coverPhotoId: "photo000001",
    });
    expect(bad.success).toBe(false);
  });

  it("时间轴节点只填标题、不填日期也能通过", () => {
    const parsed = materialLoveSubmissionSchema.safeParse({
      ...loveData,
      timeline: [{ title: "一起搬进新家" }],
    });
    expect(parsed.success).toBe(true);
  });

  it("背景音乐可选且按主题限制曲目，默认不选择", () => {
    expect(loveData.musicKey).toBeUndefined();
    expect(proposalData.musicKey).toBeUndefined();

    const loveWithMusic = materialLoveSubmissionSchema.parse({
      ...loveData,
      musicKey: "wang-hou-yu-sheng",
    });
    expect(loveWithMusic.musicKey).toBe("wang-hou-yu-sheng");

    const proposalWithMusic = materialProposalSubmissionSchema.parse({
      ...proposalData,
      musicKey: "jiu-shi-ai-ni",
    });
    expect(proposalWithMusic.musicKey).toBe("jiu-shi-ai-ni");

    expect(
      materialLoveSubmissionSchema.safeParse({ ...loveData, musicKey: "jiu-shi-ai-ni" }).success,
    ).toBe(false);
  });
});

describe("资料自动生成四套模板配置", () => {
  it("love-v4 / love-v5：通过校验，客户姓名覆盖演示姓名，照片与未定日期时间轴都被使用", () => {
    for (const code of ["love-v4", "love-v5"] as const) {
      const config = buildGeneratedTemplateConfig({
        templateCode: code,
        slug,
        data: loveData,
        photos,
      });
      expect(CONFIG_SCHEMAS[code].safeParse(config).success).toBe(true);
      const json = JSON.stringify(config);
      expect(json).not.toContain("林屿");
      expect(json).not.toContain("苏念");
      expect(json).toContain("阿岛");
      expect(json).toContain("小屿");
      expect(json).toContain("第一次看海");
      expect(json).toContain("青岛");
      expect(json).toContain("2022-10-01");
      expect(json).toContain("一起搬进新家");
      expect(json).toContain(`/api/public/love/${slug}/assets/photo000001`);
    }
  });

  it("表白相遇故事按空行分段，段落内的单换行保留", () => {
    const data = materialProposalSubmissionSchema.parse({
      ...proposalData,
      firstMeetingDate: "",
      story: "还记得我们第一次见面吗？\n\n那时的我并没有想到，\n这个瞬间后来会变得特别。\n\n我们聊着简单的话题。",
    });
    const config = buildGeneratedTemplateConfig({
      templateCode: "confession-v1",
      slug,
      data,
      photos: [],
    }) as { copy: { meeting: { paragraphs: string[] } } };
    expect(config.copy.meeting.paragraphs).toEqual([
      "还记得我们第一次见面吗？",
      "那时的我并没有想到，\n这个瞬间后来会变得特别。",
      "我们聊着简单的话题。",
    ]);
  });

  it("背景音乐：客户选择后写入对应地址，未选择时不启用音乐", () => {
    const loveConfig = buildGeneratedTemplateConfig({
      templateCode: "love-v4",
      slug,
      data: materialLoveSubmissionSchema.parse({ ...loveData, musicKey: "wang-hou-yu-sheng" }),
      photos: [],
    }) as { music: { enabled: boolean; src: string } };
    expect(loveConfig.music).toEqual({
      enabled: true,
      src: "/api/public/music/wang-hou-yu-sheng",
      style: "A",
    });

    const loveWithStyleB = buildGeneratedTemplateConfig({
      templateCode: "love-v4",
      slug,
      data: materialLoveSubmissionSchema.parse({
        ...loveData,
        musicKey: "wang-hou-yu-sheng",
        musicStyle: "B",
      }),
      photos: [],
    }) as { music: { style: string } };
    expect(loveWithStyleB.music.style).toBe("B");

    const proposalWithStyleC = buildGeneratedTemplateConfig({
      templateCode: "confession-v2",
      slug,
      data: materialProposalSubmissionSchema.parse({
        ...proposalData,
        musicKey: "jiu-shi-ai-ni",
        musicStyle: "C",
      }),
      photos: [],
    }) as { options: { musicStyle?: string } };
    expect(proposalWithStyleC.options.musicStyle).toBe("C");

    const loveNoMusic = buildGeneratedTemplateConfig({
      templateCode: "love-v5",
      slug,
      data: loveData,
      photos: [],
    }) as { music: { enabled: boolean; src: string } };
    expect(loveNoMusic.music).toEqual({ enabled: false, src: "", style: "A" });

    const proposalConfig = buildGeneratedTemplateConfig({
      templateCode: "confession-v2",
      slug,
      data: materialProposalSubmissionSchema.parse({
        ...proposalData,
        musicKey: "jiu-shi-ai-ni",
      }),
      photos: [],
    }) as { options: { showMusic: boolean; musicUrl?: string } };
    expect(proposalConfig.options.showMusic).toBe(true);
    expect(proposalConfig.options.musicUrl).toBe("/api/public/music/jiu-shi-ai-ni");

    const proposalNoMusic = buildGeneratedTemplateConfig({
      templateCode: "confession-v1",
      slug,
      data: proposalData,
      photos: [],
    }) as { theme: { musicUrl?: string }; options: { showMusic: boolean } };
    expect(proposalNoMusic.options.showMusic).toBe(false);
    expect(proposalNoMusic.theme.musicUrl).toBe("");
  });

  it("恋爱纪念日模板写入所选纪念日目标，未传时默认一周年", () => {
    const second = buildGeneratedTemplateConfig({
      templateCode: "love-v4",
      slug: "testslug0000000000001",
      data: loveData,
      photos: [],
      anniversaryTarget: { unit: "YEARS", value: 2 },
    }) as { anniversaryTarget?: unknown };
    expect(second.anniversaryTarget).toEqual({ unit: "YEARS", value: 2 });

    const days = buildGeneratedTemplateConfig({
      templateCode: "love-v5",
      slug: "testslug0000000000002",
      data: loveData,
      photos: [],
      anniversaryTarget: { unit: "DAYS", value: 520 },
    }) as { anniversaryTarget?: unknown };
    expect(days.anniversaryTarget).toEqual({ unit: "DAYS", value: 520 });

    const fallback = buildGeneratedTemplateConfig({
      templateCode: "love-v5",
      slug: "testslug0000000000003",
      data: loveData,
      photos: [],
    }) as { anniversaryTarget?: unknown };
    expect(fallback.anniversaryTarget).toEqual({ unit: "YEARS", value: 1 });
  });

  it("love-v5：优先使用封面照作为首屏图片，主题色使用模板默认值", () => {
    const config = buildGeneratedTemplateConfig({
      templateCode: "love-v5",
      slug,
      data: loveData,
      photos,
    }) as { hero: { image: string }; page: { accentColor: string }; milestones: { items: { date: string }[] } };
    expect(config.hero.image).toBe(`/api/public/love/${slug}/assets/photo000001`);
    // 资料表不再收集主题色，旧数据里即使带有颜色偏好也忽略，保持模板主题色
    expect(config.page.accentColor).toBe("#C9A875");
    // 只使用客户在「重要时刻」章节填写的时间轴：两条节点；无日期节点保持空字符串，不虚构日期
    expect(config.milestones.items).toHaveLength(2);
    expect(config.milestones.items[1]?.date).toBe("");
  });

  it("confession-v1 / confession-v2：客户表白文案写入对应章节，不再保留演示情侣", () => {
    for (const code of ["confession-v1", "confession-v2"] as const) {
      const config = buildGeneratedTemplateConfig({
        templateCode: code,
        slug,
        data: proposalData,
        photos: [],
      }) as Record<string, unknown>;
      expect(CONFIG_SCHEMAS[code].safeParse(config).success).toBe(true);
      const json = JSON.stringify(config);
      expect(json).not.toContain("林屿");
      expect(json).not.toContain("苏念");
      expect(json).toContain("阿岛");
      expect(json).toContain("小屿");
      expect(json).toContain("第一张照片的心动");
      expect(json).toContain("我喜欢你");
      expect(json).not.toContain("/images/confession");
      const images = (config as { images: Record<string, { src?: string; show?: boolean }> }).images;
      expect(Object.values(images).every((image) => image.src === "" && image.show === false)).toBe(
        true,
      );
    }
  });


  it("恋爱表白资料表按 8 个章节顺序收集，前 7 章配图，回应与结尾不收集照片", () => {
    const proposal = MATERIAL_FORM_DEFINITIONS.PROPOSAL;
    expect(proposal.sections.map((section) => section.title)).toEqual([
      "首页开场",
      "相遇故事",
      "心动瞬间",
      "我的心意",
      "写给你的信",
      "告白准备",
      "正式告白",
      "回应与结尾",
    ]);
    expect(proposal.sections.slice(0, 7).map((section) => section.photo?.group)).toEqual([
      "proposalOpening",
      "proposalMeeting",
      "proposalMoments",
      "proposalFeelings",
      "proposalLetter",
      "proposalPreparation",
      "proposalConfession",
    ]);
    expect(proposal.sections[7]?.photo).toBeUndefined();
  });

  it("恋爱表白模板按章节替换客户照片，并写入新增章节文案", () => {
    const data = materialProposalSubmissionSchema.parse({
      ...proposalData,
      feelings: "喜欢和你聊天时轻松的感觉。",
      preparation: "我提前挑了花，也练习了好几次想说的话。",
      ending: "愿接下来的每一天，都值得期待。",
      photoIds: [
        "proposalopening001",
        "proposalmeeting001",
        "proposalmeeting002",
        "proposalmoments001",
        "proposalmoments002",
        "proposalmoments003",
        "proposalmoments004",
        "proposalmoments005",
        "proposalmoments006",
        "proposalprep001",
        "proposalfinal001",
      ],
      photosMeta: [
        { photoId: "proposalopening001", group: "proposalOpening" },
        { photoId: "proposalmeeting001", group: "proposalMeeting" },
        {
          photoId: "proposalmeeting002",
          group: "proposalMeeting",
          caption: "初见时的咖啡馆",
        },
        { photoId: "proposalmoments001", group: "proposalMoments", caption: "公园散步的傍晚" },
        { photoId: "proposalmoments002", group: "proposalMoments" },
        { photoId: "proposalmoments003", group: "proposalMoments" },
        { photoId: "proposalmoments004", group: "proposalMoments", caption: "一起看晚霞" },
        { photoId: "proposalmoments005", group: "proposalMoments" },
        { photoId: "proposalmoments006", group: "proposalMoments" },
        {
          photoId: "proposalprep001",
          group: "proposalPreparation",
          caption: "告白准备第一张图片配文",
        },
        { photoId: "proposalfinal001", group: "proposalConfession" },
      ],
    });
    const chapterPhotos = [
      { id: "proposalopening001", width: 1600, height: 1000 },
      { id: "proposalmeeting001", width: 1200, height: 900 },
      { id: "proposalmeeting002", width: 1200, height: 900 },
      { id: "proposalmoments001", width: 1200, height: 900 },
      { id: "proposalmoments002", width: 900, height: 1200 },
      { id: "proposalmoments003", width: 1200, height: 900 },
      { id: "proposalmoments004", width: 1200, height: 900 },
      { id: "proposalmoments005", width: 900, height: 1200 },
      { id: "proposalmoments006", width: 1200, height: 900 },
      { id: "proposalprep001", width: 1200, height: 900 },
      { id: "proposalfinal001", width: 1200, height: 900 },
    ];
    const v1 = buildGeneratedTemplateConfig({
      templateCode: "confession-v1",
      slug,
      data,
      photos: chapterPhotos,
    }) as {
      images: {
        opening: { src: string };
        parkWalk: { src: string };
        seaside: { src: string };
        courage: { src: string };
        firstMeeting: { src: string; show?: boolean };
        firstMeetingExtra?: { src: string; show?: boolean; caption?: string };
        momentExtras?: { src: string; show?: boolean; caption?: string }[];
        bouquet: { src: string; show?: boolean };
      };
      copy: {
        moments: { items: { paragraphs: string[] }[] };
        feelings: { paragraphs: string[] };
        preparation: { items: { paragraphs: string[] }[] };
        ending: { accepted: { closing: string } };
      };
    };
    expect(v1.images.opening.src).toBe(`/api/public/love/${slug}/assets/proposalopening001`);
    expect(v1.images.parkWalk.src).toBe(`/api/public/love/${slug}/assets/proposalmoments001`);
    expect(v1.images.seaside.src).toBe(`/api/public/love/${slug}/assets/proposalmoments002`);
    expect(v1.images.courage.src).toBe(`/api/public/love/${slug}/assets/proposalfinal001`);
    expect(v1.copy.moments.items).toHaveLength(6);
    expect(v1.copy.moments.items[0]?.paragraphs).toEqual(["第一张照片的心动。\n还有第二行。"]);
    expect(v1.copy.moments.items[1]?.paragraphs.join("")).toContain("有时候，只是一起看看风景");
    expect(v1.copy.moments.items[2]?.paragraphs).toEqual(["第三张照片的心动。"]);
    expect(v1.copy.moments.items[3]?.paragraphs).toEqual([
      "第四张照片的心动。",
      "第二段。",
    ]);
    expect(v1.copy.moments.items[5]?.paragraphs).toEqual(["第六张照片的心动。"]);
    expect(v1.copy.feelings.paragraphs).toContain("喜欢和你聊天时轻松的感觉。");
    expect(v1.copy.preparation.items[0]?.paragraphs[0]).toContain("提前挑了花");
    expect(v1.copy.ending.accepted.closing).toBe("愿接下来的每一天，都值得期待。");
    expect(v1.images.firstMeeting.src).toBe(
      `/api/public/love/${slug}/assets/proposalmeeting001`,
    );
    expect(v1.images.firstMeetingExtra).toMatchObject({
      src: `/api/public/love/${slug}/assets/proposalmeeting002`,
      caption: "初见时的咖啡馆",
      show: true,
    });
    expect(v1.images.momentExtras).toHaveLength(3);
    expect(v1.images.momentExtras?.map((image) => image.src)).toEqual([
      `/api/public/love/${slug}/assets/proposalmoments004`,
      `/api/public/love/${slug}/assets/proposalmoments005`,
      `/api/public/love/${slug}/assets/proposalmoments006`,
    ]);
    expect(v1.images.momentExtras?.[0]?.caption).toBe("一起看晚霞");
    expect(v1.images.bouquet).toMatchObject({ src: "", show: false });

    const v2 = buildGeneratedTemplateConfig({
      templateCode: "confession-v2",
      slug,
      data,
      photos: chapterPhotos,
    }) as {
      images: {
        opening: { src: string };
        meeting: { src: string };
        meetingExtra?: { src: string; show?: boolean; caption?: string };
        park: { src: string };
        momentExtras?: { src: string; show?: boolean; caption?: string }[];
        courage: { src: string };
      };
      copy: {
        feelings: { paragraphs: string[] };
        preparation: { story?: string; captions: { preparation: string; bouquet: string; garden: string } };
        moments: {
          captions: { park: string; seaside: string; starry: string };
          items?: { paragraphs: string[] }[];
        };
        ending: { accepted: { closing: string } };
      };
    };
    expect(v2.images.opening.src).toBe(`/api/public/love/${slug}/assets/proposalopening001`);
    expect(v2.images.meeting.src).toBe(`/api/public/love/${slug}/assets/proposalmeeting001`);
    expect(v2.images.meetingExtra).toMatchObject({
      src: `/api/public/love/${slug}/assets/proposalmeeting002`,
      caption: "初见时的咖啡馆",
      show: true,
    });
    expect(v2.images.park.src).toBe(`/api/public/love/${slug}/assets/proposalmoments001`);
    expect(v2.images.momentExtras?.map((image) => image.src)).toEqual([
      `/api/public/love/${slug}/assets/proposalmoments004`,
      `/api/public/love/${slug}/assets/proposalmoments005`,
      `/api/public/love/${slug}/assets/proposalmoments006`,
    ]);
    expect(v2.images.momentExtras?.[0]?.caption).toBe("一起看晚霞");
    expect(v2.images.courage.src).toBe(`/api/public/love/${slug}/assets/proposalfinal001`);
    expect(v2.copy.moments.items).toHaveLength(6);
    expect(v2.copy.moments.items?.[0]?.paragraphs).toEqual(["第一张照片的心动。\n还有第二行。"]);
    expect(v2.copy.moments.items?.[2]?.paragraphs).toEqual(["第三张照片的心动。"]);
    expect(v2.copy.moments.items?.[3]?.paragraphs).toEqual([
      "第四张照片的心动。",
      "第二段。",
    ]);
    expect(v2.copy.moments.items?.[5]?.paragraphs).toEqual(["第六张照片的心动。"]);
    expect(v2.copy.feelings.paragraphs).toContain("喜欢和你聊天时轻松的感觉。");
    expect(v2.copy.preparation.story).toContain("提前挑了花");
    expect(v2.copy.preparation.captions.preparation).toBe("告白准备第一张图片配文");
    expect(v2.copy.preparation.captions.bouquet).toBe("");
    expect(v2.copy.preparation.captions.garden).toBe("");
    expect(v2.copy.moments.captions.park).toBe("公园散步的傍晚");
    expect(v2.copy.moments.captions.seaside).toBe("");
    expect(v2.copy.moments.captions.starry).toBe("");
    expect(v2.copy.ending.accepted.closing).toBe("愿接下来的每一天，都值得期待。");
  });


  it("告白准备故事按照片逐张写入两套表白模板", () => {
    const data = materialProposalSubmissionSchema.parse({
      ...proposalData,
      preparation: undefined,
      preparationStories: [
        "第一张准备照片的故事。\n\n第二段。",
        "第二张准备照片的故事。",
        "",
      ],
    });
    const v1 = buildGeneratedTemplateConfig({
      templateCode: "confession-v1",
      slug,
      data,
      photos: [],
    }) as { copy: { preparation: { items: { paragraphs: string[] }[] } } };
    expect(v1.copy.preparation.items[0]?.paragraphs).toEqual([
      "第一张准备照片的故事。",
      "第二段。",
    ]);
    expect(v1.copy.preparation.items[1]?.paragraphs).toEqual(["第二张准备照片的故事。"]);
    expect(v1.copy.preparation.items[2]?.paragraphs).toEqual(["所有的小小准备，\n都只为了这一刻。"]);

    const v2 = buildGeneratedTemplateConfig({
      templateCode: "confession-v2",
      slug,
      data,
      photos: [],
    }) as { copy: { preparation: { captions: { preparation: string; bouquet: string; garden: string } } } };
    expect(v2.copy.preparation.captions.preparation).toBe(
      "第一张准备照片的故事。\n\n第二段。",
    );
    expect(v2.copy.preparation.captions.bouquet).toBe("第二张准备照片的故事。");
    expect(v2.copy.preparation.captions.garden).toBe("所有的小小准备，\n都只为了这一刻。");
  });

  it("信笺模板不再重复拼接收件人称呼，客户正文开头重复的称呼会去掉", () => {
    const duplicated = buildGeneratedTemplateConfig({
      templateCode: "confession-v2",
      slug,
      data: materialProposalSubmissionSchema.parse({
        ...proposalData,
        letter: "小屿：\n\n小屿：\n\n第一段正文。\n\n阿岛",
      }),
      photos: [],
    }) as { copy: { letter: { content: string } } };
    expect(duplicated.copy.letter.content).toBe("第一段正文。\n\n阿岛");
    expect(duplicated.copy.letter.content.startsWith("小屿：")).toBe(false);

    const plain = buildGeneratedTemplateConfig({
      templateCode: "confession-v2",
      slug,
      data: materialProposalSubmissionSchema.parse({
        ...proposalData,
        letter: "第一段正文。\n\n阿岛",
      }),
      photos: [],
    }) as { copy: { letter: { content: string } } };
    expect(plain.copy.letter.content).toBe("第一段正文。\n\n阿岛");
  });

  it("资料收集表单按 8 个章节顺序收集，前 7 章配图，写给你的信不收集照片", () => {
    const love = MATERIAL_FORM_DEFINITIONS.LOVE;
    expect(love.sections.map((section) => section.title)).toEqual([
      "首页开场",
      "初次相遇",
      "平凡日常",
      "浪漫约会",
      "一起旅行",
      "重要时刻",
      "恋爱纪念日",
      "写给你的信",
    ]);
    expect(love.sections.slice(0, 7).map((section) => section.photo?.group)).toEqual([
      "opening",
      "meeting",
      "daily",
      "dating",
      "travel",
      "milestone",
      "anniversary",
    ]);
    expect(love.sections[7]?.photo).toBeUndefined();
    expect(love.sections[7]?.fields.map((field) => field.key)).toEqual([
      "message",
      "ending",
    ]);
  });

  it("恋爱纪念日模板按章节使用对应照片，写给你的信不再包含图片", () => {
    const chapterPhotos = Array.from({ length: 7 }, (_, index) => ({
      id: `chapterphoto00${index + 1}`,
      width: 1600,
      height: 1000,
    }));
    const chapterData = materialLoveSubmissionSchema.parse({
      ...loveData,
      coverPhotoId: chapterPhotos[0]!.id,
      photoIds: chapterPhotos.map((photo) => photo.id),
      photosMeta: [
        { photoId: chapterPhotos[0]!.id, group: "opening" },
        { photoId: chapterPhotos[1]!.id, group: "meeting" },
        { photoId: chapterPhotos[2]!.id, group: "daily", caption: "日常的我们" },
        { photoId: chapterPhotos[3]!.id, group: "dating", caption: "约会那天" },
        { photoId: chapterPhotos[4]!.id, group: "travel", caption: "一起看海", location: "青岛" },
        { photoId: chapterPhotos[5]!.id, group: "milestone", caption: "重要的一天" },
        { photoId: chapterPhotos[6]!.id, group: "anniversary", caption: "周年快乐" },
      ],
    });

    for (const code of ["love-v4", "love-v5"] as const) {
      const config = buildGeneratedTemplateConfig({
        templateCode: code,
        slug,
        data: chapterData,
        photos: chapterPhotos,
      }) as {
        hero: { image: string };
        meeting: { image: string };
        daily: { items: { image: string }[] };
        dating: { items: { image: string }[] };
        travel: { items: { image: string; caption: string; location?: string }[] };
        dates?: { items: { image: string }[] };
        milestones?: { items: { image: string }[] };
        anniversary: { mainImage: string; secondaryImage: string };
        letter: { image?: string; ratio?: string; body: string };
      };

      expect(config.hero.image).toContain(chapterPhotos[0]!.id);
      expect(config.meeting.image).toContain(chapterPhotos[1]!.id);
      expect(config.daily.items[0]?.image).toContain(chapterPhotos[2]!.id);
      expect(config.dating.items[0]?.image).toContain(chapterPhotos[3]!.id);
      expect(config.travel.items[0]?.image).toContain(chapterPhotos[4]!.id);
      expect(config.travel.items[0]?.location).toBe("青岛");
      const milestoneFirst =
        config.dates?.items[0]?.image ?? config.milestones?.items[0]?.image;
      expect(milestoneFirst).toContain(chapterPhotos[5]!.id);
      expect(config.anniversary.mainImage).toContain(chapterPhotos[6]!.id);
      expect(config.letter.image).toBeUndefined();
      expect(config.letter.ratio).toBeUndefined();

      // 客户上传了照片的章节只保留客户照片，不再混入模板默认图
      expect(config.daily.items).toHaveLength(1);
      expect(config.dating.items).toHaveLength(1);
      expect(config.travel.items).toHaveLength(1);
      expect(JSON.stringify(config)).not.toContain("/templates/love/");
      // 重要时刻没有对应照片时只展示文字，不借用模板图
      const milestoneItems = config.dates?.items ?? config.milestones?.items ?? [];
      expect(milestoneItems.length).toBeGreaterThan(1);
      expect(milestoneItems[1]?.image).toBe("");
      // 只上传了 1 张恋爱纪念日照片时，辅图隐藏而不是显示模板默认图
      expect(config.anniversary.secondaryImage).toBe("");
      expect(CONFIG_SCHEMAS[code].safeParse(config).success).toBe(true);
    }
  });

  it("两套恋爱纪念日演示模板的信件都带有各自的结尾祝福", async () => {
    const { anniversaryDemoConfig } = await import("@/features/anniversary/anniversary-config");
    const { cinematicDemoConfig } = await import("@/features/cinematic-anniversary/cinematic-config");
    expect(anniversaryDemoConfig.letter.closing).toContain("春夏秋冬");
    expect(cinematicDemoConfig.letter.closing).toContain("这部电影没有散场");
  });

  it("客户填写的结尾祝福写入 love-v4 / love-v5 信件末尾", () => {
    for (const code of ["love-v4", "love-v5"] as const) {
      const config = buildGeneratedTemplateConfig({
        templateCode: code,
        slug,
        data: loveData,
        photos,
      }) as { letter: { closing?: string } };
      expect(config.letter.closing).toBe("愿我们一直走在彼此身边。");
    }
  });

  it("没有客户照片时不使用模板默认图，没有内容的章节不展示", () => {
    for (const code of ["love-v4", "love-v5"] as const) {
      const config = buildGeneratedTemplateConfig({
        templateCode: code,
        slug,
        data: loveData,
        photos: [],
      }) as {
        hero: { image: string };
        meeting: { enabled: boolean; image: string };
        daily: { items: unknown[] };
        dating: { items: unknown[] };
        travel: { items: unknown[] };
        dates?: { items: unknown[] };
        milestones?: { items: unknown[] };
        anniversary: { mainImage: string; secondaryImage: string };
        letter: { enabled: boolean };
      };
      expect(CONFIG_SCHEMAS[code].safeParse(config).success).toBe(true);
      expect(JSON.stringify(config)).not.toContain("/templates/love/");
      expect(config.hero.image).toBe("");
      expect(config.meeting.image).toBe("");
      expect(config.daily.items).toEqual([]);
      expect(config.dating.items).toEqual([]);
      expect(config.travel.items).toEqual([]);
      expect(config.anniversary.mainImage).toBe("");
      expect(config.anniversary.secondaryImage).toBe("");
      expect((config.dates ?? config.milestones)?.items.every(
        (item) => (item as { image?: string }).image === "",
      )).toBe(true);
    }
  });

  it("整章没有填写/上传任何内容时，该章节隐藏且不保留模板内容", () => {
    const emptyChapterData = {
      ...loveData,
      timeline: [],
      firstMeetingDate: "",
      story: "",
      message: "",
      ending: "",
      photos: [],
      photosMeta: [],
      coverPhotoId: undefined,
    };
    for (const code of ["love-v4", "love-v5"] as const) {
      const config = buildGeneratedTemplateConfig({
        templateCode: code,
        slug,
        data: emptyChapterData,
        photos: [],
      }) as {
        hero: { image: string };
        meeting: { enabled: boolean; image: string };
        daily: { items: unknown[] };
        dating: { items: unknown[] };
        travel: { items: unknown[] };
        dates?: { items: unknown[] };
        milestones?: { items: unknown[] };
        anniversary: { mainImage: string; secondaryImage: string };
        letter: { enabled: boolean; body: string; closing?: string };
      };
      expect(CONFIG_SCHEMAS[code].safeParse(config).success).toBe(true);
      expect(config.hero.image).toBe("");
      expect(config.meeting.enabled).toBe(false);
      expect(config.meeting.image).toBe("");
      expect(config.daily.items).toEqual([]);
      expect(config.dating.items).toEqual([]);
      expect(config.travel.items).toEqual([]);
      expect(config.dates?.items ?? config.milestones?.items).toEqual([]);
      expect(config.anniversary.mainImage).toBe("");
      expect(config.anniversary.secondaryImage).toBe("");
      // 「写给你的信」章节始终展示，没有客户文案时使用模板默认信件文案
      expect(config.letter.enabled).toBe(true);
      expect(config.letter.body).toContain("不知不觉");
      // 客户未填写结尾祝福时沿用模板默认祝福
      expect(config.letter.closing?.length).toBeGreaterThan(0);
      expect(JSON.stringify(config)).not.toContain("/templates/love/");
    }
  });

  it("客户上传照片但未填写配文时，网页编辑页的配文保持为空，不继承模板默认文案", () => {
    const noCaptionData = materialLoveSubmissionSchema.parse({
      ...loveData,
      photoIds: ["photo000002", "photo000003"],
      coverPhotoId: undefined,
      photosMeta: [
        { photoId: "photo000002", group: "daily" },
        { photoId: "photo000003", group: "dating" },
      ],
    });
    for (const code of ["love-v4", "love-v5"] as const) {
      const config = buildGeneratedTemplateConfig({
        templateCode: code,
        slug,
        data: noCaptionData,
        photos: [photos[1]!, photos[2]!],
      }) as {
        daily: { items: { caption: string }[] };
        dating: { items: { caption: string }[] };
      };
      expect(config.daily.items[0]?.caption).toBe("");
      expect(config.dating.items[0]?.caption).toBe("");
      expect(CONFIG_SCHEMAS[code].safeParse(config).success).toBe(true);
    }
  });
});
