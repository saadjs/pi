import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { test, type TestContext } from "node:test";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { registerKeepAwake } from "../index.ts";

function setup(t: TestContext) {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const bus = new EventEmitter();
  const events = {
    emit: (name: string, data: unknown) => bus.emit(name, data),
    on(name: string, handler: (data: unknown) => void) {
      bus.on(name, handler);
      return () => bus.off(name, handler);
    },
  };
  const pi = Object.assign(new EventEmitter(), { events });
  const release = t.mock.fn();
  const acquire = t.mock.fn(() => release);
  registerKeepAwake(pi as unknown as ExtensionAPI, acquire);
  return { pi, acquire, release };
}

test("renews during work, cancels pending release on follow-up, and cleans up", (t) => {
  const { pi, acquire, release } = setup(t);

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

test("stays awake while subagents run after Pi settles", (t) => {
  const { pi, acquire, release } = setup(t);

  pi.emit("agent_start");
  pi.events.emit("subagents", 2);
  pi.emit("agent_settled");
  t.mock.timers.tick(60_000);
  pi.events.emit("subagents", 1);
  t.mock.timers.tick(60_000);
  assert.equal(release.mock.callCount(), 0);

  pi.events.emit("subagents", 0);
  t.mock.timers.tick(30_000);
  assert.equal(release.mock.callCount(), 1);

  pi.events.emit("subagents", 2);
  pi.emit("session_shutdown");
  pi.events.emit("subagents", 1);
  assert.equal(acquire.mock.callCount(), 2);
  assert.equal(release.mock.callCount(), 2);
});
