import { statSync } from "node:fs";
import { relative, resolve, sep } from "node:path";

/**
 * `turri capture [path] [what to capture...] [--guide <file>] [--into <folder>] [--harness-model <m>] [--coding-model <m>]`:
 * the chat's `/capture`, run unattended - pi's print mode with turri built in (`turri -p "/capture ..."`), which asks
 * nobody and waits for the chat's agent, so turri ends as the capture does (the core's docs/capture.md). cli.ts starts
 * it; this reads its words.
 */

export const CAPTURE_USAGE = [
  "usage: turri capture [path] [what to capture...] [--guide <file>] [--into <folder>] [--in-place] [--harness-model <m>] [--coding-model <m>]",
  "",
  "Capture the codebase at path (the current folder by default) into ***plain, in its project in <path>/plain - set up",
  "there captured from the codebase (capture-from: ..) when it has none, as turri there would, its code regenerated in",
  "plain_modules/ - or, with --in-place, into the codebase itself (build-into: ..): the chat's /capture, run",
  "unattended - nobody is asked, and turri ends as the capture does. With words, the piece of the codebase they",
  "name - a functionality, in your words - built on the pieces captured before it; with none, the whole codebase, or",
  "the rest of it after pieces. The chat's agent captures it from a map of the code, with writers for its parts when it",
  "is large; its working files and report are in the project's .turri/capture/. Run it again to go on with a",
  "capture that was stopped.",
  "",
  "The first argument is the codebase when it is written as a path - ., .., ./app, ../app, /work/app - or when it is the",
  "only one and names a folder; everything else is what to capture. Given with words, the codebase is written as a path.",
  "",
  "  turri capture my-app",
  "  turri capture the billing functionality --guide billing.md",
  "  turri capture ../my-app the billing functionality",
  "",
  "  --guide <file>       guidance for the capture, or the piece: how you see the ***plain - the modules, the concepts,",
  "                       what to leave out, the order to go in",
  "  --into <folder>      where the ***plain goes, instead of <path>/plain",
  "  --in-place           the codebase's project builds into it (build-into: ..), its code regenerated there",
  "  --harness-model <m>  the model the chat's agent and its writers write on, and the captured project's harness model",
  "  --coding-model <m>   the captured project's coding model, the one its code is regenerated on",
].join("\n");

/** The options /capture itself takes, each named once. */
const CAPTURE_OPTIONS = ["--guide", "--into"];

/** The options that take a model, passed on to the chat as they are given. */
const MODEL_OPTIONS = ["--harness-model", "--coding-model"];

/**
 * A word the core's /capture reads as the codebase's folder: `.`, `..`, or one with a slash - or the OS's separator - in
 * it (`captureTarget` in the core's capture.ts).
 */
function writtenAsPath(word: string): boolean {
  return word === "." || word === ".." || word.includes("/") || word.includes(sep);
}

function isFolder(path: string): boolean {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

/**
 * `turri capture`'s words as the chat's: `-p "/capture [path] [what to capture] [--guide <file>] [--into <folder>]"` and
 * the model options - or what is wrong with them. The first argument is the codebase when it is written as a path, or is
 * the only one and names a folder in `cwd` - `turri capture my-app`, as it always was; everything else that is not an
 * option is what to capture. The core takes the first word of /capture as the codebase only when it is written as a
 * path, so a folder named bare is passed as `./my-app`. The chat's /capture splits its words on spaces, so a path, guide
 * or folder holding one cannot be given.
 */
export function captureArgs(args: string[], cwd: string = process.cwd()): CaptureRun | { problem: string } {
  const positional: string[] = [];
  const given: Record<string, string> = {};
  const models: string[] = [];
  for (let at = 0; at < args.length; at += 1) {
    const arg = args[at]!;
    const eq = arg.startsWith("--") ? arg.indexOf("=") : -1;
    const name = eq === -1 ? arg : arg.slice(0, eq);
    if (CAPTURE_OPTIONS.includes(name) || MODEL_OPTIONS.includes(name)) {
      const value = eq === -1 ? args[at + 1] : arg.slice(eq + 1);
      if (eq === -1) at += 1;
      if (value === undefined || value === "") return { problem: `${name} takes a value.` };
      if (MODEL_OPTIONS.includes(name)) models.push(name, value);
      else if (given[name] !== undefined) return { problem: `${name} is given twice.` };
      else given[name] = value;
    } else if (arg.startsWith("-")) {
      return { problem: `unknown option: ${arg}` };
    } else {
      positional.push(arg);
    }
  }
  const first = positional[0];
  const path = first !== undefined && (writtenAsPath(first) || (positional.length === 1 && isFolder(resolve(cwd, first)))) ? first : undefined;
  const what = (path !== undefined ? positional.slice(1) : positional).join(" ").trim();
  for (const [option, value] of [["the path", path], ["--guide", given["--guide"]], ["--into", given["--into"]]] as const) {
    if (value !== undefined && /\s/.test(value)) return { problem: `${option} ${value} holds a space, which /capture cannot take: name it from a folder whose path has none.` };
  }
  // The codebase as the core reads it: written as a path - and, before words whose first would read as one, this folder.
  const codebase = path !== undefined ? (writtenAsPath(path) ? path : `.${sep}${path}`) : what !== "" && writtenAsPath(what.split(/\s+/)[0]!) ? "." : undefined;
  const command = [
    "/capture",
    ...(codebase !== undefined ? [codebase] : []),
    ...(what !== "" ? [what] : []),
    ...CAPTURE_OPTIONS.flatMap((option) => (given[option] !== undefined ? [option, given[option]] : [])),
  ].join(" ");
  const folder = resolve(cwd, path ?? ".");
  return {
    args: ["-p", command, ...models],
    codebase: folder,
    ...(given["--into"] === undefined
      ? {
          inProject: (projectDir: string) => {
            // From the project: the codebase is the folder it builds into, said only before words whose first reads as a path.
            const guide = given["--guide"] !== undefined ? relative(projectDir, resolve(cwd, given["--guide"])) : undefined;
            if (guide !== undefined && /\s/.test(guide)) return undefined;
            const words = ["/capture", ...(what !== "" && writtenAsPath(what.split(/\s+/)[0]!) ? [".."] : []), ...(what !== "" ? [what] : []), ...(guide !== undefined ? ["--guide", guide] : [])];
            return ["-p", words.join(" "), ...models];
          },
        }
      : {}),
  };
}

/** `turri capture`, read: the chat's words from here, and the codebase captured. */
export interface CaptureRun {
  /** The chat's arguments, for a chat in the folder `turri capture` was run in. */
  args: string[];
  /** The codebase captured, resolved. */
  codebase: string;
  /**
   * The chat's arguments for a chat in the codebase's own project - none with --into, which names where the ***plain goes;
   * none from there when the guide's path from the project holds a space.
   */
  inProject?: (projectDir: string) => string[] | undefined;
}
