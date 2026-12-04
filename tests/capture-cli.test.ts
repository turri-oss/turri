import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, sep } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { captureArgs } from "../src/capture-cli.ts";

let cwd = "";
beforeEach(() => {
  cwd = mkdtempSync(join(tmpdir(), "turri-capture-cli-"));
  mkdirSync(join(cwd, "my-app"));
});
afterEach(() => rmSync(cwd, { recursive: true, force: true }));

/** The /capture command `turri capture` hands the chat. */
const command = (args: string[]) => {
  const run = captureArgs(args, cwd);
  return "args" in run ? run.args[1] : run.problem;
};

describe("turri capture", () => {
  it("is the chat's /capture in print mode, the models passed on as the chat takes them", () => {
    expect(captureArgs([], cwd)).toMatchObject({ args: ["-p", "/capture"], codebase: cwd });
    expect(captureArgs(["../app", "--into", "out", "--harness-model", "p/big:high", "--coding-model=p/small"], cwd)).toMatchObject({
      args: ["-p", "/capture ../app --into out", "--harness-model", "p/big:high", "--coding-model", "p/small"],
      codebase: join(cwd, "..", "app"),
    });
    expect(captureArgs(["--into=out"], cwd)).toMatchObject({ args: ["-p", "/capture --into out"] });
  });

  it("says the words for a chat in the codebase's own project - no path, the guide from there - and none with --into", () => {
    const inProject = (args: string[]) => {
      const run = captureArgs(args, cwd);
      return "inProject" in run ? run.inProject?.(join(cwd, "my-app", "plain")) : undefined;
    };
    expect(inProject(["my-app", "--harness-model", "p/big"])).toEqual(["-p", "/capture", "--harness-model", "p/big"]);
    expect(inProject(["./my-app", "the", "billing", "functionality", "--guide", "g.md"])).toEqual(["-p", `/capture the billing functionality --guide ${join("..", "..", "g.md")}`]);
    // Words whose first reads as a path: the codebase said first, from the project.
    expect(inProject(["./my-app", "src/billing", "and", "invoices"])).toEqual(["-p", "/capture .. src/billing and invoices"]);
    expect(inProject(["my-app", "--into", "out"])).toBeUndefined();
    expect(captureArgs(["my-app"], cwd)).toMatchObject({ codebase: join(cwd, "my-app") });
  });

  it("passes a folder named bare written as a path, so the chat's /capture takes it for the codebase and not for words", () => {
    expect(command(["my-app"])).toBe(`/capture .${sep}my-app`);
    expect(command(["my-app", "--into", "out"])).toBe(`/capture .${sep}my-app --into out`);
    expect(command(["."])).toBe("/capture .");
    expect(command(["/work/app"])).toBe("/capture /work/app");
  });

  it("passes the words of what to capture and the guide, after the codebase when one is given", () => {
    expect(command([".", "the", "billing", "functionality", "--guide", "g.md"])).toBe("/capture . the billing functionality --guide g.md");
    expect(command(["the", "billing", "functionality"])).toBe("/capture the billing functionality");
    expect(command(["../app", "the billing functionality", "--guide=g.md", "--into", "out"])).toBe("/capture ../app the billing functionality --guide g.md --into out");
    expect(command(["--guide", "g.md"])).toBe("/capture --guide g.md");
  });

  it("takes a word that is not written as a path for what to capture, even one naming a folder, unless it is the only one", () => {
    expect(command(["billing"])).toBe("/capture billing");
    expect(command(["my-app", "the", "billing", "functionality"])).toBe("/capture my-app the billing functionality");
  });

  it("names this folder before words whose first the chat's /capture would read as a path", () => {
    expect(command([".. and what is above it"])).toBe("/capture . .. and what is above it");
  });

  it("says what is wrong with its words", () => {
    expect(command(["--parallel", "4"])).toBe("unknown option: --parallel");
    expect(command(["--into"])).toBe("--into takes a value.");
    expect(command(["--guide="])).toBe("--guide takes a value.");
    expect(command(["--guide", "a.md", "--guide", "b.md"])).toBe("--guide is given twice.");
    mkdirSync(join(cwd, "my app"));
    expect(command(["my app"])).toBe("the path my app holds a space, which /capture cannot take: name it from a folder whose path has none.");
    expect(command(["billing", "--guide", "my guide.md"])).toBe("--guide my guide.md holds a space, which /capture cannot take: name it from a folder whose path has none.");
  });
});
