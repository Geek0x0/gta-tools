export function TreasureProgress({ done, total, label = "寻宝" }: { done: number; total: number; label?: string }) {
  return (
    <div className="panel-label between">
      <span>{label}</span>
      <span className="num muted">
        {done}/{total}
      </span>
    </div>
  );
}
