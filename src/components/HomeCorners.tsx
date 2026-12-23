import * as React from "react";

// The time and year in Stockholm, the same for every visitor.
const inStockholm = (o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Stockholm", ...o }).format(new Date());
const stockholmTime = () =>
  inStockholm({ hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
const stockholmYear = () => inStockholm({ year: "numeric" });

// The four corners of the home page (Julia, 23 Dec), in CL Antique No 55 with
// the footer's double lettering turned white for the black sky: Enter (top
// left), Zoom with + over - (top right), the time in Stockholm (bottom left)
// and the year (bottom right).
const ZOOM_STEP = 0.25; // of the way from normal (0) to fully in (1) or out (-1)

// The font has no + or -, so they are drawn: a grey copy slightly off, and a
// white outline on top, like the letters.
function Sign({ plus }: { plus: boolean }) {
  const d = plus ? "M8.5 1.5h3v7h7v3h-7v7h-3v-7h-7v-3h7z" : "M1.5 8.5h17v3h-17z";
  return (
    <svg viewBox="0 0 21 20" className="block w-[0.5em] h-[0.48em] overflow-visible" aria-hidden="true">
      <path d={d} transform="translate(1.8 -1.4)" className="corner-sign-under" />
      <path d={d} className="corner-sign-over" />
    </svg>
  );
}

// The copyright sign, also missing from the font: a ring with a pointed C.
const COPYRIGHT =
  "M12 0a12 12 0 1 0 0 24a12 12 0 1 0 0-24zM12 2.6a9.4 9.4 0 1 1 0 18.8a9.4 9.4 0 1 1 0-18.8z" +
  "M16.6 8.6L14.4 10.4L12.6 8.4L10.2 10.2V14L12.4 15.8L15.4 13.8L16.6 15.2L11.8 18.8L7.2 15.4V9.2L12.8 5.4z";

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

      <div
        role="group"
        aria-label="Zoom"
        onPointerDown={stop}
        onPointerUp={stop}
        className={`${corner} right-0 top-0 pl-[max(1.1vw,14px)]`}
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

      <p className={`${corner} pointer-events-none right-0 bottom-0 p-[max(1.1vw,14px)]`}>
        <span role="img" aria-label="Copyright" className="relative inline-block w-[0.62em] h-[0.62em] mr-[0.24em]">
          <svg viewBox="0 0 24 24" className="absolute inset-0 w-full h-full overflow-visible" aria-hidden="true">
            <path d={COPYRIGHT} transform="translate(1.6 -1.3)" fillRule="evenodd" className="corner-sign-under" />
            <path d={COPYRIGHT} fillRule="evenodd" className="corner-sign-over" />
          </svg>
        </span>
        {stockholmYear()}
      </p>
    </>
  );
}
