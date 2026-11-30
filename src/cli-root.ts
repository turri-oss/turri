import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ClientInfo } from "@turri-dev/core";

/**
 * This turri: the package the person runs - its version and clone, its themes and art, a global pi extension file that
 * names it. The core is told who runs it (`client`) as the session opens; everything else here is the CLI's own.
 *
 * Kept free of pi - every core entry but /plain loads it - so the CLI can ask it before pi loads.
 */

/** The CLI's package: its themes, art and docs are read from here. */
export const CLI_ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

/** pi's own folder, where an older turri wrote its global extension and themes. */
export const AGENT_DIR = join(homedir(), ".pi", "agent");

/** turri's version, and the commit when it runs from a clone. */
export function turriIdentity(): { version: string | null; git_commit: string | null; git_dirty: boolean | null } {
  let version: string | null = null;
  try {
    version = (JSON.parse(readFileSync(join(CLI_ROOT, "package.json"), "utf8")) as { version?: string }).version ?? null;
  } catch {
    /* no package.json: left out */
  }
  if (!existsSync(join(CLI_ROOT, ".git"))) return { version, git_commit: null, git_dirty: null };
  const commit = spawnSync("git", ["-C", CLI_ROOT, "rev-parse", "HEAD"], { encoding: "utf8" });
  const status = spawnSync("git", ["-C", CLI_ROOT, "status", "--porcelain", "--untracked-files=no"], { encoding: "utf8" });
  return {
    version,
    git_commit: commit.status === 0 ? commit.stdout.trim() : null,
    git_dirty: status.status === 0 ? status.stdout.trim() !== "" : null,
  };
}

/**
 * Who runs turri, and how this time, as the core is told it: the banner shows it, the ledger and run reports record it.
 * `mode` is the CLI's own word - `chat` for the terminal, pi's `print`, `json` or `rpc`, and a command's name for a command
 * (`regenerate`, `conform`, `launch`, `cultivate`) - which turri-app reads too: `chat` is the terminal, `regenerate` a
 * headless run.
 */
export function clientInfo(mode: string, identity: ReturnType<typeof turriIdentity> = turriIdentity()): ClientInfo {
  return {
    name: "turri",
    mode,
    version: identity.version ?? "0.0.0",
    ...(identity.git_commit !== null ? { commit: identity.git_commit } : {}),
    ...(identity.git_dirty !== null ? { changed: identity.git_dirty } : {}),
  };
}

/**
 * What `turri --version` prints: turri's version - from a clone, its commit too, as the banner says it - and the core's
 * and pi's beside it. pi's own `--version` says only pi's, which read as turri's.
 */
export function versionLine(core: CoreVersion, identity: ReturnType<typeof turriIdentity> = turriIdentity()): string {
  const under = [
    ...(core.version !== null ? [`core ${core.version}${fromClone(core.commit, core.changed)}`] : []),
    ...(core.pi !== null ? [`pi ${core.pi}`] : []),
  ];
  return `turri ${identity.version ?? "0.0.0"}${fromClone(identity.git_commit, identity.git_dirty)}${under.length > 0 ? ` (${under.join("; ")})` : ""}`;
}

/** A clone's commit, as the version line and the banner say it: nothing when it is no clone. */
const fromClone = (commit: string | null, changed: boolean | null) => (commit !== null ? `, from a clone, ${commit.slice(0, 7)}${changed === true ? " with changes" : ""}` : "");

/** Where the core this turri runs is: its package's folder, and whether Node runs its TypeScript sources or its dist/. */
export interface CorePlace {
  root: string;
  sources: boolean;
}

/**
 * The core this process imports - inside this turri's node_modules as npm installs it, or a checkout `npm run link:core`
 * linked - and whether Node took its sources, as it does only under `--conditions=turri-source`. Nothing when it cannot be
 * resolved.
 */
export function corePlace(resolve: () => string = () => import.meta.resolve("@turri-dev/core")): CorePlace | undefined {
  let file: string;
  try {
    file = fileURLToPath(resolve());
  } catch {
    return undefined;
  }
  for (let dir = dirname(file); ; ) {
    try {
      if ((JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as { name?: unknown }).name === "@turri-dev/core") return { root: dir, sources: extname(file) === ".ts" };
    } catch {
      /* not here: up */
    }
    const up = dirname(dir);
    if (up === dir) return undefined;
    dir = up;
  }
}

/**
 * The banner's line on the core: its version - and, from a clone, its commit, where the clone is and whether its sources
 * run. `warn` when a clone runs from its dist/, which is as old as its last build.
 */
export function coreLine(core: CoreVersion, place: CorePlace | undefined): { text: string; warn: boolean } {
  const text = `core ${core.version ?? "?"}${fromClone(core.commit, core.changed)}`;
  if (place === undefined || (core.commit === null && !place.sources)) return { text, warn: false };
  if (place.sources) return { text: `${text} - ${place.root}, from its sources`, warn: false };
  return { text: `${text} - ${place.root}, from its dist/ build, not its sources (NODE_OPTIONS=--conditions=turri-source runs them)`, warn: true };
}

/** The core's version as `/system`'s coreVersion gives it - and the pi under it. */
export interface CoreVersion {
  version: string | null;
  commit: string | null;
  changed: boolean | null;
  pi: string | null;
}

/** The global pi extension file that loads turri into every `pi`, if there is one - an older `turri setup` wrote it. */
export function globalExtensionFile(): string | undefined {
  const dir = join(AGENT_DIR, "extensions");
  try {
    for (const entry of readdirSync(dir)) {
      try {
        if (readFileSync(join(dir, entry), "utf8").includes(CLI_ROOT)) return join(dir, entry);
      } catch {
        // Not a file we can read; not ours.
      }
    }
  } catch {
    // No extensions directory yet.
  }
  return undefined;
}

export function extensionInstalledGlobally(): boolean {
  return globalExtensionFile() !== undefined;
}

/** turri's themes, by file name. */
export function themeFiles(): string[] {
  try {
    return readdirSync(join(CLI_ROOT, ".pi", "themes")).filter((entry) => entry.endsWith(".json"));
  } catch {
    return [];
  }
}

/**
 * Are turri's themes already installed globally? Passing --theme as well would make pi load each of them twice and
 * report a collision on startup - the global copy wins and turri's is skipped, which is noise about a duplicate turri
 * made itself.
 */
export function themesInstalledGlobally(): boolean {
  const names = themeFiles();
  return names.length > 0 && names.every((name) => existsSync(join(AGENT_DIR, "themes", name)));
}
