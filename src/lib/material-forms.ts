/**
 * 客户资料收集：不同网页主题对应不同的资料表单。
 *
 * 这里只放前后端共用的类型与字段定义（不依赖数据库/服务端模块）：
 * - 订单选定模板后，由模板所属主题决定 formKey（LOVE / PROPOSAL）；
 * - 客户填写页按字段定义渲染，后台按同一份定义展示；
 * - 具体校验规则在 src/lib/validators/material.schema.ts 中按 formKey 区分；
 * - 同一主题下的两套模板共用一份表单，字段覆盖两套模板需要的全部客户资料。
 */

export const MATERIAL_FORM_KEYS = ["LOVE", "PROPOSAL"] as const;
export type MaterialFormKey = (typeof MATERIAL_FORM_KEYS)[number];

/** 重要时刻时间轴最多添加几条（每一条可单独上传 1 张照片） */
export const MATERIAL_TIMELINE_MAX = 6;

/**
 * 恋爱纪念日模板的照片分组：严格对应网页的 8 个章节中的前 7 个配图章节。
 * 第 8 章「写给你的信」只收集文字，不收集照片。
 */
export const LOVE_PHOTO_GROUPS = [
  "opening",
  "meeting",
  "daily",
  "dating",
  "travel",
  "milestone",
  "anniversary",
] as const;

/** 恋爱表白模板的照片分组（8 章中的前 7 章配图，第 8 章回应与结尾不配图） */
export const PROPOSAL_PHOTO_GROUPS = [
  "proposalOpening",
  "proposalMeeting",
  "proposalMoments",
  "proposalFeelings",
  "proposalLetter",
  "proposalPreparation",
  "proposalConfession",
] as const;

export const MATERIAL_PHOTO_GROUPS = [
  ...LOVE_PHOTO_GROUPS,
  ...PROPOSAL_PHOTO_GROUPS,
] as const;
export type LovePhotoGroup = (typeof LOVE_PHOTO_GROUPS)[number];
export type ProposalPhotoGroup = (typeof PROPOSAL_PHOTO_GROUPS)[number];
export type MaterialPhotoGroup = (typeof MATERIAL_PHOTO_GROUPS)[number];

export const MATERIAL_PHOTO_GROUP_LABELS: Record<MaterialPhotoGroup, string> = {
  opening: "首页开场",
  meeting: "初次相遇",
  daily: "平凡日常",
  dating: "浪漫约会",
  travel: "一起旅行",
  milestone: "重要时刻",
  anniversary: "恋爱纪念日",
  proposalOpening: "首页开场",
  proposalMeeting: "相遇故事",
  proposalMoments: "心动瞬间",
  proposalFeelings: "我的心意",
  proposalLetter: "写给你的信",
  proposalPreparation: "告白准备",
  proposalConfession: "正式告白",
};

/** 每章建议收集的照片数量（同时作为页面上传上限） */
export const MATERIAL_PHOTO_GROUP_MAX: Record<MaterialPhotoGroup, number> = {
  opening: 1,
  meeting: 1,
  daily: 6,
  dating: 6,
  travel: 6,
  milestone: MATERIAL_TIMELINE_MAX,
  anniversary: 2,
  proposalOpening: 1,
  proposalMeeting: 2,
  proposalMoments: 6,
  proposalFeelings: 1,
  proposalLetter: 1,
  proposalPreparation: 3,
  proposalConfession: 2,
};

/** 历史资料里旧版照片分组；读取旧数据时兼容，「other」会视为未分组 */
export const LEGACY_MATERIAL_PHOTO_GROUPS = ["daily", "dating", "travel", "milestone", "other"] as const;

/** 客户为单张照片补充的分组与说明 */
export type MaterialPhotoMeta = {
  photoId: string;
  group?: MaterialPhotoGroup;
  caption?: string;
  location?: string;
  date?: string;
};

/** 客户填写并提交的资料内容（照片顺序单独存于 photoIds / assets） */
export type MaterialTimelineItem = {
  /** 选填：客户记不清具体日期时可以留空，模板不虚构日期 */
  date?: string;
  title: string;
  description?: string;
};

export type MaterialSubmissionData = {
  /** 客户本人的称呼，方便商家沟通 */
  yourName: string;
  /** 网页里展示的客户名字 */
  senderName: string;
  /** 网页里展示的对方名字 */
  recipientName: string;
  /** 恋爱纪念日：在一起的日子（LOVE 必填，PROPOSAL 不采集） */
  importantDate?: string;
  /** 初次相遇日期（选填，两套主题都适用） */
  firstMeetingDate?: string;
  /** 恋爱纪念日：你们的故事；恋爱表白：相识故事 / 心动瞬间 */
  story?: string;
  /** 恋爱表白：那些让你心动的瞬间（旧版合并文案，保留兼容） */
  heartbeatMoments?: string;
  /** 恋爱表白：每张心动瞬间照片对应的文案（按照片顺序，最多 6 组） */
  heartbeatMomentsItems?: string[];
  /** 恋爱纪念日：想对 TA 说的话；恋爱表白：正式告白句 / 表白正文 */
  message?: string;
  /** 恋爱表白：完整告白信（选填，不填则使用表白正文） */
  letter?: string;
  /** 恋爱表白：我的心意独白（选填） */
  feelings?: string;
  /** 恋爱表白：告白准备故事（旧版整章合并文案，保留兼容） */
  preparation?: string;
  /** 恋爱表白：每张告白准备照片对应的准备故事（按照片顺序，最多 3 组） */
  preparationStories?: string[];
  /** 恋爱表白：写信日期（选填） */
  letterDate?: string;
  /** 恋爱纪念日：重要事件时间轴（PROPOSAL 不采集） */
  timeline?: MaterialTimelineItem[];
  /** 恋爱纪念日：结尾祝福；恋爱表白：回应与结尾祝福（选填） */
  ending?: string;
  /** 偏好的主题色（仅恋爱表白资料表采集；历史数据可保留） */
  accentColor?: string;
  /** 背景音乐想法（历史数据可保留） */
  musicNote?: string;
  /** 网页背景音乐曲目 ID（默认不选择，留空表示不使用背景音乐） */
  musicKey?: string;
  /** 网页背景音乐图标样式；选择音乐后默认使用 A 方案 */
  musicStyle?: "A" | "B" | "C";
  extraNote?: string;
  /** 恋爱纪念日模板：首屏封面照片 ID（可选） */
  coverPhotoId?: string;
  /** 每张照片的分组、配文、旅行地点与日期 */
  photosMeta?: MaterialPhotoMeta[];
};

/** 本次提交的完整内容（含照片顺序），用于落库 / 请求体校验 */
export type MaterialSubmissionPayload = MaterialSubmissionData & {
  photoIds: string[];
};

export type MaterialFieldType = "text" | "textarea" | "date" | "timeline" | "music";

export type MaterialFieldDefinition = {
  key: keyof MaterialSubmissionData;
  label: string;
  type: MaterialFieldType;
  required?: boolean;
  /** 宽屏时占半行（手机端仍占满一行） */
  halfWidth?: boolean;
  maxLength?: number;
  placeholder?: string;
  hint?: string;
};

export type MaterialSectionPhotoConfig = {
  group: MaterialPhotoGroup;
  max: number;
  hint: string;
};

export type MaterialSectionDefinition = {
  key: string;
  step: string;
  title: string;
  hint: string;
  /** 资料收集页顶部的章节简介，用于让客户快速了解本章要填写的内容 */
  overview?: string;
  fields: MaterialFieldDefinition[];
  /** 本章节需要收集的照片：两套主题均在前 7 章配置，第 8 章不配图 */
  photo?: MaterialSectionPhotoConfig;
};

export type MaterialFormDefinition = {
  key: MaterialFormKey;
  /** 后台展示用：主题名称 */
  themeLabel: string;
  /** 客户填写页顶部主标题 */
  title: string;
  description: string;
  sections: MaterialSectionDefinition[];
  photosStep: string;
  photosTitle: string;
  photosHint: string;
};

export const MATERIAL_FORM_DEFINITIONS: Record<MaterialFormKey, MaterialFormDefinition> = {
  LOVE: {
    key: "LOVE",
    themeLabel: "恋爱纪念日",
    title: "恋爱纪念日资料表",
    description:
      "为了把你们的恋爱纪念网页做得更贴近你们，请按照网页的 8 个章节顺序填写。不用写得完美，真实就很动人；提交后商家可以在后台看到，并为你整理成网页。",
    sections: [
      {
        key: "opening",
        step: "01",
        title: "首页开场",
        hint: "这一章是打开网页第一眼看到的封面。请上传 1 张最有氛围的合照或单人照，并确认网页里双方的名字。",
        overview: "上传 1 张封面照片，并填写双方在网页里展示的名字。",
        photo: {
          group: "opening",
          max: MATERIAL_PHOTO_GROUP_MAX.opening,
          hint: "上传 1 张首页开场封面图，建议清晰、有氛围感。",
        },
        fields: [
          {
            key: "musicKey",
            label: "网页背景音乐（可选）",
            type: "music",
            hint: "默认不选择背景音乐；选择后网页会显示音乐播放图标，点击图标才会播放。",
          },
          {
            key: "yourName",
            label: "你的称呼",
            type: "text",
            required: true,
            maxLength: 32,
            placeholder: "如：王女士、小念",
            hint: "方便商家和你沟通时称呼你，不会直接展示在网页上。",
          },
          {
            key: "senderName",
            label: "网页里你的名字",
            type: "text",
            required: true,
            halfWidth: true,
            maxLength: 20,
            placeholder: "如：林屿",
          },
          {
            key: "recipientName",
            label: "网页里 TA 的名字",
            type: "text",
            required: true,
            halfWidth: true,
            maxLength: 20,
            placeholder: "如：苏念",
          },
        ],
      },
      {
        key: "meeting",
        step: "02",
        title: "初次相遇",
        hint: "这一章会展示你们第一次相遇的画面与故事。请上传 1 张相遇相关照片，并填写相遇日期和故事（选填）。",
        overview: "上传 1 张相遇照片，填写初次相遇的日期和故事（选填）。",
        photo: {
          group: "meeting",
          max: MATERIAL_PHOTO_GROUP_MAX.meeting,
          hint: "上传 1 张初次相遇相关照片；如果这一章不填写任何内容，网页中不会展示这个章节。",
        },
        fields: [
          {
            key: "firstMeetingDate",
            label: "初次相遇日期（可选）",
            type: "date",
            halfWidth: true,
            hint: "未填写时网页不会显示相遇日期，也不会用恋爱日期替代。",
          },
          {
            key: "story",
            label: "初次相遇的故事（可选）",
            type: "textarea",
            maxLength: 1500,
            placeholder: "例如：我们是在朋友的生日聚会上认识的，那天……",
          },
        ],
      },
      {
        key: "daily",
        step: "03",
        title: "平凡日常",
        hint: "一起做饭、散步、窝在沙发里……这一章可以上传 1–6 张日常照片，每张照片都可以写一句配文。",
        overview: "上传 1–6 张一起做饭、散步等日常照片，可给每张照片写一句配文。",
        photo: {
          group: "daily",
          max: MATERIAL_PHOTO_GROUP_MAX.daily,
          hint: "上传 1–6 张平凡日常照片，例如一起做饭、散步、周末在家。",
        },
        fields: [],
      },
      {
        key: "dating",
        step: "04",
        title: "浪漫约会",
        hint: "咖啡馆、看夜景、摩天轮、烛光晚餐……这一章可以上传 1–6 张约会照片，每张照片都可以写一句配文。",
        overview: "上传 1–6 张约会照片，可给每张照片写一句配文。",
        photo: {
          group: "dating",
          max: MATERIAL_PHOTO_GROUP_MAX.dating,
          hint: "上传 1–6 张浪漫约会照片。",
        },
        fields: [],
      },
      {
        key: "travel",
        step: "05",
        title: "一起旅行",
        hint: "这一章可以上传 1–6 张旅行照片；上传后可以给每张照片补一句配文。",
        overview: "上传 1–6 张旅行合照，可给每张照片写一句配文。",
        photo: {
          group: "travel",
          max: MATERIAL_PHOTO_GROUP_MAX.travel,
          hint: "上传 1–6 张一起旅行的照片，可展开补充填写一句配文。",
        },
        fields: [],
      },
      {
        key: "milestone",
        step: "06",
        title: "重要时刻",
        hint: "生日、纪念日、搬家、一起完成的重要事情……最多可添加 6 个重要时刻，每个重要时刻下可单独上传 1 张对应照片，共可上传 1–6 张图片。",
        overview: "添加重要时刻，每个时刻下可上传 1 张对应照片，一共可上传 1–6 张图片。",
        photo: {
          group: "milestone",
          max: MATERIAL_PHOTO_GROUP_MAX.milestone,
          hint: "每个重要时刻下方可各上传 1 张对应照片，一共可上传 1–6 张图片。",
        },
        fields: [
          {
            key: "timeline",
            label: "重要时刻时间轴（可选）",
            type: "timeline",
            hint: "例如：第一次一起旅行、一起搬进新家、一起过生日……",
          },
        ],
      },
      {
        key: "anniversary",
        step: "07",
        title: "恋爱纪念日",
        hint: "这一章是网页里的周年特辑。请填写在一起纪念日（用于计算恋爱天数和周年），并上传 1–2 张纪念日照片。",
        overview: "填写在一起纪念日，并上传 1–2 张纪念日照片。",
        photo: {
          group: "anniversary",
          max: MATERIAL_PHOTO_GROUP_MAX.anniversary,
          hint: "上传 1–2 张恋爱纪念日照片，会分别用于周年特辑的主图和辅图。",
        },
        fields: [
          {
            key: "importantDate",
            label: "在一起纪念日",
            type: "date",
            required: true,
            halfWidth: true,
            hint: "用于计算恋爱天数和周年纪念日；如果只记得大概月份、不记得具体哪一天，可以选择一个相近的日期。",
          },
        ],
      },
      {
        key: "letter",
        step: "08",
        title: "写给你的信",
        hint: "最后一章只收集文字，不需要上传照片；这一章会一直展示，如果没有填写信件正文，网页会使用模板默认文案。",
        overview: "写下想对 TA 说的话和结尾祝福，不需要上传照片。",
        fields: [
          {
            key: "message",
            label: "想对 TA 说的话 / 信件正文（可选）",
            type: "textarea",
            maxLength: 1500,
            placeholder: "例如：谢谢你出现在我的生活里……",
            hint: "会放在网页的「写给你的信」章节，可以直接写心里话，也可以只写关键词；留空则使用模板默认信件文案。",
          },
          {
            key: "ending",
            label: "结尾祝福（可选）",
            type: "text",
            maxLength: 200,
            placeholder: "如：愿我们一直走在彼此身边。",
            hint: "会放在信件结尾，一句简短的话即可。",
          },
        ],
      },
    ],
    photosStep: "08",
    photosTitle: "写给你的信（无需上传照片）",
    photosHint: "这一章只需要填写文字，不需要上传照片。",
  },
  PROPOSAL: {
    key: "PROPOSAL",
    themeLabel: "恋爱表白",
    title: "恋爱表白资料表",
    description:
      "为了把这份表白网页做成只属于你们的故事，请按照网页的 8 个章节顺序填写：首页开场、相遇故事、心动瞬间、我的心意、写给你的信、告白准备、正式告白、回应与结尾。不用写得完美，真实的心意最动人；提交后商家可以在后台看到，并为你整理成网页。",
    sections: [
      {
        key: "proposal-opening",
        step: "01",
        title: "首页开场",
        hint: "这一章是打开表白网页第一眼看到的封面。请确认网页里双方的名字，并上传 1 张最有氛围感的照片。",
        overview: "填写双方名字，上传 1 张封面照片。",
        photo: {
          group: "proposalOpening",
          max: MATERIAL_PHOTO_GROUP_MAX.proposalOpening,
          hint: "上传 1 张首页开场封面图，建议清晰、有氛围感。",
        },
        fields: [
          {
            key: "musicKey",
            label: "网页背景音乐（可选）",
            type: "music",
            hint: "默认不选择背景音乐；选择后网页会显示音乐播放图标，点击图标才会播放。",
          },
          {
            key: "yourName",
            label: "你的称呼",
            type: "text",
            required: true,
            maxLength: 32,
            placeholder: "如：王先生、小屿",
            hint: "方便商家和你沟通时称呼你，不会直接展示在网页上。",
          },
          {
            key: "senderName",
            label: "你的名字（会出现在网页里）",
            type: "text",
            required: true,
            halfWidth: true,
            maxLength: 20,
            placeholder: "如：林屿",
          },
          {
            key: "recipientName",
            label: "TA 的名字（会出现在网页里）",
            type: "text",
            required: true,
            halfWidth: true,
            maxLength: 20,
            placeholder: "如：苏念",
            hint: "表白成功页的落款会显示你们的名字，请确认没有写错别字。",
          },
        ],
      },
      {
        key: "proposal-meeting",
        step: "02",
        title: "相遇故事",
        hint: "这一章会讲你们是怎么认识的。请上传 1–2 张相遇相关照片，并填写初次相遇日期和相识故事（选填）。",
        overview: "上传 1–2 张相遇照片，填写初次相遇的日期和相识故事（选填）。",
        photo: {
          group: "proposalMeeting",
          max: MATERIAL_PHOTO_GROUP_MAX.proposalMeeting,
          hint: "上传 1–2 张相遇故事照片，例如第一次见面的地点、咖啡馆或你们的合照。",
        },
        fields: [
          {
            key: "firstMeetingDate",
            label: "初次相遇日期（可选）",
            type: "date",
            halfWidth: true,
            hint: "未填写时网页不会显示相遇日期，也不会用其他日期替代。",
          },
          {
            key: "story",
            label: "相识故事（可选）",
            type: "textarea",
            maxLength: 1500,
            placeholder: "例如：第一次见面是在朋友的生日聚会上，后来我们慢慢熟悉起来……",
            hint: "会用于开篇「故事的开始」章节，保持尚未表白的语气。",
          },
        ],
      },
      {
        key: "proposal-moments",
        step: "03",
        title: "心动瞬间",
        hint: "想一想哪些小事让你开始心动。这一章可上传 1–6 张照片，并可写下让你心动的瞬间。",
        overview: "上传 1–6 张心动瞬间照片，每张照片可分别写一段心动瞬间文案（选填）。",
        photo: {
          group: "proposalMoments",
          max: MATERIAL_PHOTO_GROUP_MAX.proposalMoments,
          hint: "上传 1–6 张心动瞬间照片，例如散步、看海、一起聊天的画面；上传后按顺序为每张照片填写一段文案。",
        },
        fields: [
          {
            key: "heartbeatMoments",
            label: "心动瞬间（可选）",
            type: "textarea",
            maxLength: 1500,
            placeholder:
              "例如：有一次下雨，你把伞让给了我……",
            hint: "每张照片对应一段心动瞬间文案，也可以点击「点我使用默认文案」。",
          },
        ],
      },
      {
        key: "proposal-feelings",
        step: "04",
        title: "我的心意",
        hint: "这一章是你藏在心里的话。请上传 1 张代表心意的照片，并写下你的心意独白（选填）。",
        overview: "上传 1 张代表心意的照片，写下想对 TA 说的心里话（选填）。",
        photo: {
          group: "proposalFeelings",
          max: MATERIAL_PHOTO_GROUP_MAX.proposalFeelings,
          hint: "上传 1 张我的心意照片，建议是对方让你心动的样子或你们的合照。",
        },
        fields: [
          {
            key: "feelings",
            label: "心意独白（可选）",
            type: "textarea",
            maxLength: 1500,
            placeholder:
              "例如：有些话我在心里练习过很多次。喜欢和你聊天时轻松的感觉，也喜欢每一次见面时的期待……",
            hint: "会用于「我的心意」章节；写清楚为什么喜欢 TA、最想告诉 TA 的心里话。",
          },
        ],
      },
      {
        key: "proposal-letter",
        step: "05",
        title: "写给你的信",
        hint: "这一章会展示一封完整的告白信。请上传 1 张写信主题照片，并写下信件正文（选填，不填则使用模板默认信）。",
        overview: "上传 1 张写信主题照片，写下完整告白信和写信日期（选填）。",
        photo: {
          group: "proposalLetter",
          max: MATERIAL_PHOTO_GROUP_MAX.proposalLetter,
          hint: "上传 1 张写信主题照片，例如认真写信、信纸或手写信的照片。",
        },
        fields: [
          {
            key: "letter",
            label: "完整告白信（可选）",
            type: "textarea",
            maxLength: 4000,
            placeholder:
              "如果想把完整的一封信保存下来，可以写在这里；不填则使用模板默认文案。",
            hint: "模板二「一封写给你的信」会优先用这段文字作为拆开信封后读到的信；模板一也会尽量用这段文字作为手写信内容。",
          },
          {
            key: "letterDate",
            label: "写信日期（可选）",
            type: "date",
            halfWidth: true,
            hint: "用于信件落款或便签日期；不填时网页隐藏日期邮戳。",
          },
        ],
      },
      {
        key: "proposal-preparation",
        step: "06",
        title: "告白准备",
        hint: "这一章会展示你为这次表白做的准备。可上传 1–3 张准备过程照片，每张照片可对应写下准备故事（选填）。",
        overview: "上传 1–3 张告白准备照片，每张照片对应写下准备故事（选填）。",
        photo: {
          group: "proposalPreparation",
          max: MATERIAL_PHOTO_GROUP_MAX.proposalPreparation,
          hint: "上传 1–3 张告白准备照片，例如花束、花园布置、写卡片或挑礼物的过程。",
        },
        fields: [
          {
            key: "preparation",
            label: "告白准备故事（每张照片对应一段，可选）",
            type: "textarea",
            maxLength: 1500,
            placeholder:
              "例如：为了今天，我提前挑了花，也练习了好几次想说的话……",
            hint: "会用于「告白准备」章节；可以写你为这次表白做的准备和当时的心情。",
          },
        ],
      },
      {
        key: "proposal-confession",
        step: "07",
        title: "正式告白",
        hint: "这一章是整份表白最重要的一刻。请写下正式告白正文（必填），并上传 1–2 张正式告白照片（选填）。",
        overview: "写下正式告白正文（必填），上传 1–2 张正式告白照片（选填）。",
        photo: {
          group: "proposalConfession",
          max: MATERIAL_PHOTO_GROUP_MAX.proposalConfession,
          hint: "上传 1–2 张正式告白照片，例如捧着花走向 TA、递出花束等待回应的瞬间。",
        },
        fields: [
          {
            key: "message",
            label: "正式告白句 / 表白正文",
            type: "textarea",
            required: true,
            maxLength: 2000,
            placeholder:
              "例如：认识你之后，很多普通的日子都变得值得期待。我想认真地告诉你，我喜欢你……",
            hint: "会出现在告白核心章节，也是整份表白最想亲口说出的那句话。",
          },
        ],
      },
      {
        key: "proposal-ending",
        step: "08",
        title: "回应与结尾",
        hint: "这一章在 TA 点击「我愿意」或「让我想想」后自动展示，不需要上传照片；你可以写一句结尾祝福（选填），不填则使用模板默认文案。",
        overview: "写一句告白成功后的结尾祝福（选填），不需要上传照片。",
        fields: [
          {
            key: "ending",
            label: "结尾祝福（可选）",
            type: "text",
            maxLength: 300,
            placeholder: "如：愿接下来的每一天，都值得期待。",
            hint: "会用在告白成功或等待回应的结尾区域；留空则使用模板默认结尾文案。",
          },
        ],
      },
    ],
    photosStep: "07",
    photosTitle: "正式告白（前 7 章按章节上传照片）",
    photosHint: "前 7 章可在对应章节分别上传照片，第 8 章回应与结尾不需要上传照片。",
  },
};

export function getMaterialFormDefinition(formKey: MaterialFormKey): MaterialFormDefinition {
  return MATERIAL_FORM_DEFINITIONS[formKey];
}

/**
 * 该资料表单允许上传的照片总数。
 * 按 7 个配图章节各自上限相加（恋爱纪念日重要时刻按时间轴逐条上传，最多 6 条即最多 6 张）；
 */
export function getMaterialPhotoLimit(formKey: MaterialFormKey): number {
  const definition = getMaterialFormDefinition(formKey);
  const sectionTotal = definition.sections.reduce(
    (sum, section) => sum + (section.photo?.max ?? 0),
    0,
  );
  return sectionTotal > 0 ? sectionTotal : 30;
}

export function isMaterialFormKey(value: unknown): value is MaterialFormKey {
  return (
    typeof value === "string" && (MATERIAL_FORM_KEYS as readonly string[]).includes(value)
  );
}

/** 未知/历史 formKey 回退到通用恋爱纪念日表单，避免旧链接直接打不开 */
export function resolveMaterialFormKey(value: unknown): MaterialFormKey {
  return isMaterialFormKey(value) ? value : "LOVE";
}

/** 该字段是否属于长文本（后台展示时占整行） */
export function isLongMaterialField(type: MaterialFieldType): boolean {
  return type === "textarea" || type === "timeline";
}
