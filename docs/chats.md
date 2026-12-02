# Chats

One `turri` is one session on one project, and a session holds up to nine chats: conversations with turri side by side, each working while you look at another. Ask one chat to regenerate the backend and open another to talk the frontend's \*\*\*plain through; the first goes on with its turn, its tools and its pulses meanwhile.

## What each chat keeps, and what they share

Each chat has its own:

- **history** - what was said in it, and nothing said in another; a chat asked about another's says so and asks;
- **turns** - a hidden chat keeps working, and starts a turn of its own when a pulse it asked for ends;
- **model and thinking level** - it starts on `harness-model`, and is put on it again whenever `harness-model` changes; [pi](https://pi.dev)'s `/model` chooses another for it until then. While `harness-model` cannot be reached - no such model here, its provider not signed in, or a `config.turri.yaml` that [does not parse](config.md#a-config-that-does-not-parse) naming none for certain - a line above the input says why, and the chat sends nothing to a model, rather than running on [pi](https://pi.dev)'s own choice: the footer shows it on `turri/nothing-sent`, turri's stand-in, which ends any turn at once saying why. `/login`, another `harness-model` with `/settings`, or the file put right, and it goes on;
- **questions** - what it asks waits in it until you look at it.

The session's, shared by every chat:

- **the pulses and their plan** - one job registry and one work loop on the project: a pulse any chat starts is in every chat's side panel and `pulses`, and two chats asking for the same module get one plan, not two;
- **the coding model** given with `--coding-model`, and `parallel-jobs`;
- **conformance** chosen with `conform`, module by module;
- **what launches started** - it runs until turri ends or `/halt launched <name>`, whatever chats are opened or closed - and the launch track;
- **the ledger** - one run, each event with the id of the chat its work was asked for in (`chat`), and `chat.opened` and `chat.closed` as they happen.

Each finished pulse appears in the session's notifications. When the [sentinel](sentinel.md) is on, it checks the pulse in the background and puts its findings and conclusion there too. Your conversation stays on what you asked; accepting a notice's action starts work in the chat it names. Closing a chat stops its turn, never its pulses.

## In the terminal

| | |
| --- | --- |
| Click `+`, `/chat new`, `alt+n` | a fresh chat, with the session's settings and an empty history, shown at once |
| Click tab 2, `/chat 2`, `alt+2` | chat 2, shown - `alt+1` … `alt+9` |
| Click a tab's `×`, `/chat close 3` | close that chat; closing a background chat leaves the one shown in place |
| `/chat close`, `alt+w` | close the chat shown and switch to the next one |
| `/chat` | a list of the chats, to pick one - or a new one |
| `***plain ›` → `notifications`, `/notifications` | finished pulses and sentinel findings across this session; open a notice to read its evidence and answer it |
| `/new` | the same as `/chat new` |
| `/resume` | a saved chat, opened as a chat of its own beside the others - or shown, when it is open |
| `ctrl+c` | what the chat shown is doing, stopped - its turn, a skill or a tool in it, a `!` command, a compaction; in a chat doing nothing, a draft in the editor cleared, else turri left, every chat with it |

The welcome banner appears only in the first tab. Typing or pasting a draft leaves it visible. Submitting a non-empty message or slash command, including `/regenerate`, hides it for the rest of the session. After that, and in new chats, only the tab row remains above the conversation.

When the tabs scroll away, they stay at the top of the fullscreen terminal. A fresh session starts with one tab and a `+` button. Click `+` to open a chat, a tab's title to switch to it, or its `×` to close it. The active tab has the accent fill and a `▸` marker when there is room. Moving the pointer over a control highlights and underlines that target, including the close button independently of its tab. Each tab shows its number and title - "new chat" until the first message, unless `/name` gives it a name - and a spinner while it works, `?` while a question waits, or `•` when it said something since you last looked. In `--tui-mode regular` the tabs scroll with the terminal; use the commands or keys to switch.

A message you send while a chat's agent works is shown under the chat at once, shaded and marked `not read yet`, and stays under what the agent writes and the tools it calls until the agent reads it - at the end of its current step - when it goes into the chat as a normal message, where it was read. `alt+up` takes the messages waiting back into the editor (`src/chat-waiting.ts`). While a skill runs in the chat its own agent is the one at work, and the chat's waits for the whole run: what you type then goes to the skill's agent, shown waiting until it reads it, at the end of its current step - and is in the chat from then, where it was read. The chat's agent is told what you said to the skill when the run ends. A message the skill's agent has not read when the run ends goes to the chat's agent instead.

On macOS, `alt` is Option (⌥), and reaches turri only when the terminal sends Option as Meta - otherwise ⌥N is the dead key for ñ and ⌥1 types `¡`, and nothing reaches turri. turri says so as you open a second chat - not as the sentinel's opens. To turn it on: Ghostty, `macos-option-as-alt = true` in its config; iTerm2, Profiles → Keys → Left Option key: Esc+; Terminal.app, Profiles → Keyboard → Use Option as Meta key; Kitty, `macos_option_as_alt yes`; WezTerm, `send_composed_key_when_left_alt_is_pressed = false`. `/chat` works without it.

- **A hidden chat's questions** wait until you show it, then come up one after another. What it says in passing is said as you show it; what it keeps on the screen - a skill's progress, the job panel - is put back each time; what you had typed in its editor and not sent is still there.
- **The side panel** belongs to the session and stays open when you switch chats. Click `***plain ›` at the right end of the chat tabs to open it; click `***plain ‹` to close it. The button turns pink and spins while turri plans or runs pulses. Its tabs are `***plain`, `pulses` and `notifications`; `× close` also closes it. From the keyboard, `ctrl+h` opens the panel, `p` switches between the map and pulses, and `n` opens notifications. A terminal under 104 columns shows the panel full screen.
- **A long command** - `/regenerate`, planning a module from scratch - does its work in the background once it is under way: the chat, and switching to another, stay free while the planner plans.
- **`ctrl+c`** reaches the chat shown and nothing else: another chat's turn and skill go on, and so do the pulses - `/halt` stops one. A skill stopped keeps its run, for the model to continue with `resume`. At a question - the chat's `ask_user`, a skill's interview - `ctrl+c` declines it, and the asker is told so and goes on - each question it is pressed at, however many in a row. A skill is stopped by `ctrl+c` with no question open. A second press straight after one that stopped something does nothing, so pressing twice to be sure does not leave turri; once the chat is doing nothing, the next one does - with what every other chat is doing. Another front end of the core has the same as `Chat.stop()`, and `Chat.decline()` for a question ([the core's interface](https://github.com/turri-oss/turri-core/blob/main/docs/core.md)).
- **The sentinel** is a chat in the strip like the others, `sentinel`, and never shown by itself: it closes like any chat, and the next pulse that finishes opens it again. Each pulse it checks in a fresh conversation, replacing the one in its tab. With it on, you open up to eight chats - the ninth slot is its. See [the sentinel](sentinel.md).
- **The last chat** of yours is not closed: `/quit` leaves turri. Leaving turri leaves the terminal as it was: the conversation is not written out to it, nor a line on how to resume - the command run is all that stays. `turri --continue` opens the chats again.
- **`/fork`** and **`/reload`** work on the chat shown, as [pi](https://pi.dev)'s do: the chat's history forked, or turri's extension rebuilt in it.
- **A chat shown mid-turn** draws its reply as far as it is written, and follows it from there.

## Coming back

`turri --continue` (`-c`) opens every chat of the last session here again, in their order - the first of yours shown, the others beside it, the sentinel among them. A plain `turri` starts with one fresh chat and deletes nothing: the chats of the sessions before stay on disk, and `--continue` opens the most recent one's - the last session that recorded a chat.

turri records which chats are open in `.turri/chats.json` - a run a session, each chat with its title and [pi](https://pi.dev)'s saved conversation - in a turri project only: a folder that is not one, such as a codebase turri was opened on to capture it, is left as it was, and `turri --continue` there reopens nothing. It keeps the record from piling up:

- **a chat closed** is gone: out of the record, its conversation deleted - it cannot be resumed;
- **a chat nothing was said in** is never recorded;
- **a session's chats** are kept until five newer sessions have recorded theirs, then deleted with their record;
- a session still running is never reopened by another turri.

In [debug mode](config.md#debug-mode) nothing is deleted.

## Where there is one chat

[pi](https://pi.dev)'s print, json and rpc modes - `turri -p "…"`, `--mode json`, `--mode rpc` - and a `turri` given its input on stdin have one chat and record none. So does `npm run chat`, pi with turri's extension loaded from its file. The command line's `turri regenerate`, `conform` and the rest have no chat.

## In a host

A host - turri's desktop app - runs the same session with the core's `createTurri`, opening, closing and showing chats in its own windows: see [running turri in a host](hosting.md).

## How it works

`src/chats.ts` is the session: its chats, their status, which chat a pulse is reported to, and the record (`src/chat-records.ts`). turri's extension is built into each chat's [pi](https://pi.dev) session and links itself to its chat; every tool, command and handler it registers runs inside the chat's scope (`src/chat-scope.ts`), which carries the chat's id - onto the pulses it queues and the ledger's events - and its stack.

In the terminal (`src/chat-terminal.ts`), [pi](https://pi.dev)'s screen shows one session at a time, and replaces it - disposing the old one - on `/new` and `/resume`. turri instead puts the chosen chat's live session in pi's runtime and has the screen drawn from it again, nothing disposed. A hidden chat draws on a stand-in for the screen (`src/chat-ui.ts`) that holds its dialogs, notices and widgets until it is shown. pi has no hooks for this: its classes are patched where `pi-launch.ts` starts it, and `tests/chat-terminal.test.ts` checks they still have what is patched.
