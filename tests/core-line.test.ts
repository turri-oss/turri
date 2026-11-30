import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { coreLine, corePlace } from "../src/cli-root.ts";

let dir: string;
beforeEach(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), "turri-core-line-")));
  mkdirSync(join(dir, "core", "src", "api"), { recursive: true });
  mkdirSync(join(dir, "core", "dist", "api"), { recursive: true });
  writeFileSync(join(dir, "core", "package.json"), JSON.stringify({ name: "@turri-dev/core", version: "0.1.0" }));
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const released = { version: "0.2.0", commit: null, changed: null, pi: "1.6.0" };
const clone = { version: "0.1.0", commit: "37d1634abcdef", changed: false, pi: "1.6.0" };

describe("the core the banner names", () => {
  it("is found from the file Node resolves, with whether that file is a source", () => {
    expect(corePlace(() => pathToFileURL(join(dir, "core", "src", "api", "session.ts")).href)).toEqual({ root: join(dir, "core"), sources: true });
    expect(corePlace(() => pathToFileURL(join(dir, "core", "dist", "api", "session.js")).href)).toEqual({ root: join(dir, "core"), sources: false });
  });

  it("is not named when it cannot be resolved", () => {
    expect(
      corePlace(() => {
        throw new Error("not found");
      }),
    ).toBeUndefined();
  });

  it("is its version alone when npm installed it", () => {
    expect(coreLine(released, { root: join(dir, "node_modules", "@turri-dev", "core"), sources: false })).toEqual({ text: "core 0.2.0", warn: false });
  });

  it("says where a linked checkout is and that its sources run", () => {
    expect(coreLine({ ...clone, changed: true }, { root: join(dir, "core"), sources: true })).toEqual({
      text: `core 0.1.0, from a clone, 37d1634 with changes - ${join(dir, "core")}, from its sources`,
      warn: false,
    });
  });

  it("warns when a linked checkout runs its dist/ build rather than its sources", () => {
    const line = coreLine(clone, { root: join(dir, "core"), sources: false });
    expect(line.warn).toBe(true);
    expect(line.text).toContain("from its dist/ build, not its sources");
  });
});
