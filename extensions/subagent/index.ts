import { getSupportedThinkingLevels } from "@earendil-works/pi-ai";
import { writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  createAgentSession,
  DefaultResourceLoader,
  getAgentDir,
  SessionManager,
  SettingsManager,
  truncateHead,
  type ExtensionAPI,
  type ExtensionContext,
} from "@earendil-works/pi-coding-agent";
import { Type } from "typebox";

// Exact names only: Pi's fuzzy `--model` matching could silently pick a different or unknown model.
function resolveModel(name: string, ctx: ExtensionContext) {
  const available = ctx.modelRegistry.getAvailable();
  for (const model of available) {
    const id = `${model.provider}/${model.id}`;
    if (name === id) return { model, thinkingLevel: ctx.thinkingLevel };
    const thinkingLevel = getSupportedThinkingLevels(model).find(
      (level) => name === `${id}:${level}`,
    );
    if (thinkingLevel) return { model, thinkingLevel };
  }
  const known = ctx.scopedModels.length
    ? ctx.scopedModels.map((scoped) => scoped.model)
    : available.filter((model) => model.provider === ctx.model?.provider);
  const ids = known.map((model) => `${model.provider}/${model.id}`).join(", ");
  throw new Error(`Unknown model or unsupported effort "${name}". Models: ${ids}`);
}

export default function subagent(pi: ExtensionAPI) {
  // Everything declared here is static: it is part of the parent's cached prompt prefix.
  pi.registerTool({
    name: "subagent",
    label: "Subagent",
    description:
      "Run a task in a subagent with fresh context. Parallelizable. Only for large independent tasks or when asked.",
    parameters: Type.Object({
      task: Type.String(),
      model: Type.Optional(
        Type.String({
          description: "Only if the user asks: provider/id or provider/id:effort",
        }),
      ),
    }),
    exposure: "model-only",

    async execute(_id, { task, model: name }, signal, onUpdate, ctx) {
      const { model, thinkingLevel } = name ? resolveModel(name, ctx) : ctx;
      const { cwd } = ctx;
      const agentDir = getAgentDir();
      const settingsManager = SettingsManager.create(cwd, agentDir, {
        projectTrusted: ctx.isProjectTrusted(),
      });
      const resourceLoader = new DefaultResourceLoader({
        cwd,
        agentDir,
        settingsManager,
        noExtensions: true,
        appendSystemPrompt: [
          "You are a subagent. Nobody can answer questions, so make reasonable assumptions. Only your final message is returned to the caller: make it complete and concise.",
        ],
      });
      await resourceLoader.reload();

      const { session } = await createAgentSession({
        // Shares credentials and providers registered by other extensions.
        modelRuntime: ctx.modelRegistry["runtime"],
        model,
        thinkingLevel,
        // Respects limits such as `pi --tools read`. Extension tools are not loaded, so their names are ignored.
        tools: pi.getActiveTools(),
        settingsManager,
        resourceLoader,
        sessionManager: SessionManager.inMemory(cwd),
      });

      let calls = 0;
      session.subscribe((event) => {
        if (event.type === "tool_execution_start") {
          const text = `Tool ${++calls}: ${event.toolName}`;
          onUpdate?.({ content: [{ type: "text", text }], details: undefined });
        }
      });
      const abort = () => void session.abort();
      signal?.addEventListener("abort", abort, { once: true });

      try {
        signal?.throwIfAborted();
        await session.prompt(task, { expandPromptTemplates: false });

        const last = session.messages.findLast((message) => message.role === "assistant");
        let text = session.getLastAssistantText() ?? "(no output)";
        const { content, truncated } = truncateHead(text);
        if (truncated) {
          const file = join(tmpdir(), `pi-subagent-${session.sessionId}.md`);
          await writeFile(file, text);
          text = `${content}\n\n[Truncated. Full answer: ${file}]`;
        }
        const isError = last?.stopReason !== "stop";
        if (isError) {
          text = `Subagent failed: ${last?.errorMessage ?? last?.stopReason ?? "no response"}\n\n${text}`;
        }
        return {
          content: [{ type: "text", text }],
          details: undefined,
          isError,
        };
      } finally {
        signal?.removeEventListener("abort", abort);
        // Responses, compaction and cache warming all cost money, including in failed runs.
        for (const entry of session.sessionManager.getEntries()) {
          const source = entry.type === "message" ? entry.message : entry;
          if (!("usage" in source) || !source.usage) continue;
          const used =
            "provider" in source ? source : { provider: model!.provider, model: model!.id };
          pi.appendUsage({
            kind: "subagent",
            provider: used.provider,
            model: used.model,
            usage: source.usage,
          });
        }
        session.dispose();
      }
    },
  });
}
