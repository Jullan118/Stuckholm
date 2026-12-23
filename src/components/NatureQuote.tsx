import * as React from "react";

// The quote that used to be on the home page (Julia, 23 Nov): "life in nature
// is nasty, brutish and short.", where "nature" glitches (shakes, splits into
// blue and red) into "stuckholm" and back. Loops forever: nature 3 s,
// stuckholm 1 s. The times include the glitch at each end.
const NATURE_MS = 3000;
const STUCKHOLM_MS = 1000;
const GLITCH_MS = 120;

function GlitchWord() {
  const [showStuckholm, setShowStuckholm] = React.useState(false);
  const [glitching, setGlitching] = React.useState(false);

  React.useEffect(() => {
    // For people who have asked for less motion the word stands still.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer: number;
    let stuck = false;
    const next = () => {
      timer = window.setTimeout(() => {
        setGlitching(true);
        // Swap the word halfway through the glitch.
        timer = window.setTimeout(() => {
          stuck = !stuck;
          setShowStuckholm(stuck);
          timer = window.setTimeout(() => {
            setGlitching(false);
            next();
          }, GLITCH_MS / 2);
        }, GLITCH_MS / 2);
      }, (stuck ? STUCKHOLM_MS : NATURE_MS) - GLITCH_MS);
    };
    next();
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <span className={`inline-block ${glitching ? "word-glitch" : ""}`}>{showStuckholm ? "stuckholm" : "nature"}</span>
  );
}

export function NatureQuote({ className = "" }: { className?: string }) {
  return (
    <p className={className}>
      <span className="sr-only">life in nature is nasty, brutish and short.</span>
      {/* Wider screens: one line, centred on the "nature" version (an unseen
          copy holds its width), so only what follows the word moves when it
          swaps. Phones: two lines, broken after the word. */}
      <span aria-hidden="true" className="sm:inline-grid sm:text-left sm:whitespace-nowrap">
        <span className="hidden sm:block invisible [grid-area:1/1]">life in nature is nasty, brutish and short.</span>
        <span className="sm:w-0 [grid-area:1/1]">
          life in <GlitchWord /> <br className="sm:hidden" />is nasty, brutish and short.
        </span>
      </span>
    </p>
  );
}
