import { describe, expect, it } from "vitest";
import { captureArgs } from "../src/capture-cli.ts";

describe("turri capture", () => {
  it("is the chat's /capture in print mode, the models passed on as the chat takes them", () => {
    expect(captureArgs([])).toEqual({ args: ["-p", "/capture"] });
    expect(captureArgs(["../app", "--into", "out", "--harness-model", "p/big:high", "--coding-model=p/small"])).toEqual({
      args: ["-p", "/capture ../app --into out", "--harness-model", "p/big:high", "--coding-model", "p/small"],
    });
    expect(captureArgs(["--into=out"])).toEqual({ args: ["-p", "/capture --into out"] });
  });

  it("says what is wrong with its words", () => {
    expect(captureArgs(["a", "b"])).toEqual({ problem: "capture takes one path, and was given a and b." });
    expect(captureArgs(["--parallel", "4"])).toEqual({ problem: "unknown option: --parallel" });
    expect(captureArgs(["--into"])).toEqual({ problem: "--into takes a value." });
    expect(captureArgs(["my app"])).toEqual({ problem: "the path my app holds a space, which /capture cannot take: name it from a folder whose path has none." });
  });
});
