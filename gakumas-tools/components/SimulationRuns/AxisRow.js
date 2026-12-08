import { memo, useEffect, useRef, useState } from "react";
import { tickLabelStep } from "@/utils/simulationRun";
import styles from "./SimulationRuns.module.scss";

const compact = new Intl.NumberFormat(undefined, {
  notation: "compact",
  maximumFractionDigits: 1,
});

// The score axis over the compare rows. On a narrow plot (phones), or where
// the locale doesn't shorten thousands, every tick's label wouldn't fit, so
// only every Nth is labelled, by the plot's measured width.
function AxisRow({ ticks, xMin, xMax }) {
  const plotRef = useRef(null);
  const [width, setWidth] = useState(0);
  const drawn = !!ticks?.length && xMax > xMin;
  useEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    setWidth(el.clientWidth);
    if (typeof ResizeObserver == "undefined") return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, [drawn]);

  if (!drawn) return null;
  const span = xMax - xMin;
  const pct = (v) => ((v - xMin) / span) * 100;
  const shown = ticks.filter((v) => pct(v) >= 0 && pct(v) <= 100);
  const labels = shown.map((v) => compact.format(v || 0));
  const step = tickLabelStep(labels, width);

  return (
    <div className={styles.axisRow} aria-hidden>
      <div className={styles.axisPlot} ref={plotRef}>
        {shown.map((v, i) =>
          i % step ? null : (
            <span
              key={v}
              className={styles.axisLabel}
              style={{ left: `${pct(v)}%` }}
            >
              {labels[i]}
            </span>
          ),
        )}
      </div>
    </div>
  );
}

export default memo(AxisRow);
