import { parseArgs } from "./cli-options.ts";
import { readProjectConfig, CONFIG_FILE, describeDrift, readDrift } from "@turri-dev/core/project";

const USAGE = `usage: turri drift [file.plain]

How far the module's code has drifted from its spec, in each codebase where it lives: what is left to
regenerate, and the conformance tests left to write. Plans nothing, starts nothing, calls no model.`;

// An option it does not take is refused, as is a second file: a mistyped one is said, never ignored.
const { positional } = parseArgs(process.argv.slice(2), [], USAGE);
if (positional.length > 1) {
  console.error(`${USAGE}\n\nOne file at most - not ${positional.join(" ")}.`);
  process.exit(1);
}
const [given] = positional;
const named = given ?? readProjectConfig(process.cwd()).module;
if (named === undefined) {
  console.error(`${USAGE}\n\nNo file given, and ${CONFIG_FILE} names no module.`);
  process.exit(1);
}
try {
  console.log(describeDrift(readDrift(named)));
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
