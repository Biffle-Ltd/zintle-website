import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { resolveAppId } from "./appIdFromUrl.ts";

describe("resolveAppId", () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  const useStorage = (value: unknown) =>
    Object.defineProperty(globalThis, "sessionStorage", {
      value,
      configurable: true,
      writable: true,
    });

  beforeEach(() => {
    const data = new Map<string, string>();
    useStorage({
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    });
  });
  afterEach(() => {
    if (original) Object.defineProperty(globalThis, "sessionStorage", original);
    else Reflect.deleteProperty(globalThis, "sessionStorage");
  });

  it("falls back to the organisation's original app", () => {
    assert.equal(resolveAppId("BIFFLE1234", ""), "biffle");
    assert.equal(resolveAppId("ZINTEL1234", ""), "zintle");
    assert.equal(resolveAppId("BIFFLE1234", "?app_id=unknown"), "biffle");
  });

  it("remembers Cheebo when a later page drops app_id", () => {
    assert.equal(resolveAppId("BIFFLE1234", "?app_id=Cheebo"), "cheebo");
    assert.equal(resolveAppId("BIFFLE1234", "?order_uuid=1"), "cheebo");
  });

  it("lets a new app_id replace the remembered one", () => {
    resolveAppId("BIFFLE1234", "?app_id=cheebo");
    assert.equal(resolveAppId("BIFFLE1234", "?app_id=biffle"), "biffle");
    assert.equal(resolveAppId("BIFFLE1234", ""), "biffle");
  });

  it("ignores an app of another organisation", () => {
    assert.equal(resolveAppId("ZINTEL1234", "?app_id=cheebo"), "zintle");
    resolveAppId("BIFFLE1234", "?app_id=cheebo");
    assert.equal(resolveAppId("ZINTEL1234", ""), "zintle");
  });

  it("still reads the URL when storage is blocked", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    useStorage({ getItem: blocked, setItem: blocked });
    assert.equal(resolveAppId("BIFFLE1234", "?app_id=cheebo"), "cheebo");
    assert.equal(resolveAppId("BIFFLE1234", ""), "biffle");
  });
});
