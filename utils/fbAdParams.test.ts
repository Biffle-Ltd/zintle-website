import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readAdParamsFromSearch, rememberAdParams } from "./fbAdParams.ts";

describe("readAdParamsFromSearch", () => {
  it("reads the six ad parameters from the landing URL", () => {
    const search =
      "?campaign_id=111&campaign_name=Installs+IN&adset_id=222" +
      "&adset_name=Men%2018-34&ad_id=333&ad_name=Video+A&fbclid=click-1";
    assert.deepEqual(readAdParamsFromSearch(search, "click-1"), {
      campaign_id: "111",
      campaign_name: "Installs IN",
      adset_id: "222",
      adset_name: "Men 18-34",
      ad_id: "333",
      ad_name: "Video A",
    });
  });

  it("gives nothing when the URL has no ad parameters", () => {
    assert.deepEqual(readAdParamsFromSearch("?fbclid=click-1&plan_id=4", "click-1"), {});
    assert.deepEqual(readAdParamsFromSearch("", "click-1"), {});
  });

  it("drops blank values and macros Meta did not fill in", () => {
    const search = "?campaign_id={{campaign.id}}&adset_id=%20%20&ad_id=333";
    assert.deepEqual(readAdParamsFromSearch(search, "click-1"), { ad_id: "333" });
  });

  it("ignores a URL that belongs to a different click", () => {
    const search = "?fbclid=other-click&campaign_id=111";
    assert.deepEqual(readAdParamsFromSearch(search, "click-1"), {});
  });

  it("reads the URL when it no longer carries the fbclid", () => {
    assert.deepEqual(readAdParamsFromSearch("?campaign_id=111", "click-1"), {
      campaign_id: "111",
    });
  });

  it("accepts meta_campaign_id from older ad links", () => {
    assert.deepEqual(readAdParamsFromSearch("?meta_campaign_id=999", "click-1"), {
      campaign_id: "999",
    });
    assert.deepEqual(
      readAdParamsFromSearch("?campaign_id=111&meta_campaign_id=999", "click-1"),
      { campaign_id: "111" },
    );
  });
});

function memoryStore(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}

describe("rememberAdParams", () => {
  const KEY = "ad_params";

  it("saves URL parameters and returns them", () => {
    const store = memoryStore();
    const found = rememberAdParams(store, KEY, "ORG:click-1", { ad_id: "333" });
    assert.deepEqual(found, { ad_id: "333" });
    assert.deepEqual(JSON.parse(store.data.get(KEY) ?? ""), {
      "ORG:click-1": { ad_id: "333" },
    });
  });

  it("returns the saved copy once the URL has lost the parameters", () => {
    const store = memoryStore();
    rememberAdParams(store, KEY, "ORG:click-1", { campaign_id: "111" });
    assert.deepEqual(rememberAdParams(store, KEY, "ORG:click-1", {}), {
      campaign_id: "111",
    });
  });

  it("keeps each click's parameters apart", () => {
    const store = memoryStore();
    rememberAdParams(store, KEY, "ORG:click-1", { campaign_id: "111" });
    rememberAdParams(store, KEY, "ORG:click-2", { campaign_id: "222" });
    assert.deepEqual(rememberAdParams(store, KEY, "ORG:click-1", {}), {
      campaign_id: "111",
    });
    assert.deepEqual(rememberAdParams(store, KEY, "ORG:click-3", {}), {});
  });

  it("drops saved entries that are not known ad parameters", () => {
    const store = memoryStore({
      [KEY]: JSON.stringify({
        "ORG:click-1": { fbclid: "someone-else", ad_id: 7, campaign_id: "111" },
      }),
    });
    assert.deepEqual(rememberAdParams(store, KEY, "ORG:click-1", {}), {
      campaign_id: "111",
    });
  });

  it("treats unreadable saved data as empty", () => {
    for (const broken of ["not json", "null", "[1,2]", '"text"']) {
      const store = memoryStore({ [KEY]: broken });
      assert.deepEqual(rememberAdParams(store, KEY, "ORG:click-1", {}), {});
      assert.deepEqual(
        rememberAdParams(store, KEY, "ORG:click-1", { ad_id: "333" }),
        { ad_id: "333" },
      );
    }
  });

  it("still returns URL parameters when the store cannot be written", () => {
    const store = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    assert.deepEqual(rememberAdParams(store, KEY, "ORG:click-1", { ad_id: "333" }), {
      ad_id: "333",
    });
  });

  it("returns URL parameters when the store cannot be read", () => {
    const store = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => undefined,
    };
    assert.deepEqual(rememberAdParams(store, KEY, "ORG:click-1", { ad_id: "333" }), {
      ad_id: "333",
    });
    assert.deepEqual(rememberAdParams(store, KEY, "ORG:click-1", {}), {});
  });
});
