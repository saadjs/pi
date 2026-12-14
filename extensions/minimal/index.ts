import { existsSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  getAgentDir,
  ToolExecutionComponent,
  type ExtensionAPI,
  type ExtensionContext,
} from "@earendil-works/pi-coding-agent";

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
    const time = `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
    const total = `${String(count).padStart(2)} ${count === 1 ? "tool " : "tools"}`;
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

  pi.on("tool_execution_start", ({ toolCallId, toolName }, ctx) => {
    if (started === undefined) return;
    count++;
    active.set(toolCallId, toolName);
    updateSpinner(ctx);
  });

  pi.on("tool_execution_end", ({ toolCallId }, ctx) => {
    if (active.delete(toolCallId)) updateSpinner(ctx);
  });

  pi.on("agent_end", (_, ctx) => stopSpinner(ctx));

  // Hide the entire row, including image previews and padding, until Ctrl+O.
  const proto = ToolExecutionComponent.prototype;
  let render: typeof proto.render;
  pi.on("session_start", (_, { hasUI, ui }) => {
    if (!hasUI) return;
    if (enabled) ui.setHiddenThinkingLabel("");
    render = proto.render;
    proto.render = function (width) {
      return enabled && !ui.getToolsExpanded() ? [] : render.call(this, width);
    };
  });

  pi.on("session_shutdown", (_, ctx) => {
    if (!ctx.hasUI) return;
    stopSpinner(ctx);
    proto.render = render;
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
