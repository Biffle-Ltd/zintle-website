import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { maskLoginPhone } from "./loginContactStorage.ts";

describe("maskLoginPhone", () => {
  it("keeps the country code and the last four digits", () => {
    assert.equal(maskLoginPhone("91", "9876501234"), "+91 ******1234");
    assert.equal(maskLoginPhone("+91", "1234"), "+91 1234");
    assert.equal(maskLoginPhone("", "12"), "");
  });
});
