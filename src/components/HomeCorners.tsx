import * as React from "react";

// The time and year in Stockholm, the same for every visitor.
const inStockholm = (o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Stockholm", ...o }).format(new Date());
const stockholmTime = () =>
  inStockholm({ hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });

// The four corners of the home page, in CL Antique No 55: a white outline over
// a solid grey copy moved to the right (Julia, 26 Dec). Enter (top left),
// Stuckholm (top right, the same place as in the shop), the time in Stockholm
// (bottom left) and Zoom with + over - (bottom right).
const ZOOM_STEP = 0.25; // of the way from normal (0) to fully in (1) or out (-1)

// The font has no + or -, so they are drawn: a grey copy slightly off, and a
// white outline on top, like the letters.
function Sign({ plus }: { plus: boolean }) {
  const d = plus ? "M8.5 1.5h3v7h7v3h-7v7h-3v-7h-7v-3h7z" : "M1.5 8.5h17v3h-17z";
  return (
    <svg viewBox="0 0 21 20" className="block w-[0.5em] h-[0.48em] overflow-visible" aria-hidden="true">
      <path d={d} transform="translate(2 0.3)" className="corner-sign-under" />
      <path d={d} className="corner-sign-over" />
    </svg>
  );
}

export function HomeCorners({
  zoomRef,
  onEnter,
}: {
  zoomRef: React.MutableRefObject<number>;
  onEnter: () => void;
}) {
  const [time, setTime] = React.useState(stockholmTime);
  const [zoom, setZoom] = React.useState(zoomRef.current);
  React.useEffect(() => {
    const timer = window.setInterval(() => setTime(stockholmTime()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const step = (by: number) => {
    const next = Math.max(-1, Math.min(1, zoomRef.current + by));
    zoomRef.current = next;
    setZoom(next);
  };
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const corner = "absolute z-30 flex items-center corner-text leading-none whitespace-nowrap select-none";

  return (
    <>
      <button
        type="button"
        onClick={onEnter}
        onPointerDown={stop}
        onPointerUp={stop}
        className={`${corner} corner-button left-0 top-0 p-[max(1.1vw,14px)]`}
      >
        Enter
      </button>

      <p className={`${corner} pointer-events-none right-0 top-0 p-[max(1.1vw,14px)]`}>Stuckholm</p>

      <div
        role="group"
        aria-label="Zoom"
        onPointerDown={stop}
        onPointerUp={stop}
        className={`${corner} right-0 bottom-0 pl-[max(1.1vw,14px)]`}
      >
        <span aria-hidden="true">Zoom</span>
        <span className="flex flex-col">
          <button
            type="button"
            aria-label="Zoom in"
            disabled={zoom >= 1}
            onClick={() => step(ZOOM_STEP)}
            className="corner-button flex justify-end min-w-[44px] pl-[0.3em] pr-[max(1.1vw,14px)] pt-[max(1.1vw,14px)] pb-[0.07em] disabled:opacity-40"
          >
            <Sign plus />
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            disabled={zoom <= -1}
            onClick={() => step(-ZOOM_STEP)}
            className="corner-button flex justify-end min-w-[44px] pl-[0.3em] pr-[max(1.1vw,14px)] pt-[0.07em] pb-[max(1.1vw,14px)] disabled:opacity-40"
          >
            <Sign plus={false} />
          </button>
        </span>
      </div>

      <p className={`${corner} pointer-events-none left-0 bottom-0 p-[max(1.1vw,14px)]`} aria-label={`${time} in Stockholm`}>
        {/* Fixed width for each character, so the clock never jumps. */}
        {time.split("").map((ch, i) => (
          <span key={i} className="inline-block text-center" style={{ width: ch === ":" ? "0.3em" : "0.62em" }}>
            {ch}
          </span>
        ))}
      </p>
    </>
  );
}
