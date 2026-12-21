import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { setImmediate as flush } from "node:timers/promises";
import { watchTaskPresence } from "../lib/useTaskPresence";

function setup(t: TestContext, send: typeof fetch) {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: 100000 });
  const drawer = Object.assign(new EventTarget(), { open: true });
  const doc = Object.assign(new EventTarget(), { visibilityState: "visible" });
  const win = Object.assign(new EventTarget(), { setInterval });
  Object.assign(globalThis, { document: doc, window: win });
  t.mock.method(globalThis, "fetch", send);
  t.after(() => {
    Reflect.deleteProperty(globalThis, "window");
    Reflect.deleteProperty(globalThis, "document");
  });
  const open = () =>
    watchTaskPresence("task", drawer as HTMLDialogElement, false, () => {});
  const advance = async (ms: number) => {
    t.mock.timers.tick(ms);
    await flush();
  };
  return { drawer, doc, win, open, advance };
}

const ok = () => Response.json({ available: true, participants: [] });

test("a stalled heartbeat queues only one departure through hide, close and cleanup", async (t) => {
  const calls: string[] = [];
  let finish!: (response: Response) => void;
  const { drawer, doc, win, open, advance } = setup(t, async (_, init) => {
    assert.ok(init?.signal);
    calls.push(JSON.parse(String(init.body)).state);
    if (calls.length === 1)
      return new Promise<Response>((resolve) => {
        finish = resolve;
      });
    return ok();
  });
  const stop = open();
  for (let i = 0; i < 10; i++) {
    for (const state of ["hidden", "visible"]) {
      doc.visibilityState = state;
      doc.dispatchEvent(new Event("visibilitychange"));
    }
  }
  drawer.dispatchEvent(new Event("close"));
  win.dispatchEvent(new Event("pagehide"));
  stop();
  finish(ok());
  await flush();
  await advance(60000);
  assert.deepEqual(calls, ["viewing", "left"]);
  assert.equal(getEventListeners(doc, "visibilitychange").length, 0);
  assert.equal(getEventListeners(win, "pagehide").length, 0);
  for (const name of ["input", "change", "submit", "close"])
    assert.equal(getEventListeners(drawer, name).length, 0);
});

test("closing cancels a pending read and still sends departure", async (t) => {
  let aborted = false,
    left = false;
  const { open, advance } = setup(t, async (_, init) => {
    if (init?.body) {
      left = JSON.parse(String(init.body)).state === "left";
      return ok();
    }
    return new Promise<Response>((_, reject) =>
      init!.signal!.addEventListener(
        "abort",
        () => {
          aborted = true;
          reject(new Error("aborted"));
        },
        { once: true },
      ),
    );
  });
  const stop = open();
  await flush();
  await advance(3000);
  stop();
  await flush();
  assert.ok(aborted && left);
});

test("Retry-After pauses reads and writes across drawer reopen", async (t) => {
  let calls = 0;
  const { open, advance } = setup(t, async () =>
    ++calls === 1
      ? Response.json(
          { message: "wait" },
          { status: 429, headers: { "Retry-After": "40" } },
        )
      : ok(),
  );
  const stop = open();
  await flush();
  await advance(10000);
  stop();
  await flush();
  const close = open();
  await advance(29000);
  assert.equal(calls, 1);
  await advance(1000);
  assert.equal(calls, 2);
  close();
  await flush();
});
