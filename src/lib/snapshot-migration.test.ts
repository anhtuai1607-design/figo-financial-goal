import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { mergeSnapshotsSafe, migrateUserSnapshot } from "./snapshot-migration";

describe("snapshot-migration", () => {
  it("repairs legacy or partial snapshots without dropping existing user data", () => {
    const legacy = {
      userName: "Minh",
      accounts: [{ id: "acc-1", name: "VCB", type: "bank", initialBalance: 5_000_000 }],
      transactions: [
        {
          id: "tx-1",
          type: "expense",
          amount: 45000.6,
          categoryId: "an_uong",
          accountId: "acc-1",
          date: "2026-12-01T10:00:00.000Z",
          note: "Bún bò",
        },
      ],
      bills: [
        {
          id: "bill-1",
          name: "Internet",
          amount: 220000,
          categoryId: "dien_nuoc",
          accountId: "acc-1",
          dueDay: 99,
          paidMonths: ["2026-11", "2026-11"],
          trashedAt: "2026-11-30T12:00:00.000Z",
        },
      ],
      goals: [{ id: "g-1", name: "Laptop", target: 20_000_000, deadline: "2027-01-01" }],
    };

    const migrated = migrateUserSnapshot(legacy);
    assert.equal(migrated.userName, "Minh");
    assert.equal(migrated.accounts.length, 1);
    assert.equal(migrated.accounts[0]?.color, "1");
    assert.equal(migrated.transactions[0]?.amount, 45001);
    assert.equal(migrated.bills[0]?.dueDay, 31);
    assert.deepEqual(migrated.bills[0]?.paidMonths, ["2026-11"]);
    assert.equal(migrated.bills[0]?.trashedAt, "2026-11-30T12:00:00.000Z");
    assert.equal(migrated.goals[0]?.saved, 0);
    assert.deepEqual(migrated.hiddenCategories, []);
  });

  it("merges pending local edits on top of remote snapshots while preserving remote-only records", () => {
    const remote = {
      userName: "An",
      accounts: [
        { id: "a1", name: "Tiền mặt", type: "cash", initialBalance: 1_000_000, color: "1" },
      ],
      transactions: [
        {
          id: "t-remote",
          type: "income",
          amount: 5_000_000,
          categoryId: "luong",
          accountId: "a1",
          date: "2026-12-01T08:00:00.000Z",
          createdAt: "2026-12-01T08:00:00.000Z",
        },
      ],
      bills: [],
      budgets: [],
      goals: [],
      assistantSessions: [],
      customCategories: [],
      hiddenCategories: ["ca_phe"],
    };

    const local = {
      userName: "An",
      accounts: [
        { id: "a1", name: "Tiền mặt", type: "cash", initialBalance: 1_000_000, color: "1" },
        { id: "a2", name: "MoMo", type: "ewallet", initialBalance: 500_000, color: "2" },
      ],
      transactions: [
        {
          id: "t-local",
          type: "expense",
          amount: 55_000,
          categoryId: "an_uong",
          accountId: "a2",
          date: "2026-12-01T12:30:00.000Z",
          createdAt: "2026-12-01T12:30:00.000Z",
        },
      ],
      bills: [],
      budgets: [],
      goals: [],
      assistantSessions: [],
      customCategories: [],
      hiddenCategories: ["du_lich"],
    };

    const merged = mergeSnapshotsSafe(remote, local);
    assert.equal(merged.accounts.length, 2);
    assert.equal(merged.transactions.length, 2);
    assert.equal(merged.transactions[0]?.id, "t-local");
    assert.equal(merged.transactions[1]?.id, "t-remote");
    assert.deepEqual(merged.hiddenCategories.sort(), ["ca_phe", "du_lich"]);
  });

  it("preserves valid web sources on assistant session messages while filtering invalid URIs", () => {
    const migrated = migrateUserSnapshot({
      assistantSessions: [
        {
          id: "sess-1",
          title: "Tra cứu iPhone",
          createdAt: "2026-12-01T10:00:00.000Z",
          updatedAt: "2026-12-01T10:05:00.000Z",
          messages: [
            { role: "user", content: "Giá iPhone 16?" },
            {
              role: "assistant",
              content: "Thông tin tham khảo...",
              sources: [
                { title: "Apple VN", uri: "https://www.apple.com/vn/" },
                { title: "Bad link", uri: "javascript:alert(1)" },
              ],
            },
          ],
        },
      ],
    });
    const assistantMsg = migrated.assistantSessions[0]?.messages[1];
    assert.deepEqual(assistantMsg?.sources, [
      { title: "Apple VN", uri: "https://www.apple.com/vn/" },
    ]);
  });
});
