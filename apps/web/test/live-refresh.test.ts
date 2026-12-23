import assert from "node:assert/strict";
import test from "node:test";
import { subscribeLiveRefresh } from "../lib/live-records";

test("batched refresh skips unrelated changes, reconciles on ready and stops on cleanup", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const stream = new EventTarget();
  const original = globalThis.EventSource;
  Object.assign(globalThis, {
    EventSource: class {
      addEventListener = stream.addEventListener.bind(stream);
      close() {}
    },
  });
  let calls = 0;
  const change = (entity: string) =>
    stream.dispatchEvent(
      new MessageEvent("change", {
        data: JSON.stringify({ entity, recordId: "demo" }),
      }),
    );
  try {
    const stop = subscribeLiveRefresh(() => {
      calls++;
    }, ["task"]);
    change("task");
    t.mock.timers.tick(200);
    assert.equal(calls, 0);
    change("payment");
    change("payment-result");
    change("new-entity");
    t.mock.timers.tick(200);
    assert.equal(calls, 1);
    stream.dispatchEvent(new Event("ready"));
    t.mock.timers.tick(200);
    assert.equal(calls, 2);
    change("payment");
    stop();
    t.mock.timers.tick(200);
    assert.equal(calls, 2);
  } finally {
    globalThis.EventSource = original;
  }
});
