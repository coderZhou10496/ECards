import { Inbox } from "lucide-react";

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="bg-paper-deep text-muted/70 flex h-11 w-11 items-center justify-center rounded-full">
        <Inbox aria-hidden className="h-5 w-5" />
      </span>
      <p className="text-ink mt-3 text-sm font-medium">{title}</p>
      {description ? (
        <p className="text-muted mt-1 max-w-sm text-xs leading-6">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
