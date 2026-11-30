import type { ExtensionUIContext } from "@earendil-works/pi-coding-agent";
import type { ModelOutOfReach, Turri, TurriEvent } from "@turri-dev/core";
import { describe, expect, it } from "vitest";
import { createTerminal } from "../src/terminal-view.ts";

/**
 * The line above a chat's input while it cannot be on harness-model. When a chat is out of reach is the core's to say,
 * and tested there; here, what the terminal draws from its `outOfReach` event.
 */

const WIDGET = "turri-out-of-reach";

type Widget = (tui: unknown, theme: { fg: (color: string, text: string) => string }) => { render(width: number): string[] };

/** The terminal on a session as far as the line reads it: its events, sent by the test, and one chat on pi's screen. */
function terminalOn(chat: string) {
  let hear: (event: TurriEvent) => void = () => {};
  const turri = {
    on: (listener: (event: TurriEvent) => void) => {
      hear = listener;
      return () => {};
    },
    chats: { focused: () => chat, get: () => undefined, list: () => [] },
  } as unknown as Turri;
  const widgets = new Map<string, Widget>();
  const screen = {
    setWidget: (key: string, content: Widget | undefined) => (content === undefined ? widgets.delete(key) : widgets.set(key, content)),
    setStatus: () => {},
    notify: () => {},
  } as unknown as ExtensionUIContext;
  const terminal = createTerminal();
  terminal.attach(turri);
  terminal.setScreen(screen);
  terminal.uiOf(chat).show(screen);
  return {
    outOfReach: (outOfReach: ModelOutOfReach | null) => hear({ type: "outOfReach", chat, outOfReach } as TurriEvent),
    /** The line as it is drawn, none when it is not there. */
    line: () => widgets.get(WIDGET)?.(undefined, { fg: (_color, text) => text }).render(400).join("\n"),
  };
}

describe("the line above the input while a chat sends nothing to a model", () => {
  it("names the config's problem, and how to put it right, when config.turri.yaml does not parse", () => {
    const chat = terminalOn("1");
    chat.outOfReach({ why: "config-invalid", problem: "config.turri.yaml, line 3: conformance-tests is set twice" });
    expect(chat.line()).toBe(
      "config.turri.yaml, line 3: conformance-tests is set twice, so harness-model cannot be read and this chat sends nothing to a model - put the file right, or name harness-model in it once",
    );
  });

  it("names the provider to sign in to when harness-model's is not signed in", () => {
    const chat = terminalOn("1");
    chat.outOfReach({ why: "signed-out", model: "amazon-bedrock/eu.anthropic.claude-opus-5-5", provider: "amazon-bedrock" });
    expect(chat.line()).toBe(
      "amazon-bedrock is not signed in, so harness-model amazon-bedrock/eu.anthropic.claude-opus-5-5 cannot answer and this chat sends nothing to a model - /login, or another harness-model with /settings",
    );
  });

  it("names harness-model when there is no such model here", () => {
    const chat = terminalOn("1");
    chat.outOfReach({ why: "unknown", model: "acme/nonesuch", provider: "acme" });
    expect(chat.line()).toBe("harness-model acme/nonesuch is not a model here, so this chat sends nothing to a model - check harness-model with /settings, or the provider's extension");
  });

  it("takes the line away once the chat can reach harness-model again", () => {
    const chat = terminalOn("1");
    chat.outOfReach({ why: "config-invalid", problem: "config.turri.yaml, line 3: conformance-tests is set twice" });
    chat.outOfReach(null);
    expect(chat.line()).toBeUndefined();
  });
});
