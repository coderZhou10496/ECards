import type { MaterialSummary } from "@/lib/material-summary";
import { cn } from "@/lib/utils";

/**
 * 素材齐全度标记：由网页配置派生，不是订单状态。
 * 未建网页时提示「未建网页」，建了但缺内容时列出缺什么，齐了显示「素材齐」。
 */
export function MaterialBadge({
  material,
  className,
}: {
  material: MaterialSummary | null;
  className?: string;
}) {
  if (!material) {
    return <span className={cn("text-muted/70 text-[11px]", className)}>未建网页</span>;
  }

  if (material.ready) {
    return (
      <span
        className={cn(
          "inline-flex items-center rounded-full bg-[#e9f5ec] px-2 py-0.5 text-[11px] text-[#2f6b3c]",
          className,
        )}
      >
        素材齐
      </span>
    );
  }

  return (
    <span
      title={`缺：${material.missing.join("、")}`}
      className={cn(
        "inline-flex items-center rounded-full bg-[#fdf3e3] px-2 py-0.5 text-[11px] text-[#8a5a12]",
        className,
      )}
    >
      素材 {material.filled}/{material.total}
    </span>
  );
}

/** 详情页用：把缺口写出来，不用悬停也能看到 */
export function MaterialHint({ material }: { material: MaterialSummary | null }) {
  if (!material) return null;

  return (
    <p
      className={cn(
        "mt-1 text-[11px] leading-5",
        material.ready ? "text-[#2f6b3c]" : "text-[#8a5a12]",
      )}
    >
      {material.ready
        ? "素材齐全，可以开始制作。"
        : `素材 ${material.filled}/${material.total} · 还缺 ${material.missing.join("、")}`}
    </p>
  );
}
