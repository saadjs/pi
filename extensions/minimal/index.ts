import { existsSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  AssistantMessageComponent,
  getAgentDir,
  ToolExecutionComponent,
  type ExtensionAPI,
  type ExtensionContext,
  type SessionEntry,
} from "@earendil-works/pi-coding-agent";

type AssistantMessage = Parameters<AssistantMessageComponent["updateContent"]>[0];

function toolRow(message: AssistantMessage) {
  if (message.stopReason !== "stop" && message.stopReason !== "toolUse") return;
  for (const block of message.content) {
    if (block.type === "toolCall") return block.id;
  }
}

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function toolLabel(count: number) {
  return count === 1 ? "tool" : "tools";
}

export default function minimal(pi: ExtensionAPI) {
  const disabled = join(getAgentDir(), "minimal.disabled");
  let enabled = !existsSync(disabled);
  const active = new Map<string, string>();
  let started: number | undefined;
  let count = 0;
  let timer: NodeJS.Timeout | undefined;

  function updateSpinner(ctx: ExtensionContext) {
    if (!enabled || started === undefined) {
      if (timer) ctx.ui.setWorkingMessage();
      clearInterval(timer);
      timer = undefined;
      return;
    }
    timer ??= setInterval(() => updateSpinner(ctx), 1000).unref();
    const seconds = Math.floor((performance.now() - started) / 1000);
    const time = `${pad(Math.floor(seconds / 60))}:${pad(seconds % 60)}`;
    const total = `${pad(count)} ${toolLabel(count).padEnd(5)}`;
    const tool = [...active.values()].at(-1) ?? "Working";
    ctx.ui.setWorkingMessage(`${time} · ${total} · ${tool}`);
  }

  function stopSpinner(ctx: ExtensionContext) {
    started = undefined;
    active.clear();
    updateSpinner(ctx);
  }

  pi.on("agent_start", (_, ctx) => {
    if (!ctx.hasUI) return;
    started = performance.now();
    count = 0;
    updateSpinner(ctx);
  });

  pi.on("tool_execution_start", ({ toolCallId, toolName, parentToolCallId }, ctx) => {
    if (started === undefined) return;
    // The parent call already returned: this is background work, such as a subagent's.
    if (parentToolCallId && !active.has(parentToolCallId)) return;
    count++;
    active.set(toolCallId, toolName);
    updateSpinner(ctx);
  });

  pi.on("tool_execution_end", ({ toolCallId }, ctx) => {
    if (active.delete(toolCallId)) updateSpinner(ctx);
  });

  // The last tool-bearing row owns the summary, even if it has no text.
  const summaries = new Map<string, string>();
  function indexAnswer(ctx: ExtensionContext, entry?: SessionEntry) {
    if (entry?.type !== "message") return;
    const answer = entry.message;
    if (answer.role !== "assistant" || answer.stopReason !== "stop" || toolRow(answer)) return;
    if (!answer.content.some((block) => block.type === "text" && block.text.trim())) return;

    // Walk only this answer's tool calls, using the same path for live and replayed turns.
    let row: string | undefined;
    let tools = 0;
    let start = answer.timestamp;
    let id = entry.parentId;
    while (id) {
      const parent = ctx.sessionManager.getEntry(id);
      if (!parent) break;
      id = parent.parentId;
      if (parent.type !== "message" || parent.message.role === "toolResult") continue;
      const { message } = parent;
      if (message.role !== "assistant") break;
      const key = toolRow(message);
      if (!key) break;
      row ??= key;
      start = message.timestamp;
      tools += message.content.filter((block) => block.type === "toolCall").length;
    }
    if (!row) return;
    const seconds = Math.round((Date.parse(entry.timestamp) - start) / 1000);
    const duration = seconds >= 0 ? ` · ${seconds}s` : "";
    summaries.set(row, ` ▸ ${tools} ${toolLabel(tools)}${duration}`);
  }

  function rebuildSummaries(ctx: ExtensionContext) {
    summaries.clear();
    for (const entry of ctx.sessionManager.getBranch()) indexAnswer(ctx, entry);
  }

  pi.on("turn_end", ({ messageEntryId }, ctx) => {
    if (ctx.hasUI) indexAnswer(ctx, ctx.sessionManager.getEntry(messageEntryId));
  });
  pi.on("agent_end", (_, ctx) => stopSpinner(ctx));
  pi.on("session_tree", (_, ctx) => {
    if (ctx.hasUI) rebuildSummaries(ctx);
  });

  const tool = ToolExecutionComponent.prototype;
  let renderTool: typeof tool.render;
  const assistant = AssistantMessageComponent.prototype;
  let renderAssistant: typeof assistant.render;
  pi.on("session_start", (_, ctx) => {
    if (!ctx.hasUI) return;
    const { ui } = ctx;
    rebuildSummaries(ctx);
    renderAssistant = assistant.render;
    assistant.render = function (width) {
      if (!enabled || width < 6) return renderAssistant.call(this, width);
      // Pi keeps these on the component across streaming, replay and invalidation.
      const message: AssistantMessage | undefined = this["lastMessage"];
      const row = message && toolRow(message);
      if (!row && !this["isStreaming"]) return renderAssistant.call(this, width);

      const bar = ui.theme.fg("dim", " │");
      const muted = ui.theme.getFgAnsi("muted");
      const lines = renderAssistant.call(this, width - 2).map((line, i) => {
        if (i === 0) return line;
        // Inline Markdown colors reset the foreground after each span.
        return bar + ui.theme.fg("muted", line.replaceAll("\x1b[39m", muted));
      });
      const summary = row && summaries.get(row);
      if (summary && !ui.getToolsExpanded()) {
        lines.push("", ui.theme.fg("muted", summary.slice(0, width)));
      }
      return lines;
    };
    if (enabled) ui.setHiddenThinkingLabel("");
    renderTool = tool.render;
    tool.render = function (width) {
      return enabled && !ui.getToolsExpanded() ? [] : renderTool.call(this, width);
    };
  });

  pi.on("session_shutdown", (_, ctx) => {
    if (!ctx.hasUI) return;
    stopSpinner(ctx);
    tool.render = renderTool;
    assistant.render = renderAssistant;
    summaries.clear();
    if (enabled) ctx.ui.setHiddenThinkingLabel();
  });

  pi.registerCommand("minimal", {
    description: "Toggle minimal transcript (Ctrl+O peeks at tools)",
    handler: async (_, ctx) => {
      if (!ctx.hasUI) return;
      if (enabled) writeFileSync(disabled, "");
      else rmSync(disabled, { force: true });
      enabled = !enabled;
      updateSpinner(ctx);
      ctx.ui.setHiddenThinkingLabel(enabled ? "" : undefined);
      if (enabled) ctx.ui.setToolsExpanded(false);
      ctx.ui.notify(enabled ? "Minimal on · Ctrl+O shows tools" : "Minimal off");
    },
  });
}
