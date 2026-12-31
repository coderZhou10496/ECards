"use client";

import {
  ANNIVERSARY_MAX_DAYS,
  ANNIVERSARY_YEAR_PRESETS,
  formatChineseNumber,
  type AnniversaryTarget,
} from "@/lib/anniversary-target";
import { inputClass, labelClass } from "@/components/ui/styles";

/**
 * 恋爱纪念日目标选择：
 * - 下拉选择一周年、两周年等（默认一周年）；
 * - 最后一项「自定义天数」可填写在一起第 N 天。
 */
export function AnniversaryTargetField({
  value,
  onChange,
  disabled,
  idPrefix = "order-anniversary",
  label = "纪念日目标",
  error,
  hint,
}: {
  value: AnniversaryTarget;
  onChange: (next: AnniversaryTarget) => void;
  disabled?: boolean;
  idPrefix?: string;
  label?: string;
  error?: string;
  hint?: string;
}) {
  const isCustomDays = value.unit === "DAYS";
  const presetYears = ANNIVERSARY_YEAR_PRESETS as readonly number[];
  const extraYear =
    value.unit === "YEARS" && !presetYears.includes(value.value) ? value.value : null;
  const selectValue = isCustomDays ? "DAYS" : String(value.value);

  return (
    <div className="space-y-1.5 sm:col-span-2">
      <label className={labelClass} htmlFor={`${idPrefix}-select`}>
        {label}
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <select
          id={`${idPrefix}-select`}
          className={inputClass}
          value={selectValue}
          disabled={disabled}
          onChange={(event) => {
            const next = event.target.value;
            if (next === "DAYS") {
              onChange({ unit: "DAYS", value: 520 });
              return;
            }
            onChange({ unit: "YEARS", value: Number(next) });
          }}
        >
          {presetYears.map((year) => (
            <option key={year} value={year}>
              {formatChineseNumber(year)}周年（{year} 周年）
            </option>
          ))}
          {extraYear !== null ? (
            <option value={extraYear}>
              {formatChineseNumber(extraYear)}周年（{extraYear} 周年）
            </option>
          ) : null}
          <option value="DAYS">自定义天数</option>
        </select>

        {isCustomDays ? (
          <div className="relative">
            <input
              id={`${idPrefix}-days`}
              type="number"
              inputMode="numeric"
              min={1}
              max={ANNIVERSARY_MAX_DAYS}
              step={1}
              className={`${inputClass} pr-16`}
              value={value.value > 0 ? value.value : ""}
              placeholder="如：520"
              disabled={disabled}
              aria-label="在一起第几天"
              onChange={(event) => {
                const raw = event.target.value;
                const parsed = raw === "" ? 0 : Math.floor(Number(raw));
                onChange({
                  unit: "DAYS",
                  value: Number.isFinite(parsed) ? Math.min(ANNIVERSARY_MAX_DAYS, Math.max(0, parsed)) : 0,
                });
              }}
            />
            <span className="text-muted pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-xs">
              天
            </span>
          </div>
        ) : null}
      </div>
      <p className="text-muted/90 text-[11px] leading-5">
        {isCustomDays
          ? "按「在一起第几天」计算，开始当天算第 1 天；例如 520 会展示在一起第 520 天对应的日期。"
          : (hint ?? "选择网页要庆祝的纪念日；不选默认一周年。网页片头与周年章节会按这个日期展示。")}
      </p>
      {error ? <p className="text-[11px] text-[#9b3b3b]">{error}</p> : null}
    </div>
  );
}
