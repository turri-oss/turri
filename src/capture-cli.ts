/**
 * `turri capture [path] [--into <folder>] [--harness-model <m>] [--coding-model <m>]`: the chat's `/capture`, run
 * unattended - pi's print mode with turri built in (`turri -p "/capture ..."`), which asks nobody and waits for the
 * chat's agent, so turri ends as the capture does (the core's docs/capture.md). cli.ts starts it; this reads its words.
 */

export const CAPTURE_USAGE = [
  "usage: turri capture [path] [--into <folder>] [--harness-model <m>] [--coding-model <m>]",
  "",
  "Capture the codebase at path (the current folder by default) into ***plain, in <path>/plain: the chat's /capture,",
  "run unattended - nobody is asked, and turri ends as the capture does. The chat's agent captures it from a map of",
  "the code, with writers for its parts when it is large; its working files and report are in plain/.turri/capture/.",
  "Run it again to go on with a capture that was stopped.",
  "",
  "  --into <folder>      where the ***plain goes, instead of <path>/plain",
  "  --harness-model <m>  the model the chat's agent and its writers write on, and the captured project's harness model",
  "  --coding-model <m>   the captured project's coding model, the one its code is regenerated on",
].join("\n");

/** The options that take a model, passed on to the chat as they are given. */
const MODEL_OPTIONS = ["--harness-model", "--coding-model"];

/**
 * `turri capture`'s words as the chat's: `-p "/capture [path] [--into <folder>]"` and the model options - or what is wrong
 * with them. The chat's /capture splits its words on spaces, so a path holding one cannot be given.
 */
export function captureArgs(args: string[]): { args: string[] } | { problem: string } {
  let path: string | undefined;
  let into: string | undefined;
  const models: string[] = [];
  for (let at = 0; at < args.length; at += 1) {
    const arg = args[at]!;
    const eq = arg.startsWith("--") ? arg.indexOf("=") : -1;
    const name = eq === -1 ? arg : arg.slice(0, eq);
    if (name === "--into" || MODEL_OPTIONS.includes(name)) {
      const value = eq === -1 ? args[at + 1] : arg.slice(eq + 1);
      if (eq === -1) at += 1;
      if (value === undefined || value === "") return { problem: `${name} takes a value.` };
      if (name === "--into") into = value;
      else models.push(name, value);
    } else if (arg.startsWith("-")) {
      return { problem: `unknown option: ${arg}` };
    } else if (path === undefined) {
      path = arg;
    } else {
      return { problem: `capture takes one path, and was given ${path} and ${arg}.` };
    }
  }
  for (const [what, value] of [["the path", path], ["--into", into]] as const) {
    if (value !== undefined && /\s/.test(value)) return { problem: `${what} ${value} holds a space, which /capture cannot take: name it from a folder whose path has none.` };
  }
  const command = ["/capture", ...(path !== undefined ? [path] : []), ...(into !== undefined ? ["--into", into] : [])].join(" ");
  return { args: ["-p", command, ...models] };
}
