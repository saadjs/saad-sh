import { useEffect, useRef, useState } from "react";

export interface Bar {
  label: string;
  /** A second line under the label, e.g. the model and effort. */
  detail?: string;
  value: number;
  /** The value as the reader should see it, e.g. "61.9%". */
  text: string;
  /** The bar the chart is about; the rest are drawn muted. */
  strong?: boolean;
}

/**
 * Horizontal bars that share one zero-based scale and grow in when scrolled
 * to. Every bar carries its value as text, so nothing depends on colour.
 */
export function Bars({ caption, bars }: { caption: string; bars: Bar[] }) {
  const list = useRef<HTMLDListElement>(null);
  const [shown, setShown] = useState(false);
  const top = Math.max(...bars.map((bar) => bar.value));

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setShown(true);
        observer.disconnect();
      },
      { threshold: 0.4 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="demo-bars">
      <p className="demo-bars-caption">{caption}</p>
      <dl ref={list}>
        {bars.map((bar) => (
          <div
            key={`${bar.label} ${bar.detail ?? ""}`}
            className="demo-bar"
            data-strong={bar.strong ? "" : undefined}
          >
            <dt>
              {bar.label}
              {bar.detail ? <span className="demo-bar-detail">{bar.detail}</span> : null}
            </dt>
            <dd>
              <span className="demo-bar-track">
                <span
                  className="demo-bar-fill"
                  style={{ width: shown ? `${(bar.value / top) * 100}%` : 0 }}
                />
              </span>
              <span className="demo-bar-value">{bar.text}</span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
