import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ExtensionUIContext } from "@earendil-works/pi-coding-agent";
import type { Turri, TurriEvent } from "@turri-dev/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { canReopen, CAPTURE_OPEN_QUESTION, capturedEnv, PIECE_OPEN_QUESTION, REOPEN_FILE_ENV, reopenIn, sameFolder, takeCaptured, takeReopening } from "../src/reopen.ts";
import { openTerminal } from "./terminal-session.ts";

let dir = "";
let before: string | undefined;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "turri-reopen-"));
  before = process.env[REOPEN_FILE_ENV];
  delete process.env[REOPEN_FILE_ENV];
});
afterEach(() => {
  if (before === undefined) delete process.env[REOPEN_FILE_ENV];
  else process.env[REOPEN_FILE_ENV] = before;
  rmSync(dir, { recursive: true, force: true });
});

describe("a chat opened again in another folder", () => {
  it("is asked for through the file turri named, and taken by turri once - the folder, its arguments and what it is told", () => {
    const file = join(dir, "reopen.json");
    process.env[REOPEN_FILE_ENV] = file;
    expect(canReopen()).toBe(true);
    expect(reopenIn(join(dir, "plain"), { args: ["--model", "a/b", "--thinking", "medium"], env: { TOLD: "captured" } })).toBe(true);

    expect(takeReopening(file)).toEqual({ dir: join(dir, "plain"), args: ["--model", "a/b", "--thinking", "medium"], env: { TOLD: "captured" } });
    expect(existsSync(file)).toBe(false);
    expect(takeReopening(file)).toBeUndefined();
  });

  it("is never offered to a chat turri did not start, and nothing is written for it", () => {
    expect(canReopen()).toBe(false);
    expect(reopenIn(join(dir, "plain"))).toBe(false);
  });

  it("knows a folder however its path is written, links followed", () => {
    expect(sameFolder(join(dir, "plain", ".."), dir)).toBe(true);
    expect(sameFolder(join(dir, "plain"), dir)).toBe(false);
  });

  it("takes nothing from a file that does not say where", () => {
    const file = join(dir, "reopen.json");
    writeFileSync(file, JSON.stringify({ args: [] }));
    expect(takeReopening(file)).toBeUndefined();
    expect(existsSync(file)).toBe(false);
    writeFileSync(file, "not json");
    expect(takeReopening(file)).toBeUndefined();
  });

  it("after a capture, asks only whether to open turri there, and tells the summary once to the chat opened there", () => {
    expect(CAPTURE_OPEN_QUESTION).toBe("Open turri in the newly captured ***plain project?");
    expect(PIECE_OPEN_QUESTION).toBe("Open turri in the ***plain project captured so far? The capture goes on from there.");

    const env: NodeJS.ProcessEnv = { ...capturedEnv("One module, app.plain: print-arguments.") };
    expect(takeCaptured(env)).toEqual({ summary: "One module, app.plain: print-arguments." });
    expect(takeCaptured(env)).toBeUndefined();
    expect(takeCaptured({ ...capturedEnv("x"), [Object.keys(capturedEnv("x"))[0]!]: "not json" })).toBeUndefined();
  });
});

describe("the terminal, as a capture in one of its chats is done", () => {
  it("asks to open turri in the captured project after a piece and after the whole codebase, but not from that project itself", async () => {
    const open = await openTerminal();
    try {
      const { turri, terminal } = open;
      const file = join(dir, "reopen.json");
      process.env[REOPEN_FILE_ENV] = file;
      let left = 0;
      terminal.leave = () => void (left += 1);
      const chat = await turri.chats.open();
      const asked: string[] = [];
      const select = async (title: string) => (asked.push(title), "Yes");
      terminal.uiOf(chat.id).show(new Proxy({ select }, { get: (screen, key) => Reflect.get(screen, key) ?? (() => undefined) }) as unknown as ExtensionUIContext);
      // The session's events, as the terminal hears them: captureDone is the core's to send once its agent ends a capture.
      let hear: (event: TurriEvent) => void = () => {};
      terminal.attach(Object.assign(Object.create(turri) as Turri, { on: (listener: (event: TurriEvent) => void) => ((hear = listener), () => {}) }));
      const done = (plainDir: string, what?: string): TurriEvent => ({
        type: "captureDone", chat: chat.id, root: open.dir, plainDir, summary: "Billing captured.", report: join(plainDir, ".turri", "capture", "report.md"), ...(what !== undefined ? { what } : {}),
      });

      // A piece captured from the project itself - turri opened there: nowhere else to open.
      hear(done(open.dir, "the authoring functionality"));
      await new Promise((settle) => setTimeout(settle, 10));
      expect(asked).toEqual([]);
      expect(existsSync(file)).toBe(false);

      const plainDir = join(open.dir, "plain");
      hear(done(plainDir, "the billing functionality"));
      await vi.waitFor(() => expect(left).toBe(1));
      expect(asked).toEqual([PIECE_OPEN_QUESTION]);
      expect(takeReopening(file)).toEqual({ dir: plainDir, args: [], env: capturedEnv("Billing captured.") });

      hear(done(plainDir));
      await vi.waitFor(() => expect(left).toBe(2));
      expect(asked).toEqual([PIECE_OPEN_QUESTION, CAPTURE_OPEN_QUESTION]);
      expect(takeReopening(file)?.dir).toBe(plainDir);
    } finally {
      await open.close();
    }
  });
});
