import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it } from "node:test";
import { appHeaders, isCheeboApp, resolveAppId } from "./appIdFromUrl.ts";
import { apiCacheStorageKey } from "./webviewApiCache.ts";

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

  it("shows the Cheebo store design to Cheebo only", () => {
    assert.equal(isCheeboApp("BIFFLE1234"), false);
    assert.equal(isCheeboApp("ZINTEL1234"), false);
    resolveAppId("BIFFLE1234", "?app_id=cheebo");
    assert.equal(isCheeboApp("BIFFLE1234"), true);
    assert.equal(isCheeboApp("ZINTEL1234"), false);
    resolveAppId("BIFFLE1234", "?app_id=biffle");
    assert.equal(isCheeboApp("BIFFLE1234"), false);
  });

  it("keeps Cheebo until the page reloads when storage is blocked", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    useStorage({ getItem: blocked, setItem: blocked });
    assert.equal(resolveAppId("BIFFLE1234", "?app_id=cheebo"), "cheebo");
    assert.equal(resolveAppId("BIFFLE1234", ""), "cheebo");
    assert.equal(resolveAppId("ZINTEL1234", ""), "zintle");
    assert.equal(resolveAppId("BIFFLE1234", "?app_id=biffle"), "biffle");
  });

  const openPage = (search: string) => {
    const globals = globalThis as unknown as { window?: unknown };
    globals.window = { location: { search } };
  };
  afterEach(() => {
    delete (globalThis as { window?: unknown }).window;
  });

  it("sends X-App-ID for Cheebo and leaves Biffle and Zintle requests as they were", () => {
    for (const search of ["", "?app_id=biffle"]) {
      openPage(search);
      assert.deepEqual(appHeaders("BIFFLE1234"), {
        "X-Organisation-ID": "BIFFLE1234",
      });
    }
    openPage("?app_id=zintle");
    assert.deepEqual(appHeaders("ZINTEL1234"), {
      "X-Organisation-ID": "ZINTEL1234",
    });
    openPage("?app_id=cheebo");
    assert.deepEqual(appHeaders("BIFFLE1234"), {
      "X-Organisation-ID": "BIFFLE1234",
      "X-App-ID": "cheebo",
    });
  });

  it("never reads Biffle's cached packs on a Cheebo page", () => {
    openPage("?app_id=biffle");
    const biffle = apiCacheStorageKey("packs", "BIFFLE1234", "T");
    openPage("?app_id=cheebo");
    const cheebo = apiCacheStorageKey("packs", "BIFFLE1234", "T");
    assert.notEqual(biffle, cheebo);
    assert.match(biffle, /^znw\.v4\.packs\.BIFFLE1234\.h/);
  });
});
