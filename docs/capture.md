# Capture

Capture takes an existing codebase - the whole of it, at once or [piece by piece](#piece-by-piece) - and writes down what it does as \*\*\*plain, in a project of its own. From then on you work on the \*\*\*plain: the code is regenerated from it, and the original codebase is abandoned.

```bash
cd ~/my-app && turri                  # turri sets the codebase's project up in ./plain, captured from it, and runs there
cd ~/my-app && turri --in-place       # the same, building into the codebase: its code regenerated there, in place
/capture                              # in the chat: the codebase, into ./plain
/capture ../other-app --into ../other-plain
/capture --guide capture-guide.md     # the whole codebase, following your guide

/capture the billing functionality --guide billing.md   # piece by piece: billing first,
/capture the authoring functionality                    # then authoring, built on billing,
/capture                                                # then the rest

turri capture [path] [what to capture] [--guide <file>] [--into <folder>] [--in-place]   # unattended: nobody is asked, and turri exits as the capture ends
turri capture my-app                                         # the folder my-app, whole
turri capture the billing functionality --guide billing.md   # a piece of this folder
```

`/capture [path] [what to capture, in your words] [--guide <file>] [--into <folder>]`. The first word is the codebase's folder when it is written as a path - `.`, `..`, or with a slash in it: `./app`, `../app`, `/work/app` - so a word of what to capture is never taken for a folder; everything else that is not an option is what to capture, as you wrote it. The options go anywhere.

The chat's own agent does the capture, there in the chat, from a map of the code that turri makes with no model. turri tells it what must hold and when it is done; how it gets there is its own - a small codebase it reads and writes itself, a large one it may plan from the map and hand to writers, sub-agents side by side. Only you start it - the chat can tell you about it, but cannot run it - since a capture turns conformance tests on in the project it writes. `turri capture` is the same command run unattended: turri in pi's print mode, `turri -p "/capture [path] [what to capture] [--guide <file>] [--into <folder>]"`, which asks nobody and waits for the agent to end. It takes the same words, with one difference: its first argument is the codebase when it is written as a path, as in the chat, or when it is the only one and names a folder - `turri capture my-app`, passed on written as a path. Given with words, the codebase is written as a path: `turri capture ./my-app the billing functionality`. A path, guide or `--into` folder holding a space cannot be given.

Started in a codebase with no project, turri sets one up in its `plain/` and runs there ([where turri opens](using.md#where-turri-opens)): its config says `capture-from: ..`, so `/capture` there captures the codebase into it, and the code is regenerated from the \*\*\*plain in `plain/plain_modules/`, the codebase never written. Started with `--in-place`, its config says `build-into: ..` too, and the code is regenerated in the codebase itself, in place - see [into a project that builds into it](https://github.com/turri-oss/turri-core/blob/main/docs/capture.md#into-a-project-that-builds-into-it) in the core's docs; `turri --in-place` later makes a project set up without it build into the codebase, until a module is built in `plain_modules/`. Either way capture copies what of the codebase is neither code nor tests into `plain/base`, named `base-folder: base` - ignored while the project builds into the codebase. The chat goes on there, with no other folder to open. `turri capture` does the same: the codebase's own project, set up when it has none - `--in-place` building into it - and the capture run there, unless `--into` names where the \*\*\*plain goes.

## How it works

The harness does what needs no model, then hands the work to the agent (`src/capture/`):

1. **The checks.** The path must be a folder, a `--guide` a file, and the folder the \*\*\*plain goes into - `<path>/plain`, or `--into` - must be new, empty, or a capture started before. A config in use that does not parse stops it, since the captured project starts as that config.
2. **The project.** `config.turri.yaml` is written once: the config in use where the capture was started - your models, thinking, reviews, limits - without what was that project's own (its `module`, testing scripts, `base-folder` and `test-dir`) and without what turri does not read - a key it no longer has dropped, an old name of a renamed key written under its new one - with `conformance-tests: true` and the models the session was opened with. With no config in use, `init-config`'s. A `.gitignore` keeps the regenerated code's histories out.
3. **The piece** (`pieces.ts`): what this `/capture` captures - your words and guide, or the whole codebase - kept in the working folder with the pieces before it ([piece by piece](#piece-by-piece)).
4. **The map** (`map.ts`), in a second or two even for a hundred thousand lines. Every file of the codebase - what git sees, in a repo; every file but dependencies, caches and turri's own elsewhere - is sorted into code, tests and the rest. Each code file is parsed with [Tree-sitter](#the-map): its definitions, each with its header and lines; the code files it uses, from its imports resolved as its language would; and the tests that use it. Then the code in the order it is built - each file after the files it uses - cut into slices of about 1,000 lines for writers. How many modules and functional specs capture it, the map does not say: that is the agent's to judge. It is written to `plain/.turri/capture/map.md`, and as data to `map.json`.
5. **The brief.** The chat's agent is told what to capture into where - the piece, the pieces before it, your guide - what must hold, the level the \*\*\*plain is written at, the map's summary, what it has, ways that work, and when it is done (`genome/prompts/capture/capture.md`). It is told hints, never steps: what it reads, in what order, what it plans and keeps on disk, and whether it has help are its own.

What must hold:

- The codebase is read, never written: the agent writes only in the captured project.
- The \*\*\*plain says what the code does now - not what it should, nor what its docs claim. Every fact comes from the code, its tests or running it; behaviour that looks wrong is captured as it is, and said in the report.
- Every \*\*\*plain rule holds: the chat and every sub-agent have them all in their system prompts.
- The testing scripts are written in the background while the agent captures, never waited for: as soon as the first module parses - it writes that one first - it starts both skills with `cultivate`, `implement-unit-testing-script` and `implement-conformance-testing-script` side by side, for that module - `cultivate` runs a skill for a module of another project in that project, so each writes its script there and names it in that project's config - and goes on. A part on a stack of its own has its own `config.turri.<module>.yaml` and its own scripts, started as its first module parses. They are no phase of its plan.

**The level**, where captures most often go wrong: the \*\*\*plain is the software as its users see it - what goes in and comes out, the interface, outputs, messages, errors, the state it keeps. It never names a private function, an internal class or its fields, or the algorithm or library the code happens to use, unless the interface shows it - what callers call or import, what the original's tests use, what an output depends on: a functional spec another implementation with the same interface would fail says too much. It is far shorter than the code - what an operation achieves, not each step it takes - and exact where the interface is.

What it has: the map, `map.md`, to plan from without reading every file and to check the \*\*\*plain against; the working folder, `plain/.turri/capture/`, for whatever it keeps - the chat's conversation is summed up as it grows, and what is on disk is what is kept; `subagent`, for helpers and writers side by side ([sub-agents](#sub-agents)); `capture_coverage` ([coverage](#coverage)); `parse`; `cultivate`, for the testing scripts; and `submit_capture`, to end it ([how it ends](#how-it-ends)).

**Ways that work** - hints, not steps, like a skill's: the agent takes what helps the codebase and leaves the rest.

- Define the modules first, from the map's build order: each module's code, what it builds on and the concepts it introduces, the whole interface with the module that captures each entry point, and what is left out.
- Keep helper notes in the working folder: the plan, decisions, the original's tests each with what covers it, what it was unsure of.
- Read a small codebase whole, several files a call; a large one module by module, from the map.
- Pin the interface early - a linked resource listing it exactly - and the import modules; then the modules, in build order.
- Hand a sub-agent a subtask that would cost time or context: studying the original's tests, an edge case of the code, code the map could not parse, checking a module's scenarios against the original - several side by side while the chat goes on.
- Writers, for a codebase too large to read and hold whole - most past some ten thousand lines of code: a sub-agent for each slice of the map, about 1,000 lines of code - small, so its conversation stays small, since every call reads it all again - all started in one turn, each writing in a folder of the working folder and returning what it wrote. The chat tells each the level, the modules its code goes into, the interface they cover and what the modules before them define, reads what each returns against the whole before it lands - a concept defined once, behaviour specified once - and copies it in, editing what does not fit, never typing it out again. Below that size, writers cost more time than they save: each spends minutes getting to know its part, and sees only that part.
- Check scenarios in batches, never one at a time - past a few modules, by sub-agents side by side, each a few modules' scenarios on its copy - and each check written once, as the scenario, never again in a harness.
- Review the work with sub-agents only when the capture is too large to hold; a small one is checked as it is written.
- Send the tool calls that do not wait on each other in one turn: they run side by side, and every turn waits for the model to start answering.

It is done when:

1. **The modules**, each one concern, require each other in a chain - each builds only on what is before it, the code that runs everything last - and the stack, the conventions and the shared concepts are import modules in `plain/template`, each defined once.
2. **What the software needs that is not code** - prompts, templates, assets, data, anything it reads as it runs - is copied, at the paths it has, into `plain/base`, named `base-folder: base`, so the regenerated code starts from it ([the base folder](regenerating.md#the-base-folder)); what is not the software - vendored, generated, tooling, docs - is left out.
3. **All the code is accounted for**: captured, or left out with why.
4. **Every scenario holds**: each functional spec that needs scenarios by the rules has its test plain file, and every scenario has been run on the original, as its conformance test will be, from outside through the interface.
5. **The interface is exact**: regenerated, the software must have the same interface - a library's every public function, class and method with its parameters, defaults, results and errors; a server's every route, method, parameter, body, header and status code; a command line's every command, argument and option, each of its names, with its default, output and exit code; a user interface's every screen and control; and for all of them environment variables, configuration files and keys, files read and written, and formats - checked against the definitions the map shows the entry points, the callers and the original's tests reach. A long exact list may be a linked resource.
6. **The testing scripts** are written - `submit_capture` waits for any still being written.
7. **Every module parses, and every config file does** - a setting changed in a line of its own, every comment line kept whole - and the report is written.

For a piece, these are the piece's: its modules continue the chain of the pieces before, its code is accounted for - the rest of the codebase is for the pieces to come, neither captured nor said to be left out - its part of the interface is exact, and the report adds it, keeping what it says of the pieces before.

Then it calls `submit_capture`, before it tells you anything ([how it ends](#how-it-ends)).

**Attended or not.** In a chat, the agent asks you only what the code cannot tell it and what changes the capture, deciding the rest and saying it in the report. Unattended, it never asks.

## Piece by piece

A codebase too large, or too tangled, to capture in one go is captured a functionality at a time. Each `/capture` with words is a piece: what you want captured, in your words - not code paths, though you may name some - captured into the same project, built on the pieces before it.

```bash
/capture the billing functionality: invoices, payments and refunds
/capture the authoring functionality --guide authoring.md
/capture                                 # the rest
```

- **What a piece is, the agent finds.** The map is always of the whole codebase; from your words the agent finds the piece in it - the entry points that do it (commands, routes, the public API, screens), the code they reach and the original's tests of it - writes down which code is the piece's, and captures it, with the code it shares with the rest as far as the piece needs it, for the pieces after to build on. Your words may say how as well as what: the agent takes that as it takes a guide.
- **Each piece builds on the ones before.** Its modules continue their chain: the first requires the last module of the pieces before, and each adds to the software built so far - the same interface, extended. What is captured is not captured again; an earlier piece's module is changed only where the new piece cannot be captured without it, each change said in the report.
- **`/capture` alone** captures the whole codebase when there are no pieces, and the rest of it - all the pieces did not capture - after them: done, all the code is accounted for and the codebase can be abandoned.
- **From the project, too.** In turri opened in the project a capture wrote - `plain/` - `/capture` with no path goes on capturing that project's codebase into it: the next piece with its words, or the rest with none. So you look at what is captured so far and go on from there, never switching back; the codebase is kept in `pieces.json`.
- **A piece stopped** before it was done - the chat closed, turri quit, the agent ended its turn - is gone on with by `/capture` alone, or by its own words again; a guide given then takes the place of its own. Asking for something else starts a new piece, and the one stopped is left as it was: the new piece finishes what of it it needs, and the rest is yours to ask for again.
- **Each piece ends with `submit_capture`**, which checks the project as for a whole capture - every module parsing, the testing scripts there, this piece's report - and marks the piece done ([how it ends](#how-it-ends)).

turri keeps the pieces in the working folder, `plain/.turri/capture/pieces.json`: each one's words, its guide, when it started and when it was done. A piece asked for with words or a guide has its request in `pieces/<n>/request.md`, which the agent is told to read again once its conversation has been summed up; the agent keeps the piece's own working files beside it, in `pieces/<n>/`. A capture an earlier turri started, which kept no pieces, is one piece of the whole codebase - done if the plan it gave `capture_progress` was.

## A guide

`--guide <file>` hands the agent your guidance for the capture, or for a piece: how you see the \*\*\*plain - how the modules are cut and named, the concepts, what to leave out, the order to go in, the stack's conventions. turri reads the file as the capture starts, puts it in the brief whole and keeps it with the piece's request; the agent follows it wherever the capture leaves the choice to it, and gives its writers and helpers what of it bears on their tasks - they know only the tasks it writes. What must hold, holds whatever the guide says: the code is never written, the \*\*\*plain says what the code does now, and every \*\*\*plain rule holds. Where the guide asks for something that does not, the agent keeps to what must hold and tells you why - in the report, unattended.

Words given with `/capture` work the same: what to capture, and anything you say of how.

## How far it has got

The agent shows you how far the capture has got with `capture_progress` (`src/capture/progress.ts`). First, from the map and before any other work of the capture, it gives its plan: the phases it will go through - planning the modules, writing them, checking the scenarios, the report - each with its share of the work, the longest the largest. Then it moves it as it goes: each phase as it starts it, how many of that phase's items are done - modules written, scenarios checked - and what it is on now. turri works out the fraction of the whole from that - the shares of the phases behind it and the done part of the one it is in - so every front end draws the same bar.

- **In the terminal**, above the input: the plan's phases on one line, as a skill's are drawn - the ones done ticked, the one it is in turning, the rest to come - and under it the bar, the percentage, what it is on, the count and how long it has run. The spinner stops, and the line says it waits, while the agent's turn is over - asking you something, or stopped. A call that gives a plan or starts a phase leaves a line in the transcript; the rest only move the bar.
- **Unattended**, `turri capture` writes a line to stderr as the plan is given, a phase starts or what it is on changes.
- **A host** hears it as `captureProgress` events for the chat, and draws it as it draws ([the core](core.md)); `null` once the turn that ended the capture is over.

The plan and the place are kept in `plain/.turri/capture/progress.json`: a capture that goes on shows where it was, and its agent says the phase it is in, giving the plan again only if it changed. A plan whose every phase was done is a finished run's and is not shown again: a capture gone on with after one starts with no plan, and its agent gives one for what is left.

## How it ends

The agent ends the capture with `submit_capture`, giving the report in a few lines - before it tells you anything, so nothing it says is the end of a capture that is not done:

1. **It waits for the testing scripts.** The testing-script skills run in the background; while either is writing its script for the captured project, `submit_capture` waits for it to land.
2. **It checks what it can without a model** (`captureUnfinished` in `src/capture/capture.ts`): the report is written, and in this run - a capture gone on with after one that finished has the earlier run's there, which is not this one's; every config file of the captured project parses - read as empty otherwise, it would regenerate nothing; every module parses in its project, with no step of adding tests skipped; and the unit and conformance testing scripts are there for every module. What is not done goes back to the agent, each with what puts it right, and it calls `submit_capture` again once it has.
3. **Done, the agent tells you** its summary, the report's path, and that turri opened in `plain/` regenerates it. A piece is marked done, and the agent tells you how to capture the next piece, or the rest.
4. **Every front end is told.** As that turn ends, turri sends `captureDone` - the chat, the codebase, the project, the agent's summary, this run's report and, for a piece you named, `what`, your words - once a run, and never for a turn that ended part-way or was stopped. The terminal asks *Open turri in the newly captured \*\*\*plain project?*, yes or no; on a yes, turri closes here and opens again in `plain/`, where the first chat shows the report - its agent reading it too, so it can be asked about - and `/regenerate` builds it. On a no, `cd plain && turri` opens it later. After a piece you named it asks *Open turri in the \*\*\*plain project captured so far? The capture goes on from there.* - in `plain/` you look at what is captured and capture the next piece, or the rest, from there ([piece by piece](#piece-by-piece)). Nothing is asked when the chat is already in `plain/`. Unattended, nothing is offered: the summary is the run's last words.

An agent's `write` and `edit` - the chat's, the testing-script skills' - never leave a config file that parses not parsing: such an edit is refused and the file put back ([a config that does not parse](config.md#a-config-that-does-not-parse)).

## The map

`mapCodebase` (`src/capture/map.ts`) parses with [Tree-sitter](https://tree-sitter.github.io), through `@vscode/tree-sitter-wasm`: its runtime and grammars are WebAssembly, the same on Linux, macOS and Windows, and loaded only when a map is made. It reads Python, JavaScript, TypeScript and TSX, Go, Java, C#, Rust, Ruby, PHP, C and C++, Bash and PowerShell.

- **Code, tests, the rest.** A file under a test folder, or named like a test and holding one, is a test; a file named like a test with none in it is code (`test_plain_file.py` may parse test plain files). Code is what a grammar reads, or what is in a language known as code; the rest is listed by folder for the agent to sort.
- **Definitions**: functions, classes, methods, interfaces, types - each with its lines and its header, the text up to its body. Members are named after their container, `Greeter.hello`; what is defined inside a function is its own.
- **What uses what.** An import is resolved as its language does: a relative path from the importing file, a Python module - `from pkg import loaders` naming the module before the package - a Rust or PHP path, a Go package's folder; an import of a library links nothing. In Python, JavaScript and TypeScript, whose files import everything they use from the codebase, only imports link files; elsewhere - a Go or Java package, Ruby, C - so do the names a file calls, makes and extends, when no more than three files define them and they are not too common to tell apart.
- **The build order.** Files that use each other in a loop are kept together, ordered by how few of the others each uses, and said; then each file after the files it uses, reached from what nothing uses. A loop of more than half the code in ten files or more is a knot: the brief has the agent order those by the software's entry points instead.
- **Slices.** The order is cut into slices of about 1,000 lines of code, at file boundaries - small, so writers, eight at a time, finish together soon - for when the agent has writers. The map gives no number of modules or functional specs: how the code is cut into those is the agent's.

It is a hint, never a gate: a call made by name at runtime or through a framework is not in it. A file no grammar reads, one too large or minified, or one that will not read is listed as not parsed, for the agent to read itself or have a sub-agent read; one with syntax errors is read around them, the lines it could not parse listed. Line counts and the coverage check need no parsing, so a codebase in bad shape is planned all the same - from reading where the map is thin.

## Coverage

`capture_coverage` is the chat's check, by code, that nothing of the codebase is silently dropped. From `map.json` it says what code no working file names yet: every `path` and `path:start-end` in a Markdown file of the working folder - a plan, the code beside the functional specs that capture it, what is left out, a writer's copy's paths too - counts; by default every such file but the map and the pieces' requests - your words, not the capture's account of the code - or the files and folders `files` names - the writers' folders, to see what they captured rather than what was planned. By default it is of all the code; `code` names files and folders of the codebase, as the map names them, to ask of those alone - a piece's code, to see what of it is not captured yet. What is not yet named is listed by definition, `src/greet.py: bye (5-6)`, or - in a file with none - by its stretches of lines.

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
      progress.json            the plan and how far it has got
      pieces.json              the pieces: each one's words, guide, and when it started and was done
      pieces/<n>/request.md    a piece's request - your words and guide - and the agent's files for it
      ...                      whatever else the agent keeps: a plan, writers' folders, notes
    .turri/ledger/             what the capture's chat did, as facts - the ledger
```

**The original is left as it was.** turri keeps nothing of its own in the folder a session is opened in unless that folder is a turri project - a config file, or `plain_modules/`: no [ledger](using.md#the-ledger), no record of its chats. A chat capturing a codebase records what it does in the project it writes, from `/capture` on. Opened on a codebase that is a turri project, the session keeps its ledger there as it always does - but the capture's chat records into `plain/`.

**The report** says what was captured, the modules in order, their functional specs, what was left out and why, every decision, what the agent was unsure of, and what to do next - piece by piece, when the codebase was captured in pieces.

## Stopped, run again

A capture stopped part-way - the chat closed, turri quit, the agent ended its turn - goes on: `/capture` again on the same folder - alone, or with the stopped piece's own words - maps the code again and briefs the agent to read what is in `plain/` and its working files and go on from them, never redoing what is done ([piece by piece](#piece-by-piece)). In a chat, saying "go on" does the same. To start over, move `plain/` out of the way. A `plain/` that holds anything but a capture is refused: `--into` names another folder.

## Models

The chat's agent writes the \*\*\*plain on `harness-model`, as the chat always runs, and so do its writers: a sub-agent runs on the chat's model, thinking as it does. The three capture tiers of earlier turris - `models.capture`, `capture-analysis`, `capture-exploration` - are ignored.

## After a capture

1. **Read the \*\*\*plain and the report,** in turri opened in `plain/` - in a project that builds into the codebase, the chat that captured it; otherwise the terminal asks whether to open it there as the capture ends, and after each piece, and its first chat shows the report. From now on the \*\*\*plain is the source of truth.
2. **Regenerate,** first module first: `/regenerate`. Any testing script the report says was not written, ask turri for (`implement-unit-testing-script`, `implement-conformance-testing-script`).
3. **Compare with the original**: its own tests, the scenarios' conformance tests, a look at what is launched. Each difference becomes a \*\*\*plain change.
4. **Abandon the original** once you are satisfied.
