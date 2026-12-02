import { basename } from "node:path";
import { Text, truncateToWidth } from "@earendil-works/pi-tui";
import type { ExtensionAPI, ExtensionUIContext, ToolRenderers } from "@earendil-works/pi-coding-agent";
import type { CaptureProgress } from "@turri-dev/core";
import { spinner } from "./terminal-marks.ts";
import { skillProgressLine, type ProgressStyle } from "./skill-progress.ts";

/**
 * A capture's progress above the chat's input, as its agent says it with capture_progress (the core's `captureProgress`
 * events): its plan's phases on the first line, as a skill's are drawn - the ones done ticked, the one it is in turning
 * - and under it the bar across the whole capture, what it is on and how long it has run.
 *
 *   capture app    ✓ Plan the modules ━━━━ ⠋ Write the modules ──── ○ Check the scenarios      phase 2 of 3
 *
 *     ██████████▍░░░░░░░░░░░░░ 43%  module 4, orders · 3 of 12 · 12m 30s
 *
 * A blank line under the phases and one under the bar give it room, apart from pi's working line below it.
 * The spinner stops while the agent's turn is over - it is asking the person, or was stopped - and the line says it
 * waits. Before the agent gives a plan, the first line is the spinner and the capture's name alone.
 */

const PLAIN: ProgressStyle = { heading: (t) => t, done: (t) => t, now: (t) => t, muted: (t) => t };

/** The cells of the bar. */
const BAR_CELLS = 24;
/** A cell's eighths, as the bar fills it: a part done is drawn to an eighth of a cell. */
const EIGHTHS = ["", "▏", "▎", "▍", "▌", "▋", "▊", "▉"];
/** The current phase's mark while the agent's turn is over. */
const PAUSED = "‖";

/** `40s`, `2m 10s`, `1h 05m`. */
export function duration(ms: number): string {
  const seconds = Math.max(0, Math.floor(ms / 1000));
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ${String(seconds % 60).padStart(2, "0")}s`;
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, "0")}m`;
}

/** `fraction` of the bar, 0 to 1, filled to an eighth of a cell: what is done in its colour, the rest muted. */
export function progressBar(fraction: number, style: ProgressStyle = PLAIN, cells = BAR_CELLS): string {
  const eighths = Math.round(Math.min(1, Math.max(0, fraction)) * cells * 8);
  const full = Math.floor(eighths / 8);
  const part = EIGHTHS[eighths % 8]!;
  const rest = cells - full - (part === "" ? 0 : 1);
  return style.done("█".repeat(full) + part) + style.muted("░".repeat(rest));
}

/** The progress as lines across `width`, the spinner at `frame` and the clock at `now`: the phases, the bar, a blank line after each. */
export function captureProgressLines(progress: CaptureProgress, at: { frame: string; now: number; width: number }, style: ProgressStyle = PLAIN): string[] {
  const { phases, current } = progress;
  const titles = phases.map((phase) => phase.title);
  const head = skillProgressLine({ skill: `capture ${basename(progress.root)}`, phases: titles, current, attempt: 1, frame: progress.working ? at.frame : PAUSED }, at.width, style);
  const finished = current >= 0 && current >= phases.length;
  const on = finished ? "done" : (progress.doing ?? titles[current] ?? (phases.length === 0 ? "making its plan" : "about to start"));
  const counts = !finished && progress.done !== undefined && progress.total !== undefined ? ` · ${progress.done} of ${progress.total}` : "";
  const waiting = !progress.working && !finished ? " · waiting" : "";
  const percent = `${String(Math.floor(progress.fraction * 100)).padStart(3)}%`;
  const bar = `  ${progressBar(progress.fraction, style)} ${style.heading(percent)}  ${progress.working ? style.now(on) : on}${style.muted(`${counts}${waiting} · ${duration(at.now - progress.started)}`)}`;
  return [head, "", truncateToWidth(bar, at.width, "…"), ""];
}

const CAPTURE_WIDGET = "turri-capture";

/** A capture's progress above the chat's input; null takes it off. */
export function captureProgress(ui: ExtensionUIContext, progress: CaptureProgress | null): void {
  if (!progress) return ui.setWidget(CAPTURE_WIDGET, undefined);
  ui.setWidget(CAPTURE_WIDGET, (tui, theme) => {
    const redraw = setInterval(() => tui.requestRender(), 1000);
    redraw.unref?.();
    const style = {
      heading: (text: string) => theme.bold(theme.fg("accent", text)),
      done: (text: string) => theme.fg("success", text),
      now: (text: string) => theme.bold(theme.fg("accent", text)),
      muted: (text: string) => theme.fg("muted", text),
    };
    return {
      render: (width: number) => captureProgressLines(progress, { frame: spinner(Date.now()), now: Date.now(), width }, style),
      invalidate: () => {},
      dispose: () => clearInterval(redraw),
    };
  });
}

/** What capture_progress's result keeps for the transcript: the plan as it was given, and the phase it started. */
interface ProgressDetails {
  plan?: string[];
  started?: { phase: number; of: number; title: string };
}

/** A capture_progress call in the transcript, from its result: one line where it gave a plan or started a phase, else nothing - the bar shows it. */
export function progressCallLine(details: ProgressDetails | undefined): string | undefined {
  if (details === undefined) return undefined;
  const lines = [
    ...(details.plan !== undefined ? [`capture plan: ${details.plan.map((title, at) => `${at + 1}. ${title}`).join("  ")}`] : []),
    ...(details.started !== undefined ? [`capture phase ${details.started.phase} of ${details.started.of}: ${details.started.title}`] : []),
  ];
  return lines.length > 0 ? lines.join("\n") : undefined;
}

/** capture_progress drawn as its result's line, or not at all: the agent calls it as often as the work moves. */
export function registerCaptureProgressCalls(pi: ExtensionAPI): void {
  const nothing = { render: () => [], invalidate: () => {} };
  const renderers: ToolRenderers = {
    renderShell: "self",
    renderCall: () => nothing,
    renderResult: (result, _options, theme) => {
      const details = result.details as (ProgressDetails & { failed?: boolean }) | undefined;
      const line = details?.failed === true ? undefined : progressCallLine(details);
      return line === undefined ? nothing : new Text(theme.fg("muted", line), 1, 0);
    },
  };
  pi.registerToolRenderer((name, next) => (name === "capture_progress" ? renderers : next()));
}

/**
 * A capture's progress as lines for a log - `turri capture` writes them to stderr, unattended: one as the plan is given,
 * a phase starts, or what it is on changes, never the same twice.
 */
export function progressLogger(write: (line: string) => void): (progress: CaptureProgress | null) => void {
  let last = "";
  return (progress) => {
    if (progress === null) return;
    const { phases, current } = progress;
    const percent = `${Math.floor(progress.fraction * 100)}%`;
    const line =
      phases.length === 0
        ? undefined
        : current < 0
          ? `capture: a plan of ${phases.length} phases - ${phases.map((phase) => phase.title).join(", ")}`
          : current >= phases.length
            ? "capture: every phase done - 100%"
            : `capture: phase ${current + 1} of ${phases.length}, ${phases[current]!.title} - ${percent}${progress.doing !== undefined ? ` - ${progress.doing}` : ""}${progress.done !== undefined && progress.total !== undefined ? ` (${progress.done} of ${progress.total})` : ""}`;
    if (line === undefined || line === last) return;
    last = line;
    write(line);
  };
}
