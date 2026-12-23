# @saadjs/pi-subagent

One tool, `subagent({ task, model? })`, that lets Pi hand work to a fresh agent. No agent files, roles or configuration.

```text
Use subagents to find out how auth works and how caching works, in parallel.
```

Pi runs parallel tasks by calling the tool several times in one message. The parent waits for all of them, and only their final answers enter its context.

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
- **Cache-friendly:** the tool definition never changes, and results are appended like any other tool result, so the parent's cached prompt stays valid.
- **Costs are counted:** subagent responses show up in the footer and `/session`.
- **Esc stops everything:** aborting the parent aborts its subagents.

Subagents run in-process and are not saved as sessions. Your other extensions are not loaded inside them, only their tools are shared. Parallel subagents share stateful tools too, such as one browser behind an MCP server.
