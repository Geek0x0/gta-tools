import { Fragment } from "react";
import type { ReactNode } from "react";

export function VcCredit({
  vc = true,
  watch = false,
  clothing = false,
  barber = false,
  tattoo = false,
}: {
  vc?: boolean;
  watch?: boolean;
  clothing?: boolean;
  barber?: boolean;
  tattoo?: boolean;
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
  if (barber || tattoo) {
    credits.push(
      <>
        {barber && tattoo ? "Barber and tattoo images" : barber ? "Barber images" : "Tattoo images"} from{" "}
        <a href="https://gtawardrobe.com" target="_blank" rel="noreferrer">
          GTA Wardrobe
        </a>{" "}
        and{" "}
        <a href="https://vice.city" target="_blank" rel="noreferrer">
          vice.city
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
