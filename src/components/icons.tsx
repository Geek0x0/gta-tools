import type { ReactNode } from "react";

const PATHS = {
  map: <path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z M9 4v14 M15 6v14" />,
  collect: <path d="M5 21V4 M5 4h11l-2 4 2 4H5" />,
  guide: <path d="M12 6c-2-1.5-5-2-8-2v14c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2z M12 6v14" />,
  catalog: <path d="M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z" />,
  more: (
    <>
      <circle cx="5" cy="12" r="1" />
      <circle cx="12" cy="12" r="1" />
      <circle cx="19" cy="12" r="1" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z" />
      <circle cx="12" cy="10" r="2" />
    </>
  ),
  close: <path d="M6 6l12 12 M18 6L6 18" />,
  extent: <path d="M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5" />,
  filter: <path d="M4 7h16 M7 12h10 M10 17h4" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6" />
      <path d="M16 16l4 4" />
    </>
  ),
  chevron: <path d="M9 6l6 6-6 6" />,
  check: <path d="M5 12l5 5 9-10" />,
  top: <path d="M8 4L3 7l2 4 3-1v10h8V10l3 1 2-4-5-3c-1 1.5-2 2-4 2s-3-.5-4-2z" />,
  bottom: <path d="M7 3h10l1 18h-4l-2-10-2 10H6z" />,
  onepiece: <path d="M9 3h6l-1.5 5L18 21H6l4.5-13z" />,
  shoe: <path d="M3 17v-6l5 1.5L11 9l4 3.5h3a3 3 0 0 1 3 3V17z M3 20h18" />,
  accessory: <path d="M2 10h20 M4 10v3a3 3 0 0 0 6 0v-3 M14 10v3a3 3 0 0 0 6 0v-3" />,
  watch: (
    <>
      <circle cx="12" cy="12" r="5" />
      <path d="M12 9.5V12l1.5 1 M9 7l.8-4h4.4l.8 4 M9 17l.8 4h4.4l.8-4" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 24, className }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}
