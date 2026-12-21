import { describe, expect, it } from "vitest";
import { REFRESH_EVENT, requestDataRefresh, subscribeToRefresh } from "./pull-to-refresh-events";

describe("pull-to-refresh events (#22)", () => {
  it("#22: a pull runs every subscribed page loader", async () => {
    const target = new EventTarget();
    const loaded: string[] = [];
    subscribeToRefresh(() => loaded.push("expenses"), target);
    subscribeToRefresh(() => loaded.push("budgets"), target);
    await requestDataRefresh(target);
    expect(loaded).toEqual(["expenses", "budgets"]);
  });

  it("#22: the refresh waits for async loaders to finish", async () => {
    const target = new EventTarget();
    let finished = false;
    subscribeToRefresh(async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      finished = true;
    }, target);
    await requestDataRefresh(target);
    expect(finished).toBe(true);
  });

  it("#22: one failing loader doesn't stop the others or reject the pull", async () => {
    const target = new EventTarget();
    let otherRan = false;
    subscribeToRefresh(() => {
      throw new Error("boom");
    }, target);
    subscribeToRefresh(async () => Promise.reject(new Error("async boom")), target);
    subscribeToRefresh(() => {
      otherRan = true;
    }, target);
    await expect(requestDataRefresh(target)).resolves.toBeUndefined();
    expect(otherRan).toBe(true);
  });

  it("#22: unsubscribing (page unmount) stops reloads", async () => {
    const target = new EventTarget();
    let calls = 0;
    const unsubscribe = subscribeToRefresh(() => {
      calls += 1;
    }, target);
    await requestDataRefresh(target);
    unsubscribe();
    await requestDataRefresh(target);
    expect(calls).toBe(1);
  });

  it("#22: uses a namespaced window event name", () => {
    expect(REFRESH_EVENT).toBe("spendwise:refresh");
  });
});
