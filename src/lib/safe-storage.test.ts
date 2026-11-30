import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { compactPersistedPayload, createSafeStorage } from "./safe-storage";

describe("safe-storage", () => {
  it("strips heavy base64 receipt and goal images when compacting backup payloads", () => {
    const bigBlob = "data:image/jpeg;base64," + "A".repeat(8000);
    const raw = JSON.stringify({
      state: {
        userName: "An",
        transactions: [
          { id: "t1", amount: 50000, receipt: bigBlob },
          { id: "t2", amount: 25000 },
        ],
        goals: [{ id: "g1", name: "Laptop", image: bigBlob }],
      },
      version: 0,
    });

    const compacted = compactPersistedPayload(raw);
    assert.ok(compacted);
    const parsed = JSON.parse(compacted);
    assert.equal(parsed.state.userName, "An");
    assert.equal(parsed.state.transactions[0].amount, 50000);
    assert.equal(parsed.state.transactions[0].receipt, undefined);
    assert.equal(parsed.state.goals[0].name, "Laptop");
    assert.equal(parsed.state.goals[0].image, undefined);
  });

  it("retries with compacted payload when backing storage throws QuotaExceededError", () => {
    const data = new Map<string, string>();
    const mockStorage = {
      length: 0,
      clear: () => data.clear(),
      key: () => null,
      getItem: (k: string) => data.get(k) ?? null,
      removeItem: (k: string) => {
        data.delete(k);
      },
      setItem: (k: string, v: string) => {
        if (v.length > 2000) {
          throw new DOMException("Quota exceeded", "QuotaExceededError");
        }
        data.set(k, v);
      },
    } satisfies Storage;

    const safe = createSafeStorage(() => mockStorage);
    const bigBlob = "data:image/jpeg;base64," + "B".repeat(5000);
    const payload = JSON.stringify({
      state: {
        transactions: [{ id: "t1", amount: 90000, receipt: bigBlob }],
        goals: [],
      },
      version: 0,
    });

    assert.doesNotThrow(() => safe.setItem("figo-v1", payload));
    const saved = safe.getItem("figo-v1");
    assert.ok(typeof saved === "string");
    assert.equal(JSON.parse(saved).state.transactions[0].amount, 90000);
    assert.equal(JSON.parse(saved).state.transactions[0].receipt, undefined);
  });
});
