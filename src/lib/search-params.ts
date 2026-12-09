export type RawSearchParams = Record<string, string | string[] | undefined>;

/** 取查询参数第一个值（Next 的 searchParams 可能是数组） */
export function firstParam(raw: RawSearchParams, key: string): string | undefined {
  const value = raw[key];
  if (Array.isArray(value)) return value[0];
  return value;
}

/** 转成 URLSearchParams，供统一的分页解析与链接生成复用 */
export function toURLSearchParams(raw: RawSearchParams): URLSearchParams {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(raw)) {
    const first = Array.isArray(value) ? value[0] : value;
    if (first) params.set(key, first);
  }
  return params;
}

/** 取白名单内的枚举值，非法值一律丢弃，避免把任意字符串带进查询 */
export function pickEnum<T extends string>(
  raw: RawSearchParams,
  key: string,
  allowed: readonly T[],
): T | undefined {
  const value = firstParam(raw, key);
  return value && (allowed as readonly string[]).includes(value) ? (value as T) : undefined;
}
