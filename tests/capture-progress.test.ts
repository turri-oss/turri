import { visibleWidth } from "@earendil-works/pi-tui";
import type { CaptureProgress } from "@turri-dev/core";
import { describe, expect, it } from "vitest";
import { captureProgressLines, duration, progressBar, progressCallLine, progressLogger } from "../src/capture-progress.ts";

const MINUTE = 60_000;

const capture = (over: Partial<CaptureProgress> = {}): CaptureProgress => ({
  root: "/code/app",
  plainDir: "/code/app/plain",
  phases: [
    { title: "Plan the modules", share: 1 },
    { title: "Write the modules", share: 6 },
    { title: "Check the scenarios", share: 2 },
  ],
  current: 1,
  done: 3,
  total: 12,
  doing: "module 4, orders",
  fraction: 0.28,
  working: true,
  started: 0,
  ...over,
});

const at = (now = 12 * MINUTE + 30_000, width = 140) => ({ frame: "⠋", now, width });

describe("a capture's progress, above the input", () => {
  it("draws its plan's phases as a skill's, and under them the bar, what it is on, the count and how long it has run - a blank line after each", () => {
    const lines = captureProgressLines(capture(), at());
    expect(lines).toHaveLength(4);
    expect([lines[1], lines[3]]).toEqual(["", ""]);
    const [phases, , bar] = lines;
    expect(phases).toMatch(/^capture app {3,}✓ Plan the modules ━+ ⠋ Write the modules ─+ ○ Check the scenarios {3,}phase 2 of 3$/);
    expect(bar).toBe(`  ${progressBar(0.28)}  28%  module 4, orders · 3 of 12 · 12m 30s`);
    expect(visibleWidth(phases!)).toBe(140);
  });

  it("fills the bar to an eighth of a cell", () => {
    expect(progressBar(0, undefined, 8)).toBe("░".repeat(8));
    expect(progressBar(0.5, undefined, 8)).toBe(`${"█".repeat(4)}${"░".repeat(4)}`);
    expect(progressBar(0.5 + 3 / 64, undefined, 8)).toBe(`${"█".repeat(4)}▍${"░".repeat(3)}`);
    expect(progressBar(1.2, undefined, 8)).toBe("█".repeat(8));
    for (const fraction of [0, 0.01, 0.33, 0.99, 1]) expect(visibleWidth(progressBar(fraction))).toBe(24);
  });

  it("stops its spinner while the agent's turn is over, and says it waits", () => {
    const [phases, , bar] = captureProgressLines(capture({ working: false }), at());
    expect(phases).toContain("‖ Write the modules");
    expect(phases).not.toContain("⠋");
    expect(bar).toContain("module 4, orders · 3 of 12 · waiting · 12m 30s");
  });

  it("is the spinner and the capture's name before the agent gives a plan, and every phase ticked once it is done", () => {
    const [none, , making] = captureProgressLines(capture({ phases: [], current: -1, fraction: 0, doing: undefined, done: undefined, total: undefined }), at(40_000));
    expect(none).toBe("⠋ capture app");
    expect(making).toBe(`  ${progressBar(0)}   0%  making its plan · 40s`);
    const [phases, , bar] = captureProgressLines(capture({ current: 3, fraction: 1, working: false, doing: undefined }), at());
    expect(phases).toMatch(/✓ Plan the modules ━+ ✓ Write the modules ━+ ✓ Check the scenarios {3,}done$/);
    expect(bar).toBe(`  ${progressBar(1)} 100%  done · 12m 30s`);
  });

  it("keeps each line within the width", () => {
    for (const width of [40, 60, 90]) for (const line of captureProgressLines(capture({ doing: "a long account of what it is on ".repeat(4) }), at(0, width))) expect(visibleWidth(line), `${width}`).toBeLessThanOrEqual(width);
  });

  it("tells the time as seconds, minutes, hours", () => {
    expect([duration(9_000), duration(2 * MINUTE + 10_000), duration(65 * MINUTE)]).toEqual(["9s", "2m 10s", "1h 05m"]);
  });
});

describe("a capture_progress call in the transcript", () => {
  it("is a line for a plan given or a phase started, and nothing for the rest - the bar shows it", () => {
    expect(progressCallLine({ plan: ["Plan the modules", "Write the modules"], started: { phase: 1, of: 2, title: "Plan the modules" } })).toBe(
      "capture plan: 1. Plan the modules  2. Write the modules\ncapture phase 1 of 2: Plan the modules",
    );
    expect(progressCallLine({ started: { phase: 2, of: 2, title: "Write the modules" } })).toBe("capture phase 2 of 2: Write the modules");
    expect(progressCallLine({})).toBeUndefined();
    expect(progressCallLine(undefined)).toBeUndefined();
  });
});

describe("a capture's progress, unattended", () => {
  it("is logged a line as it moves - the plan, a phase and what it is on - never the same twice, and nothing before a plan", () => {
    const lines: string[] = [];
    const log = progressLogger((line) => lines.push(line));
    log(capture({ phases: [], current: -1, fraction: 0 }));
    log(capture({ current: -1, fraction: 0, doing: undefined, done: undefined, total: undefined }));
    log(capture());
    log(capture());
    log(capture({ current: 3, fraction: 1 }));
    log(null);
    expect(lines).toEqual([
      "capture: a plan of 3 phases - Plan the modules, Write the modules, Check the scenarios",
      "capture: phase 2 of 3, Write the modules - 28% - module 4, orders (3 of 12)",
      "capture: every phase done - 100%",
    ]);
  });
});
