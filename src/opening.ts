import { resolve } from "node:path";
import { openProject } from "@turri-dev/core/project";

/**
 * Where the chat opens, from the folder `turri` is started in: the core's `openProject` - the folder's own project, its
 * `plain/`, the project whose codebase the folder is in, or one set up in a codebase's `plain/`, captured from it - and
 * building into it under `--in-place` - so the
 * person starts turri anywhere and never moves it by hand. pi-launch.ts asks before turri's session and pi's own start,
 * and moves there; the banner says where it went (banner.ts).
 */

/** Set by `turri` (cli.ts) when it has chosen the folder the chat opens in itself - `turri capture`: it opens there, as it is. */
export const OPENED_ENV = "TURRI_CLI_OPENED";

/**
 * Set by `turri --in-place` (cli.ts): a codebase's project builds into it - set up so, or made to - rather than
 * regenerating in plain_modules/ (the core's `OpenProjectOptions.buildInto`).
 */
export const IN_PLACE_ENV = "TURRI_IN_PLACE";

/** How the core opens the project, as this run asked: building into the codebase under `--in-place`. */
export function openOptions(env: NodeJS.ProcessEnv = process.env): { buildInto?: boolean } {
  return env[IN_PLACE_ENV] === "1" ? { buildInto: true } : {};
}

/** pi's arguments that only print something - no chat, so no project to open, nor one to set up. */
const PRINTS_ONLY = ["--help", "-h", "--version", "-v", "--list-models", "--export"];

/** What the banner says of where turri opened, when it is not where it was started, or a project was set up. */
let note: string | undefined;

/** Where turri opened, as the banner says it under turri's version: none when it opened where it was started. */
export function openedNote(): string | undefined {
  return note;
}

/**
 * Open the chat's folder: move to the project `openProject` finds - or sets up - for the folder this process was started
 * in, and say why, unless `turri` chose the folder already or pi's arguments print only. Returns what to tell the
 * person, for a run with no screen to show it on.
 */
export async function openChatFolder(args: string[], env: NodeJS.ProcessEnv = process.env): Promise<string | undefined> {
  if (env[OPENED_ENV] === "1" || args.some((arg) => PRINTS_ONLY.includes(arg))) return undefined;
  const opened = await openProject(process.cwd(), openOptions(env));
  if (resolve(opened.dir) !== resolve(process.cwd())) process.chdir(opened.dir);
  note = opened.note;
  return note;
}
