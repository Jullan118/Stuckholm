import * as React from "react";

// Upright zoom slider on the right of the home page (after her sketch): a
// thin white line with a small box to drag, "zoom in" at the top and
// "zoom out" at the bottom. Top = zoomed in on the crown, middle = normal,
// bottom = zoomed out. Writes -1..1 into valueRef (1 = in, -1 = out).
export function ZoomSlider({ valueRef }: { valueRef: React.MutableRefObject<number> }) {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const [value, setValue] = React.useState(valueRef.current);

  const set = (v: number) => {
    const c = Math.max(-1, Math.min(1, v));
    valueRef.current = c;
    setValue(c);
  };

  const fromPointer = (clientY: number) => {
    const r = trackRef.current?.getBoundingClientRect();
    if (!r) return;
    // Top of the line = 1 (in), bottom = -1 (out).
    set(1 - ((clientY - r.top) / r.height) * 2);
  };

  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  return (
    <div
      className="absolute right-3 sm:right-5 top-12 bottom-12 sm:top-14 sm:bottom-14 z-30 flex flex-col items-center text-white font-manrope font-semibold text-[11px] sm:text-xs leading-none select-none"
      onPointerDown={stop}
      onPointerUp={stop}
    >
      <button type="button" onClick={() => set(1)} className="mb-2 whitespace-nowrap hover:opacity-70">
        zoom in
      </button>
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Zoom"
        aria-orientation="vertical"
        aria-valuemin={-1}
        aria-valuemax={1}
        aria-valuenow={Math.round(value * 100) / 100}
        className="relative flex-1 w-8 cursor-pointer touch-none outline-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          fromPointer(e.clientY);
        }}
        onPointerMove={(e) => {
          if (e.currentTarget.hasPointerCapture(e.pointerId)) fromPointer(e.clientY);
        }}
        onDoubleClick={() => set(0)}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp") set(value + 0.1);
          else if (e.key === "ArrowDown") set(value - 0.1);
          else if (e.key === "Home") set(1);
          else if (e.key === "End") set(-1);
          else return;
          e.preventDefault();
        }}
      >
        {/* The line. */}
        <div className="absolute left-1/2 top-0 bottom-0 w-px -translate-x-1/2 bg-white" />
        {/* The box you drag. */}
        <div
          className="absolute left-1/2 w-6 h-3 -translate-x-1/2 -translate-y-1/2 bg-black border border-white"
          style={{ top: `${((1 - value) / 2) * 100}%` }}
        />
      </div>
      <button type="button" onClick={() => set(-1)} className="mt-2 whitespace-nowrap hover:opacity-70">
        zoom out
      </button>
    </div>
  );
}
