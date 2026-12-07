import { useEffect, useRef, useState, type ReactNode } from "react";
import { Packet } from "../agent-workflow/InvoiceFlow";
import { DemoFrame, KindIcon } from "../agent-workflow/shared";
import { SketchBox, SketchEdge, seedFor } from "../agent-workflow/sketch";

const CODE = [
  "messages.push(user(prompt))",
  "for (;;) {",
  "  const turn = await model(messages)",
  "  messages.push(turn.message)",
  "  if (turn.calls.length === 0) break",
  "  messages.push(await bash(turn.calls))",
  "}",
];

const PROMPT = "fix the failing test";
const ANSWER = "Fixed. sum() was adding an extra 1.";
const TURNS = [
  { command: "npm test", output: "FAIL sum.test.ts: expected 4, got 5" },
  { command: "cat sum.ts", output: "export const sum = (a, b) => a + b + 1" },
  { command: "sed -i 's/ + 1//' sum.ts; npm test", output: "PASS sum.test.ts" },
];

type Role = "user" | "assistant" | "tool";
const MESSAGES: { role: Role; text: string }[] = [
  { role: "user", text: PROMPT },
  ...TURNS.flatMap(({ command, output }) => [
    { role: "assistant" as const, text: `$ ${command}` },
    { role: "tool" as const, text: output },
  ]),
  { role: "assistant", text: ANSWER },
];

type NodeId = "prompt" | "model" | "bash" | "answer";
type EdgeId = "in" | "call" | "result" | "out";

interface Frame {
  /** Index into CODE of the line that is running. */
  line: number;
  /** The box the work is in. */
  at: NodeId;
  /** The arrow a message travels along to get there. */
  edge?: EdgeId;
  /** How many of MESSAGES exist after this frame. */
  shown: number;
  turn: number;
  note: string;
}

const FRAMES: Frame[] = [
  {
    line: 0,
    at: "model",
    edge: "in",
    shown: 1,
    turn: 0,
    note: "The prompt becomes the first message.",
  },
  ...TURNS.flatMap(({ command }, i): Frame[] => {
    const shown = 1 + i * 2;
    const turn = i + 1;
    return [
      { line: 2, at: "model", shown, turn, note: "The model reads every message so far." },
      {
        line: 3,
        at: "bash",
        edge: "call",
        shown: shown + 1,
        turn,
        note: `It asks for a command: ${command}`,
      },
      {
        line: 5,
        at: "model",
        edge: "result",
        shown: shown + 2,
        turn,
        note: "bash runs it and the output goes back as a message.",
      },
    ];
  }),
  {
    line: 2,
    at: "model",
    shown: MESSAGES.length - 1,
    turn: TURNS.length + 1,
    note: "The model reads every message so far.",
  },
  {
    line: 3,
    at: "model",
    shown: MESSAGES.length,
    turn: TURNS.length + 1,
    note: "This time it answers with text and asks for nothing.",
  },
  {
    line: 4,
    at: "answer",
    edge: "out",
    shown: MESSAGES.length,
    turn: TURNS.length + 1,
    note: "No tool calls, so the loop ends.",
  },
];

const W = 96;
const H = 44;
const NODES: { id: NodeId; label: string; kind: "io" | "model" | "code"; x: number; y: number }[] =
  [
    { id: "prompt", label: "prompt", kind: "io", x: 2, y: 40 },
    { id: "answer", label: "answer", kind: "io", x: 2, y: 140 },
    { id: "model", label: "model", kind: "model", x: 150, y: 90 },
    { id: "bash", label: "bash", kind: "code", x: 356, y: 90 },
  ];

// The two arcs meet at both boxes, so together they read as one ring.
const EDGES: { id: EdgeId; d: string; label?: { text: string; y: number } }[] = [
  { id: "in", d: "M 98 62 C 126 62, 122 104, 146 104" },
  { id: "out", d: "M 150 122 C 124 122, 128 162, 102 162" },
  { id: "call", d: "M 198 90 C 198 14, 404 14, 404 86", label: { text: "command", y: 24 } },
  { id: "result", d: "M 404 134 C 404 210, 198 210, 198 138", label: { text: "output", y: 210 } },
];

const STEP_MS = 1000;

const TOKEN = /(\b(?:const|for|if|break|await)\b)|(\b\w+(?=\())|(\b\d+\b)|([(){}.;=]+)/g;

/** Prism-style token spans for the few lines above, so the site's code colours apply. */
function highlight(line: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const match of line.matchAll(TOKEN)) {
    const [text, keyword, fn, num] = match;
    const at = match.index;
    if (at > last) out.push(line.slice(last, at));
    out.push(
      <span
        key={at}
        className={`token ${keyword ? "keyword" : fn ? "function" : num ? "number" : "punctuation"}`}
      >
        {text}
      </span>,
    );
    last = at + text.length;
  }
  if (last < line.length) out.push(line.slice(last));
  return out;
}

export default function LoopDemo() {
  // `moved` is false after a jump (Restart), so no dot flies on a frame the
  // reader did not step into.
  const [{ index, moved }, setRun] = useState({ index: 0, moved: false });
  const [playing, setPlaying] = useState(false);
  const figure = useRef<HTMLDivElement>(null);
  const last = FRAMES.length - 1;
  const frame = FRAMES[index];
  const isPlaying = playing && index < last;
  const edge = EDGES.find((candidate) => candidate.id === frame.edge);

  useEffect(() => {
    if (!playing || index >= last) return;
    const timer = window.setTimeout(() => setRun({ index: index + 1, moved: true }), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [playing, index, last]);

  // Play once when the reader scrolls to it, unless they asked for less motion.
  useEffect(() => {
    const el = figure.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setPlaying(true);
        observer.disconnect();
      },
      { threshold: 0.6 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const visited = new Set<NodeId>(["prompt", ...FRAMES.slice(0, index).map((past) => past.at)]);
  const stateOf = (id: NodeId) => (id === frame.at ? "active" : visited.has(id) ? "done" : "idle");

  return (
    <DemoFrame
      title="Bashmati loop"
      intro="Prompt -> The model and bash pass messages back and forth until the model has nothing left to run."
    >
      <div ref={figure}>
        <svg className="demo-flow demo-loop" viewBox="0 4 460 214" aria-hidden="true">
          {EDGES.map(({ id, d, label }) => (
            <g key={id}>
              <SketchEdge
                d={d}
                seed={seedFor(`loop${id}`)}
                data-taken={id === frame.edge ? "" : undefined}
              />
              {label ? (
                <text x={301} y={label.y} textAnchor="middle" className="demo-flow-edge-label">
                  {label.text}
                </text>
              ) : null}
            </g>
          ))}
          {NODES.map((node) => (
            <g
              key={node.id}
              className="demo-flow-node"
              data-kind={node.kind}
              data-state={stateOf(node.id)}
            >
              <SketchBox
                x={node.x}
                y={node.y}
                w={W}
                h={H}
                r={6}
                seed={seedFor(`loop${node.id}`)}
                hachure={node.kind !== "io"}
              />
              {node.kind === "io" ? null : (
                <KindIcon kind={node.kind} x={node.x + W / 2 - 7} y={node.y + 6} size={14} />
              )}
              <text
                x={node.x + W / 2}
                y={node.kind === "io" ? node.y + H / 2 : node.y + 30}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {node.label}
              </text>
            </g>
          ))}
          {/* Keyed so the number pops each time the loop comes round. */}
          <text
            key={frame.turn}
            x={301}
            y={112}
            textAnchor="middle"
            dominantBaseline="central"
            className="demo-loop-turn"
          >
            {frame.turn === 0 ? "start" : index === last ? "done" : `turn ${frame.turn}`}
          </text>
          {edge && moved ? <Packet d={edge.d} id={index} /> : null}
        </svg>
      </div>

      <p className="demo-loop-note" aria-live="polite">
        {frame.note}
      </p>

      <div className="demo-loop-panes">
        <div className="demo-json">
          <span className="demo-json-label">the loop</span>
          <pre className="demo-loop-code">
            <code>
              {CODE.map((line, i) => (
                <span
                  // The lines never reorder.
                  // oxlint-disable-next-line no-array-index-key
                  key={i}
                  className="demo-loop-line"
                  data-active={i === frame.line ? "" : undefined}
                >
                  {highlight(line)}
                  {"\n"}
                </span>
              ))}
            </code>
          </pre>
        </div>
        <div className="demo-json">
          <span className="demo-json-label">
            messages ({frame.shown} of {MESSAGES.length})
          </span>
          <ol className="demo-loop-messages">
            {MESSAGES.map((message, i) => (
              <li
                // The messages never reorder.
                // oxlint-disable-next-line no-array-index-key
                key={i}
                className="demo-loop-message"
                data-role={message.role}
                data-shown={i < frame.shown ? "" : undefined}
                aria-hidden={i >= frame.shown}
              >
                <span className="demo-loop-role">{message.role}</span>
                <span className="demo-loop-text">{message.text}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      <div className="demo-controls">
        <button
          type="button"
          className="ui-btn ui-btn-primary"
          aria-pressed={isPlaying}
          onClick={() => {
            if (isPlaying) return setPlaying(false);
            if (index === last) setRun({ index: 0, moved: false });
            setPlaying(true);
          }}
        >
          {isPlaying ? "Pause" : index === last ? "Replay" : "Play"}
        </button>
        <button
          type="button"
          className="ui-btn"
          disabled={index === last}
          onClick={() => {
            setPlaying(false);
            setRun({ index: index + 1, moved: true });
          }}
        >
          Step
        </button>
        <button
          type="button"
          className="ui-btn"
          disabled={index === 0}
          onClick={() => {
            setPlaying(false);
            setRun({ index: 0, moved: false });
          }}
        >
          Restart
        </button>
        <span className="demo-progress">
          {index + 1} / {FRAMES.length}
        </span>
      </div>
    </DemoFrame>
  );
}
