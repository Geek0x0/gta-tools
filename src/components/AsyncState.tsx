import type { ReactNode } from "react";

export function LoadingState({ label }: { label?: string }): ReactNode {
  return (
    <div className="async-state" role="status">
      {label ?? "加载中"}
    </div>
  );
}

export function ErrorState({ onRetry, label }: { onRetry: () => void; label?: string }): ReactNode {
  return (
    <div className="async-state async-error" role="alert">
      <span>{label ?? "数据加载失败"}</span>
      <button type="button" className="btn" onClick={onRetry}>
        重试
      </button>
    </div>
  );
}

export function EmptyState({
  children,
  action,
}: {
  children: ReactNode;
  action?: { label: string; onClick: () => void };
}): ReactNode {
  return (
    <div className="async-state async-empty">
      {children}
      {action && (
        <button type="button" className="btn" onClick={action.onClick}>
          {action.label}
        </button>
      )}
    </div>
  );
}
