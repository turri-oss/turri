# Capture

Capture takes an existing codebase - the whole of it - and writes down what it does as \*\*\*plain, in a project of its own. From then on you work on the \*\*\*plain: the code is regenerated from it, and the original codebase is abandoned.

```bash
cd ~/my-app && turri
/capture                              # in the chat: this folder, into ./plain
/capture ../other-app --into ../other-plain

turri capture [path] [--into <folder>]   # unattended: nobody is asked, and turri exits as the capture ends
```

The chat's own agent does the capture, there in the chat, from a map of the code that turri makes with no model. turri tells it what must hold and when it is done; how it gets there is its own - a small codebase it reads and writes itself, a large one it may plan from the map and hand to writers, sub-agents side by side. Only you start it - the chat can tell you about it, but cannot run it - since a capture turns conformance tests on in the project it writes. `turri capture` is the same command run unattended: turri in pi's print mode, `turri -p "/capture [path]"`, which asks nobody and waits for the agent to end.

## How it works

The harness does what needs no model, then hands the work to the agent (`src/capture/`):

1. **The checks.** The path must be a folder, and the folder the \*\*\*plain goes into - `<path>/plain`, or `--into` - must be new, empty, or a capture started before. A config in use that does not parse stops it, since the captured project starts as that config.
2. **The project.** `config.turri.yaml` is written once: the config in use where the capture was started - your models, thinking, reviews, limits - without what was that project's own (its `module`, testing scripts, `base-folder` and `test-dir`), with `conformance-tests: true` and the models the session was opened with. With no config in use, `init-config`'s. A `.gitignore` keeps the regenerated code's histories out.
3. **The map** (`map.ts`), in a second or two even for a hundred thousand lines. Every file of the codebase - what git sees, in a repo; every file but dependencies, caches and turri's own elsewhere - is sorted into code, tests and the rest. Each code file is parsed with [Tree-sitter](#the-map): its definitions, each with its header and lines; the code files it uses, from its imports resolved as its language would; and the tests that use it. Then the code in the order it is built - each file after the files it uses - cut into proposed modules of about 400 lines and slices of about 1,000, and the budget. It is written to `plain/.turri/capture/map.md`, and as data to `map.json`.
4. **The brief.** The chat's agent is told what to capture into where, what must hold, the level the \*\*\*plain is written at, the map's summary, what it has, ways that work, and when it is done (`genome/prompts/capture/capture.md`). It is told hints, never steps: what it reads, in what order, what it plans and keeps on disk, and whether it has help are its own.

What must hold:

- The codebase is read, never written: the agent writes only in the captured project.
- The \*\*\*plain says what the code does now - not what it should, nor what its docs claim. Every fact comes from the code, its tests or running it; behaviour that looks wrong is captured as it is, and said in the report.
- Every \*\*\*plain rule holds: the chat and every sub-agent have them all in their system prompts.

**The level**, where captures most often go wrong: the \*\*\*plain is the software as its users see it - what goes in and comes out, the interface, outputs, messages, errors, the state it keeps. It never names a private function, an internal class or its fields, or the algorithm or library the code happens to use, unless the interface shows it - what callers call or import, what the original's tests use, what an output depends on: a functional spec another implementation with the same interface would fail says too much. It is far shorter than the code - what an operation achieves, not each step it takes - and exact where the interface is.

What it has: the map, `map.md`, to plan from without reading every file and to check the \*\*\*plain against; the working folder, `plain/.turri/capture/`, for whatever it keeps - the chat's conversation is summed up as it grows, and what is on disk is what is kept; `subagent`, for helpers and writers side by side ([sub-agents](#sub-agents)); `capture_coverage` ([coverage](#coverage)); `parse`; and `cultivate`, for the testing scripts.

**Ways that work** - hints, not steps, like a skill's: the agent takes what helps the codebase and leaves the rest.

- Define the modules first, from the map's build order: each module's code, what it builds on and the concepts it introduces, the whole interface with the module that captures each entry point, and what is left out.
- Keep helper notes in the working folder: the plan, decisions, the original's tests each with what covers it, what it was unsure of.
- Read a small codebase whole, several files a call; a large one module by module, from the map.
- Pin the interface early - a linked resource listing it exactly - and the import modules; then the modules, in build order.
- Hand a sub-agent a subtask that would cost time or context: studying the original's tests, an edge case of the code, code the map could not parse, checking a module's scenarios against the original - several side by side while the chat goes on.
- Writers, for a codebase too large to read and hold whole - most past some ten thousand lines of code: a sub-agent for each slice of the map, about 1,000 lines of code - small, so its conversation stays small, since every call reads it all again - all started in one turn, each writing in a folder of the working folder and returning what it wrote. The chat tells each the level, the interface its modules cover and what the modules before it define, reads what each returns against the whole before it lands - a concept defined once, behaviour specified once - and copies it in, editing what does not fit, never typing it out again. Below that size, writers cost more time than they save: each spends minutes getting to know its part, and sees only that part.
- Check scenarios in batches, never one at a time - past a few modules, by sub-agents side by side, each a few modules' scenarios on its copy - and each check written once, as the scenario, never again in a harness.
- Review the work with sub-agents only when the capture is too large to hold; a small one is checked as it is written.
- Send the tool calls that do not wait on each other in one turn: they run side by side, and every turn waits for the model to start answering.
- Start the testing scripts as soon as the first module parses: they run in the background.

It is done when:

1. **The modules**, each one concern of about 400 lines of code, require each other in a chain - each builds only on what is before it, the code that runs everything last - and the stack, the conventions and the shared concepts are import modules in `plain/template`, each defined once.
2. **What the software needs that is not code** - prompts, templates, assets, data, anything it reads as it runs - is copied, at the paths it has, into `plain/base`, named `base-folder: base`, so the regenerated code starts from it ([the base folder](regenerating.md#the-base-folder)); what is not the software - vendored, generated, tooling, docs - is left out.
3. **All the code is accounted for**: captured, or left out with why.
4. **Every scenario holds**: each functional spec that needs scenarios by the rules has its test plain file, and every scenario has been run on the original, as its conformance test will be, from outside through the interface.
5. **The interface is exact**: regenerated, the software must have the same interface - a library's every public function, class and method with its parameters, defaults, results and errors; a server's every route, method, parameter, body, header and status code; a command line's every command, argument and option, each of its names, with its default, output and exit code; a user interface's every screen and control; and for all of them environment variables, configuration files and keys, files read and written, and formats - checked against the definitions the map shows the entry points, the callers and the original's tests reach. A long exact list may be a linked resource.
6. **The testing scripts** are written, with the skills, `implement-unit-testing-script` then `implement-conformance-testing-script`, for the first module of the captured project - `cultivate` runs a skill for a module of another project in that project, so each writes its script there and names it in that project's config.
7. **Every module parses**, and the report is written; you are told where it is: turri opened in `plain/` regenerates it.

**Attended or not.** In a chat, the agent asks you only what the code cannot tell it and what changes the capture, deciding the rest and saying it in the report. Unattended, it never asks.

## The map

`mapCodebase` (`src/capture/map.ts`) parses with [Tree-sitter](https://tree-sitter.github.io), through `@vscode/tree-sitter-wasm`: its runtime and grammars are WebAssembly, the same on Linux, macOS and Windows, and loaded only when a map is made. It reads Python, JavaScript, TypeScript and TSX, Go, Java, C#, Rust, Ruby, PHP, C and C++, Bash and PowerShell.

- **Code, tests, the rest.** A file under a test folder, or named like a test and holding one, is a test; a file named like a test with none in it is code (`test_plain_file.py` may parse test plain files). Code is what a grammar reads, or what is in a language known as code; the rest is listed by folder for the agent to sort.
- **Definitions**: functions, classes, methods, interfaces, types - each with its lines and its header, the text up to its body. Members are named after their container, `Greeter.hello`; what is defined inside a function is its own.
- **What uses what.** An import is resolved as its language does: a relative path from the importing file, a Python module - `from pkg import loaders` naming the module before the package - a Rust or PHP path, a Go package's folder; an import of a library links nothing. In Python, JavaScript and TypeScript, whose files import everything they use from the codebase, only imports link files; elsewhere - a Go or Java package, Ruby, C - so do the names a file calls, makes and extends, when no more than three files define them and they are not too common to tell apart.
- **The build order.** Files that use each other in a loop are kept together, ordered by how few of the others each uses, and said; then each file after the files it uses, reached from what nothing uses. A loop of more than half the code in ten files or more is a knot: the brief has the agent order those by the software's entry points instead.
- **The budget**, from the lines of code alone - not tests, not the rest: about one functional spec for every 50 lines, and 3 more; a module for about 400. A guide, not a target - a capture far outside it says why in its report. The order is cut into slices too, of about 1,000 lines - small, so writers, eight at a time, finish together soon - for when the agent has writers.

It is a hint, never a gate: a call made by name at runtime or through a framework is not in it. A file no grammar reads, one too large or minified, or one that will not read is listed as not parsed, for the agent to read itself or have a sub-agent read; one with syntax errors is read around them, the lines it could not parse listed. Line counts and the coverage check need no parsing, so a codebase in bad shape is planned all the same - from reading where the map is thin.

## Coverage

`capture_coverage` is the chat's check, by code, that nothing of the codebase is silently dropped. From `map.json` it says what code no working file names yet: every `path` and `path:start-end` in a Markdown file of the working folder - a plan, the code beside the functional specs that capture it, what is left out, a writer's copy's paths too - counts; by default every such file but the map, or the files and folders `files` names - the writers' folders, to see what they captured rather than what was planned. What is not yet named is listed by definition, `src/greet.py: bye (5-6)`, or - in a file with none - by its stretches of lines.

## Sub-agents

`subagent` is the chat's tool for its writers and helpers (`src/capture/subagent.ts`). It starts a sub-agent - on the chat's own model and thinking, with every \*\*\*plain rule in its system prompt - on a part of a codebase. It knows nothing but the task the chat writes for it, and returns what that task asks for through `submit_subagent_result`: facts about the code, with the file and line behind each, or \*\*\*plain it wrote. The result comes back as the tool's result, and is saved to `result_file` when one is given.

- **It reads its folders, and writes only in `writes`** - a folder the chat names, where it writes \*\*\*plain or other files its task asks for; without one it writes nothing. Its file tools are fenced to those folders, with no shell.
- **With `shell`**, it works in a copy of the first folder instead - the files the map lists, lock files among them, no turri project - made in the temporary folder - outside every project, so a tool that looks up the folders for a manifest finds the copy's, never the original's - and removed when it ends. It installs and runs the code and its tests there, behind every wall a coding agent's shell has ([the sandbox](sandbox.md)); the original is never written.
- **Side by side.** pi runs the calls of one turn at once: several sub-agents work together, eight at most at a time, the rest waiting for one to end.
- **Its turns** have at least ten minutes, and it is compacted between them; one that ends a turn without its result is told to go on, a few times.

`subagent` is the chat's in any project, not only in a capture: to study a codebase before writing \*\*\*plain for it, to write it, or to check what was written against the code.

## How it scales

Linearly in the lines of code. The map is code, and takes seconds; past what the chat holds whole, it plans from the map rather than reading the code, the writing - what grows with the code - is writers', a slice of about 1,000 lines each, eight at a time, and the chat reads what they return, editing what does not fit, never typing it out again. What it knows is in its working files, not its conversation: a capture of a hundred thousand lines is more slices and more modules, not a longer context. Below that, writers would only cost time, and the chat does it alone.

## What it writes

```
my-app/
  ...                          the original - read only, never written
  plain/
    config.turri.yaml          the config in use where the capture was started, conformance-tests: true
    config.turri.<m>.yaml      a part's own settings, when parts are on different stacks
    <module>.plain ...         the modules, a concern each, in the order they are built
    template/                  the import modules the modules share
    tests/<module>/<func-id>.plain   the scenarios of each functional spec that has them
    resources/                 linked resources: long exact lists of the interface, and the like
    base/                      what the software needs that is not code - the base folder
    test_scripts/              the unit and conformance testing scripts
    .gitignore
    .turri/capture/            the working files:
      map.md, map.json         the map of the code
      report.md                the report
      ...                      whatever else the agent keeps: a plan, writers' folders, notes
```

**The report** says what was captured, the modules in order, the functional specs against the budget, what was left out and why, every decision, what the agent was unsure of, and what to do next.

## Stopped, run again

A capture stopped part-way - the chat closed, turri quit, the agent ended its turn - goes on: `/capture` again on the same folder maps the code again and briefs the agent to read what is in `plain/` and its working files and go on from them, never redoing what is done. In a chat, saying "go on" does the same. To start over, move `plain/` out of the way. A `plain/` that holds anything but a capture is refused: `--into` names another folder.

## Models

The chat's agent writes the \*\*\*plain on `harness-model`, as the chat always runs, and so do its writers: a sub-agent runs on the chat's model, thinking as it does. The three capture tiers of earlier turris - `models.capture`, `capture-analysis`, `capture-exploration` - are ignored.

## After a capture

1. **Read the \*\*\*plain and the report,** in turri opened in `plain/`. From now on the \*\*\*plain is the source of truth.
2. **Regenerate,** first module first: `/regenerate`. Any testing script the report says was not written, ask turri for (`implement-unit-testing-script`, `implement-conformance-testing-script`).
3. **Compare with the original**: its own tests, the scenarios' conformance tests, a look at what is launched. Each difference becomes a \*\*\*plain change.
4. **Abandon the original** once you are satisfied.
