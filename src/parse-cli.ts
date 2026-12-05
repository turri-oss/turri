import { formatCheckResults } from "@turri-dev/core/plain";
import { checkModules } from "@turri-dev/core/project";
import { c } from "./module-report.ts";

const USAGE = `usage: turri parse <file.plain | directory> [options]

Parses ***plain - its syntax and structure, never its code or tests: each module with its test plain files,
its imports and required modules, every error reported without regenerating anything - and every test plain file
outside its module's folder. A functional spec with no test plain file is not tested. A module whose
functional specs have scenarios but which has no test reqs, or no conformance testing script,
is a warning: its conformance tests are not written until it has them. A test plain file or
test folder is refused: name its module.

  --template-dir <dir>   extra template directory (repeatable)
  --json                 machine-readable output

  PLAIN_TEMPLATE_DIRS    template directories, separated as PATH is (: or ; on Windows)`;


const argv = process.argv.slice(2);
const templateDirs: string[] = [];
const positional: string[] = [];
let json = false;

for (let i = 0; i < argv.length; i += 1) {
  const arg = argv[i]!;
  if (arg === "--template-dir") {
    const dir = argv[++i];
    if (dir === undefined || dir.startsWith("--")) {
      console.error(`${USAGE}\n\n--template-dir needs a directory${dir !== undefined ? `, not the option ${dir}` : ""}.`);
      process.exit(1);
    }
    templateDirs.push(dir);
  } else if (arg === "--json") json = true;
  else if (arg === "-h" || arg === "--help") {
    console.log(USAGE);
    process.exit(0);
  } else if (arg.startsWith("-")) {
    // An option it does not take is refused: a mistyped one is said, never ignored.
    console.error(`${USAGE}\n\nNo such option: ${arg}.`);
    process.exit(1);
  } else positional.push(arg);
}
if (positional.length > 1) {
  console.error(`${USAGE}\n\nOne file or directory at most - not ${positional.join(" ")}.`);
  process.exit(1);
}

const target = positional[0] ?? ".";
// The language's check, then what the project says of each module: its config files, the steps of adding tests it
// skipped and its base folder.
const results = checkModules(target, templateDirs);

if (results.length === 0) {
  console.error(`No .plain files found in ${target}.`);
  process.exit(1);
}

if (json) {
  console.log(JSON.stringify(results, null, 2));
} else {
  const output = formatCheckResults(results)
    .split("\n")
    .map((line) =>
      line.startsWith("PASS") ? c.success(line) : line.startsWith("FAIL") ? c.error(line) : line.startsWith("WARN") ? c.warning(line) : c.dim(line),
    )
    .join("\n");
  console.log(output);

  const failed = results.filter((r) => !r.ok).length;
  const warned = results.reduce((count, r) => count + (r.warnings?.length ?? 0), 0);
  const warnings = warned > 0 ? c.warning(` - ${warned} warning${warned === 1 ? "" : "s"}`) : "";
  console.log(
    `\n${failed === 0 ? c.success(c.bold("all specs valid")) + warnings : c.error(c.bold(`${failed} of ${results.length} failed`))}`,
  );
}

process.exit(results.every((r) => r.ok) ? 0 : 1);
