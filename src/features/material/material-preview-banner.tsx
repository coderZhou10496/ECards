/** 客户手机端预览提示：强调当前网页尚未正式发布，仅当前设备可见 */
export function MaterialPreviewBanner() {
  return (
    <div className="fixed inset-x-0 top-0 z-50 border-b border-[#d8b98a]/45 bg-[#fff7e9]/95 px-3 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex h-9 w-full max-w-[30rem] items-center justify-center gap-2 text-[11px] text-[#6c5130]">
        <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#b4874d]" aria-hidden />
        <span>预览模式 · 仅当前设备可见 · 尚未正式发布</span>
      </div>
    </div>
  );
}
