import { spawn } from "node:child_process";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

function caffeinate() {
  const child = spawn("/usr/bin/caffeinate", ["-i", "-t", "300"], { stdio: "ignore" });
  child.on("error", (error) => console.warn("keep-awake:", error.message));
  child.unref();
  return () => child.kill();
}

export function registerKeepAwake(pi: ExtensionAPI, acquire: () => () => void) {
  let release: (() => void) | undefined;
  let renewal: NodeJS.Timeout | undefined;
  let grace: NodeJS.Timeout | undefined;
  let working = false;
  let subagents = 0;

  function stop() {
    clearTimeout(grace);
    clearInterval(renewal);
    release?.();
    release = undefined;
  }

  function update() {
    clearTimeout(grace);
    if (!working && !subagents) {
      if (release) grace = setTimeout(stop, 30_000).unref();
      return;
    }
    if (release) return;
    release = acquire();
    renewal = setInterval(() => {
      release?.();
      release = acquire();
    }, 240_000).unref();
  }

  pi.on("agent_start", () => {
    working = true;
    update();
  });
  pi.on("agent_settled", () => {
    working = false;
    update();
  });
  // Sent by @saadjs/pi-subagent with the number of background subagents.
  const unsubscribe = pi.events.on("subagents", (count) => {
    subagents = count as number;
    update();
  });

  pi.on("session_shutdown", () => {
    // Subagents still report while they shut down, which must not acquire again.
    unsubscribe();
    stop();
  });
}

export default function (pi: ExtensionAPI) {
  if (process.platform === "darwin") registerKeepAwake(pi, caffeinate);
}
