import { useState } from "react";
import { useLocation } from "react-router";

const STORAGE_KEY = "gta-tools:onboarding-v1";

function readDismissed(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function FirstRunTips() {
  const { pathname } = useLocation();
  const [dismissed, setDismissed] = useState(readDismissed);
  const onTipRoute = pathname === "/map" || pathname.startsWith("/collect");
  if (dismissed || !onTipRoute) return null;

  const dismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // best effort: hiding still works when storage is unavailable
    }
  };

  return (
    <aside className="first-run-tips" role="note" aria-label="使用提示">
      <ul>
        <li>勾选找到点位</li>
        <li>在图层面板打开需要的分类</li>
        <li>进度只存在本机，可在更多页导出备份</li>
      </ul>
      <button type="button" className="first-run-tips-dismiss" onClick={dismiss}>
        知道了
      </button>
    </aside>
  );
}
