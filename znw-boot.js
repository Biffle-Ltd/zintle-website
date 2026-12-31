/**
 * WebView first paint + prefetch. Vite inlines this into index.html (blocking).
 * React skeletons call window.__ZNW.*SkeletonHtml so markup cannot drift.
 *
 * Vite replaces `var HOST` with VITE_API_HOST (see vite.config.ts).
 * The string below is the production fallback when that env is unset.
 * Keep org mapping in sync with utils/organisationIdFromUrl.ts.
 * Keep token sanitizing in sync with utils/headerSafeToken.ts.
 * Keep JWT storage keys in sync with utils/authStorage.ts.
 * Keep the private query keys, storage key and record in sync with
 *   utils/privateQuery.ts.
 * Keep the app id rules and storage key in sync with utils/appIdFromUrl.ts.
 * Keep the Biffle and Cheebo store colors in sync with components/storeTheme.tsx.
 * Keep /coins prefetch URLs in sync with coinPacksApi, userProfileApi,
 *   subscriptionPlansApi, and fetchWalletBalance.
 */
(function (window) {
  var HOST = "https://prod.biffle.ai";
  var FA_HREF =
    "https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css";
  var BONE = "znw-skel-bone";
  var WB_CTA = "linear-gradient(90deg,#EF68FF,#7E1AFC)";

  function bone(style) {
    return '<div class="' + BONE + '" style="' + style + '"></div>';
  }

  function repeat(count, html) {
    var out = "";
    for (var i = 0; i < count; i++) out += html;
    return out;
  }

  function headerSafeToken(raw) {
    if (!raw) return "";
    return String(raw).replace(/[\u0100-\uFFFF]/g, "");
  }

  function parseIsCampaign(raw) {
    var v = String(raw || "")
      .trim()
      .toLowerCase();
    return v === "true" || v === "1" || v === "yes";
  }

  function organisationIdFromRaw(rawOrg) {
    if (rawOrg === "ZINTEL1234" || rawOrg === "CAMPAIGN_Z") return "ZINTEL1234";
    if (rawOrg === "BIFFLE1234" || rawOrg === "CAMPAIGN_B") return "BIFFLE1234";
    return "ZINTEL1234";
  }

  function jwtFromStorage(org) {
    try {
      var key = org === "BIFFLE1234" ? "biffle_jwt" : "zintle_jwt";
      return headerSafeToken(window.localStorage.getItem(key));
    } catch (e) {
      return "";
    }
  }

  /* The apps put the login token and user details in the query. Meta and
     ShareChat read location.href themselves, so these must be gone from the
     address bar before their scripts load. */
  var PRIVATE_KEYS = ["id", "user", "device_info", "app_info"];
  var PRIVATE_STORAGE_KEY = "znw_private_query";

  function queryKey(part) {
    var raw = part.split("=")[0].replace(/\+/g, " ");
    try {
      return decodeURIComponent(raw);
    } catch (e) {
      return raw;
    }
  }

  /* A new visit without these params must not pick up an earlier user. */
  function isReloadOrHistoryVisit() {
    try {
      var entry = performance.getEntriesByType("navigation")[0];
      if (entry) return entry.type === "reload" || entry.type === "back_forward";
      return performance.navigation.type === 1 || performance.navigation.type === 2;
    } catch (e) {
      return false;
    }
  }

  function takePrivateQuery(params, org, sameVisit) {
    var record = null;
    var present = PRIVATE_KEYS.some(function (key) {
      return params.has(key);
    });
    if (present) {
      var values = {};
      PRIVATE_KEYS.forEach(function (key) {
        var value = params.get(key);
        if (value) values[key] = value;
      });
      record = { organisationId: org, values: values };
      try {
        window.sessionStorage.setItem(
          PRIVATE_STORAGE_KEY,
          JSON.stringify(record),
        );
      } catch (e) {
        /* private mode: the values last until the page reloads */
      }
      /* Filter the raw text so every other param keeps its exact encoding. */
      var kept = window.location.search
        .slice(1)
        .split("&")
        .filter(function (part) {
          return part && PRIVATE_KEYS.indexOf(queryKey(part)) === -1;
        })
        .join("&");
      try {
        window.history.replaceState(
          window.history.state,
          "",
          window.location.pathname +
            (kept ? "?" + kept : "") +
            window.location.hash,
        );
      } catch (e) {
        /* the page still works with the original address */
      }
    } else {
      try {
        if (sameVisit || isReloadOrHistoryVisit()) {
          var saved = JSON.parse(
            window.sessionStorage.getItem(PRIVATE_STORAGE_KEY) || "null",
          );
          if (saved && saved.values && saved.organisationId === org) {
            record = saved;
          }
        } else {
          window.sessionStorage.removeItem(PRIVATE_STORAGE_KEY);
        }
      } catch (e) {
        /* storage blocked */
      }
    }
    window.__ZNW_PRIVATE_QUERY = record;
    return record ? record.values : {};
  }

  /* Biffle and Cheebo share an organisation. Returns "cheebo" on Cheebo pages,
     else "". A new visit that names no app must not pick up an earlier one. */
  var APP_ID_STORAGE_KEY = "znw_app_id";

  function secondaryAppId(params, org, sameVisit) {
    var known =
      org === "BIFFLE1234" ? ["biffle", "cheebo"] : ["zintle"];
    var app = (params.get("app_id") || "").trim().toLowerCase();
    if (known.indexOf(app) === -1) app = "";
    try {
      if (app) {
        window.sessionStorage.setItem(APP_ID_STORAGE_KEY, app);
      } else if (sameVisit || isReloadOrHistoryVisit()) {
        app = window.sessionStorage.getItem(APP_ID_STORAGE_KEY) || "";
        if (known.indexOf(app) === -1) app = "";
      } else {
        window.sessionStorage.removeItem(APP_ID_STORAGE_KEY);
      }
    } catch (e) {
      /* storage blocked: only the URL names the app */
    }
    return app === "cheebo" ? app : "";
  }

  function detectBoot() {
    var path = (window.location.pathname || "/").replace(/\/+$/, "") || "/";
    var coins = path === "/coins";
    var welcome = path === "/welcome-back-offer";
    var subscriptions = path === "/subscriptions";
    var campaign = path === "/campaign" || path.indexOf("/campaign/") === 0;
    var fbRedirect = path === "/fb-redirect";
    var params = new URLSearchParams(window.location.search);
    var rawOrg = (params.get("organisation_id") || "").trim();
    var org =
      path === "/campaign/call" || path.indexOf("/campaign/call/") === 0
        ? "BIFFLE1234"
        : organisationIdFromRaw(rawOrg);
    var biffle = org === "BIFFLE1234";
    /* A payment gateway sends the user back here, so it is not a new visit. */
    var paymentReturn = path === "/payment-status";
    var privateValues = takePrivateQuery(params, org, paymentReturn);
    var app = secondaryAppId(params, org, paymentReturn);
    var token = headerSafeToken(privateValues.id) || jwtFromStorage(org);
    var boot = {
      coins: coins,
      biffle: biffle,
      cheebo: app === "cheebo",
      qr:
        coins &&
        (params.get("quick_recharge") || "").toLowerCase() === "true",
      welcome: welcome,
      subscriptions: subscriptions,
      campaign: campaign,
      fbRedirect: fbRedirect,
      noShareChat:
        app === "cheebo" ||
        coins ||
        welcome ||
        paymentReturn ||
        path === "/coins/history",
      webview: coins || welcome || subscriptions,
      hasAuth: !!token,
      isCampaign: parseIsCampaign(params.get("is_campaign")),
    };
    return {
      boot: boot,
      token: token,
      params: params,
      org: org,
      app: app,
    };
  }

  function addStylesheet(href, opts) {
    var l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = href;
    if (opts && opts.media) l.media = opts.media;
    if (opts && opts.onload) l.onload = opts.onload;
    document.head.appendChild(l);
  }

  /** Google font that never blocks first paint: text shows in the system font until it lands. */
  function addDeferredFont(id, family) {
    if (document.getElementById(id)) return;
    var preconnect = document.createElement("link");
    preconnect.rel = "preconnect";
    preconnect.href = "https://fonts.gstatic.com";
    preconnect.crossOrigin = "anonymous";
    document.head.appendChild(preconnect);
    var css = document.createElement("link");
    css.id = id;
    css.rel = "stylesheet";
    css.href =
      "https://fonts.googleapis.com/css2?family=" + family + "&display=swap";
    css.media = "print";
    css.onload = function () {
      css.media = "all";
    };
    document.head.appendChild(css);
  }

  /** Idempotent. Keep /coins first paint free of FA; SPA nav can call this later. */
  function ensureFontAwesome(opts) {
    if (document.querySelector('link[data-znw-fa="1"]')) return;
    var fa = document.createElement("link");
    fa.rel = "stylesheet";
    fa.href = FA_HREF;
    fa.setAttribute("data-znw-fa", "1");
    if (opts && opts.defer) {
      fa.media = "print";
      fa.onload = function () {
        this.media = "all";
      };
    }
    document.head.appendChild(fa);
  }

  function injectBootCss() {
    if (document.getElementById("znw-boot-css")) return;
    var style = document.createElement("style");
    style.id = "znw-boot-css";
    style.textContent =
      "@keyframes znw-skel{0%{background-position:100% 0}100%{background-position:-100% 0}}" +
      "@keyframes znw-spin{to{transform:rotate(360deg)}}" +
      ".znw-skel-bone{background-image:linear-gradient(90deg,var(--znw-skel-a,rgba(255,255,255,.1)) 0%,var(--znw-skel-b,rgba(255,255,255,.22)) 50%,var(--znw-skel-a,rgba(255,255,255,.1)) 100%);background-size:200% 100%;animation:znw-skel 1.15s ease-in-out infinite}" +
      "html.znw-coins-webview,html.znw-coins-webview body,html.znw-coins-webview body.font-sans{background:#000d26;font-family:ui-sans-serif,system-ui,-apple-system,sans-serif!important}" +
      "html.znw-quick-recharge,html.znw-quick-recharge body,html.znw-quick-recharge body.font-sans{background:#011735!important}" +
      'html.znw-coins-webview[data-org="biffle"],html.znw-coins-webview[data-org="biffle"] body{background:#fff;--znw-skel-a:rgba(0,0,0,.06);--znw-skel-b:rgba(0,0,0,.12)}' +
      'html.znw-coins-webview[data-app="cheebo"],html.znw-coins-webview[data-app="cheebo"] body{background:#FAF7F0;--znw-skel-a:rgba(99,52,218,.08);--znw-skel-b:rgba(99,52,218,.16)}' +
      "html.znw-welcome-webview,html.znw-welcome-webview body,html.znw-welcome-webview body.font-sans{background:#fff;font-family:ui-sans-serif,system-ui,-apple-system,sans-serif!important;--znw-skel-a:rgba(0,0,0,.06);--znw-skel-b:rgba(0,0,0,.12)}" +
      "html.znw-subs-webview,html.znw-subs-webview body,html.znw-subs-webview body.font-sans{background:#000;font-family:ui-sans-serif,system-ui,-apple-system,sans-serif!important}" +
      "html.znw-campaign-lock,html.znw-campaign-lock body,html.znw-campaign-lock body.font-sans{height:100%;max-height:100dvh;overflow:hidden;overscroll-behavior:none;background:#fff}" +
      "html.znw-campaign-lock #root{min-height:0!important;height:100%!important;max-height:100dvh!important;overflow:hidden}" +
      "html.znw-coins-webview #znw-bg,html.znw-welcome-webview #znw-bg,html.znw-subs-webview #znw-bg,html.znw-campaign-lock #znw-bg{display:none}";
    document.head.appendChild(style);
  }

  function applyDocumentBoot(ctx) {
    var boot = ctx.boot;
    var token = ctx.token;
    var params = ctx.params;
    var org = ctx.org;

    /* Keep in sync with appHeaders in utils/appIdFromUrl.ts. */
    function withAppHeaders(headers) {
      headers["X-Organisation-ID"] = org;
      if (ctx.app) headers["X-App-ID"] = ctx.app;
      return headers;
    }

    injectBootCss();
    document.documentElement.classList.add(
      boot.webview ? "znw-webview" : "znw-marketing",
    );
    if (boot.cheebo) {
      document.documentElement.setAttribute("data-app", "cheebo");
      /* Pages in the store's design. The payment return leads back to it. */
      if (/^\/(coins(\/history)?|payment-status)\/*$/.test(window.location.pathname)) {
        addDeferredFont("znw-plus-jakarta-sans", "Plus+Jakarta+Sans:wght@400;500;600;700;800");
      }
    }
    if (boot.coins) {
      document.documentElement.classList.add("znw-coins-webview");
      if (boot.qr && !boot.biffle) {
        document.documentElement.classList.add("znw-quick-recharge");
      }
      document.documentElement.setAttribute(
        "data-org",
        boot.biffle ? "biffle" : "zintle",
      );
      if (!boot.biffle) {
        /* Same path as utils/coinStoreAssets.ts. Starts before the app bundle. */
        var trialPreload = document.createElement("link");
        trialPreload.rel = "preload";
        trialPreload.as = "image";
        trialPreload.href = "/coin-store/trial-banner-bg.webp";
        document.head.appendChild(trialPreload);

        addDeferredFont("znw-instrument-sans", "Instrument+Sans:wght@400;500;600");
      }
      if (boot.cheebo) {
        var cheeboCoin = document.createElement("link");
        cheeboCoin.rel = "preload";
        cheeboCoin.as = "image";
        cheeboCoin.href = "/coin-store/cheebo-coin.webp";
        document.head.appendChild(cheeboCoin);
      } else if (boot.biffle) {
        var biffleTrial = document.createElement("link");
        biffleTrial.rel = "preload";
        biffleTrial.as = "image";
        biffleTrial.href = "/coin-store/intro/banner-coin-left.svg";
        document.head.appendChild(biffleTrial);
        var biffleTrialRight = document.createElement("link");
        biffleTrialRight.rel = "preload";
        biffleTrialRight.as = "image";
        biffleTrialRight.href = "/coin-store/intro/banner-coin-right.svg";
        document.head.appendChild(biffleTrialRight);
      }
      if (token) {
        try {
          window.__ZNW_WALLET = {
            organisationId: org,
            hasAuth: true,
            promise: fetch(
              HOST + "/api/v1/user_center/details/get-wallet-balance/",
              {
                headers: withAppHeaders({
                  Authorization: "Bearer " + token,
                }),
              },
            ),
          };
        } catch (e) {
          /* invalid headers must not abort boot */
        }
      }
    }
    if (boot.welcome)
      document.documentElement.classList.add("znw-welcome-webview");
    if (boot.subscriptions)
      document.documentElement.classList.add("znw-subs-webview");
    if (boot.campaign)
      document.documentElement.classList.add("znw-campaign-lock");

    var callPath = (window.location.pathname || "/").replace(/\/+$/, "") || "/";
    if (callPath === "/campaign/call" || callPath.indexOf("/campaign/call/") === 0) {
      var callStep = (params.get("step") || "").trim();
      var callHero = "";
      if (callStep === "install") callHero = "/web-call/install-hero.webp";
      else if (callStep === "paywall" || params.get("preview") === "offer")
        callHero = "/web-call/welcome-offer-hero.webp";
      if (callHero) {
        var callPreload = document.createElement("link");
        callPreload.rel = "preload";
        callPreload.as = "image";
        callPreload.href = callHero;
        document.head.appendChild(callPreload);
      }
    }

    /* Marketing CSS paints the navy #znw-bg. Campaign/call must not load it or
       a stalled React chunk leaves a blank dark gradient. The ad redirect page
       styles itself, so it skips the marketing fonts, icons and CSS. */
    if (boot.fbRedirect) {
      /* nothing to load */
    } else if (!boot.webview && !boot.campaign) {
      addStylesheet(
        "https://fonts.googleapis.com/css2?family=Figtree:ital,wght@0,400;0,500;0,600;0,700;0,800;1,800&family=IBM+Plex+Sans:wght@400;500;600;700&family=Inter:wght@300;400;500;600;700;800&family=Outfit:wght@500;700&family=Playfair+Display:ital,wght@0,700;0,900;1,700;1,900&display=swap",
      );
      ensureFontAwesome();
      addStylesheet("/index.css");
    } else if (!boot.coins && !boot.campaign) {
      ensureFontAwesome({ defer: true });
    }

    if (boot.coins) {
      try {
        var packHeaders = withAppHeaders({});
        if (token) packHeaders.Authorization = "Bearer " + token;
        window.__ZNW_COIN_PACKS = {
          organisationId: org,
          hasAuth: !!token,
          promise: fetch(
            HOST + "/api/v1.2/creator_center/details/get-coin-pack-details/",
            { headers: packHeaders },
          ),
        };
      } catch (e) {
        /* invalid headers must not abort fonts / later prefetches */
      }

      /* Keep is_member parsing in sync with utils/coinStoreBootstrap.ts. */
      var isMemberKnown = null;
      var isMemberRaw = params.get("is_member");
      if (isMemberRaw != null && String(isMemberRaw).trim() !== "") {
        var memberVal = String(isMemberRaw).trim().toLowerCase();
        if (memberVal === "true" || memberVal === "1") isMemberKnown = true;
        else if (memberVal === "false" || memberVal === "0") isMemberKnown = false;
      }

      if (token && isMemberKnown !== true) {
        var authJsonHeaders = withAppHeaders({
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        });
        if (isMemberKnown == null) {
          try {
            window.__ZNW_USER_DETAILS = {
              organisationId: org,
              hasAuth: true,
              promise: fetch(
                HOST + "/api/v1/user_center/details/get-user-details/",
                { method: "GET", headers: authJsonHeaders },
              ),
            };
          } catch (e) {
            /* invalid headers must not abort later prefetches */
          }
        }
        try {
          window.__ZNW_SUBSCRIPTION_PACKS = {
            organisationId: org,
            hasAuth: true,
            promise: fetch(
              HOST + "/api/v1/monetization/plans/subscription-packs/",
              { method: "GET", headers: authJsonHeaders },
            ),
          };
        } catch (e) {
          /* invalid headers must not abort later prefetches */
        }
      }
    }
    if (boot.welcome) {
      var heroPreload = document.createElement("link");
      heroPreload.rel = "preload";
      heroPreload.as = "image";
      heroPreload.href = "/welcome-back-offer/hero.png";
      document.head.appendChild(heroPreload);
    }
    if (boot.welcome && token && !params.get("coin_pack")) {
      try {
        window.__ZNW_WELCOME_BACK = {
          organisationId: org,
          hasAuth: true,
          promise: fetch(
            HOST + "/api/v1/creator_center/details/get-welcome-back-offer/",
            {
              method: "GET",
              headers: withAppHeaders({
                "Content-Type": "application/json",
                Authorization: "Bearer " + token,
              }),
            },
          ),
        };
      } catch (e) {
        /* invalid headers must not abort boot */
      }
    }
    if (
      boot.subscriptions &&
      token &&
      params.get("plan_id") &&
      !params.get("plan_details")
    ) {
      try {
        var planId = params.get("plan_id");
        window.__ZNW_PLAN_DETAILS = {
          organisationId: org,
          planId: String(planId),
          hasAuth: true,
          promise: fetch(
            HOST +
              "/api/v1/monetization/plans/" +
              encodeURIComponent(String(planId)) +
              "/details/",
            {
              method: "GET",
              headers: withAppHeaders({
                "Content-Type": "application/json",
                Authorization: "Bearer " + token,
              }),
            },
          ),
        };
      } catch (e) {
        /* invalid headers must not abort boot */
      }
    }
  }

  /* Row entries are [row background, pill background, row border]. */
  var BIFFLE_SKELETON = {
    page: "#fff",
    banner:
      "border-radius:10px;background:linear-gradient(168.54deg,#CB03D7 29.75%,#FF9137 80.259%)",
    weekly: ["#E7F6EC", "#22C55E", ""],
    exclusive: ["#FFF6F1", "#4C1D6B", ""],
    top: ["#F4F1EC", "#E6E1D8", ""],
  };
  var CHEEBO_SKELETON = {
    page: "linear-gradient(180deg,#E6DBFF 0,#FAF7F0 220px)",
    banner:
      "border-radius:20px;background:linear-gradient(180deg,#6334DA 0%,#20182A 100%)",
    weekly: ["#F3FBDD", "#20182A", "#DDF59D"],
    exclusive: ["#fff", "#6334DA", "#E6DBFF"],
    top: ["#fff", "#E6DBFF", "rgba(32,24,42,.08)"],
  };

  function biffleBannerHtml(colors) {
    return '<div style="height:112px;' + colors.banner + '"></div>';
  }

  function bifflePackRowHtml(row) {
    var pill = row[1];
    return (
      '<div style="display:flex;align-items:center;justify-content:space-between;height:64px;border-radius:16px;background:' +
      row[0] +
      (row[2] ? ";box-sizing:border-box;border:1px solid " + row[2] : "") +
      ';padding:0 16px">' +
      bone("height:22px;width:88px;border-radius:8px") +
      '<div style="height:32px;width:72px;border-radius:999px;background:' +
      pill +
      '"></div></div>'
    );
  }

  function coinsSkeletonHtml(opts) {
    opts = opts || {};
    var biffle = !!opts.biffle;
    var colors = opts.cheebo ? CHEEBO_SKELETON : BIFFLE_SKELETON;
    var qr = !!opts.qr;
    if (qr && biffle) {
      var cream = bifflePackRowHtml(colors.exclusive);
      return (
        '<div role="status" aria-live="polite" aria-label="Loading coin packs" style="min-height:100dvh;background:' +
        colors.page +
        ';padding:16px 20px 24px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center">' +
        bone("height:22px;width:148px;border-radius:6px") +
        bone("height:24px;width:72px;border-radius:99px") +
        "</div>" +
        biffleBannerHtml(colors) +
        bone("height:16px;width:110px;border-radius:6px;margin:24px 0 12px") +
        bifflePackRowHtml(colors.weekly) +
        bone("height:16px;width:130px;border-radius:6px;margin:24px 0 12px") +
        cream +
        '<div style="height:12px"></div>' +
        cream +
        '<div style="height:12px"></div>' +
        cream +
        bone("height:16px;width:140px;border-radius:6px;margin:28px auto 0") +
        "</div>"
      );
    }
    if (qr) {
      var sheetRow =
        '<div style="height:69px;border-radius:10px;background:rgba(10,37,72,.3)"></div>';
      return (
        '<div role="status" aria-live="polite" aria-label="Loading coin packs" style="min-height:100dvh;background:#011735;padding:12px 24px 32px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center">' +
        bone("height:24px;width:148px;border-radius:6px") +
        bone("height:32px;width:59px;border-radius:21px") +
        "</div>" +
        '<div style="display:flex;flex-direction:column;gap:16px;margin-top:21px">' +
        bone("height:20px;width:92px;border-radius:6px") +
        '<div style="height:73px;border-radius:16px;background:rgba(94,216,106,.12)"></div>' +
        bone("height:20px;width:121px;border-radius:6px") +
        '<div style="height:73px;border-radius:16px;background:rgba(255,112,0,.11)"></div>' +
        sheetRow +
        sheetRow +
        "</div></div>"
      );
    }
    if (!biffle) {
      var zintleRow =
        '<div style="height:69px;border-radius:10px;background:rgba(10,37,72,.3)"></div>';
      return (
        '<div role="status" aria-live="polite" aria-label="Loading coin store" style="height:100dvh;background:#011735;display:flex;flex-direction:column;overflow:hidden">' +
        '<div style="flex:none;padding:55px 24px 0">' +
        '<div style="display:flex;align-items:center;justify-content:space-between">' +
        bone("height:22px;width:118px;border-radius:6px") +
        bone("height:26px;width:68px;border-radius:21px;background:#0A2548") +
        "</div>" +
        bone("height:36px;width:120px;border-radius:999px;margin:8px auto 0") +
        "</div>" +
        '<div style="flex:1;min-height:0;overflow:auto;padding:12px 24px 32px">' +
        '<div style="height:81px;border-radius:16px;background:linear-gradient(90deg,#FF7000,#F4486E)"></div>' +
        bone("height:20px;width:92px;border-radius:6px;margin:24px 0 8px;background:rgba(255,255,255,.15)") +
        '<div style="height:73px;border-radius:16px;background:rgba(94,216,106,.12)"></div>' +
        bone("height:20px;width:121px;border-radius:6px;margin:24px 0 8px;background:rgba(255,255,255,.15)") +
        '<div style="height:73px;border-radius:16px;background:rgba(255,112,0,.11)"></div>' +
        bone("height:20px;width:146px;border-radius:6px;margin:24px 0 8px;background:rgba(255,255,255,.15)") +
        '<div style="display:flex;flex-direction:column;gap:8px">' +
        zintleRow +
        zintleRow +
        zintleRow +
        "</div></div></div>"
      );
    }
    var gap = '<div style="height:12px"></div>';
    var creamRow = bifflePackRowHtml(colors.exclusive);
    var topRow = bifflePackRowHtml(colors.top);
    return (
      '<div role="status" aria-live="polite" aria-label="Loading coin store" style="min-height:100dvh;background:' +
      colors.page +
      ';padding:16px 16px 32px">' +
      '<div style="display:flex;justify-content:center;margin-bottom:16px">' +
      bone("height:48px;width:112px;border-radius:999px") +
      "</div>" +
      biffleBannerHtml(colors) +
      bone("height:16px;width:110px;border-radius:6px;margin:24px 0 12px") +
      bifflePackRowHtml(colors.weekly) +
      bone("height:16px;width:130px;border-radius:6px;margin:24px 0 12px") +
      creamRow +
      gap +
      creamRow +
      gap +
      creamRow +
      bone("height:16px;width:90px;border-radius:6px;margin:24px 0 12px") +
      topRow +
      gap +
      topRow +
      gap +
      topRow +
      "</div>"
    );
  }

  function welcomeSkeletonHtml() {
    return (
      '<div role="status" aria-live="polite" aria-label="Loading welcome back offer" style="flex:1;width:100%;min-height:100dvh;background:#fff;display:flex;flex-direction:column">' +
      bone(
        "height:min(42dvh,360px);width:100%;background:rgba(0,0,0,.05)",
      ) +
      '<div style="padding:12px 24px 0;text-align:center">' +
      bone(
        "height:16px;width:160px;border-radius:6px;margin:0 auto;background:rgba(0,0,0,.08)",
      ) +
      bone(
        "height:24px;width:240px;border-radius:6px;margin:8px auto 0;background:rgba(0,0,0,.08)",
      ) +
      "</div>" +
      '<div style="margin:16px auto 0;display:flex;gap:12px;align-items:center;border-radius:16px;border:1px solid #E8B4E8;background:#F8F0FC;padding:10px 20px">' +
      bone("height:28px;width:56px;border-radius:6px") +
      '<div style="height:20px;width:64px;border-radius:999px;background:#DCFCE7"></div></div>' +
      '<div style="margin-top:auto;padding:16px 24px 24px">' +
      '<button type="button" disabled style="width:100%;height:52px;border:0;border-radius:16px;background:' +
      WB_CTA +
      ';opacity:.4;color:#fff;font-weight:700">Get the Pack</button>' +
      '<div style="margin-top:8px;border-radius:12px;background:#FFF8E1;padding:12px 14px">' +
      bone(
        "height:32px;width:100%;border-radius:6px;background:rgba(0,0,0,.06)",
      ) +
      "</div></div></div>"
    );
  }

  function timelineRowHtml() {
    return (
      '<div style="display:flex;gap:12px;margin-bottom:4px">' +
      '<div style="display:flex;width:20px;flex-direction:column;align-items:center">' +
      '<div style="height:10px;width:10px;border-radius:99px;background:#34C759;flex-shrink:0"></div>' +
      '<div style="min-height:28px;width:2px;flex:1;background:#34C759"></div></div>' +
      '<div style="display:flex;flex:1;justify-content:space-between;gap:12px">' +
      bone(
        "height:16px;width:112px;border-radius:6px;background:rgba(255,255,255,.15)",
      ) +
      bone(
        "height:16px;width:64px;border-radius:6px;background:rgba(255,255,255,.15)",
      ) +
      "</div></div>"
    );
  }

  function upiRowHtml() {
    return (
      '<div style="display:flex;align-items:center;gap:12px;padding:4px 0">' +
      bone(
        "height:40px;width:40px;border-radius:99px;flex-shrink:0;background:rgba(255,255,255,.15)",
      ) +
      bone(
        "height:16px;flex:1;border-radius:6px;background:rgba(255,255,255,.15)",
      ) +
      bone(
        "height:16px;width:12px;border-radius:6px;background:rgba(255,255,255,.1)",
      ) +
      "</div>"
    );
  }

  function subscriptionsSkeletonHtml(opts) {
    opts = opts || {};
    var showPaymentMethods = !!opts.showPaymentMethods;
    var embedded = !!opts.embedded;
    var inner =
      '<div style="overflow:hidden;border-radius:16px;background:#1E1E21;padding:16px 16px 0;box-shadow:0 10px 24px rgba(0,0,0,.4)">' +
      timelineRowHtml() +
      timelineRowHtml() +
      '<div style="display:flex;gap:12px">' +
      '<div style="display:flex;width:20px;justify-content:center;padding-top:2px">' +
      '<div style="height:10px;width:10px;border-radius:99px;border:2px solid rgba(255,255,255,.5)"></div></div>' +
      '<div style="display:flex;flex:1;justify-content:space-between;gap:12px;padding-bottom:12px">' +
      bone(
        "height:16px;width:144px;border-radius:6px;background:rgba(255,255,255,.1)",
      ) +
      bone(
        "height:16px;width:80px;border-radius:6px;background:rgba(255,255,255,.1)",
      ) +
      "</div></div>" +
      '<div style="display:flex;gap:10px;border-top:1px solid rgba(255,255,255,.08);background:rgba(0,0,0,.25);margin:0 -16px;padding:12px 16px">' +
      bone(
        "height:16px;width:16px;border-radius:4px;background:rgba(255,255,255,.15)",
      ) +
      bone(
        "height:32px;flex:1;border-radius:6px;background:rgba(255,255,255,.1)",
      ) +
      "</div></div>" +
      bone(
        "height:16px;width:256px;border-radius:6px;margin-top:12px;background:rgba(255,255,255,.1)",
      ) +
      '<div style="margin-top:12px;border-radius:16px;background:#1E1E21;padding:12px 16px">' +
      bone(
        "height:16px;width:192px;border-radius:6px;background:rgba(255,255,255,.1)",
      ) +
      "</div>" +
      bone(
        "height:16px;width:160px;border-radius:6px;margin-top:12px;background:rgba(255,255,255,.1)",
      );
    if (showPaymentMethods) {
      inner +=
        '<div style="margin-top:16px">' +
        '<div style="border-radius:12px;background:#1E1E21;padding:8px 14px;color:#fff;font-size:12px;font-weight:600">UPI</div>' +
        '<div style="margin-top:8px;padding:0 4px">' +
        repeat(4, upiRowHtml()) +
        "</div></div>";
    }
    if (embedded) {
      return (
        '<div role="status" aria-live="polite" aria-label="Loading plan details">' +
        inner +
        "</div>"
      );
    }
    return (
      '<div role="status" aria-live="polite" aria-label="Loading subscription" style="min-height:100dvh;background:#000;padding:12px 16px 24px;max-width:32rem;margin:0 auto">' +
      '<div style="display:flex;align-items:center;gap:8px;color:#fff;font-weight:600;font-size:16px;margin-bottom:12px">' +
      '<span style="height:32px;width:32px;border-radius:99px;background:rgba(52,199,89,.13)"></span>Pay Securely</div>' +
      inner +
      "</div>"
    );
  }

  function campaignSkeletonHtml() {
    return (
      '<div role="status" aria-live="polite" aria-label="Loading" style="height:100%;min-height:100dvh;background:#fff;display:flex;align-items:center;justify-content:center">' +
      '<div style="width:32px;height:32px;border:2px solid #e5e5e5;border-top-color:#404040;border-radius:99px;animation:znw-spin .8s linear infinite"></div></div>'
    );
  }

  function reloadOnceForStaleAsset() {
    try {
      if (sessionStorage.getItem("znw_chunk_reload") === "1") return;
      sessionStorage.setItem("znw_chunk_reload", "1");
    } catch (e) {
      return;
    }
    window.location.reload();
  }

  function isHashedAssetUrl(url) {
    return typeof url === "string" && url.indexOf("/assets/") !== -1;
  }

  function installStaleAssetRecovery() {
    if (window.__ZNW_ASSET_RECOVERY) return;
    window.__ZNW_ASSET_RECOVERY = true;
    window.addEventListener(
      "error",
      function (ev) {
        var t = ev && ev.target;
        if (!t || !t.tagName) return;
        var url = t.src || t.href || "";
        if (
          (t.tagName === "SCRIPT" || t.tagName === "LINK") &&
          isHashedAssetUrl(url)
        ) {
          reloadOnceForStaleAsset();
        }
      },
      true,
    );
    window.addEventListener("unhandledrejection", function (ev) {
      var reason = ev && ev.reason;
      var msg = String((reason && reason.message) || reason || "");
      if (
        /dynamically imported module|Unable to preload CSS|Importing a module script failed/i.test(
          msg,
        )
      ) {
        reloadOnceForStaleAsset();
      }
    });
  }

  function bootHead() {
    installStaleAssetRecovery();
    var ctx = detectBoot();
    window.__ZNW_BOOT = ctx.boot;
    applyDocumentBoot(ctx);
  }

  function bootPaint() {
    var boot = window.__ZNW_BOOT;
    var root = document.getElementById("root");
    if (!root || !boot) return;
    if (boot.campaign) {
      root.innerHTML = campaignSkeletonHtml();
      return;
    }
    if (!boot.webview) return;
    if (boot.welcome) {
      root.innerHTML = welcomeSkeletonHtml();
      return;
    }
    if (boot.subscriptions) {
      if (!boot.hasAuth) return;
      root.innerHTML = subscriptionsSkeletonHtml({
        showPaymentMethods: boot.isCampaign,
        embedded: false,
      });
      return;
    }
    if (boot.coins) {
      root.innerHTML = coinsSkeletonHtml({
        biffle: boot.biffle,
        cheebo: boot.cheebo,
        qr: boot.qr,
      });
    }
  }

  window.__ZNW = {
    HOST: HOST,
    bootHead: bootHead,
    bootPaint: bootPaint,
    ensureFontAwesome: function () {
      ensureFontAwesome();
    },
    campaignSkeletonHtml: campaignSkeletonHtml,
    coinsSkeletonHtml: coinsSkeletonHtml,
    welcomeSkeletonHtml: welcomeSkeletonHtml,
    subscriptionsSkeletonHtml: subscriptionsSkeletonHtml,
  };
})(window);
