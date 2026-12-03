import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  formatPublicCount,
  formatStatsAsOf,
  parsePublicStats,
  proofItems,
} from "./zintleStats.ts";

describe("formatPublicCount", () => {
  it("keeps small counts exact and floors larger ones", () => {
    assert.equal(formatPublicCount(12), "12");
    assert.equal(formatPublicCount(212), "212");
    assert.equal(formatPublicCount(5440), "5.4k+");
    assert.equal(formatPublicCount(2844), "2.8k+");
    assert.equal(formatPublicCount(99999), "99.9k+");
    assert.equal(formatPublicCount(1000000), "10L+");
    assert.equal(formatPublicCount(1234567), "12.3L+");
    assert.equal(formatPublicCount(15000000), "1.5Cr+");
  });

  it("drops values that are not counts", () => {
    assert.equal(formatPublicCount(-1), "");
    assert.equal(formatPublicCount(Number.NaN), "");
  });
});

describe("parsePublicStats", () => {
  it("reads the live payload and hides null fields", () => {
    const stats = parsePublicStats({
      asOf: "2026-12-02",
      timezone: "Asia/Kolkata",
      conversations: 5440,
      people: 2844,
      peopleWhoCameBack: 212,
      livePersonas: 12,
    });
    assert.ok(stats);
    assert.deepEqual(proofItems(stats), [
      { value: "5.4k+", label: "conversations" },
      { value: "2.8k+", label: "people" },
    ]);
    assert.equal(formatStatsAsOf(stats.asOf), "2 Dec 2026");
  });

  it("ignores an empty ledger and bad numbers", () => {
    assert.equal(
      parsePublicStats({
        asOf: null,
        conversations: null,
        people: null,
        peopleWhoCameBack: null,
        livePersonas: null,
      }),
      null,
    );
    const stats = parsePublicStats({
      asOf: "2026-12-02",
      conversations: "5440",
      people: null,
      peopleWhoCameBack: -4,
      livePersonas: 12,
    });
    assert.equal(stats?.livePersonas, 12);
    assert.deepEqual(proofItems(stats!), []);
  });
});
