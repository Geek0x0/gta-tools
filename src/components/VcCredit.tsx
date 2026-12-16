export function VcCredit({ vc = true, watch = false }: { vc?: boolean; watch?: boolean }) {
  return (
    <p className="muted credit">
      {vc && (
        <>
          Data from{" "}
          <a href="https://vice.city" target="_blank" rel="noreferrer">
            vice.city
          </a>
        </>
      )}
      {vc && watch && " · "}
      {watch && (
        <>
          Watch images from{" "}
          <a href="https://gta6help.com" target="_blank" rel="noreferrer">
            GTA6Help
          </a>{" "}
          and{" "}
          <a href="https://gtawardrobe.com" target="_blank" rel="noreferrer">
            GTA Wardrobe
          </a>
        </>
      )}
    </p>
  );
}
