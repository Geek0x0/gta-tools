import { useEffect, useState } from "react";
import type { ReactNode } from "react";

export function MediaImage({
  src,
  alt = "",
  className,
  fallbackSrc,
  fallback,
  loading,
}: {
  src: string;
  alt?: string;
  className?: string;
  fallbackSrc?: string | null;
  fallback?: ReactNode;
  loading?: "eager" | "lazy";
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [fallbackFailed, setFallbackFailed] = useState(false);
  useEffect(() => {
    setFailedSrc(null);
    setFallbackFailed(false);
  }, [src]);

  const primaryFailed = failedSrc === src;
  if (!src || primaryFailed) {
    if (fallbackSrc && !fallbackFailed) {
      return (
        <img className={className} src={fallbackSrc} loading={loading} alt={alt} onError={() => setFallbackFailed(true)} />
      );
    }
    if (fallback) return <>{fallback}</>;
    return (
      <span className="media-fallback" role="img" aria-label={alt || "图片不可用"}>
        暂无图片
      </span>
    );
  }
  return <img className={className} src={src} loading={loading} alt={alt} onError={() => setFailedSrc(src)} />;
}
