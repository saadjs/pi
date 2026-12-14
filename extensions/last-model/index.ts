import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

// Pi creates a new extension instance for each session.
let pending: { provider: string; id: string; target?: string } | undefined;

export default function (pi: ExtensionAPI) {
  async function select(ctx: ExtensionContext, provider: string, id: string) {
    if (ctx.model?.provider === provider && ctx.model.id === id) return true;
    const model = ctx.modelRegistry.find(provider, id);
    if (model && (await pi.setModel(model))) return true;
    ctx.ui.notify(`Model unavailable: ${provider}/${id}`, "warning");
    return false;
  }

  pi.on("session_shutdown", (event, ctx) => {
    if (event.reason !== "new" || !ctx.model) return;
    const { provider, id } = ctx.model;
    pending = { provider, id, target: event.targetSessionFile };
  });

  pi.on("session_start", async (event, ctx) => {
    if (
      event.reason !== "new" ||
      !pending ||
      pending.target !== ctx.sessionManager.getSessionFile()
    )
      return;
    const { provider, id } = pending;
    pending = undefined;
    await select(ctx, provider, id);
  });

  pi.registerCommand("default-model", {
    description: "Switch to the default model from Pi settings",
    handler: async (_args, ctx) => {
      const { defaultProvider, defaultModel } = pi.getSettings();
      if (!defaultProvider || !defaultModel) {
        return ctx.ui.notify("Press Ctrl+S in /model to save a default model.", "warning");
      }
      if (await select(ctx, defaultProvider, defaultModel)) {
        ctx.ui.notify(`Model: ${defaultProvider}/${defaultModel}`, "info");
      }
    },
  });
}
