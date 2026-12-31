import { describe, expect, it } from "vitest";
import {
  canEditMaterial,
  canViewMaterial,
  formatMaterialDate,
  isMaterialToken,
  resolveAdminMaterialState,
  resolvePublicMaterialState,
} from "@/lib/material-collection";
import {
  getMaterialPhotoLimit,
  MATERIAL_PHOTO_GROUP_MAX,
} from "@/lib/material-forms";
import {
  materialLinkSchema,
  materialLoveFormSchema,
  materialLoveSubmissionSchema,
  materialProposalSubmissionSchema,
  parseStoredMaterialSubmission,
  validateMaterialSubmission,
} from "@/lib/validators/material.schema";

const NOW = new Date("2026-12-25T08:00:00.000Z");
const FUTURE = new Date("2026-12-30T08:00:00.000Z");
const PAST = new Date("2026-12-20T08:00:00.000Z");

const baseTimestamps = {
  tokenExpiresAt: FUTURE,
  revokedAt: null,
  submittedAt: null,
  confirmedAt: null,
};

describe("资料收集状态推导", () => {
  it("客户侧：待填写 → 已提交 → 已确认", () => {
    expect(resolvePublicMaterialState(baseTimestamps, NOW)).toBe("ACTIVE");
    expect(
      resolvePublicMaterialState({ ...baseTimestamps, submittedAt: PAST }, NOW),
    ).toBe("SUBMITTED");
    expect(
      resolvePublicMaterialState(
        { ...baseTimestamps, submittedAt: PAST, confirmedAt: NOW },
        NOW,
      ),
    ).toBe("CONFIRMED");
  });

  it("客户侧：过期、停用优先于已提交/已确认，链接不可再访问", () => {
    expect(
      resolvePublicMaterialState(
        { ...baseTimestamps, tokenExpiresAt: PAST, submittedAt: PAST },
        NOW,
      ),
    ).toBe("EXPIRED");
    expect(
      resolvePublicMaterialState(
        { ...baseTimestamps, tokenExpiresAt: PAST, submittedAt: PAST, confirmedAt: PAST },
        NOW,
      ),
    ).toBe("EXPIRED");
    expect(
      resolvePublicMaterialState(
        { ...baseTimestamps, revokedAt: PAST, submittedAt: PAST, confirmedAt: PAST },
        NOW,
      ),
    ).toBe("REVOKED");
    expect(
      resolvePublicMaterialState({ ...baseTimestamps, tokenExpiresAt: NOW }, NOW),
    ).toBe("EXPIRED");
  });

  it("后台侧：已确认/已提交优先保留，链接过期或停用不淹没已提交资料", () => {
    expect(resolveAdminMaterialState(baseTimestamps, NOW)).toBe("ACTIVE");
    expect(
      resolveAdminMaterialState({ ...baseTimestamps, tokenExpiresAt: PAST }, NOW),
    ).toBe("EXPIRED");
    expect(
      resolveAdminMaterialState(
        { ...baseTimestamps, tokenExpiresAt: PAST, revokedAt: PAST },
        NOW,
      ),
    ).toBe("REVOKED");
    expect(
      resolveAdminMaterialState(
        { ...baseTimestamps, tokenExpiresAt: PAST, submittedAt: PAST },
        NOW,
      ),
    ).toBe("SUBMITTED");
    expect(
      resolveAdminMaterialState(
        { ...baseTimestamps, revokedAt: PAST, submittedAt: PAST, confirmedAt: NOW },
        NOW,
      ),
    ).toBe("CONFIRMED");
  });

  it("客户侧：订单已取消或已完成时资料收集关闭，且优先于链接状态", () => {
    expect(
      resolvePublicMaterialState({ ...baseTimestamps, orderStatus: "CANCELLED" }, NOW),
    ).toBe("ORDER_CLOSED");
    expect(
      resolvePublicMaterialState({ ...baseTimestamps, orderStatus: "COMPLETED" }, NOW),
    ).toBe("ORDER_CLOSED");
    expect(
      resolvePublicMaterialState(
        {
          ...baseTimestamps,
          submittedAt: PAST,
          confirmedAt: PAST,
          tokenExpiresAt: PAST,
          orderStatus: "COMPLETED",
        },
        NOW,
      ),
    ).toBe("ORDER_CLOSED");
    expect(
      resolvePublicMaterialState({ ...baseTimestamps, orderStatus: "PRODUCING" }, NOW),
    ).toBe("ACTIVE");
  });

  it("仅待填写/已提交可编辑；已确认可只读查看；订单关闭后不可编辑也不可查看", () => {
    expect(canEditMaterial("ACTIVE")).toBe(true);
    expect(canEditMaterial("SUBMITTED")).toBe(true);
    expect(canEditMaterial("CONFIRMED")).toBe(false);
    expect(canEditMaterial("ORDER_CLOSED")).toBe(false);
    expect(canEditMaterial("EXPIRED")).toBe(false);
    expect(canEditMaterial("REVOKED")).toBe(false);
    expect(canViewMaterial("CONFIRMED")).toBe(true);
    expect(canViewMaterial("ORDER_CLOSED")).toBe(false);
    expect(canViewMaterial("EXPIRED")).toBe(false);
    expect(canViewMaterial("REVOKED")).toBe(false);
  });
});

describe("资料收集辅助函数", () => {
  it("token 形态校验：32 位 base62 才去查库", () => {
    expect(isMaterialToken("a".repeat(32))).toBe(true);
    expect(isMaterialToken("A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6")).toBe(true);
    expect(isMaterialToken("short")).toBe(false);
    expect(isMaterialToken(`${"a".repeat(31)}-`)).toBe(false);
    expect(isMaterialToken(`${"a".repeat(65)}`)).toBe(false);
  });

  it("日期展示为 YYYY年MM月DD日", () => {
    expect(formatMaterialDate("2026-06-18")).toBe("2026年06月18日");
    expect(formatMaterialDate("2024-02-29")).toBe("2024年02月29日");
    expect(formatMaterialDate(null)).toBe("");
    expect(formatMaterialDate("2026-6-1")).toBe("2026年6月1日");
  });
});

describe("资料收集校验 schema", () => {
  const validLove = {
    yourName: " 小念 ",
    senderName: "林屿",
    recipientName: "苏念",
    importantDate: "2024-02-29",
    story: "我们在朋友聚会上认识。",
    message: "谢谢你出现在我的生活里。",
    ending: "愿往后的每一天，都值得纪念。",
    timeline: [
      { date: "2024-02-29", title: "第一次见面", description: "朋友的生日聚会" },
      { date: "2024-05-20", title: "确定关系", description: "" },
    ],
    musicNote: "某首温柔的纯音乐",
    extraNote: "",
    photoIds: ["abcdefghijklmnopqrstuvwxyz"],
  };

  const validProposal = {
    yourName: "小屿",
    senderName: "林屿",
    recipientName: "苏念",
    message: "认识你之后，很多普通的日子都变得值得期待。",
    story: "第一次见面是在咖啡馆。",
    musicNote: "温柔钢琴曲",
    extraNote: "",
    photoIds: [],
  };

  it("LOVE 合法提交：去空格、空字符串转为 undefined、保留时间轴", () => {
    const parsed = materialLoveSubmissionSchema.parse(validLove);
    expect(parsed.yourName).toBe("小念");
    expect(parsed.importantDate).toBe("2024-02-29");
    expect(parsed.extraNote).toBeUndefined();
    expect(parsed.photoIds).toEqual(["abcdefghijklmnopqrstuvwxyz"]);
    expect(parsed.timeline).toEqual([
      { date: "2024-02-29", title: "第一次见面", description: "朋友的生日聚会" },
      { date: "2024-05-20", title: "确定关系", description: undefined },
    ]);
  });

  it("必填称呼缺失时报错", () => {
    const result = materialLoveSubmissionSchema.safeParse({
      ...validLove,
      yourName: " ",
      senderName: "",
      recipientName: "",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const paths = result.error.issues.map((issue) => issue.path.join("."));
      expect(paths).toContain("yourName");
      expect(paths).toContain("senderName");
      expect(paths).toContain("recipientName");
    }
  });

  it("LOVE 拒绝不存在的日期、空日期与缺少在一起纪念日", () => {
    expect(
      materialLoveFormSchema.safeParse({ ...validLove, importantDate: "2026-02-30" }).success,
    ).toBe(false);
    expect(
      materialLoveFormSchema.safeParse({ ...validLove, importantDate: "2026/02/01" }).success,
    ).toBe(false);
    expect(materialLoveFormSchema.safeParse({ ...validLove, importantDate: "" }).success).toBe(
      false,
    );
    expect(materialLoveFormSchema.safeParse({ ...validLove, importantDate: undefined }).success).toBe(
      false,
    );
  });

  it("LOVE 时间轴拒绝缺少事件标题或非法日期，最多 6 项", () => {
    const missingTitle = validateMaterialSubmission("LOVE", {
      ...validLove,
      timeline: [{ date: "2024-05-20", title: "", description: "" }],
    });
    expect(missingTitle.success).toBe(false);
    if (!missingTitle.success) {
      expect(missingTitle.fieldErrors["timeline.0.title"]).toContain("事件标题");
    }

    const badDate = validateMaterialSubmission("LOVE", {
      ...validLove,
      timeline: [{ date: "2024-02-30", title: "旅行", description: "" }],
    });
    expect(badDate.success).toBe(false);

    const atLimit = Array.from({ length: 6 }, (_, index) => ({
      date: "2024-05-20",
      title: `事件 ${index + 1}`,
      description: "",
    }));
    expect(validateMaterialSubmission("LOVE", { ...validLove, timeline: atLimit }).success).toBe(
      true,
    );

    const tooMany = Array.from({ length: 7 }, (_, index) => ({
      date: "2024-05-20",
      title: `事件 ${index + 1}`,
      description: "",
    }));
    expect(validateMaterialSubmission("LOVE", { ...validLove, timeline: tooMany }).success).toBe(
      false,
    );
  });

  it("PROPOSAL 必填表白正文，不要求在一起纪念日，不接收纪念日与时间轴，并保留结尾祝福", () => {
    const parsed = materialProposalSubmissionSchema.parse({
      ...validProposal,
      importantDate: "2024-02-29",
      timeline: [{ date: "2024-02-29", title: "第一次见面", description: "" }],
      ending: "愿往后的每一天，都值得纪念。",
    });
    expect(parsed.message).toBe("认识你之后，很多普通的日子都变得值得期待。");
    expect("importantDate" in parsed).toBe(false);
    expect("timeline" in parsed).toBe(false);
    expect(parsed.ending).toBe("愿往后的每一天，都值得纪念。");

    const missingMessage = validateMaterialSubmission("PROPOSAL", {
      ...validProposal,
      message: "   ",
    });
    expect(missingMessage.success).toBe(false);
    if (!missingMessage.success) {
      expect(missingMessage.fieldErrors.message).toContain("表白正文");
    }
  });

  it("恋爱表白照片上限：相遇故事 2 张、心动瞬间 6 张，总计 16 张", () => {
    expect(MATERIAL_PHOTO_GROUP_MAX.proposalMeeting).toBe(2);
    expect(MATERIAL_PHOTO_GROUP_MAX.proposalMoments).toBe(6);
    expect(getMaterialPhotoLimit("PROPOSAL")).toBe(16);

    const atLimit = Array.from({ length: 16 }, (_, index) =>
      `proposalphoto${index.toString(36).padStart(8, "0")}`.slice(0, 26),
    );
    expect(
      materialProposalSubmissionSchema.safeParse({ ...validProposal, photoIds: atLimit })
        .success,
    ).toBe(true);
    expect(
      materialProposalSubmissionSchema.safeParse({
        ...validProposal,
        photoIds: [...atLimit, "abcdefghijklmnopqrstuvwxyz"],
      }).success,
    ).toBe(false);
  });

  it("照片列表拒绝重复项、非法 ID 和超过当前主题章节合计上限", () => {
    expect(
      materialLoveSubmissionSchema.safeParse({
        ...validLove,
        photoIds: ["abcdefghijklmnopqrstuvwxyz", "abcdefghijklmnopqrstuvwxyz"],
      }).success,
    ).toBe(false);

    expect(
      materialLoveSubmissionSchema.safeParse({ ...validLove, photoIds: ["bad id!"] }).success,
    ).toBe(false);

    const maxLovePhotos = 1 + 1 + 6 + 6 + 6 + 6 + 2;
    const atLimit = Array.from({ length: maxLovePhotos }, (_, index) =>
      `abcdefghijklmnopqrstuv${index.toString(36).padStart(4, "0")}`.slice(0, 26),
    );
    expect(
      materialLoveSubmissionSchema.safeParse({ ...validLove, photoIds: atLimit }).success,
    ).toBe(true);

    const tooMany = Array.from({ length: maxLovePhotos + 1 }, (_, index) =>
      `abcdefghijklmnopqrstuv${index.toString(36).padStart(4, "0")}`.slice(0, 26),
    );
    expect(
      materialLoveSubmissionSchema.safeParse({ ...validLove, photoIds: tooMany }).success,
    ).toBe(false);
  });

  it("LOVE 资料表不再采集主题色与背景音乐想法，旧数据里的颜色偏好也不会生效", () => {
    const parsed = materialLoveSubmissionSchema.parse({
      ...validLove,
      accentColor: "香槟金",
      musicNote: "某首温柔的纯音乐",
    });
    expect("accentColor" in parsed).toBe(false);
    expect("musicNote" in parsed).toBe(false);
  });

  it("照片配文最多 30 个汉字，超过时定位到对应照片；历史 60 字配文仍可读取", () => {
    const photoId = "abcdefghijklmnopqrstuvwxyz";
    const ok = materialLoveSubmissionSchema.safeParse({
      ...validLove,
      photosMeta: [{ photoId, caption: "一".repeat(30) }],
    });
    expect(ok.success).toBe(true);

    const tooLong = materialLoveSubmissionSchema.safeParse({
      ...validLove,
      photosMeta: [{ photoId, caption: "一".repeat(31) }],
    });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(tooLong.error.issues[0]?.path.join(".")).toBe("photosMeta.0.caption");
      expect(tooLong.error.issues[0]?.message).toContain("30");
    }

    const legacy = parseStoredMaterialSubmission("LOVE", {
      ...validLove,
      photosMeta: [{ photoId, caption: "一".repeat(60) }],
    });
    expect(legacy?.photosMeta?.[0]?.caption).toHaveLength(60);
  });

  it("链接有效期 1–30 天，不传保持可选", () => {
    expect(materialLinkSchema.safeParse({}).success).toBe(true);
    expect(materialLinkSchema.safeParse({ expiresInDays: 1 }).success).toBe(true);
    expect(materialLinkSchema.safeParse({ expiresInDays: 30 }).success).toBe(true);
    expect(materialLinkSchema.safeParse({ expiresInDays: 0 }).success).toBe(false);
    expect(materialLinkSchema.safeParse({ expiresInDays: 31 }).success).toBe(false);
    expect(materialLinkSchema.safeParse({ expiresInDays: 7.5 }).success).toBe(false);
  });
});
