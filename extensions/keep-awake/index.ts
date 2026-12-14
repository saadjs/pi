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

  function stop() {
    clearTimeout(grace);
    clearInterval(renewal);
    release?.();
    release = undefined;
  }

  pi.on("agent_start", () => {
    clearTimeout(grace);
    if (release) return;
    release = acquire();
    renewal = setInterval(() => {
      release?.();
      release = acquire();
    }, 240_000).unref();
  });

  pi.on("agent_settled", () => {
    clearTimeout(grace);
    if (release) grace = setTimeout(stop, 30_000).unref();
  });

  pi.on("session_shutdown", stop);
}

export default function (pi: ExtensionAPI) {
  if (process.platform === "darwin") registerKeepAwake(pi, caffeinate);
}
