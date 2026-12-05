import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const TURRI = resolve("bin/turri.mjs");

let dir: string;
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "turri-read-commands-"));
  writeFileSync(join(dir, "app.plain"), "***definitions***\n\n- :App: is a program.\n\n***implementation reqs***\n\n- :App: is written in Python.\n\n***functional specs***\n\n# say-hello\n\n:App: says hello.\n");
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

const turri = (...args: string[]) => spawnSync(process.execPath, [TURRI, ...args], { cwd: dir, encoding: "utf8", timeout: 60_000 });

describe("turri drift, parse and lineage", () => {
  it.each([
    ["drift", "app.plain", "--no-such-option"],
    ["drift", "app.plain", "--start-over"],
    ["parse", "app.plain", "--from-scratch"],
    ["lineage", "app", "--no-such-option"],
  ])("refuses an option %s does not take, rather than ignore it: turri %s %s %s", (command, target, option) => {
    const run = turri(command, target, option);
    expect(run.status).toBe(1);
    expect(run.stderr).toContain(`No such option: ${option}.`);
    expect(run.stderr).toContain(`usage: turri ${command}`);
  });

  it("refuses words past what each takes", () => {
    expect(turri("drift", "app.plain", "other.plain").stderr).toContain("One file at most - not app.plain other.plain.");
    expect(turri("parse", "app.plain", "other.plain").stderr).toContain("One file or directory at most - not app.plain other.plain.");
    expect(turri("lineage", "app", "HEAD", "more").stderr).toContain("A module and a commit at most - not app HEAD more.");
  });

  it("refuses --template-dir with no directory after it", () => {
    const run = turri("parse", "app.plain", "--template-dir", "--json");
    expect(run.status).toBe(1);
    expect(run.stderr).toContain("--template-dir needs a directory, not the option --json.");
  });

  it("still runs with the options each takes", () => {
    const parsed = turri("parse", "app.plain", "--json");
    expect(parsed.status).toBe(0);
    expect(JSON.parse(parsed.stdout)).toHaveLength(1);
    expect(turri("drift", "--help").status).toBe(0);
    expect(turri("lineage", "-h").status).toBe(0);
  });
});
