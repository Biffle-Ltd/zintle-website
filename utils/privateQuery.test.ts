import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, it } from "node:test";
import vm from "node:vm";
import {
  clearAllJwtStorage,
  resolvePageAuthToken,
  setJwtForOrganisation,
} from "./authStorage.ts";
import {
  PRIVATE_QUERY_KEYS,
  PRIVATE_QUERY_STORAGE_KEY,
  readQueryWithPrivate,
  setPrivateToken,
} from "./privateQuery.ts";

const BOOT = fs.readFileSync(path.join(process.cwd(), "znw-boot.js"), "utf8");

class MemoryStorage {
  data = new Map<string, string>();
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
}

const globals = globalThis as Record<string, unknown>;

/** Runs the real boot script for a page visit, then exposes it to site code. */
function visit(
  href: string,
  opts: { type?: string; session?: MemoryStorage; local?: MemoryStorage } = {},
) {
  const url = new URL(href, "https://www.zintle.ai");
  const location = {
    pathname: url.pathname,
    search: url.search,
    hash: url.hash,
  };
  const session = opts.session ?? new MemoryStorage();
  const local = opts.local ?? new MemoryStorage();
  const requests: Array<{ url: string; auth?: string }> = [];
  const appIds: Array<string | undefined> = [];
  const element = () => ({ setAttribute() {}, style: {} });
  const window: Record<string, unknown> = {
    location,
    localStorage: local,
    sessionStorage: session,
    history: {
      state: null,
      replaceState(_state: unknown, _title: string, next: string) {
        const to = new URL(next, "https://www.zintle.ai");
        location.pathname = to.pathname;
        location.search = to.search;
        location.hash = to.hash;
      },
    },
    addEventListener() {},
  };
  vm.runInNewContext(`${BOOT}\nwindow.__ZNW.bootHead();`, {
    window,
    URLSearchParams,
    performance: {
      getEntriesByType: () => [{ type: opts.type ?? "navigate" }],
    },
    document: {
      createElement: element,
      getElementById: () => null,
      querySelector: () => null,
      head: { appendChild() {} },
      documentElement: { classList: { add() {} }, setAttribute() {} },
    },
    fetch: (
      requestUrl: string,
      init?: { headers?: { Authorization?: string; "X-App-ID"?: string } },
    ) => {
      requests.push({ url: requestUrl, auth: init?.headers?.Authorization });
      appIds.push(init?.headers?.["X-App-ID"]);
      return Promise.resolve();
    },
  });
  globals.window = window;
  globals.sessionStorage = session;
  globals.localStorage = local;
  return { location, session, local, requests, appIds, window };
}

const USER = encodeURIComponent(
  JSON.stringify({ id: 7, phone_number: "9999900000", email: "a@b.test" }),
);
const DEVICE = encodeURIComponent(JSON.stringify({ device_id: "dev-1" }));
const COINS = `/coins?id=TOKEN.A&organisation_id=BIFFLE1234&user=${USER}&device_info=${DEVICE}&app_info=%7B%7D&quick_recharge=true&fbclid=Fb%2B1`;

describe("private query params", () => {
  afterEach(() => {
    delete globals.window;
    delete globals.sessionStorage;
    delete globals.localStorage;
  });

  it("leaves nothing private in the address and keeps the rest unchanged", () => {
    const { location } = visit(COINS);
    assert.equal(
      location.search,
      "?organisation_id=BIFFLE1234&quick_recharge=true&fbclid=Fb%2B1",
    );
  });

  it("strips keys written with percent-encoding", () => {
    const { location } = visit("/coins?%69d=TOKEN.A&surface=coin_store");
    assert.equal(location.search, "?surface=coin_store");
  });

  it("still uses the token for the early API requests", () => {
    const { requests } = visit(COINS);
    assert.ok(requests.length > 0);
    assert.ok(requests.every((r) => r.auth === "Bearer TOKEN.A"));
  });

  it("gives site code the token and user details", () => {
    const { location } = visit(COINS);
    const query = readQueryWithPrivate(location.search, location.pathname);
    assert.equal(query.get("id"), "TOKEN.A");
    assert.equal(JSON.parse(query.get("user") ?? "").phone_number, "9999900000");
    assert.equal(
      resolvePageAuthToken(location.search, "BIFFLE1234"),
      "TOKEN.A",
    );
  });

  it("survives a reload, which the apps use to retry", () => {
    const first = visit(COINS);
    const again = visit(`/coins${first.location.search}`, {
      type: "reload",
      session: first.session,
    });
    assert.equal(
      resolvePageAuthToken(again.location.search, "BIFFLE1234"),
      "TOKEN.A",
    );
  });

  it("does not carry a token into a new visit or another organisation", () => {
    const first = visit(COINS);
    assert.equal(resolvePageAuthToken("", "ZINTEL1234"), null);
    const other = visit("/coins?organisation_id=BIFFLE1234", {
      session: first.session,
    });
    assert.equal(
      resolvePageAuthToken(other.location.search, "BIFFLE1234"),
      null,
    );
    assert.equal(first.session.getItem(PRIVATE_QUERY_STORAGE_KEY), null);
  });

  it("lets a new login replace the page token", () => {
    const { location } = visit(COINS);
    setJwtForOrganisation("BIFFLE1234", "TOKEN.B");
    assert.equal(
      resolvePageAuthToken(location.search, "BIFFLE1234"),
      "TOKEN.B",
    );
  });

  it("keeps the login when a payment page sends the user back", () => {
    const first = visit(COINS);
    const paid = visit("/payment-status?order_uuid=o1&organisation_id=BIFFLE1234", {
      session: first.session,
    });
    assert.equal(
      resolvePageAuthToken(paid.location.search, "BIFFLE1234"),
      "TOKEN.A",
    );
    const back = visit(`/coins${first.location.search}`, {
      type: "back_forward",
      session: first.session,
    });
    assert.equal(
      resolvePageAuthToken(back.location.search, "BIFFLE1234"),
      "TOKEN.A",
    );
  });

  it("keeps a login when localStorage is blocked", () => {
    const local = new MemoryStorage();
    local.setItem = () => {
      throw new Error("blocked");
    };
    const { location } = visit(COINS, { local });
    setJwtForOrganisation("BIFFLE1234", "TOKEN.B");
    assert.equal(
      resolvePageAuthToken(location.search, "BIFFLE1234"),
      "TOKEN.B",
    );
  });

  it("keeps ShareChat off the store pages only", () => {
    const off = (path: string) => {
      const { window } = visit(path);
      return (window.__ZNW_BOOT as { noShareChat: boolean }).noShareChat;
    };
    for (const path of ["/coins", "/coins/history", "/payment-status", "/welcome-back-offer"]) {
      assert.equal(off(path), true, path);
    }
    for (const path of ["/campaign", "/subscriptions", "/"]) {
      assert.equal(off(path), false, path);
    }
  });

  it("logs out fully", () => {
    const { location } = visit(COINS);
    clearAllJwtStorage();
    assert.equal(resolvePageAuthToken(location.search, "BIFFLE1234"), null);
  });

  it("keeps a token for the next in-app page", () => {
    visit("/welcome-back-offer");
    setPrivateToken("ZINTEL1234", "TOKEN.C");
    assert.equal(resolvePageAuthToken("", "ZINTEL1234"), "TOKEN.C");
  });

  it("does not mix one user's details with another user's token", () => {
    const { location } = visit(COINS);
    const query = readQueryWithPrivate(
      `${location.search}&id=TOKEN.OTHER`,
      location.pathname,
    );
    assert.equal(query.get("id"), "TOKEN.OTHER");
    assert.equal(query.get("user"), null);
  });

  it("uses the same keys as the boot script", () => {
    assert.ok(
      BOOT.includes(`PRIVATE_KEYS = ${JSON.stringify(PRIVATE_QUERY_KEYS).replaceAll(",", ", ")}`),
    );
    assert.ok(BOOT.includes(`"${PRIVATE_QUERY_STORAGE_KEY}"`));
  });
});

describe("app id in the boot requests", () => {
  afterEach(() => {
    delete globals.window;
    delete globals.sessionStorage;
    delete globals.localStorage;
  });

  const each = (visited: { appIds: Array<string | undefined> }) => {
    assert.ok(visited.appIds.length > 0);
    return [...new Set(visited.appIds)];
  };

  it("names Cheebo on every prefetch, and nothing for Biffle or Zintle", () => {
    const org = "id=T&organisation_id=BIFFLE1234";
    for (const page of ["/coins?", "/welcome-back-offer?", "/subscriptions?plan_id=5&"]) {
      assert.deepEqual(each(visit(`${page}${org}&app_id=cheebo`)), ["cheebo"]);
      assert.deepEqual(each(visit(`${page}${org}&app_id=biffle`)), [undefined]);
      assert.deepEqual(each(visit(`${page}${org}`)), [undefined]);
    }
    assert.deepEqual(
      each(visit("/coins?id=T&organisation_id=ZINTEL1234&app_id=cheebo")),
      [undefined],
    );
  });

  it("keeps Biffle's and Zintle's ShareChat off every Cheebo page", () => {
    const boot = (href: string) =>
      visit(href).window.__ZNW_BOOT as { cheebo: boolean; noShareChat: boolean };
    for (const page of ["/campaign", "/campaign/call", "/subscriptions", "/coins"]) {
      const org = `${page}?organisation_id=BIFFLE1234`;
      const cheebo = boot(`${org}&app_id=cheebo`);
      assert.deepEqual([cheebo.cheebo, cheebo.noShareChat], [true, true], page);
      const biffle = boot(`${org}&app_id=biffle`);
      assert.deepEqual([biffle.cheebo, biffle.noShareChat], [false, page === "/coins"], page);
    }
  });

  it("keeps Cheebo on the payment return and on reload, not on a new visit", () => {
    const { session } = visit("/coins?id=T&organisation_id=BIFFLE1234&app_id=cheebo");
    visit("/payment-status?order_id=1&organisation_id=BIFFLE1234", { session });
    assert.equal(session.getItem("znw_app_id"), "cheebo");
    const plain = "/coins?id=T&organisation_id=BIFFLE1234";
    assert.deepEqual(each(visit(plain, { session, type: "reload" })), ["cheebo"]);
    assert.deepEqual(each(visit(plain, { session })), [undefined]);
    assert.equal(session.getItem("znw_app_id"), null);
  });
});
