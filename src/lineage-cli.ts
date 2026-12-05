import { parseArgs } from "./cli-options.ts";
import { historyLog, historyShow } from "@turri-dev/core/project";

const USAGE = `usage: turri lineage <module> [commit]

A module's lineage: every generation of its code and tests, and what each was regenerated from, as git commits.
With a commit, that commit in full.`;

// An option it does not take is refused, as is a word past the commit: a mistyped one is said, never ignored.
const { positional } = parseArgs(process.argv.slice(2), [], USAGE);
const [module, commit] = positional;
if (module === undefined) {
  console.error(USAGE);
  process.exit(1);
}
if (positional.length > 2) {
  console.error(`${USAGE}\n\nA module and a commit at most - not ${positional.join(" ")}.`);
  process.exit(1);
}
console.log(commit !== undefined ? historyShow(module, commit) : historyLog(module));
