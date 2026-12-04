import { describe, expect, it } from "vitest";
import { IN_PLACE_ENV, openOptions } from "../src/opening.ts";

describe("how turri opens a codebase's project", () => {
  it("builds into the codebase only under --in-place", () => {
    expect(openOptions({})).toEqual({});
    expect(openOptions({ [IN_PLACE_ENV]: "1" })).toEqual({ buildInto: true });
  });
});
