import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test } from "node:test";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { registerKeepAwake } from "../index.ts";

test("renews during work, cancels pending release on follow-up, and cleans up", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const pi = new EventEmitter();
  const release = t.mock.fn();
  const acquire = t.mock.fn(() => release);
  registerKeepAwake(pi as unknown as ExtensionAPI, acquire);

  pi.emit("agent_start");
  assert.equal(acquire.mock.callCount(), 1);
  t.mock.timers.tick(240_000);
  assert.equal(release.mock.callCount(), 1);
  assert.equal(acquire.mock.callCount(), 2);

  pi.emit("agent_settled");
  t.mock.timers.tick(29_999);
  pi.emit("agent_start");
  t.mock.timers.tick(1);
  assert.equal(release.mock.callCount(), 1);
  assert.equal(acquire.mock.callCount(), 2);

  pi.emit("agent_settled");
  t.mock.timers.tick(30_000);
  assert.equal(release.mock.callCount(), 2);

  pi.emit("agent_start");
  pi.emit("session_shutdown");
  assert.equal(release.mock.callCount(), 3);
  t.mock.timers.tick(300_000);
  assert.equal(acquire.mock.callCount(), 3);
});
