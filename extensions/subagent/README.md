# @saadjs/pi-subagent

A `subagent({ name, task, model? })` tool that lets Pi hand work to a fresh agent in the background while you keep chatting. No agent files, roles or configuration.

```text
Use subagents to find out how auth works and how caching works, in parallel.
```

Pi runs parallel tasks by calling the tool several times. Each call returns immediately, and the footer shows what each subagent is doing, plus the minutes once a step takes longer than one: `subagents: auth (bash) · docs (thinking 2m)`. Only their final answers enter the parent's context: each one arrives as a message once the parent is idle, and the parent responds to it. Ctrl+O expands the answers.

## Follow up

```text
Ask the auth subagent whether that also covers refresh tokens.
```

Pi reuses the subagent's name. A finished or stopped subagent continues with everything it already knows. A running one gets the message after its current step. Subagents are forgotten when you leave or reload the session.

## Stop

Ask Pi to stop one (it has a `stop_subagent({ name })` tool), or run `/stop-subagents <name>`. Without a name, `/stop-subagents` stops all of them, and so does leaving or reloading the session. Esc only interrupts the parent.

## Models

Subagents use your current model and effort. Ask for another one when you want it:

```text
Use 3 subagents on openai/gpt-6.1-terra:low to map this repo, then plan the refactor yourself.
```

To make that a standing preference, add a line to `AGENTS.md`, such as "Use `openai/gpt-6.1-terra:low` for exploration subagents".

## Install

```bash
pi install npm:@saadjs/pi-subagent
```

## How it works

- **Same setup:** a subagent uses the parent's credentials and working directory, plus your context files and skills.
- **Same tools:** built-in, extension and MCP tools, including through `codemode`. Calls run in the parent, so MCP servers are not started again, and permission extensions and limits such as `--tools read` still apply. Subagents cannot start subagents.
- **Cache-friendly:** the tool definitions never change, and results are appended as new messages, so the parent's cached prompt stays valid.
- **Costs are counted:** subagent responses show up in the footer and `/session`.
- **Print mode waits:** `pi -p` and `--mode json` exit after the answer, so there the tool returns the subagent's answer directly.

Subagents run in-process and are not saved as sessions. Your other extensions are not loaded inside them, only their tools are shared. Parallel subagents share stateful tools too, such as one browser behind an MCP server.
