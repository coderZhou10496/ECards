import type { LetterConfessionConfig } from "./letter-config";

/** 递归替换文案中的 {sender} / {recipient} 占位符；未知占位符原样保留 */
export function resolveTokens<T>(value: T, tokens: Record<string, string>): T {
  if (typeof value === "string") {
    return value.replace(/\{([a-zA-Z0-9_]+)\}/g, (match, key: string) =>
      Object.prototype.hasOwnProperty.call(tokens, key) ? (tokens[key] ?? match) : match,
    ) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => resolveTokens(item, tokens)) as T;
  }
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      result[key] = resolveTokens(item, tokens);
    }
    return result as T;
  }
  return value;
}

/** 把多段文本按空行拆分，过滤空白段落 */
export function splitParagraphs(text: string): string[] {
  return text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

export type EmphasisSegment = { text: string; emphasis: boolean };

/** 解析 **加粗** 标记，返回普通文本与重点文本片段；不改变原文可复制性 */
export function parseEmphasis(text: string): EmphasisSegment[] {
  const segments: EmphasisSegment[] = [];
  const pattern = /\*\*([^*]+)\*\*/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = pattern.exec(text);
  while (match) {
    if (match.index > lastIndex) {
      segments.push({ text: text.slice(lastIndex, match.index), emphasis: false });
    }
    segments.push({ text: match[1] ?? "", emphasis: true });
    lastIndex = match.index + match[0].length;
    match = pattern.exec(text);
  }
  if (lastIndex < text.length) {
    segments.push({ text: text.slice(lastIndex), emphasis: false });
  }
  return segments.length > 0 ? segments : [{ text, emphasis: false }];
}

function isValidDateOnly(value: string | undefined): value is string {
  if (!value) return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/** 把 YYYY-MM-DD 展示为 YYYY.MM.DD；未填写或非法日期返回空字符串（页面隐藏日期） */
export function formatLetterDate(value: string | undefined): string {
  if (!isValidDateOnly(value)) return "";
  return value.trim().replace(/-/g, ".");
}

/** 把 YYYY-MM-DD 展示为 YYYY年MM月DD日；未填写或非法日期返回空字符串 */
export function formatChineseDate(value: string | undefined): string {
  if (!isValidDateOnly(value)) return "";
  const [year, month, day] = value.trim().split("-");
  return `${Number(year)}年${month}月${day}日`;
}

/** 用户本地日历日（YYYY-MM-DD），用于纪念日选择器默认值 */
export function todayLocalDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * 解析文案：替换姓名占位符，并在客户填写了真实故事时替换默认段落。
 * 空姓名回退到演示默认值，避免页面出现 undefined。
 */
export function resolveLetterCopy(config: LetterConfessionConfig): LetterConfessionConfig["copy"] {
  const { senderName, recipientName } = resolvePeopleNames(config.people);
  const copy = resolveTokens(config.copy, { sender: senderName, recipient: recipientName });

  const customStory = copy.opening.story?.trim();
  if (customStory) {
    copy.opening = { ...copy.opening, paragraphs: splitParagraphs(customStory) };
  }

  const preparationStory = copy.preparation.story?.trim();
  if (preparationStory) {
    copy.preparation = { ...copy.preparation, intro: preparationStory };
  }

  return copy;
}

/** 客户姓名为空时给出展示用回退名 */
export function resolvePeopleNames(people: {
  senderName: string;
  recipientName: string;
}): { senderName: string; recipientName: string } {
  return {
    senderName: people.senderName.trim() || "林屿",
    recipientName: people.recipientName.trim() || "苏念",
  };
}
