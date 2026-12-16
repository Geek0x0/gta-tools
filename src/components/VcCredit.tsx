import { Fragment } from "react";
import type { ReactNode } from "react";

export function VcCredit({
  vc = true,
  watch = false,
  clothing = false,
}: {
  vc?: boolean;
  watch?: boolean;
  clothing?: boolean;
}) {
  const credits: ReactNode[] = [];
  if (vc) {
    credits.push(
      <>
        Data from{" "}
        <a href="https://vice.city" target="_blank" rel="noreferrer">
          vice.city
        </a>
      </>,
    );
  }
  if (watch) {
    credits.push(
      <>
        Watch images from{" "}
        <a href="https://gta6help.com" target="_blank" rel="noreferrer">
          GTA6Help
        </a>{" "}
        and{" "}
        <a href="https://gtawardrobe.com" target="_blank" rel="noreferrer">
          GTA Wardrobe
        </a>
      </>,
    );
  }
  if (clothing) {
    credits.push(
      <>
        Clothing images from{" "}
        <a href="https://gta6help.com" target="_blank" rel="noreferrer">
          GTA6Help
        </a>
      </>,
    );
  }
  return (
    <p className="muted credit">
      {credits.map((credit, i) => (
        <Fragment key={i}>
          {i > 0 && " · "}
          {credit}
        </Fragment>
      ))}
    </p>
  );
}
