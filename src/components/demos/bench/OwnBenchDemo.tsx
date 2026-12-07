import { DemoFrame } from "../agent-workflow/shared";
import { Bars } from "./Bars";

// Means over 24 runs per row (8 tasks, 3 rounds), 2026-12-06. Cost is list
// price: computed from tokens for the gpt-6.2-sol rows ($2 in, $0.10 cached
// in, $10 out per million), and as reported by each harness for the Opus rows.
const ROWS: { harness: string; model: string; effort: string; cost: number; seconds: number }[] = [
  { harness: "bashmati", model: "gpt-6.2-sol", effort: "high", cost: 0.0079, seconds: 17.7 },
  { harness: "bashmati", model: "Opus 5.5", effort: "high", cost: 0.0279, seconds: 16.0 },
  { harness: "Codex", model: "gpt-6.2-sol", effort: "high", cost: 0.0416, seconds: 27.3 },
  { harness: "Claude Code", model: "Opus 5.5", effort: "high", cost: 0.0812, seconds: 17.5 },
];

const CHARTS: { caption: string; key: "cost" | "seconds"; format: (value: number) => string }[] = [
  { caption: "Cost per task", key: "cost", format: (value) => `$${value.toFixed(3)}` },
  { caption: "Time per task", key: "seconds", format: (value) => `${value.toFixed(1)} s` },
];

export default function OwnBenchDemo() {
  return (
    <DemoFrame
      title="Same 8 tasks, four setups"
      intro="8 small coding tasks, 3 rounds each. Every setup passed all 24 runs, so the difference is what it took to get there."
    >
      <div className="demo-bars-grid">
        {CHARTS.map(({ caption, key, format }) => (
          <Bars
            key={key}
            caption={caption}
            bars={ROWS.map((row) => ({
              label: row.harness,
              detail: `${row.model} · ${row.effort}`,
              value: row[key],
              text: format(row[key]),
              strong: row.harness === "bashmati",
            }))}
          />
        ))}
      </div>
      <p className="demo-footnote">
        Lower is better in both. Cost is at list price. Codex and Claude Code re-send their own
        prompt and tools each turn, which is most of the cost difference.
      </p>
    </DemoFrame>
  );
}
