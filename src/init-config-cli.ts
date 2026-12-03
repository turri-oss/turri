import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { createInterface } from "node:readline/promises";
import { BEDROCK_DEFAULT, BEDROCK_IN_REGION, VENDORS, bedrockDefaultModels, bedrockMakers, bedrockModels, bedrockModelsIn, bedrockPlaceOf, hasBedrockPreset, makerLabel, piModelCatalogue, type BedrockMaker, type ModelCatalogue, type BedrockChoice, type Vendor, bedrockMakerOf, bedrockRegionOf, priced, vendorOf } from "@turri-dev/core/models";
import { globalModels, initConfig, type ModelPair } from "@turri-dev/core/project";
import { brand } from "./brand.ts";

const USAGE = [
  "usage: turri init-config [--vendor anthropic|openai|google|amazon-bedrock|other] [--maker <maker>] [--region <geography>]",
  "                         [--harness-model <spec> --coding-model <spec> [--judge-model <spec>]] [--force] [--global | folder]",
  "       turri init-config --existing-codebase [options] [codebase]",
  "",
  "Write a quick start config.turri.yaml in the folder, the current one by default: the model you talk to and the one that",
  "writes the code, from the vendor you use. Asked when --vendor is not given and this is a terminal; otherwise other -",
  "a mix of Anthropic and Google, the starting point for any provider pi supports. On amazon-bedrock, --maker and",
  "--region say whose models and where - any maker and geography pi's catalogue has there (anthropic, openai, xai, meta,",
  "...; global, us, eu, jp, au, apac, in, ca, us-gov, or in-region) - asked when not given, then which two, turri's own",
  "pair or the catalogue's offered first. --harness-model and --coding-model name the two instead, as provider/model-id",
  "without a thinking level - amazon-bedrock/global.xai.grok-4.7 - any pi's catalogue has; --judge-model the strong one",
  "the judging examples name, the harness model unless given. The vendor, maker and region are read from them.",
  "With none of these, and your global config naming both models, the project takes them from there: nothing is asked,",
  "and its file names no models of its own.",
  "A config.turri.yaml already there keeps everything but its two models; --force writes the whole of it again. A new",
  "one takes from a config.yaml beside it - another tool's, say - the keys turri reads too, its testing scripts say, and leaves",
  "config.yaml as it is.",
  "",
  "--global writes your global config instead, ~/.turri/config.turri.yaml: turri reads it under every project's",
  "config.turri.yaml, and a project's own file overrides any key of it.",
  "",
  "--existing-codebase sets turri up to work on a codebase you have - the folder named, the current one by default: the",
  "project goes in plain/ inside it, its config.turri.yaml saying build-into: .., so every module is built in the codebase",
  "itself, on the code there. Then it asks whether to start turri in plain/.",
].join("\n");

/** Ask until the answer is one `read` takes. */
async function askUntil<T>(rl: ReturnType<typeof createInterface>, prompt: string, read: (answer: string) => T | undefined, again: string): Promise<T> {
  for (;;) {
    const chosen = read(await rl.question(prompt));
    if (chosen !== undefined) return chosen;
    console.log(again);
  }
}

/** What the choice of vendor asked: the vendor, and for Amazon Bedrock whose, where and which two. */
interface Asked {
  /** Left out with the models named: read from them. */
  vendor?: Vendor;
  bedrock?: BedrockChoice;
  models?: ModelPair;
}

/**
 * Ask which vendor's models to use - a number or a name - and, for Amazon Bedrock, whose and where, from pi's catalogue,
 * then which two: the pair offered taken with Enter, or chosen from the maker's models there. What is given is not asked.
 */
async function askVendor(given: { vendor?: Vendor; maker?: BedrockMaker; region?: string }, catalogue: () => Promise<ModelCatalogue>): Promise<Asked> {
  const names = Object.keys(VENDORS) as Vendor[];
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  /** A question: a blank line before it, its choices numbered, each with what it is. */
  const ask = (question: string, choices: Array<[string, string]>) => {
    console.log(`\n${brand.bold(brand.accent(question))}`);
    const width = Math.max(...choices.map(([label]) => label.length)) + 3;
    choices.forEach(([label, what], index) => console.log(`  ${brand.accent(`${String(index + 1).padStart(String(choices.length).length)}`)}  ${label.padEnd(width)}${brand.muted(what)}`));
  };
  const choose = (count: number) => `\n${brand.muted(`Choose 1-${count}:`)} `;
  try {
    let vendor = given.vendor;
    if (vendor === undefined) {
      ask(
        "Which vendor's models do you use?",
        names.map((name) => {
          const { label, harness, coding } = VENDORS[name];
          const what =
            name === "amazon-bedrock"
              ? "Anthropic's, OpenAI's, xAI's, Meta's... models on AWS"
              : name === "claude-code"
                ? `your Claude Pro or Max, through Claude Code - ${harness.split("/")[1]} to talk to, ${coding.split("/")[1]} to code`
              : `${name === "other" ? "a mix - " : ""}${harness.split("/")[1]} to talk to, ${coding.split("/")[1]} to code`;
          return [label, what];
        }),
      );
      vendor = await askUntil(rl, choose(names.length), vendorOf, `Type a number from 1 to ${names.length}, or a vendor's name.`);
    }
    if (vendor !== "amazon-bedrock") return { vendor };
    const known = await catalogue();
    const makers = bedrockMakers(known);
    let maker = given.maker;
    if (maker === undefined) {
      ask(
        "Whose models, on Amazon Bedrock?",
        makers.map((offer) => {
          const own = offer.maker === "anthropic" || offer.maker === "openai" ? bedrockModels({ maker: offer.maker, region: "global" }) : undefined;
          return [offer.label, own !== undefined ? `${own.harness.split(".").slice(2).join(".")} to talk to, ${own.coding.split(".").slice(2).join(".")} to code` : offer.regions.join(", ")];
        }),
      );
      maker = await askUntil(rl, choose(makers.length), (answer) => bedrockMakerOf(answer, known), `Type a number from 1 to ${makers.length}, or a maker's name.`);
    }
    const regions = makers.find((offer) => offer.maker === maker)?.regions ?? [];
    let region = given.region !== undefined ? bedrockRegionOf(maker, given.region, known) : undefined;
    if (region === undefined) {
      ask(
        "Which region?",
        regions.map((entry) => [entry, entry === "global" ? "wherever Bedrock has room" : entry === BEDROCK_IN_REGION ? "the AWS region it is called in" : ""]),
      );
      region = await askUntil(rl, choose(regions.length), (answer) => bedrockRegionOf(maker!, answer, known), `Type a number from 1 to ${regions.length}, or one of ${regions.join(", ")}.`);
    }
    const bedrock = { maker, region };
    const offered = bedrockDefaultModels(known, bedrock);
    const models = bedrockModelsIn(known, bedrock);
    if (offered === undefined || models.length < 2) return { vendor, bedrock };
    const bare = (spec: string) => spec.replace(/^amazon-bedrock\//, "");
    console.log(`\n${brand.bold(brand.accent("Which models?"))}`);
    console.log(`  ${bare(offered.harness)} ${brand.muted("to talk to,")} ${bare(offered.coding)} ${brand.muted("to code")}`);
    const keep = (await rl.question(`\n${brand.muted("Enter takes them; c chooses others:")} `)).trim().toLowerCase();
    if (keep !== "c") return { vendor, bedrock };
    ask("The model you talk to - it writes the specs and plans the work", models.map((model) => [model.id, priced(model)]));
    const pick = (fallback: string) => (answer: string) => {
      const typed = answer.trim();
      if (typed === "") return fallback;
      const model = (/^\d+$/.test(typed) ? models[Number(typed) - 1] : undefined) ?? models.find((entry) => entry.id === typed);
      return model !== undefined ? `amazon-bedrock/${model.id}` : undefined;
    };
    const atOf = (spec: string) => models.findIndex((model) => `amazon-bedrock/${model.id}` === spec) + 1;
    const again = `Type a number from 1 to ${models.length}, or Enter for the one offered.`;
    const harness = await askUntil(rl, `\n${brand.muted(`Choose 1-${models.length}, Enter for ${atOf(offered.harness)}:`)} `, pick(offered.harness), again);
    ask("The model that writes the code - a smaller, cheaper one", models.map((model) => [model.id, priced(model)]));
    const coding = await askUntil(rl, `\n${brand.muted(`Choose 1-${models.length}, Enter for ${atOf(offered.coding)}:`)} `, pick(offered.coding), again);
    return { vendor, bedrock, models: { harness, coding, ...(harness === offered.harness ? { strong: offered.strong } : {}) } };
  } finally {
    rl.close();
  }
}

/** A flag's value: `--name value` or `--name=value`, and where the value was, to leave it out of the folder. */
function flagOf(args: string[], name: string): { value?: string; at: number[] } {
  const index = args.findIndex((arg) => arg === `--${name}` || arg.startsWith(`--${name}=`));
  if (index === -1) return { at: [] };
  return args[index]!.includes("=") ? { value: args[index]!.slice(args[index]!.indexOf("=") + 1), at: [index] } : { value: args[index + 1], at: [index, index + 1] };
}

/** `turri init-config [--vendor <vendor>] [--maker <maker>] [--region <geography>] [--harness-model <spec> --coding-model <spec>] [--force] [folder]`. */
export async function main(args: string[]): Promise<number> {
  if (args.includes("-h") || args.includes("--help")) {
    console.log(USAGE);
    return 0;
  }
  const flags = {
    vendor: flagOf(args, "vendor"),
    maker: flagOf(args, "maker"),
    region: flagOf(args, "region"),
    harness: flagOf(args, "harness-model"),
    coding: flagOf(args, "coding-model"),
    judge: flagOf(args, "judge-model"),
  };
  const taken = new Set(Object.values(flags).flatMap((flag) => flag.at));
  const rest = args.filter((arg, index) => !arg.startsWith("-") && !taken.has(index));
  const global = args.includes("--global");
  const existingCodebase = args.includes("--existing-codebase");
  if (global && existingCodebase) {
    console.error(`--existing-codebase writes a project's config, --global yours: give one.\n\n${USAGE}`);
    return 1;
  }
  if (global && rest[0] !== undefined) {
    console.error(`--global writes ~/.turri/config.turri.yaml: name no folder with it.\n\n${USAGE}`);
    return 1;
  }
  const given = rest[0] ?? process.cwd();
  if (!existsSync(given)) {
    console.error(`${given} does not exist.`);
    return 1;
  }
  // An existing codebase: the project is plain/ in it, built into the codebase around it.
  const folder = existingCodebase ? join(resolve(given), PROJECT_FOLDER) : given;
  let vendor: Vendor | undefined;
  if (flags.vendor.value !== undefined) {
    vendor = vendorOf(flags.vendor.value);
    if (vendor === undefined) {
      console.error(`Not a vendor: ${flags.vendor.value}. One of ${Object.keys(VENDORS).join(", ")}.\n\n${USAGE}`);
      return 1;
    }
  }
  // pi's catalogue, read once and only when it is needed: models named, or a maker or region beyond turri's own pair.
  let read: ModelCatalogue | undefined;
  const catalogue = async () => (read ??= await piModelCatalogue());
  const [harness, coding, judge] = [flags.harness.value, flags.coding.value, flags.judge.value];
  if ((harness === undefined) !== (coding === undefined) || (judge !== undefined && harness === undefined)) {
    console.error(`Name both models - --harness-model and --coding-model - or neither.\n\n${USAGE}`);
    return 1;
  }
  const named: ModelPair | undefined = harness !== undefined && coding !== undefined ? { harness, coding, ...(judge !== undefined ? { strong: judge } : {}) } : undefined;
  let maker: BedrockMaker | undefined;
  if (flags.maker.value !== undefined) {
    const typed = flags.maker.value.trim().toLowerCase();
    maker = bedrockMakerOf(typed, ["anthropic", "openai"].includes(typed) ? undefined : await catalogue());
    if (maker === undefined) {
      console.error(`Not a maker pi's catalogue has on Amazon Bedrock: ${flags.maker.value}. One of ${bedrockMakers(await catalogue()).map((offer) => offer.maker).join(", ")}.\n\n${USAGE}`);
      return 1;
    }
  }
  const region = flags.region.value?.trim().toLowerCase();
  if (region !== undefined && named === undefined) {
    const of = maker ?? BEDROCK_DEFAULT.maker;
    if (!hasBedrockPreset({ maker: of, region }) && bedrockRegionOf(of, region, await catalogue()) === undefined) {
      const regions = bedrockMakers(await catalogue()).find((offer) => offer.maker === of)?.regions ?? [];
      console.error(`Not a region ${makerLabel(of)}'s models run in on Bedrock: ${region}. One of ${regions.join(", ")}.`);
      return 1;
    }
  }
  const force = args.includes("--force");
  // A project's config with nothing said of the models: your global config's, when it names both - nothing asked.
  const fromGlobal = !global && named === undefined && vendor === undefined && maker === undefined && region === undefined ? globalModels() : undefined;
  const asking = process.stdin.isTTY && process.stdout.isTTY && named === undefined;
  let chosen: Asked;
  try {
    chosen = await chooseVendor();
  } catch (error) {
    // Ctrl+C or Ctrl+D at a question: stopped, nothing written - not a crash.
    if ((error as { code?: string }).code === "ABORT_ERR") {
      console.log(`\n${brand.muted("Stopped - nothing written.")}`);
      return 1;
    }
    throw error;
  }
  async function chooseVendor(): Promise<Asked> {
    if (fromGlobal !== undefined) return { models: fromGlobal };
    if (named !== undefined) {
      return {
        ...(vendor !== undefined ? { vendor } : {}),
        ...(maker !== undefined || region !== undefined ? { bedrock: { ...(maker !== undefined ? { maker } : {}), region: region ?? bedrockPlaceOf(named.harness).geography } } : {}),
        models: named,
      };
    }
    return asking && (vendor === undefined || (vendor === "amazon-bedrock" && (maker === undefined || region === undefined)))
      ? await askVendor({ ...(vendor !== undefined ? { vendor } : {}), ...(maker !== undefined ? { maker } : {}), ...(region !== undefined ? { region } : {}) }, catalogue)
      : {
          vendor: vendor ?? "other",
          ...(vendor === "amazon-bedrock" ? { bedrock: { maker: maker ?? BEDROCK_DEFAULT.maker, region: region ?? BEDROCK_DEFAULT.region } } : {}),
        };
  }
  const result = await initConfig(folder, {
    paint: brand,
    force,
    ...(global ? { global } : {}),
    ...(chosen.vendor !== undefined ? { vendor: chosen.vendor } : {}),
    ...(chosen.bedrock !== undefined ? { bedrock: chosen.bedrock } : {}),
    ...(chosen.models !== undefined ? { models: chosen.models } : {}),
    ...(read !== undefined ? { catalogue: read } : {}),
    ...(existingCodebase ? { buildInto: ".." } : {}),
    ...(fromGlobal !== undefined ? { modelsFromGlobal: true } : {}),
  });
  (result.written ? console.log : console.error)(result.message);
  if (!result.written) return 1;
  if (existingCodebase && process.stdin.isTTY && process.stdout.isTTY && (await askToStart(folder))) return startTurriIn(folder);
  return 0;
}

/** The project's folder in an existing codebase. */
const PROJECT_FOLDER = "plain";

/** Ask whether to start turri in the project's folder now: Enter is yes. */
async function askToStart(folder: string): Promise<boolean> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = (await rl.question(`${brand.bold(brand.accent(`Start turri in ${relative(process.cwd(), folder) || "."} now?`))} ${brand.muted("[Y/n]")} `)).trim().toLowerCase();
    return answer === "" || answer === "y" || answer === "yes";
  } catch {
    // Ctrl+C or Ctrl+D: not now.
    return false;
  } finally {
    rl.close();
  }
}

/** turri's chat in `folder`, as `turri` there starts it - the same Node, its options, this CLI - until it ends. */
function startTurriIn(folder: string): Promise<number> {
  const child = spawn(process.execPath, [...process.execArgv, process.argv[1]!], { cwd: folder, stdio: "inherit", env: process.env });
  return new Promise((done) => {
    child.on("exit", (code, signal) => done(code ?? (signal !== null ? 1 : 0)));
    child.on("error", (error) => {
      console.error(`turri could not start in ${folder}: ${error.message}`);
      done(1);
    });
  });
}
