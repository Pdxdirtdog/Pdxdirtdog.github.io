/**
 * PortlandRealEstate.guide chat widget
 * Self-contained: injects its own CSS. No dependencies.
 *
 * Embed (after hosting widget.js on HTTPS):
 *   <script src="https://YOUR-HOST/widget.js" defer></script>
 *
 * Optional config (set before the script, or via data-* on the script tag):
 *   window.PREChatConfig = {
 *     botName, botTitle, companyName, greeting, avatarUrl, logoUrl,
 *     phoneNumber,      // confirmed: 5035016468
 *     avatarInitials,   // "R" until a photo is provided (avatarUrl)
 *     apiUrl,           // POST /chat on the worker; unset = FAQ/scripted fallback
 *     leadWebhookUrl,   // POST /lead on the worker; unset = do not send
 *     siteBase, homeValueUrl, probateUrl, seniorUrl, poweredBy,
 *     position,         // "right" (default) or "left"
 *     openOnLoad,       // default true; skipped if closed within autoOpenSnoozeHours
 *     autoOpenSnoozeHours, // default 24; close stays in effect across pages
 *     autoOpenMaxDismissals, // default 2; after this many panel closes or teaser X's in the window, no auto popups
 *     teaserMode,       // "auto" (default): full panel on home, teaser elsewhere; "off"; "always"
 *     teaserDelayMs,    // default 4000; minimum wait before any auto popup
 *     teaserSnoozeHours, // default 24, per area/page type
 *     scrollTriggerPct  // default 0.5; auto popup waits until this fraction of the page has been brought into view
 *   };
 *
 * Public API: window.PREChat.open() / close() / toggle() / reset()
 */
(function (global) {
  "use strict";

  if (global.__PRE_CHAT_WIDGET__) return;
  global.__PRE_CHAT_WIDGET__ = true;

  var SITE = "https://www.portlandrealestate.guide";

  var DEFAULTS = {
    botName: "Ricky B",
    botTitle: "Client Concierge",
    companyName: "PortlandRealEstate.guide",
    greeting: "Hi, I'm Ricky B. What brings you here today?",
    financingPath: "/blog/low-to-no-down-payment-home-loans/",
    nextgenPath: "/blog/2026-nextgen-homebuyer-report/",
    lendingVendorsPath: "/preferred-vendors/#lending-banking",
    usdaSearchPath: "/property-search/results/?searchtype=2&searchid=2005250",
    avatarUrl: "https://pdxdirtdog.github.io/chat-widget/ricky-b-avatar.svg",
    avatarInitials: "R",
    logoUrl: "",
    /* Confirmed by Kevin on Nov 25, 2026: Call me / Text me use this number. */
    phoneNumber: "5035016468",
    apiUrl: "",
    leadWebhookUrl: "",
    siteBase: SITE,
    homeValueUrl: "https://guestimatenomore.com/",
    probateUrl: "https://portland-probate-properties.portlandreal-3394.chatgpt.site/",
    seniorUrl: "https://portland-senior-transition.portlandreal-3394.chatgpt.site/",
    probateOnsitePath: "/personal-representative-support/",
    seniorOnsitePath: "/senior-housing-transition-specialist/",
    relocatingPath: "/portland-relocation-guide/",
    pricingPath: "/blog/how-to-price-your-portland-home-to-sell/",
    pricingStrategyPath: "/sellers/price-to-sell/",
    cashOfferPath: "/blog/cash-offer-portland-home/",
    expReadyPath: "/blog/pay-at-close-home-improvements/",
    sellerGreeting: "Hi, I'm Ricky B. Thinking about selling? How can I help today?",
    /* Optional demo/overrides: pageUrl, sellerMode */
    pageUrl: "",
    sellerMode: "",
    poweredBy: "PortlandRealEstate.guide",
    position: "right",
    /* Open the panel on page load unless the visitor closed it within autoOpenSnoozeHours. */
    openOnLoad: true,
    autoOpenSnoozeHours: 24,
    autoOpenMaxDismissals: 2,
    /* auto = full panel on the homepage; compact teaser on other pages. */
    teaserMode: "auto",
    teaserDelayMs: 4000,
    teaserSnoozeHours: 24,
    /* Auto popups wait until (scrollY + viewport height) / document height reaches this. */
    scrollTriggerPct: 0.5
  };

  var AREA_GROUPS = [
    {
      label: "Portland",
      items: [
        { name: "North Portland", path: "/north-portland/" },
        { name: "NE Portland", path: "/ne-portland/" },
        { name: "SE Portland", path: "/se-portland/" },
        { name: "NW Portland", path: "/nw-portland/" },
        { name: "SW Portland", path: "/sw-portland/" },
        { name: "Pearl District", path: "/pearl-district/" },
        { name: "South Waterfront", path: "/s-waterfront/" }
      ]
    },
    {
      label: "Oregon suburbs",
      items: [
        { name: "Lake Oswego", path: "/lake-oswego/" },
        { name: "West Linn", path: "/west-linn/" },
        { name: "Beaverton", path: "/beaverton/" },
        { name: "Tigard", path: "/tigard/" },
        { name: "Tualatin", path: "/tualatin/" },
        { name: "Oregon City", path: "/oregon-city/" },
        { name: "Happy Valley", path: "/happy-valley/" },
        { name: "Gresham", path: "/gresham/" }
      ]
    },
    {
      label: "Southwest Washington",
      items: [
        { name: "Vancouver", path: "/vancouver/" },
        { name: "Unincorporated Vancouver", path: "/vancouver-unincorporated/" },
        { name: "Camas", path: "/camas/" },
        { name: "Battle Ground", path: "/battle-ground/" }
      ]
    }
  ];

  var ALL_AREAS = AREA_GROUPS.reduce(function (acc, g) {
    return acc.concat(g.items);
  }, []);

  var BUDGETS = [
    "Under $400k",
    "$400k–$600k",
    "$600k–$800k",
    "$800k–$1M",
    "$1M+",
    "Flexible"
  ];

  var BEDS = ["1+", "2+", "3+", "4+", "5+", "Flexible"];

  var TIMELINES = [
    "Ready now",
    "1–3 months",
    "3–6 months",
    "6+ months / exploring"
  ];

  function normalizeFthbTimeline(text) {
    var t = String(text || "").toLowerCase();
    var i;
    for (i = 0; i < TIMELINES.length; i++) {
      if (t === TIMELINES[i].toLowerCase()) return TIMELINES[i];
    }
    if (/ready|asap|immediately|now|right away/.test(t)) return "Ready now";
    if (/1\s*[-–to]+\s*3|soon/.test(t)) return "1–3 months";
    if (/3\s*[-–to]+\s*6/.test(t)) return "3–6 months";
    if (/6\+|6\s*\+|exploring|just looking|no rush|later|next year/.test(t)) return "6+ months / exploring";
    return String(text || "").trim() || "6+ months / exploring";
  }

  function normalizeFthbPreapproval(text) {
    var t = String(text || "").toLowerCase();
    if (/working|in process|getting|applying|started/.test(t)) return "Working on it";
    if (/not sure|unsure|don'?t know/.test(t)) return "Not sure";
    if (/\byes\b|pre-?approved|already (approved|pre)/.test(t)) return "Yes, pre-approved";
    if (/not yet|\bno\b|haven'?t|not pre/.test(t)) return "Not yet";
    return String(text || "").trim() || "Not sure";
  }

  var CSS = [
    ':host{all:initial;font-size:16px;}',
    '*{box-sizing:border-box;}',
    '.pre{',
    '  --blue:#245b74;',
    '  --blue-dark:#1a4456;',
    '  --blue-deep:#123445;',
    '  --lime:#92d400;',
    '  --lime-dark:#6fa300;',
    '  --paper:#f4f2ee;',
    '  --char:#404040;',
    '  --muted:#6b7280;',
    '  --line:#e5e2db;',
    '  --white:#fff;',
    '  --shadow:0 12px 40px rgba(18,52,69,.28);',
    '  font-family:Nunito,system-ui,-apple-system,Segoe UI,sans-serif;',
    '  color:var(--char);',
    '  line-height:1.45;',
    '}',
    '.pre button,.pre input,.pre a{font:inherit;}',
    '.pre-launcher{',
    '  position:fixed;right:20px;bottom:20px;z-index:2147483000;',
    '  width:64px;height:64px;border-radius:50%;border:0;',
    '  background:var(--blue);color:#fff;cursor:pointer;',
    '  border:3px solid var(--lime);',
    '  box-shadow:0 8px 24px rgba(36,91,116,.4);',
    '  display:flex;align-items:center;justify-content:center;',
    '  transition:transform .18s ease,background .18s ease;',
    '}',
    '.pre--left .pre-launcher{right:auto;left:80px;}',
    '.pre-launcher:hover,.pre-launcher:focus-visible{background:var(--blue-dark);transform:scale(1.05);outline:none;}',
    '.pre-launcher svg{width:30px;height:30px;fill:currentColor;}',
    '.pre-launcher.is-open{background:var(--blue-dark);}',
    '.pre-launcher.is-open .pre-icon-chat{display:none;}',
    '.pre-launcher.is-open .pre-icon-x{display:block;}',
    '.pre-icon-x{display:none;}',
    '.pre-pulse{',
    '  position:absolute;inset:-4px;border-radius:50%;',
    '  border:2px solid var(--lime);animation:prePulse 2.4s ease-out infinite;',
    '  pointer-events:none;',
    '}',
    '.pre-launcher.is-open .pre-pulse{display:none;}',
    '@keyframes prePulse{0%{transform:scale(.92);opacity:.7}70%{transform:scale(1.15);opacity:0}100%{opacity:0}}',
    '.pre-panel{',
    '  position:fixed;right:20px;bottom:96px;z-index:2147483001;',
    '  width:min(420px,calc(100vw - 24px));',
    '  height:min(720px,calc(100vh - 110px));',
    '  background:var(--white);border-radius:20px;',
    '  box-shadow:var(--shadow);',
    '  display:flex;flex-direction:column;overflow:hidden;',
    '  opacity:0;transform:translateY(12px) scale(.98);',
    '  pointer-events:none;visibility:hidden;',
    '  transition:opacity .18s ease,transform .18s ease,visibility .18s;',
    '}',
    '.pre--left .pre-panel{right:auto;left:80px;}',
    '.pre-panel.is-open{opacity:1;transform:none;pointer-events:auto;visibility:visible;}',
    '.pre-header{',
    '  flex:0 0 auto;',
    '  display:flex;align-items:center;gap:10px;',
    '  padding:12px 12px 12px 14px;',
    '  background:#92d400;',
    '  color:#404040;',
    '}',
    '.pre-avatar-wrap{position:relative;flex:0 0 auto;}',
    '.pre-avatar{',
    '  width:44px;height:44px;border-radius:50%;object-fit:cover;',
    '  background:#245b74;display:flex;align-items:center;justify-content:center;',
    '  font-family:Montserrat,Nunito,sans-serif;font-weight:700;font-size:16px;',
    '  color:#fff;border:2px solid rgba(255,255,255,.25);overflow:hidden;',
    '}',
    '.pre-avatar img{width:100%;height:100%;object-fit:cover;display:block;}',
    '.pre-dot{',
    '  position:absolute;right:0;bottom:0;width:12px;height:12px;',
    '  background:#3dcf5b;border:2px solid #92d400;border-radius:50%;',
    '}',
    '.pre-head-text{flex:1;min-width:0;}',
    '.pre-name{',
    '  font-family:Montserrat,Nunito,sans-serif;font-weight:700;',
    '  font-size:14px;line-height:1.25;white-space:nowrap;',
    '  overflow:hidden;text-overflow:ellipsis;',
    '}',
    '.pre-sub{',
    '  font-size:11.5px;opacity:.9;white-space:nowrap;',
    '  overflow:hidden;text-overflow:ellipsis;',
    '}',
    '.pre-head-logo{',
    '  height:22px;width:auto;max-width:56px;object-fit:contain;flex:0 0 auto;',
    '  filter:brightness(0) invert(1);opacity:.92;',
    '}',
    '.pre-close{',
    '  flex:0 0 auto;width:36px;height:36px;border:0;border-radius:50%;',
    '  background:transparent;color:#404040;cursor:pointer;',
    '  display:flex;align-items:center;justify-content:center;',
    '}',
    '.pre-close:hover,.pre-close:focus-visible{background:rgba(64,64,64,.12);outline:none;}',
    '.pre-close svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:2.2;stroke-linecap:round;}',
    '.pre-messages{',
    '  flex:1;overflow-y:auto;padding:16px 14px 8px;',
    '  background:var(--paper);',
    '  display:flex;flex-direction:column;gap:10px;',
    '}',
    '.pre-row{display:flex;gap:8px;align-items:flex-end;}',
    '.pre-row--user{justify-content:flex-end;}',
    '.pre-mini-av{',
    '  width:24px;height:24px;border-radius:50%;flex:0 0 auto;',
    '  background:var(--blue);color:#fff;overflow:hidden;',
    '  font-family:Montserrat,sans-serif;font-weight:700;font-size:9px;',
    '  display:flex;align-items:center;justify-content:center;',
    '}',
    '.pre-mini-av img{width:100%;height:100%;object-fit:cover;display:block;}',
    '.pre-bubble{',
    '  max-width:82%;padding:10px 13px;border-radius:16px;',
    '  font-size:14.5px;white-space:pre-wrap;word-wrap:break-word;',
    '}',
    '.pre-bubble--bot{',
    '  background:#fff;color:var(--char);border:1px solid var(--line);',
    '  border-bottom-left-radius:6px;',
    '}',
    '.pre-bubble--user{',
    '  background:var(--blue);color:#fff;border-bottom-right-radius:6px;',
    '}',
    '.pre-links{display:flex;flex-direction:column;gap:6px;margin-top:8px;}',
    '.pre-link{',
    '  display:inline-flex;align-items:center;gap:6px;',
    '  color:var(--blue);font-weight:700;font-size:13.5px;text-decoration:none;',
    '  border-bottom:1px solid transparent;',
    '}',
    '.pre-link:hover{border-bottom-color:var(--lime);}',
    '.pre-chips{',
    '  display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;',
    '}',
    '.pre-chip{',
    '  appearance:none;background:#fff;color:var(--blue);',
    '  border:1.5px solid var(--blue);border-radius:999px;',
    '  padding:7px 12px;font-size:13px;font-weight:700;cursor:pointer;',
    '  display:inline-flex;align-items:flex-start;gap:6px;line-height:1.25;',
    '  max-width:100%;white-space:normal;text-align:left;',
    '}',
    '.pre-chip:hover,.pre-chip:focus-visible{background:rgba(36,91,116,.08);outline:none;}',
    '.pre-chip svg{width:15px;height:15px;flex:0 0 auto;margin-top:1px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}',
    '.pre-chip--group{',
    '  flex:0 0 100%;margin:4px 0 0;padding:0;border:0;background:none;',
    '  color:var(--muted);font-size:11px;font-weight:700;letter-spacing:.04em;',
    '  text-transform:uppercase;cursor:default;pointer-events:none;',
    '}',
    '.pre-form{',
    '  margin-top:10px;display:flex;flex-direction:column;gap:8px;',
    '}',
    '.pre-form label{font-size:11px;font-weight:700;color:var(--muted);letter-spacing:.03em;text-transform:uppercase;}',
    '.pre-form input{',
    '  width:100%;border:1px solid var(--line);border-radius:10px;',
    '  padding:8px 10px;background:#fff;color:var(--char);',
    '}',
    '.pre-form input:focus{outline:2px solid var(--lime);border-color:transparent;}',
    '.pre-form-go{',
    '  appearance:none;border:0;border-radius:10px;padding:9px 12px;',
    '  background:var(--blue);color:#fff;font-weight:700;cursor:pointer;',
    '}',
    '.pre-form-go:hover{background:var(--blue-dark);}',
    '.pre-typing{display:flex;gap:5px;padding:12px 16px;width:auto;}',
    '.pre-typing i{',
    '  width:7px;height:7px;border-radius:50%;background:#9aa3ab;',
    '  animation:preDot 1s infinite ease-in-out;',
    '}',
    '.pre-typing i:nth-child(2){animation-delay:.15s;}',
    '.pre-typing i:nth-child(3){animation-delay:.3s;}',
    '@keyframes preDot{0%,80%,100%{transform:translateY(0);opacity:.4}40%{transform:translateY(-3px);opacity:1}}',
    '.pre-composer{flex:0 0 auto;background:#fff;border-top:1px solid var(--line);padding:10px 12px 8px;}',
    '.pre-input-row{display:flex;align-items:center;gap:8px;}',
    '.pre-field{',
    '  flex:1;display:flex;align-items:center;gap:4px;',
    '  background:var(--paper);border:1px solid var(--line);border-radius:999px;',
    '  padding:2px 2px 2px 14px;min-height:44px;',
    '}',
    '.pre-field:focus-within{border-color:var(--blue);box-shadow:0 0 0 3px rgba(36,91,116,.12);}',
    '.pre-field input{',
    '  flex:1;border:0;background:transparent;outline:none;',
    '  font-size:14px;color:var(--char);min-width:0;padding:8px 0;',
    '}',
    '.pre-icon-btn{',
    '  width:36px;height:36px;border:0;border-radius:50%;background:transparent;',
    '  color:var(--blue);cursor:pointer;display:flex;align-items:center;justify-content:center;',
    '}',
    '.pre-icon-btn:hover,.pre-icon-btn:focus-visible{background:rgba(36,91,116,.1);outline:none;}',
    '.pre-icon-btn.is-on{background:var(--blue);color:#fff;}',
    '.pre-icon-btn svg{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}',
    '.pre-send{',
    '  width:44px;height:44px;border:0;border-radius:50%;',
    '  background:var(--lime);color:#1a3a14;cursor:pointer;',
    '  display:flex;align-items:center;justify-content:center;',
    '  flex:0 0 auto;',
    '}',
    '.pre-send:hover,.pre-send:focus-visible{background:var(--lime-dark);color:#fff;outline:none;}',
    '.pre-send:disabled{opacity:.45;cursor:not-allowed;}',
    '.pre-send svg{width:18px;height:18px;fill:currentColor;}',
    '.pre-cta-row{display:flex;gap:8px;padding:0 12px 8px;background:#fff;}',
    '.pre-cta{',
    '  flex:1;height:40px;border-radius:10px;font-weight:700;font-size:14px;',
    '  cursor:pointer;text-decoration:none;display:flex;align-items:center;',
    '  justify-content:center;gap:6px;',
    '}',
    '.pre-cta svg{width:16px;height:16px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;}',
    '.pre-cta--call{background:#fff;color:var(--blue);border:1.5px solid var(--blue);}',
    '.pre-cta--call:hover{background:rgba(36,91,116,.08);}',
    '.pre-cta--text{background:var(--lime);color:#1a3a14;border:1.5px solid var(--lime);}',
    '.pre-cta--text:hover{background:var(--lime-dark);color:#fff;}',
    '.pre-cta.is-disabled{cursor:not-allowed;}',
    '.pre-footer{',
    '  background:#fff;text-align:center;font-size:11px;color:var(--muted);',
    '  padding:2px 12px 10px;letter-spacing:.02em;',
    '}',
    '.pre-note{',
    '  margin:0 0 4px;padding:8px 10px;border-radius:10px;',
    '  background:#fff7e6;color:#6a4b00;font-size:12.5px;border:1px solid #f3e0b0;',
    '}',
    '.pre-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0);}',
    '.pre-teaser{',
    '  position:fixed;right:20px;bottom:100px;z-index:2147483002;',
    '  width:min(320px,calc(100vw - 110px));',
    '  background:#fff;color:#404040;',
    '  border:1.5px solid var(--blue);border-radius:16px;',
    '  box-shadow:0 10px 28px rgba(18,52,69,.18);',
    '  display:none;align-items:flex-start;gap:10px;',
    '  padding:12px 34px 12px 12px;',
    '  font-family:Nunito,system-ui,sans-serif;font-size:14px;line-height:1.4;',
    '  cursor:pointer;text-align:left;',
    '}',
    '.pre--left .pre-teaser{left:80px;right:auto;}',
    '.pre:not(.pre--left) .pre-teaser{left:auto;right:20px;}',
    '.pre-teaser.is-visible{display:flex;}',
    '.pre-teaser-av{',
    '  position:relative;flex:0 0 auto;width:36px;height:36px;border-radius:50%;',
    '  overflow:hidden;background:var(--blue);border:2px solid #e6e6e6;',
    '}',
    '.pre-teaser-av img{width:100%;height:100%;object-fit:cover;display:block;}',
    '.pre-teaser-av .pre-dot{right:-1px;bottom:-1px;width:10px;height:10px;border-width:2px;border-color:#fff;}',
    '.pre-teaser-text{flex:1;min-width:0;color:#404040;}',
    '.pre-teaser-name{font-family:Montserrat,Nunito,sans-serif;font-weight:700;}',
    '.pre-teaser-x{',
    '  position:absolute;top:6px;right:6px;width:24px;height:24px;border:0;',
    '  border-radius:50%;background:transparent;color:#404040;cursor:pointer;',
    '  display:flex;align-items:center;justify-content:center;padding:0;',
    '}',
    '.pre-teaser-x:hover,.pre-teaser-x:focus-visible{background:rgba(64,64,64,.1);outline:none;}',
    '.pre-teaser-x svg{width:12px;height:12px;stroke:currentColor;fill:none;stroke-width:2.2;stroke-linecap:round;}',
    '@media (max-width:767px){',
    '  .pre-panel{',
    '    right:0;left:0;bottom:0;width:100vw;',
    '    height:min(72dvh,620px);max-height:min(72dvh,620px);',
    '    border-radius:16px 16px 0 0;',
    '    padding-bottom:env(safe-area-inset-bottom,0);',
    '  }',
    '  .pre--left .pre-panel{left:0;right:0;}',
    '  .pre-launcher,.pre--left .pre-launcher{right:16px;left:auto;bottom:16px;z-index:2147483002;}',
    '  .pre-launcher.is-open{display:none;}',
    '  .pre-chips{gap:6px;}',
    '  .pre-chip{padding:6px 11px;font-size:12.5px;}',
    '  .pre-close{width:40px;height:40px;}',
    '  .pre-teaser,.pre--left .pre-teaser,.pre:not(.pre--left) .pre-teaser{',
    '    left:auto;right:16px;bottom:96px;',
    '    width:min(300px,calc(100vw - 32px));',
    '  }',
    '}',
    '@media (prefers-reduced-motion:reduce){',
    '  .pre-pulse{animation:none;display:none;}',
    '  .pre-panel,.pre-launcher,.pre-teaser{transition:none;}',
    '  .pre-typing i{animation:none;}',
    '}',
    /* ---- Design A "Town-master editorial" (approved by Kevin, Dec 30 2026): visual only ---- */
    '.pre{--navy:#17323f;--rule:#e3e6e8;--rule-strong:#c9d0d4;--ink:#363636;}',
    /* Launcher: navy with a white ring; pulse ring unchanged */
    '.pre-launcher{background:var(--navy);border:2px solid #fff;box-shadow:0 6px 18px rgba(23,50,63,.32);}',
    '.pre-launcher:hover,.pre-launcher:focus-visible{background:#0f242e;}',
    '.pre-launcher:focus-visible{outline:3px solid var(--lime);outline-offset:2px;}',
    '.pre-launcher.is-open{background:var(--navy);}',
    /* Panel */
    '.pre-panel{border-radius:0;border:1px solid var(--rule-strong);box-shadow:0 18px 44px rgba(23,50,63,.22);}',
    '.pre-header{padding:14px 12px 14px 16px;background:var(--navy);color:#fff;border-bottom:3px solid var(--lime);gap:12px;}',
    '.pre-avatar{border:2px solid rgba(255,255,255,.85);background:var(--navy);font-family:Nunito,sans-serif;}',
    '.pre-dot{background:var(--lime);border-color:var(--navy);}',
    '.pre-name{font-family:"DM Serif Display",Georgia,"Times New Roman",serif;font-weight:400;font-size:24px;line-height:1.05;color:#fff;}',
    '.pre-sub{font-family:Nunito,sans-serif;font-weight:800;font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--lime);opacity:1;margin-top:3px;}',
    '.pre-close{color:#fff;border-radius:0;}',
    '.pre-close:hover,.pre-close:focus-visible{background:rgba(255,255,255,.14);}',
    '.pre-close:focus-visible{outline:2px solid var(--lime);outline-offset:-2px;}',
    '.pre-close svg{width:20px;height:20px;}',
    /* Messages */
    '.pre-messages{background:#fff;padding:18px 16px 12px;gap:12px;}',
    '.pre-row .pre-mini-av{display:none;}',
    '.pre-bubble{border-radius:0;font-size:15px;line-height:1.5;}',
    '.pre-bubble--bot{background:#fff;color:var(--ink);border:0;padding:0;max-width:100%;width:100%;}',
    '.pre-bubble--user{background:var(--navy);color:#fff;border-bottom-right-radius:0;padding:10px 13px;max-width:85%;}',
    '.pre-greet{display:block;font-family:"DM Serif Display",Georgia,"Times New Roman",serif;font-weight:400;font-size:21px;line-height:1.25;color:var(--navy);margin:0 0 4px;}',
    '.pre-link{color:#245b74;font-weight:700;}',
    '.pre-link:hover{border-bottom-color:var(--lime);}',
    /* List-style choices */
    '.pre-chips{display:flex;flex-direction:column;flex-wrap:nowrap;gap:0;margin-top:12px;border-top:1px solid var(--rule);}',
    '.pre-chip{width:100%;background:#fff;color:var(--navy);border:0;border-bottom:1px solid var(--rule);border-radius:0;padding:11px 4px;min-height:44px;font-family:Nunito,sans-serif;font-size:14.5px;font-weight:600;align-items:center;gap:10px;}',
    '.pre-chip:hover,.pre-chip:focus-visible{background:#f4f6f7;outline:none;}',
    '.pre-chip:focus-visible{box-shadow:inset 0 0 0 2px var(--navy);}',
    '.pre-chip svg{color:#245b74;width:17px;height:17px;margin-top:0;}',
    '.pre-chip::after{content:"\\203A";margin-left:auto;padding-left:8px;color:#6fa300;font-weight:800;font-size:18px;line-height:1;}',
    '.pre-chip--group{width:100%;flex:0 0 auto;margin:0;padding:12px 4px 6px;border:0;border-bottom:1px solid var(--rule);background:none;color:#5b6b73;font-size:11px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;}',
    '.pre-chip--group::after{content:none;}',
    /* Typing */
    '.pre-typing{display:flex;background:#f4f6f7;border:1px solid var(--rule);padding:12px 16px;width:auto;max-width:none;}',
    '.pre-typing i{background:#5b6b73;}',
    /* Lead form */
    '.pre-form{gap:6px;margin-top:12px;}',
    '.pre-form label{font-size:11px;font-weight:800;color:var(--navy);letter-spacing:.12em;margin-top:4px;}',
    '.pre-form input{border:1px solid var(--rule-strong);border-radius:0;padding:10px 12px;min-height:44px;background:#fff;color:var(--ink);font-size:15px;}',
    '.pre-form input:focus{outline:2px solid var(--navy);outline-offset:0;border-color:var(--navy);}',
    '.pre-form-go{border-radius:0;min-height:44px;padding:10px 14px;margin-top:6px;background:var(--navy);color:#fff;font-weight:600;font-size:15px;border:2px solid var(--navy);}',
    '.pre-form-go:hover{background:#0f242e;}',
    '.pre-form-go:focus-visible{outline:3px solid var(--lime);outline-offset:2px;}',
    /* Notice */
    '.pre-note{border-radius:0;border-left:3px solid #c9a227;}',
    /* Composer */
    '.pre-composer{border-top:1px solid var(--rule);padding:12px 16px 10px;}',
    '.pre-field{background:#fff;border:1px solid var(--rule-strong);border-radius:0;}',
    '.pre-field:focus-within{border-color:var(--navy);box-shadow:0 0 0 2px rgba(23,50,63,.15);}',
    '.pre-field input{color:var(--ink);font-size:14.5px;}',
    '.pre-icon-btn{color:var(--navy);border-radius:0;}',
    '.pre-icon-btn:hover,.pre-icon-btn:focus-visible{background:#eef1f2;outline:none;}',
    '.pre-icon-btn.is-on{background:var(--navy);color:#fff;}',
    '.pre-send{border-radius:0;background:var(--navy);color:#fff;}',
    '.pre-send:hover,.pre-send:focus-visible{background:#0f242e;color:#fff;outline:none;}',
    '.pre-send:focus-visible{outline:3px solid var(--lime);outline-offset:2px;}',
    '.pre-cta-row{gap:10px;padding:0 16px 10px;}',
    '.pre-cta{border-radius:0;height:44px;font-weight:600;font-size:15px;}',
    '.pre-cta--call{background:#fff;color:var(--navy);border:1px solid var(--navy);}',
    '.pre-cta--call:hover{background:#f4f6f7;}',
    '.pre-cta--text{background:var(--navy);color:#fff;border:2px solid var(--navy);}',
    '.pre-cta--text:hover{background:#0f242e;color:#fff;}',
    '.pre-cta:focus-visible{outline:3px solid var(--lime);outline-offset:2px;}',
    '.pre-footer{color:#5b6b73;}',
    /* Teaser bubble */
    '.pre-teaser{border-radius:0;border:1px solid var(--rule-strong);border-left:4px solid var(--lime);box-shadow:0 12px 30px rgba(23,50,63,.22);color:var(--ink);}',
    '.pre-teaser-av{background:var(--navy);border:2px solid var(--navy);}',
    '.pre-teaser-av .pre-dot{border-color:#fff;background:var(--lime);}',
    '.pre-teaser-text{color:var(--ink);}',
    '.pre-teaser-name{font-family:"DM Serif Display",Georgia,"Times New Roman",serif;font-weight:400;font-size:17px;color:var(--navy);}',
    '.pre-teaser-x{border-radius:0;width:28px;height:28px;color:var(--navy);}',
    '.pre-teaser:focus-visible{outline:3px solid var(--lime);outline-offset:2px;}',
    /* Mobile compact bottom sheet: square top corners */
    '@media (max-width:767px){',
    '  .pre-panel{border-radius:0;border-left:0;border-right:0;border-bottom:0;height:min(80dvh,680px);max-height:min(80dvh,680px);}',
    '  .pre-header{padding:10px 12px 10px 16px;}',
    '  .pre-chips{gap:0;margin-top:10px;}',
    '  .pre-chip{padding:8px 4px;font-size:15px;min-height:44px;}',
    '  .pre-messages{padding:12px 16px 8px;}',
    '  .pre-composer{padding:8px 16px 8px;}',
    '  .pre-cta-row{padding:0 16px 8px;}',
    '}'
  ].join("\n");

  function $(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v == null || v === false) return;
        if (k === "class") n.className = v;
        else if (k === "text") n.textContent = v;
        else if (k === "html") n.innerHTML = v;
        else if (k.indexOf("on") === 0 && typeof v === "function") n.addEventListener(k.slice(2), v);
        else if (k === "dataset") Object.keys(v).forEach(function (d) { n.dataset[d] = v[d]; });
        else n.setAttribute(k, v === true ? "" : String(v));
      });
    }
    (kids || []).forEach(function (c) {
      if (c == null) return;
      n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return n;
  }

  function svg(html) {
    var w = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    var box = html.match(/viewBox="([^"]+)"/);
    w.setAttribute("viewBox", box ? box[1] : "0 0 24 24");
    w.setAttribute("aria-hidden", "true");
    w.innerHTML = html.replace(/^[^>]*>/, "").replace(/<\/svg>$/, "");
    return w;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }

  function digitsPhone(s) {
    var d = String(s || "").replace(/\D/g, "");
    if (d.length === 11 && d.charAt(0) === "1") d = d.slice(1);
    return d;
  }

  function prettyPhone(s) {
    var d = digitsPhone(s);
    if (d.length === 10) return "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6);
    return String(s || "").trim();
  }

  function telHref(s) {
    var d = digitsPhone(s);
    return d ? "tel:+1" + d : "";
  }

  function smsHref(s) {
    var d = digitsPhone(s);
    return d ? "sms:+1" + d : "";
  }

  function isUsableUrl(u) {
    if (!u) return false;
    var s = String(u).trim();
    if (!/^https?:\/\//i.test(s)) return false;
    if (/YOUR_|PLACEHOLDER|example\.com|changeme/i.test(s)) return false;
    return true;
  }

  function loadFonts() {
    if (document.getElementById("pre-chat-fonts")) return;
    var l = document.createElement("link");
    l.id = "pre-chat-fonts";
    l.rel = "stylesheet";
    l.href =
      "https://fonts.googleapis.com/css2?family=DM+Serif+Display&family=Montserrat:wght@600;700&family=Nunito:wght@400;600;700;800&display=swap";
    document.head.appendChild(l);
  }

  function scriptEl() {
    return (
      document.currentScript ||
      document.querySelector("script[src*='widget.js']") ||
      document.querySelector("script[data-pre-chat]")
    );
  }

  function dashToCamel(s) {
    return s.replace(/-([a-z])/g, function (_, c) { return c.toUpperCase(); });
  }

  function readConfig() {
    var cfg = {};
    var keys = Object.keys(DEFAULTS);
    keys.forEach(function (k) { cfg[k] = DEFAULTS[k]; });
    var fromWin = global.PREChatConfig || {};
    keys.forEach(function (k) {
      if (fromWin[k] != null && fromWin[k] !== "") cfg[k] = fromWin[k];
    });
    var el = scriptEl();
    if (el && el.dataset) {
      Object.keys(el.dataset).forEach(function (k) {
        var key = k === "preChat" ? null : k;
        if (!key) return;
        if (Object.prototype.hasOwnProperty.call(DEFAULTS, key) && el.dataset[k] !== "") {
          cfg[key] = el.dataset[k];
        }
        var camel = dashToCamel(k);
        if (Object.prototype.hasOwnProperty.call(DEFAULTS, camel) && el.dataset[k] !== "") {
          cfg[camel] = el.dataset[k];
        }
      });
    }
    cfg.siteBase = String(cfg.siteBase || SITE).replace(/\/$/, "");
    /* Sierra may still send the previous default greeting. Map that exact
       obsolete string to the approved opening so the live site updates
       without a snippet change. Any other custom greeting is left alone. */
    if (cfg.greeting === "Welcome! I'm Ricky B. Questions about pricing your home for sale?") {
      cfg.greeting = DEFAULTS.greeting;
    }
    return cfg;
  }

  function initials(cfg) {
    if (cfg && cfg.avatarInitials) {
      return String(cfg.avatarInitials).slice(0, 2).toUpperCase();
    }
    var name = cfg && cfg.botName ? cfg.botName : "R";
    var p = String(name).replace(/^the\s+/i, "").trim().split(/\s+/);
    var a = (p[0] && p[0].charAt(0)) || "R";
    return a.toUpperCase();
  }

  function pathUrl(cfg, path) {
    if (!path) return cfg.siteBase + "/";
    if (/^https?:/i.test(path)) return path;
    return cfg.siteBase + (path.charAt(0) === "/" ? path : "/" + path);
  }

  function matchArea(text) {
    var t = String(text || "").toLowerCase().replace(/[’']/g, "'");
    var best = null;
    var bestScore = 0;
    ALL_AREAS.forEach(function (a) {
      var n = a.name.toLowerCase();
      if (t === n || t.indexOf(n) !== -1) {
        var score = n.length;
        if (score > bestScore) { best = a; bestScore = score; }
      }
    });
    if (best) return best;
    var aliases = [
      { re: /\bne\b|northeast/, name: "NE Portland" },
      { re: /\bse\b|southeast/, name: "SE Portland" },
      { re: /\bnw\b|northwest/, name: "NW Portland" },
      { re: /\bsw\b|southwest portland/, name: "SW Portland" },
      { re: /\bnorth portland|\bst\.?\s*johns\b/, name: "North Portland" },
      { re: /pearl/, name: "Pearl District" },
      { re: /south\s*waterfront|so\s*wa/, name: "South Waterfront" },
      { re: /lake\s*oswego|\blo\b/, name: "Lake Oswego" },
      { re: /west\s*linn/, name: "West Linn" },
      { re: /beaverton/, name: "Beaverton" },
      { re: /tigard/, name: "Tigard" },
      { re: /tualatin/, name: "Tualatin" },
      { re: /oregon\s*city/, name: "Oregon City" },
      { re: /happy\s*valley/, name: "Happy Valley" },
      { re: /gresham/, name: "Gresham" },
      { re: /unincorporated/, name: "Unincorporated Vancouver" },
      { re: /vancouver/, name: "Vancouver" },
      { re: /camas/, name: "Camas" },
      { re: /battle\s*ground/, name: "Battle Ground" }
    ];
    for (var i = 0; i < aliases.length; i++) {
      if (aliases[i].re.test(t)) {
        return ALL_AREAS.filter(function (a) { return a.name === aliases[i].name; })[0] || null;
      }
    }
    return null;
  }

  /* FAQ replies use only pages and facts published on portlandrealestate.guide.
     Do not add unsourced claims about Kevin. */
  function faqMatch(text, cfg) {
    var t = String(text || "").toLowerCase();
    var links;
    function R(msg, l) { return { text: msg, links: l || [] }; }

    if (/school|district|pps|test score/.test(t)) {
      return R(
        "School assignment in the Portland area is typically by address, and it can change. The site has a schools and districts hub, plus local guides on many town pages.",
        [{ label: "Schools & districts", href: pathUrl(cfg, "/schools-districts/all/") }]
      );
    }
    if (/\bfha\b|\bva\b|\busda\b|down\s*payment|financ|mortgage|loan|pre-?qualif|pre-?approv|flex lending|chenoa|home ?ready|home ?possible/.test(t)) {
      return R(
        "Kevin's guide covers low- and no-down-payment options for Oregon buyers, including FHA, conventional, VA, USDA, and Oregon Flex Lending. Program rules and cash-to-close amounts vary — a lender has to run the numbers — and Kevin is not the lender. There's also a preferred-vendors list for lending contacts.",
        [
          { label: "Low- to no-down-payment loans", href: pathUrl(cfg, cfg.financingPath) },
          { label: "2026 NextGen homebuyer report", href: pathUrl(cfg, cfg.nextgenPath) },
          { label: "Preferred vendors (lending)", href: pathUrl(cfg, cfg.lendingVendorsPath) }
        ]
      );
    }
    if (/assumable/.test(t)) {
      return R(
        "The homepage highlights assumable mortgages. I can also help you start a home search, or you can browse listings on the site.",
        [{ label: "Search homes", href: pathUrl(cfg, "/property-search/results/") }]
      );
    }
    if (/cash offer|express\s*offer/.test(t)) {
      return R(
        "There's a page on the site about cash-offer options in the Portland market.",
        [{ label: "Cash offers in Portland", href: pathUrl(cfg, "/blog/cash-offer-portland-home/") }]
      );
    }
    if (/price (my|our)?\s*home|pricing|list my|sell my|market analysis|\bcma\b|what('s| is) my (home|house) worth|home'?s value|appraisal/.test(t)) {
      return R(
        "For a value estimate, the site points sellers to GuessItImateNoMore. There's also a Portland pricing-strategy guide on the blog.",
        [
          { label: "Get a home-value estimate", href: cfg.homeValueUrl },
          { label: "How to price your home to sell", href: pathUrl(cfg, "/blog/how-to-price-your-portland-home-to-sell/") }
        ]
      );
    }
    if (/off-?market|pocket listing|coming soon|before (they )?(hit|reach) the (mls|market)/.test(t)) {
      return R(
        "Kevin has a guide on the site about finding off-market homes in the Portland area.",
        [{ label: "How to find off-market homes", href: pathUrl(cfg, "/blog/how-to-find-off-market-homes/") }]
      );
    }
    if (/condo|townhome|townhouse/.test(t)) {
      return R(
        "There's a Portland condos and townhomes guide on the site, and you can also search current listings.",
        [
          { label: "Condos & townhomes guide", href: pathUrl(cfg, "/blog/portland-condos-townhomes/") },
          { label: "Search homes", href: pathUrl(cfg, "/property-search/results/") }
        ]
      );
    }
    if (/55\+|fifty-?five|retirement community/.test(t)) {
      return R(
        "You can browse 55+ community listings on the site search.",
        [{ label: "55+ communities", href: pathUrl(cfg, "/property-search/results/?searchtype=2&searchid=2005265") }]
      );
    }
    if (/fixer|renovat|fix-?up/.test(t)) {
      return R(
        "The site has a saved search for fixer and renovation homes.",
        [{ label: "Fixer / renovations", href: pathUrl(cfg, "/property-search/results/?searchtype=2&searchid=2005251") }]
      );
    }
    if (/new construction/.test(t)) {
      return R(
        "You can browse new-construction listings on the site.",
        [{ label: "New construction", href: pathUrl(cfg, "/property-search/results/?searchtype=2&searchid=2004295") }]
      );
    }
    if (/zip code|search by zip/.test(t)) {
      return R("You can search homes by ZIP code on the site.", [
        { label: "Search by ZIP", href: pathUrl(cfg, "/zip/") }
      ]);
    }
    if (/vendor|inspector|contractor|lender|preferred (service|vendor)/.test(t)) {
      return R(
        "Kevin keeps a preferred-service-providers list on the site.",
        [{ label: "Preferred vendors", href: pathUrl(cfg, "/preferred-vendors/") }]
      );
    }
    if (/about kevin|who is kevin|your broker|license|eXp|exp realty/.test(t)) {
      return R(
        "Kevin Donahue is a licensed Oregon real estate broker with eXp Realty. His about page has more on how he works with buyers, sellers, estate properties, and senior housing transitions.",
        [{ label: "About Kevin", href: pathUrl(cfg, "/about/") }]
      );
    }
    if (/contact|email|appointment|talk to kevin|speak (with|to)|schedule a call/.test(t)) {
      links = [{ label: "Contact page", href: pathUrl(cfg, "/contact/") }];
      return R(
        "You can reach Kevin through the contact page" +
          (digitsPhone(cfg.phoneNumber) ? ", or use Call me / Text me below." : ". Call and text will work once a phone number is added to this widget's config.") ,
        links
      );
    }
    if (/hello|hi there|^hi$|^hey\b|good (morning|afternoon|evening)/.test(t)) {
      return R("Hi — I can help you find a home, get a value estimate, plan a move to Portland, or talk through an inherited property or a senior housing transition. What would you like to do?");
    }
    if (/thank/.test(t)) {
      return R("You're welcome. I'm here if you want to keep looking or leave a message for Kevin.");
    }
    return null;
  }

  function intentOf(text) {
    var t = String(text || "").toLowerCase();
    if (/talk to kevin|call (kevin|me|now)|text (kevin|me)|speak (to|with) kevin|reach kevin/.test(t)) return "talk";
    if (/best time to sell|when (to|should i) (sell|list)|time to list|when should we sell/.test(t)) return "sell-timing";
    if (/fix before (i )?(list|sell)|repair before|prep(are)? (my )?(home|house)|stag(e|ing)|renovat(e|ing) before/.test(t)) return "sell-prep";
    if (/how much (will|do) i (net|keep|walk)|net proceeds|seller proceeds|walk away with/.test(t)) return "sell-net";
    if (/sell(ing)? and buy(ing)?|buy(ing)? and sell(ing)?|same time|rent-?back|contingent (offer|sale)/.test(t)) return "sell-both";
    if (/first[- ]?time|first home|keep (your|my) down-?payment|down[- ]?payment|\bdpa\b|\bgrants?\b|flex lending|ohcs|chenoa|home ?ready|home ?possible|pre-?approv(ed|al)|low-? ?or ?no-?down|no[- ]down[- ]payment|zero[- ]down/.test(t)) return "fthb";
    if (/reloc|moving (to|from) portland|new (in|to) (the )?area|transfer|job relocation/.test(t)) return "relocating";
    if (/probate|inherit|inherited|estate home|personal representative|executor/.test(t)) return "probate";
    if (/senior|downsiz|assisted living|aging (parent|mom|dad)|older adult|care home|memory care/.test(t)) return "senior";
    if (/home'?s value|worth of (my|our) (home|house)|price my|sell my|market analysis|\bcma\b/.test(t)) return "value";
    if (/find (me )?(a )?home|see homes|looking for (a )?(home|house)|buy(ing)? (a )?(home|house)|home search|show me (homes|houses)/.test(t)) return "home";
    return null;
  }

  function areaChipList() {
    var chips = [{ id: "area:unsure", label: "Not sure yet — search all homes" }];
    AREA_GROUPS.forEach(function (g) {
      chips.push({ id: "group:" + g.label, label: g.label, group: true });
      g.items.forEach(function (a) {
        chips.push({ id: "area:" + a.path, label: a.name });
      });
    });
    return chips;
  }

  function sellerAreaChips() {
    var chips = [{ id: "sell-area:unsure", label: "Not sure / another area" }, { id: "sell-skip", label: "Skip this question" }];
    AREA_GROUPS.forEach(function (g) {
      chips.push({ id: "group:" + g.label, label: g.label, group: true });
      g.items.forEach(function (a) {
        chips.push({ id: "sell-area:" + a.path, label: a.name });
      });
    });
    return chips;
  }

  function defaultStarterChips() {
    return [
      { id: "flow:home", label: "See homes for sale", icon: "search" },
      { id: "flow:value", label: "What's my home worth?", icon: "dollar" },
      { id: "flow:fthb", label: "First home? Keep your down\u2011payment", icon: "percent" },
      { id: "flow:relocating", label: "Moving to Portland", icon: "map" },
      { id: "flow:probate", label: "Selling a home in probate", icon: "home" },
      { id: "flow:senior", label: "Helping a parent downsize", icon: "heart" },
      { id: "flow:talk", label: "Talk to Kevin now", icon: "phone" }
    ];
  }

  function sellerStarterChips() {
    return [
      { id: "flow:value", label: "What's my home worth?", icon: "dollar" },
      { id: "flow:sell-timing", label: "When's the best time to sell?", icon: "clock" },
      { id: "flow:sell-prep", label: "What should I fix before listing?", icon: "wrench" },
      { id: "flow:sell-net", label: "How much will I net?", icon: "percent" },
      { id: "flow:sell-both", label: "Selling and buying at the same time", icon: "swap" },
      { id: "flow:probate", label: "Selling a home in probate", icon: "home" },
      { id: "flow:talk", label: "Talk to Kevin now", icon: "phone" }
    ];
  }

  /* Seller-page matching: explicit paths, path patterns, and blog-slug keywords
     so new seller posts are picked up without a snippet change. */
  var SELLER_EXACT_PATHS = {
    "/sellers/price-to-sell": 1,
    "/blog/how-to-price-your-portland-home-to-sell": 1,
    "/blog/how-to-price-your-home-to-sell-the-ultimate-portland-seller-strategy": 1,
    "/blog/cash-offer-portland-home": 1,
    "/blog/pay-at-close-home-improvements": 1,
    "/blog/category/home-sellers": 1,
    "/personal-representative-support": 1,
    "/senior-housing-transition-specialist": 1
  };

  function pageHref(cfg) {
    if (cfg && cfg.pageUrl) return String(cfg.pageUrl);
    if (cfg && (cfg.sellerMode === true || cfg.sellerMode === "true" || cfg.sellerMode === "1")) {
      return SITE + "/sellers/price-to-sell/";
    }
    return (global.location && global.location.href) || "";
  }

  function isSellerPage(cfg) {
    try {
      var href = pageHref(cfg);
      var u = new URL(href, SITE + "/");
      var path = String(u.pathname || "/").toLowerCase().replace(/\/+$/, "") || "/";
      if (SELLER_EXACT_PATHS[path]) return true;
      if (/^\/(sellers?|selling|sell)(\/|$)/.test(path)) return true;
      if (/\/(home-value|home-worth|price-to-sell|pricing|exp-ready|expready|express-?offers?)(\/|$)/.test(path)) return true;
      var isBlogPost = /^\/blog\//.test(path) && !/^\/blog\/(category|month|tag|author)(\/|$)/.test(path);
      if (isBlogPost) {
        var slug = path.split("/").filter(Boolean).pop() || "";
        if (/sell|seller|selling|pricing|price-your|price-to-sell|home-value|home-worth|\bcma\b|listing|pre-listing|prelisting|staging|cash-offer|express-?offer|pay-at-close|net-proceeds|net-sheet|fsbo|exp-ready|expready|for-sale-by/.test(slug)) {
          return true;
        }
      }
      return false;
    } catch (e) {
      return false;
    }
  }

  function pagePathname(cfg) {
    try {
      var u = new URL(pageHref(cfg), SITE + "/");
      return String(u.pathname || "/").replace(/\/+$/, "") || "/";
    } catch (e) {
      return "/";
    }
  }

  function isHomePage(cfg) {
    var path = pagePathname(cfg);
    if (path === "/" || path === "/index" || path === "/index.html") return true;
    if (cfg && cfg.pageUrl) return false;
    if (/\/demo\.html$/i.test(path)) return true;
    return false;
  }

  function liveDomAllowed(cfg) {
    if (!cfg || !cfg.pageUrl) return true;
    try {
      var want = new URL(pageHref(cfg), SITE + "/");
      var here = global.location && new URL(global.location.href);
      if (!here) return false;
      return want.pathname.replace(/\/+$/, "") === String(here.pathname || "").replace(/\/+$/, "");
    } catch (e) {
      return false;
    }
  }

  function textOf(sel) {
    if (!global.document) return "";
    var el = document.querySelector(sel);
    return el ? String(el.textContent || "").replace(/\s+/g, " ").trim() : "";
  }

  function cleanVisibleName(s) {
    s = String(s || "").replace(/\s+/g, " ").trim();
    if (!s) return "";
    s = s.replace(/\s*[\|–—:]\s*(Homes for Sale.*|Schools.*|Local Realtor.*)$/i, "");
    return s.slice(0, 80);
  }

  function townFromPath(path) {
    var i;
    for (i = 0; i < ALL_AREAS.length; i++) {
      var p = String(ALL_AREAS[i].path || "").replace(/\/+$/, "") || "/";
      if (path === p || path.indexOf(p + "/") === 0) return ALL_AREAS[i];
    }
    return null;
  }

  function extractListingFacts() {
    var facts = {};
    var h1 = textOf("h1");
    if (h1) {
      facts.address = h1.replace(/\s+/g, " ").trim();
      var short = h1.split("\n")[0].trim();
      if (/,\s*OR\b|\bOR\s+\d{5}/i.test(facts.address)) {
        var m = facts.address.match(/^(.+?)(?:,\s*)?(?:Lake Oswego|Portland|West Linn|Beaverton|Tigard|Tualatin|Oregon City|Happy Valley|Gresham|Vancouver|Camas|Battle Ground|Milwaukie|Wilsonville|Sherwood|Hillsboro|Tigard)?(?:,)?\s*(?:OR|WA)?\s*\d{5}(?:-\d{4})?$/i);
        if (m && m[1]) short = m[1].replace(/,\s*$/, "").trim();
      }
      if (short && short.length < facts.address.length) facts.street = short;
    }
    var blob = "";
    if (global.document) {
      var h = document.querySelector("h1");
      var root = h && (h.parentElement || h);
      blob = root ? String(root.textContent || "") : "";
      if (blob.length < 20) blob = String((document.body && document.body.innerText) || "").slice(0, 800);
    }
    var price = blob.match(/\$[0-9][0-9,]{2,}(?:\.\d{2})?/);
    if (price) facts.price = price[0];
    var beds = blob.match(/(\d+)\s*(?:Beds?|bd)\b/i);
    if (beds) facts.beds = beds[1] + (beds[1] === "1" ? " bed" : " beds");
    var baths = blob.match(/(\d+(?:\.\d+)?)\s*(?:Full\s+)?(?:Baths?|ba)\b/i);
    if (baths) facts.baths = baths[1] + (baths[1] === "1" ? " bath" : " baths");
    var mls = blob.match(/MLS\s*#\s*([A-Za-z0-9-]+)/i);
    if (mls) facts.mls = mls[1];
    return facts;
  }

  function titleFromSlug(slug) {
    slug = String(slug || "").replace(/_+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
    if (!slug) return "";
    return slug.split("-").map(function (w) {
      if (!w) return "";
      var low = w.toLowerCase();
      if (low === "or" || low === "wa" || low === "st" || low === "ne" || low === "nw" || low === "se" || low === "sw") return low.toUpperCase();
      if (/^\d/.test(w)) return w;
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    }).join(" ");
  }

  function stripSiteSuffix(s) {
    s = String(s || "")
      .replace(/&amp;/g, "&")
      .replace(/&nbsp;/g, " ")
      .replace(/&middot;/g, "·")
      .replace(/&[lL]t;/g, "<")
      .replace(/&[gG]t;/g, ">");
    s = cleanVisibleName(s);
    s = s.replace(/\s*[|\-–—·]\s*(PortlandRealEstate\.guide|Portland Real Estate(?:\.guide)?(?: Guide)?|PRE|eXp Realty).*$/i, "");
    s = s.replace(/,?\s*\(?20\d{2}(?:-\d{2})?\)?\s*$/, "");
    return s.replace(/\s+/g, " ").trim();
  }

  function looksLikeSlogan(s) {
    s = String(s || "").trim();
    if (!s) return true;
    if (s.length <= 28 && /[.!]$/.test(s)) return true;
    if (/^(contact us today!?|communities|preferred vendors|portland real estate guide)$/i.test(s)) return true;
    return false;
  }

  function bestTopic(h1, title, slug) {
    var a = stripSiteSuffix(h1);
    var b = stripSiteSuffix(title);
    var c = titleFromSlug(slug || "");
    if (a && !looksLikeSlogan(a)) {
      if (a.length > 88 && b && b.length >= 16 && b.length < a.length) return b;
      if (a.length > 88 && a.indexOf(":") > 24) return a.split(":")[0].trim();
      return a;
    }
    if (b && !looksLikeSlogan(b)) return b;
    return c;
  }

  function leadTopic(topic) {
    var t = String(topic || "").trim();
    if (!t) return t;
    if (/^(how|where|what|why|when|who|can|do|does|is|are)\b/i.test(t)) {
      t = t.charAt(0).toLowerCase() + t.slice(1);
    }
    return t;
  }

  function holidayName(text) {
    var s = String(text || "");
    if (/\bsanta\b/i.test(s)) return "Santa";
    if (/\bchristmas\b/i.test(s)) return "Christmas";
    if (/\bhalloween\b/i.test(s)) return "Halloween";
    if (/\bthanksgiving\b/i.test(s)) return "Thanksgiving";
    return "";
  }

  function questionAboutTopic(h1, title, slug) {
    var blob = [h1, title, slug, titleFromSlug(slug || "")].join(" ");
    var holiday = holidayName(blob);
    if (holiday) return "Looking for more " + holiday + " fun around Portland?";
    var topic = bestTopic(h1, title, slug);
    if (!topic) return "Did you have any questions I can answer about this page?";
    return "Have any questions about " + leadTopic(topic) + "?";
  }


  var TOWN_TOPIC_SLUGS = {
    parks: 1,
    trails: 1,
    restaurants: 1,
    dining: 1,
    schools: 1,
    homes: 1,
    neighborhoods: 1,
    commute: 1,
    shopping: 1,
    "things-to-do": 1,
    nightlife: 1,
    activities: 1,
    recreation: 1,
    events: 1,
    weather: 1,
    utilities: 1,
    transportation: 1,
    maps: 1,
    map: 1,
    living: 1,
    lifestyle: 1,
    food: 1,
    outdoor: 1,
    outdoors: 1,
    "what-to-do": 1,
    visit: 1,
    visitors: 1,
    library: 1,
    libraries: 1,
    hospitals: 1,
    healthcare: 1,
    resources: 1,
    overview: 1,
    "community-guide": 1
  };

  /* Real /<town>/<slug>/ neighborhood slugs from the live sitemap and
     page inventory. New neighborhoods still classify via breadcrumb or
     the default. Topic slugs and H1/title patterns are checked first. */
  var KNOWN_NEIGHBORHOOD_SLUGS = {
    "barrington-heights": 1,
    birdshill: 1,
    "blue-heron": 1,
    bolton: 1,
    bryant: 1,
    "bull-mountain": 1,
    byrom: 1,
    canemah: 1,
    caufield: 1,
    "central-beaverton": 1,
    childs: 1,
    "cook-park": 1,
    "denney-whitford-raleigh-west": 1,
    "derry-dell": 1,
    downtown: 1,
    "durham-road": 1,
    east: 1,
    "east-happy-valley": 1,
    elyville: 1,
    evergreen: 1,
    "first-addition-forest-hills": 1,
    "five-oaks-triple-creek": 1,
    foothills: 1,
    "forest-highlands": 1,
    "gaffney-lane": 1,
    glenmorrie: 1,
    greenway: 1,
    hallinan: 1,
    "hazel-grove-westling-farm": 1,
    "hidden-springs": 1,
    hillendale: 1,
    "holly-orchard": 1,
    ibach: 1,
    "lake-forest": 1,
    "lake-grove": 1,
    "lakeview-summit": 1,
    lakewood: 1,
    "martinazzi-woods": 1,
    marylhurst: 1,
    "marys-landing": 1,
    mcloughlin: 1,
    "mcvey-south-shore": 1,
    midwest: 1,
    "mountain-park": 1,
    "north-shore": 1,
    "oak-creek": 1,
    "old-town": 1,
    palisades: 1,
    "park-place": 1,
    "parker-crest": 1,
    "petes-mountain": 1,
    rivercrest: 1,
    riverpark: 1,
    robinwood: 1,
    "rock-creek": 1,
    "rosemont-summit": 1,
    rosewood: 1,
    "savanna-oaks": 1,
    skylands: 1,
    "skyline-ridge": 1,
    "south-end": 1,
    sunset: 1,
    "tower-vista": 1,
    "town-center": 1,
    "two-rivers": 1,
    uplands: 1,
    waluga: 1,
    "west-happy-valley": 1,
    westlake: 1,
    westridge: 1,
    willamette: 1
  };

  function breadcrumbText(cfg) {
    if (!liveDomAllowed(cfg) || !global.document) return "";
    var sels = [
      ".lg-breadcrumb",
      "nav.preg-breadcrumb",
      "nav.lo-crumbs",
      "nav.v-breadcrumb",
      ".si-breadcrumb",
      ".breadcrumb",
      ".si-container.si-breadcrumb"
    ];
    var parts = [];
    var i;
    for (i = 0; i < sels.length; i++) {
      var t = textOf(sels[i]);
      if (t && parts.indexOf(t) === -1) parts.push(t);
    }
    return parts.join(" | ");
  }

  function crumbLooksLikeNeighborhood(crumb) {
    return /(^|[\/›>,|])\s*Neighborhoods\s*([\/›>,|]|$)/i.test(String(crumb || ""));
  }

  function topicPhraseInText(text, townName) {
    var s = String(text || "").replace(/\s+/g, " ").trim();
    if (!s) return false;
    if (/\b(parks and trails|parks\s*&\s*trails|restaurants and dining|things to do|what to do)\b/i.test(s)) return true;
    var town = String(townName || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (town && new RegExp("^" + town + "\\s+(parks|trails|restaurants|dining|commute|shopping|schools|things to do)\\b", "i").test(s)) return true;
    return false;
  }

  function isTownTopicSubpage(sub, h1, title, crumb, townName) {
    sub = String(sub || "").toLowerCase();
    if (!sub) return false;
    if (TOWN_TOPIC_SLUGS[sub]) return true;
    if (KNOWN_NEIGHBORHOOD_SLUGS[sub] || crumbLooksLikeNeighborhood(crumb)) return false;
    if (topicPhraseInText(h1, townName) || topicPhraseInText(title, townName)) return true;
    return false;
  }

  function townSubpageLabel(h1, title, slug, townName) {
    var topic = (h1 || title) ? bestTopic(h1, title, slug) : "";
    if (!topic) {
      var fromSlug = titleFromSlug(slug);
      topic = townName && fromSlug ? townName + " " + fromSlug : (fromSlug || townName || "");
    }
    topic = String(topic || "").replace(/\s+/g, " ").trim();
    if (!topic) return "this page";
    if (!/\bpage$/i.test(topic)) topic += " page";
    return topic;
  }

  function detectPageContext(cfg) {
    var href = pageHref(cfg) || "";
    var ctx = { type: "other", url: href, question: "", key: "other", area: "", town: "", title: "" };
    var u, path, query, parts, town, h1, zip, city, facts, street, areaName, title, crumb;
    try {
      u = new URL(href, SITE + "/");
    } catch (e) {
      ctx.question = questionAboutTopic("", "", "");
      ctx.key = "fallback";
      return ctx;
    }
    path = String(u.pathname || "/").replace(/\/+$/, "") || "/";
    query = u.searchParams;
    parts = path.split("/").filter(Boolean);
    h1 = liveDomAllowed(cfg) ? cleanVisibleName(textOf("h1")) : "";
    title = liveDomAllowed(cfg) ? cleanVisibleName((global.document && document.title) || "") : "";
    crumb = breadcrumbText(cfg);
    ctx.title = h1 || title;
    town = townFromPath(path);

    if (isHomePage(cfg)) {
      ctx.type = "home";
      ctx.key = "home";
      return ctx;
    }

    if (/^\/property-search\/detail(\/|$)/.test(path)) {
      ctx.type = "listing";
      facts = liveDomAllowed(cfg) ? extractListingFacts() : {};
      if (!facts.street) {
        var slug = parts[parts.length - 1] || "";
        var sm = slug.match(/^(\d[\w-]*)-(?:lake-oswego|portland|west-linn|beaverton|tigard|tualatin|oregon-city|happy-valley|gresham|vancouver|camas|battle-ground|milwaukie|wilsonville)-or-\d{5}/i);
        if (sm) facts.street = titleFromSlug(sm[1]);
        else if (/^\d/.test(slug)) facts.address = facts.address || titleFromSlug(slug);
      }
      if (h1 && !facts.address) facts.address = h1;
      if (town) ctx.town = town.name;
      if (!ctx.town && /Lake Oswego/i.test((facts.address || "") + " " + crumb)) ctx.town = "Lake Oswego";
      street = facts.street || (facts.address ? String(facts.address).split(",")[0].trim() : "");
      if (facts.address) ctx.address = facts.address;
      if (street) ctx.street = street;
      if (facts.price) ctx.price = facts.price;
      if (facts.beds) ctx.beds = facts.beds;
      if (facts.baths) ctx.baths = facts.baths;
      if (facts.mls) ctx.mls = facts.mls;
      ctx.key = "listing:" + (parts[3] || parts[parts.length - 1] || "detail");
      if (street) {
        ctx.question = "Want to know more about " + street + ", or set up a tour?";
      } else if (ctx.town) {
        ctx.question = "Curious how this home compares to others in " + ctx.town + "?";
      } else {
        ctx.question = "Want to know more about this home, or set up a tour?";
      }
      return ctx;
    }

    if (/^\/property-search\/results(\/|$)/.test(path)) {
      ctx.type = "search";
      city = query.get("city") || query.get("City") || "";
      if (!city && town) city = town.name;
      ctx.area = city;
      ctx.town = city;
      ctx.key = "search:" + (query.get("searchid") || city || "all").toLowerCase();
      ctx.question = city
        ? "Need help narrowing your search in " + city + "?"
        : "Need help narrowing your search?";
      return ctx;
    }

    if (/^\/property-search\/property-tracker(\/|$)/.test(path)) {
      ctx.type = "search-tool";
      ctx.key = "search:tracker";
      ctx.question = "Need help tracking homes from your search?";
      return ctx;
    }

    if (/^\/property-search\/site-map(\/|$)/.test(path)) {
      ctx.type = "search";
      ctx.key = "search:sitemap";
      ctx.question = "Need help finding a Portland listing?";
      return ctx;
    }

    if (path === "/zip" || path.indexOf("/zip/") === 0) {
      ctx.type = "zip";
      zip = query.get("zip") || query.get("ZIP") || "";
      if (!zip && liveDomAllowed(cfg)) {
        zip = (textOf("#zmap-zip-title") || "").replace(/\D/g, "").slice(0, 5);
      }
      if (!zip) zip = (u.hash.match(/(\d{5})/) || [])[1] || "";
      ctx.area = zip;
      ctx.key = "zip:" + (zip || "map");
      ctx.question = zip
        ? "Need help searching homes in " + zip + "?"
        : "Need help searching homes by ZIP code?";
      return ctx;
    }

    if (/^\/schools-districts(\/|$)/.test(path)) {
      ctx.type = "school";
      areaName = h1 || (parts[1] && parts[1] !== "all" ? titleFromSlug(parts[1]) : "");
      if (parts.length <= 1 || parts[1] === "all") {
        ctx.key = "school:all";
        ctx.area = "Portland-area school districts";
        ctx.question = "Did you have any questions I can answer about Portland-area school districts?";
        return ctx;
      }
      ctx.area = areaName || "";
      ctx.key = "school:" + parts[1];
      ctx.question = areaName
        ? "Did you have any questions I can answer about " + areaName + "?"
        : "Did you have any questions I can answer about this school district?";
      return ctx;
    }

    var guides = {
      "portland-relocation-guide": {
        type: "guide",
        key: "guide:relocation",
        question: "Did you have any questions I can answer about relocating to Portland?"
      },
      "senior-housing-transition-specialist": {
        type: "guide",
        key: "guide:senior",
        question: "Did you have any questions I can answer about a senior housing transition?"
      },
      "personal-representative-support": {
        type: "guide",
        key: "guide:probate",
        question: "Did you have any questions I can answer about personal representative support?"
      },
      "preferred-vendors": {
        type: "vendors",
        key: "vendors",
        question: "Have any questions about preferred vendors in the Portland area?"
      },
      "communities": {
        type: "communities",
        key: "communities",
        question: "Need help exploring Portland-area communities?"
      },
      "about": {
        type: "about",
        key: "about",
        question: "Have any questions about working with Kevin Donahue?"
      },
      "contact": {
        type: "contact",
        key: "contact",
        question: "Want to get in touch, or have a question I can answer first?"
      },
      "homes-by-style": {
        type: "guide",
        key: "guide:style",
        question: "Have any questions about Portland homes by architectural style?"
      },
      "new-construction": {
        type: "guide",
        key: "guide:new-construction",
        question: "Have any questions about new construction in Greater Portland?"
      }
    };
    if (parts[0] && guides[parts[0]]) {
      var g = guides[parts[0]];
      ctx.type = g.type;
      ctx.key = g.key;
      ctx.question = g.question;
      ctx.area = h1 || title || "";
      return ctx;
    }

    if (isSellerPage(cfg)) {
      ctx.type = "seller";
      ctx.key = "seller:" + (parts[parts.length - 1] || "seller");
      ctx.question = (cfg && cfg.sellerGreeting) || "Hi, I'm Ricky B. Thinking about selling? How can I help today?";
      return ctx;
    }

    if (town && path !== String(town.path || "").replace(/\/+$/, "")) {
      var sub = parts[parts.length - 1] || "";
      if (sub === "neighborhoods") {
        ctx.type = "town";
        ctx.area = town.name;
        ctx.town = town.name;
        ctx.key = "town-neighborhoods:" + town.path;
        ctx.question = "Need help exploring " + town.name + " neighborhoods?";
        return ctx;
      }
      if (sub && isTownTopicSubpage(sub, h1, title, crumb, town.name)) {
        var label = townSubpageLabel(h1, title, sub, town.name);
        ctx.type = "town-subpage";
        ctx.town = town.name;
        ctx.area = label.replace(/\s+page$/i, "");
        ctx.key = "town-subpage:" + sub;
        ctx.question = "Did you have any questions I can answer about the " + label + "?";
        return ctx;
      }
      if (sub) {
        ctx.type = "neighborhood";
        ctx.town = town.name;
        areaName = h1 || titleFromSlug(sub);
        if (areaName) areaName = areaName.replace(/\s*[|:].*$/, "").trim();
        ctx.area = areaName;
        ctx.key = "neighborhood:" + sub;
        ctx.question = areaName
          ? "Did you have any questions I can answer about the " + areaName + " neighborhood?"
          : "Did you have any questions I can answer about this " + town.name + " neighborhood?";
        return ctx;
      }
    }

    if (town) {
      ctx.type = "town";
      ctx.area = town.name;
      ctx.town = town.name;
      ctx.key = "town:" + String(town.path || "").replace(/\//g, "");
      ctx.question = "Did you have any questions I can answer about living in " + town.name + "?";
      return ctx;
    }

    if (path === "/oregon" || path.indexOf("/oregon/") === 0) {
      ctx.type = "search";
      ctx.key = "search:oregon";
      ctx.question = "Need help searching homes in Oregon?";
      return ctx;
    }

    if (path === "/blog") {
      ctx.type = "blog";
      ctx.key = "blog:index";
      ctx.question = "Have a question about a Portland real estate topic?";
      return ctx;
    }

    if (/^\/blog\//.test(path)) {
      ctx.type = "blog";
      ctx.key = "blog:" + (parts[parts.length - 1] || "post");
      ctx.question = questionAboutTopic(h1, title, parts[parts.length - 1] || "");
      return ctx;
    }

    ctx.type = ctx.type || "other";
    ctx.key = "page:" + (parts[0] || "other");
    ctx.question = questionAboutTopic(h1, title, parts[parts.length - 1] || parts[0] || "");
    return ctx;
  }

  function teaserLeadIn(ctx, cfg) {
    var q = (ctx && ctx.question) || "Did you have any questions I can answer about this page?";
    if (/^hi,?\s*i'?m\s+/i.test(q)) return q;
    var name = (cfg && cfg.botName) || "Ricky B";
    return "Hi, I'm " + name + ". " + q;
  }

  var CHAT_HASHES = {
    chat: 1,
    ricky: 1,
    "open-chat": 1,
    "ask-ricky": 1,
    "ricky-b": 1,
    rickyb: 1
  };

  function chatHashFromHref(href) {
    if (!href) return "";
    try {
      var u = new URL(href, (global.location && global.location.href) || SITE + "/");
      var h = String(u.hash || "").replace(/^#/, "").toLowerCase().replace(/\/+$/, "");
      return CHAT_HASHES[h] ? h : "";
    } catch (e) {
      return "";
    }
  }

  function hasChatOpenHash() {
    return !!(global.location && chatHashFromHref(global.location.href));
  }

  var TEASER_KEY = "pre_chat_teaser_dismissed";

  function readTeaserMap() {
    var raw = storageGet(TEASER_KEY);
    if (!raw) return {};
    try {
      var obj = JSON.parse(raw);
      return obj && typeof obj === "object" ? obj : {};
    } catch (e) {
      return {};
    }
  }

  function teaserSnoozeHours(cfg) {
    var n = Number(cfg && cfg.teaserSnoozeHours);
    if (!isFinite(n) || n < 0) n = 24;
    return n;
  }

  function isTeaserSnoozed(cfg, key) {
    if (!key) return false;
    var ts = parseInt(readTeaserMap()[key], 10);
    if (!ts) return false;
    var hours = teaserSnoozeHours(cfg);
    if (hours === 0) return false;
    return (Date.now() - ts) < hours * 60 * 60 * 1000;
  }

  function rememberTeaserDismissed(cfg, key) {
    if (!key) return;
    var map = readTeaserMap();
    map[key] = String(Date.now());
    try {
      storageSet(TEASER_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  function teaserModeOf(cfg) {
    var m = String((cfg && cfg.teaserMode) || "auto").toLowerCase();
    if (m === "off" || m === "false" || m === "0") return "off";
    if (m === "always") return "always";
    return "auto";
  }

  var DISMISSALS_KEY = "pre_chat_dismissals";

  function maxDismissals(cfg) {
    var n = Number(cfg && cfg.autoOpenMaxDismissals);
    if (!isFinite(n) || n < 0) n = 2;
    return n;
  }

  function readDismissals(cfg) {
    var raw = storageGet(DISMISSALS_KEY);
    var arr = [];
    try { arr = JSON.parse(raw) || []; } catch (e) { arr = []; }
    if (!Array.isArray(arr)) arr = [];
    var hours = snoozeHours(cfg);
    var cut = hours > 0 ? Date.now() - hours * 60 * 60 * 1000 : 0;
    return arr.map(Number).filter(function (t) { return t && t > cut; });
  }

  function rememberDismissal(cfg) {
    var list = readDismissals(cfg);
    list.push(Date.now());
    storageSet(DISMISSALS_KEY, JSON.stringify(list));
  }

  function isGloballySnoozed(cfg) {
    var max = maxDismissals(cfg);
    if (max === 0) return false;
    return readDismissals(cfg).length >= max;
  }

  function shouldOpenFullOnLoad(cfg) {
    if (hasChatOpenHash()) return true;
    if (isGloballySnoozed(cfg)) return false;
    if (isAutoOpenSnoozed(cfg)) return false;
    var mode = teaserModeOf(cfg);
    if (mode === "always") return false;
    var v = cfg && cfg.openOnLoad;
    var openOff = (v === false || v === "false" || v === "0");
    /* teaserMode "off": honor openOnLoad. teaserMode "auto": the homepage
       still gets the delayed full-panel prompt even if Sierra set
       openOnLoad to false (that flag used to mean "don't open instantly"). */
    if (mode === "off") return !openOff;
    return isHomePage(cfg);
  }

  function shouldScheduleTeaser(cfg) {
    var mode = teaserModeOf(cfg);
    if (mode === "off") return false;
    if (hasChatOpenHash()) return false;
    if (isGloballySnoozed(cfg)) return false;
    if (mode === "always") return true;
    return !isHomePage(cfg);
  }

  function scrollTriggerPct(cfg) {
    var n = Number(cfg && cfg.scrollTriggerPct);
    if (!isFinite(n) || n <= 0) n = 0.5;
    if (n > 1 && n <= 100) n = n / 100;
    if (n > 1) n = 0.5;
    return n;
  }

  /* How much of the document has been brought into view: the bottom of
     the viewport as a fraction of document height. 0.5 means the visitor
     has reached the midpoint of the page (or the page is short enough
     that at least half of it is already visible). */
  function pageScrollDepth() {
    var se = document.scrollingElement || document.documentElement;
    var height = Math.max(
      (se && se.scrollHeight) || 0,
      (document.documentElement && document.documentElement.scrollHeight) || 0,
      (document.body && document.body.scrollHeight) || 0
    );
    var y = (global.scrollY || global.pageYOffset || (se && se.scrollTop) || 0);
    var vh = global.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;
    if (!height) return 1;
    return (y + vh) / height;
  }

  function hasReachedScrollTrigger(cfg) {
    return pageScrollDepth() >= scrollTriggerPct(cfg);
  }

  function teaserDelayMs(cfg) {
    var delay = Number(cfg && cfg.teaserDelayMs);
    if (!isFinite(delay) || delay < 0) delay = 4000;
    if (delay > 15000) delay = 15000;
    return delay;
  }

  function starterChips(cfg) {
    return isSellerPage(cfg) ? sellerStarterChips() : defaultStarterChips();
  }

  function ICONS() {
    return {
      search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"></circle><path d="M20 20l-3.5-3.5"></path></svg>',
      dollar: '<svg viewBox="0 0 24 24"><path d="M12 2v20"></path><path d="M17 7.5c0-2-2.2-3.5-5-3.5S7 5.5 7 7.5 9 10 12 11s5 1.8 5 4-2.2 3.5-5 3.5-5-1.5-5-3.5"></path></svg>',
      map: '<svg viewBox="0 0 24 24"><path d="M12 21s7-6.2 7-11a7 7 0 10-14 0c0 4.8 7 11 7 11z"></path><circle cx="12" cy="10" r="2.2"></circle></svg>',
      home: '<svg viewBox="0 0 24 24"><path d="M3 11.5L12 4l9 7.5"></path><path d="M6 10.5V20h12v-9.5"></path></svg>',
      heart: '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.6-9.2-8.2C.8 8.6 2.2 5 5.6 5c2 0 3.3 1.2 4.4 2.6C11.1 6.2 12.4 5 14.4 5c3.4 0 4.8 3.6 2.8 6.8C19 15.4 12 20 12 20z"></path></svg>',
      percent: '<svg viewBox="0 0 24 24"><circle cx="6.5" cy="7" r="2.4"></circle><circle cx="17.5" cy="17" r="2.4"></circle><path d="M17 6L7 18"></path></svg>',
      clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"></circle><path d="M12 8v5l3.5 2"></path></svg>',
      wrench: '<svg viewBox="0 0 24 24"><path d="M14.7 6.3a4 4 0 00-5.4 5.4L5 16l3 3 4.3-4.3a4 4 0 005.4-5.4L15 12l-3-3z"></path></svg>',
      swap: '<svg viewBox="0 0 24 24"><path d="M7 8h11l-3.5-3.5"></path><path d="M17 16H6l3.5 3.5"></path></svg>',
      phone: '<svg viewBox="0 0 24 24"><path d="M6.5 3.5h3l1.5 4-2 1.5a12 12 0 006 6l1.5-2 4 1.5v3c0 1-1 2-2.2 2C9.5 19.5 4.5 14.5 4.5 5.7c0-1.2 1-2.2 2-2.2z"></path></svg>',
      text: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H8l-4 4V5z"></path></svg>',
      mic: '<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M6 11a6 6 0 0012 0M12 17v4"></path></svg>',
      send: '<svg viewBox="0 0 24 24"><path d="M3 11.5L21 3 13 21l-1.5-7.5L3 11.5z"></path></svg>',
      ext: '<svg viewBox="0 0 24 24"><path d="M14 5h5v5M19 5l-9 9M10 5H6a1 1 0 00-1 1v12a1 1 0 001 1h12a1 1 0 001-1v-4"></path></svg>',
      chat: '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H8l-4 4V5z" fill="currentColor" stroke="none"></path></svg>',
      x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"></path></svg>'
    };
  }

  function Widget(cfg) {
    this.cfg = cfg;
    this.state = {
      open: false,
      messages: [],
      flow: null,
      step: null,
      home: { area: null, budget: null, beds: null, timeline: null },
      fthb: { timeline: null, preapproval: null },
      seller: { area: null, timeline: null, condition: null, plan: null },
      intent: null,
      lead: { name: "", email: "", phone: "" },
      leadAfter: null,
      typing: false,
      listening: false,
      notice: ""
    };
    this.root = null;
    this.shadow = null;
    this.ui = {};
    this.recognition = null;
    this._id = 0;
  }

  Widget.prototype.mount = function () {
    loadFonts();
    var host = document.createElement("div");
    host.id = "pre-chat-root";
    document.body.appendChild(host);
    var shadow = host.attachShadow({ mode: "open" });
    var style = document.createElement("style");
    style.textContent = CSS;
    var wrap = $("div", { class: "pre" + (isLeftPosition(this.cfg.position) ? " pre--left" : "") });
    shadow.appendChild(style);
    shadow.appendChild(wrap);
    this.root = wrap;
    this.shadow = shadow;
    this.renderShell();
    this.greet();
    this.bindGlobal();
  };

  Widget.prototype.renderShell = function () {
    var self = this;
    var cfg = this.cfg;
    var icons = ICONS();
    this.root.innerHTML = "";

    var avInner;
    if (cfg.avatarUrl) {
      avInner = $("img", { src: cfg.avatarUrl, alt: "" });
    } else {
      avInner = document.createTextNode(initials(cfg));
    }

    var logo = cfg.logoUrl
      ? $("img", { class: "pre-head-logo", src: cfg.logoUrl, alt: cfg.companyName })
      : null;

    var launcher = $("button", {
      class: "pre-launcher",
      type: "button",
      "aria-label": "Open chat",
      "aria-expanded": "false",
      onclick: function () { self.toggle(); }
    }, [
      $("span", { class: "pre-pulse" }),
      (function () {
        var s = svg('<svg viewBox="0 0 24 24"><path d="M4 5h16v11H8l-4 4V5z"></path></svg>');
        s.setAttribute("class", "pre-icon-chat");
        s.style.fill = "currentColor";
        s.style.stroke = "none";
        return s;
      })(),
      (function () {
        var s = svg('<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"></path></svg>');
        s.setAttribute("class", "pre-icon-x");
        s.style.stroke = "currentColor";
        s.style.fill = "none";
        s.style.strokeWidth = "2.2";
        return s;
      })()
    ]);

    var closeBtn = $("button", {
      class: "pre-close",
      type: "button",
      "aria-label": "Close chat",
      onclick: function () { self.close(); }
    }, [svg('<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"></path></svg>')]);

    var messages = $("div", { class: "pre-messages", role: "log", "aria-live": "polite", "aria-relevant": "additions" });

    var input = $("input", {
      type: "text",
      placeholder: "Or just ask me anything...",
      "aria-label": "Message",
      autocomplete: "off",
      onkeydown: function (e) {
        if (e.key === "Enter" && !e.shiftKey) {
          e.preventDefault();
          self.submitInput();
        }
      }
    });

    var micBtn = $("button", {
      class: "pre-icon-btn",
      type: "button",
      "aria-label": "Speak a question",
      title: "Speak a question",
      onclick: function () { self.toggleMic(); }
    }, [svg('<svg viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3"></rect><path d="M6 11a6 6 0 0012 0M12 17v4"></path></svg>')]);

    var sendBtn = $("button", {
      class: "pre-send",
      type: "button",
      "aria-label": "Send message",
      onclick: function () { self.submitInput(); }
    }, [svg('<svg viewBox="0 0 24 24"><path d="M3 11.5L21 3 13 21l-1.5-7.5L3 11.5z" fill="currentColor" stroke="none"></path></svg>')]);

    var phoneOk = !!digitsPhone(cfg.phoneNumber);
    var call = $("a", {
      class: "pre-cta pre-cta--call" + (phoneOk ? "" : " is-disabled"),
      href: phoneOk ? telHref(cfg.phoneNumber) : "#",
      role: "button",
      "aria-disabled": phoneOk ? "false" : "true",
      onclick: function (e) {
        if (!phoneOk) {
          e.preventDefault();
          self.showNotice("Call and text will work once a phone number is added in the widget config. Do not invent a number — confirm the number Kevin wants used.");
        }
      }
    }, [svg('<svg viewBox="0 0 24 24"><path d="M6.5 3.5h3l1.5 4-2 1.5a12 12 0 006 6l1.5-2 4 1.5v3c0 1-1 2-2.2 2C9.5 19.5 4.5 14.5 4.5 5.7c0-1.2 1-2.2 2-2.2z"></path></svg>'), "Call me"]);

    var textMe = $("a", {
      class: "pre-cta pre-cta--text" + (phoneOk ? "" : " is-disabled"),
      href: phoneOk ? smsHref(cfg.phoneNumber) : "#",
      role: "button",
      "aria-disabled": phoneOk ? "false" : "true",
      onclick: function (e) {
        if (!phoneOk) {
          e.preventDefault();
          self.showNotice("Call and text will work once a phone number is added in the widget config. Do not invent a number — confirm the number Kevin wants used.");
        }
      }
    }, [svg('<svg viewBox="0 0 24 24"><path d="M4 5h16v11H8l-4 4V5z"></path></svg>'), "Text me"]);

    var panel = $("div", {
      class: "pre-panel",
      role: "dialog",
      "aria-label": cfg.botName + " chat",
      "aria-modal": "false",
      hidden: "hidden"
    }, [
      $("div", { class: "pre-header" }, [
        $("div", { class: "pre-avatar-wrap" }, [
          $("div", { class: "pre-avatar" }, [avInner]),
          $("span", { class: "pre-dot", title: "Online" })
        ]),
        $("div", { class: "pre-head-text" }, [
          $("div", { class: "pre-name", text: cfg.botName }),
          $("div", { class: "pre-sub", text: cfg.botTitle })
        ]),
        logo,
        closeBtn
      ]),
      messages,
      $("div", { class: "pre-composer" }, [
        $("div", { class: "pre-input-row" }, [
          $("div", { class: "pre-field" }, [input, micBtn]),
          sendBtn
        ])
      ]),
      $("div", { class: "pre-cta-row" }, [call, textMe]),
      $("div", { class: "pre-footer", text: "Powered by " + cfg.poweredBy })
    ]);

    var teaserAvInner;
    if (cfg.avatarUrl) teaserAvInner = $("img", { src: cfg.avatarUrl, alt: "" });
    else teaserAvInner = document.createTextNode(initials(cfg));
    var teaserText = $("div", { class: "pre-teaser-text" });
    var teaserClose = $("button", {
      class: "pre-teaser-x",
      type: "button",
      "aria-label": "Dismiss",
      onclick: function (e) {
        e.preventDefault();
        e.stopPropagation();
        self.dismissTeaser();
      }
    }, [svg('<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"></path></svg>')]);
    var teaser = $("div", {
      class: "pre-teaser",
      role: "dialog",
      "aria-label": (cfg.botName || "Ricky B") + " message",
      hidden: "hidden",
      onclick: function (e) {
        var t = e.target && e.target.nodeType === 1 ? e.target : (e.target && e.target.parentElement);
        if (t && t.closest && t.closest(".pre-teaser-x")) return;
        self.openFromTeaser();
      }
    }, [
      $("div", { class: "pre-teaser-av" }, [
        teaserAvInner,
        $("span", { class: "pre-dot", title: "Online" })
      ]),
      teaserText,
      teaserClose
    ]);

    this.root.appendChild(panel);
    this.root.appendChild(teaser);
    this.root.appendChild(launcher);
    this.ui.panel = panel;
    this.ui.teaser = teaser;
    this.ui.teaserText = teaserText;
    this.ui.launcher = launcher;
    this.ui.messages = messages;
    this.ui.input = input;
    this.ui.mic = micBtn;
    this.ui.send = sendBtn;
  };

  Widget.prototype.bindGlobal = function () {
    var self = this;
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && self.state.open) self.close();
      else if (e.key === "Escape" && self.state.teaser) self.dismissTeaser();
    });
    document.addEventListener("click", function (e) {
      var t = e.target && e.target.nodeType === 1 ? e.target : (e.target && e.target.parentElement);
      var a = t && t.closest && t.closest("a[href]");
      if (!a) return;
      var href = a.getAttribute("href");
      if (!chatHashFromHref(href)) return;
      try {
        var u = new URL(href, global.location.href);
        var here = global.location;
        var samePath = String(u.pathname || "").replace(/\/+$/, "") === String(here.pathname || "").replace(/\/+$/, "");
        if (samePath && u.origin === here.origin) {
          e.preventDefault();
          self.open({ focus: true });
        }
      } catch (err) {}
    }, true);
    global.addEventListener("hashchange", function () {
      if (hasChatOpenHash()) self.open({ focus: true });
    });
  };

  Widget.prototype.showNotice = function (msg) {
    this.state.notice = msg;
    this.renderMessages();
    var self = this;
    setTimeout(function () {
      if (self.state.notice === msg) {
        self.state.notice = "";
        self.renderMessages();
      }
    }, 6000);
  };

  Widget.prototype.hideTeaser = function () {
    if (this._teaserTimer) {
      clearTimeout(this._teaserTimer);
      this._teaserTimer = null;
    }
    if (this.ui.teaser) {
      this.ui.teaser.classList.remove("is-visible");
      this.ui.teaser.setAttribute("hidden", "hidden");
    }
    this.state.teaser = false;
  };

  Widget.prototype.renderTeaserText = function (ctx) {
    var cfg = this.cfg;
    var name = cfg.botName || "Ricky B";
    var q = teaserLeadIn(ctx, cfg);
    var prefix = "Hi, I'm " + name + ".";
    var node = this.ui.teaserText;
    if (!node) return;
    node.innerHTML = "";
    if (q.indexOf(prefix) === 0) {
      node.appendChild(document.createTextNode("Hi, I'm "));
      node.appendChild($("span", { class: "pre-teaser-name", text: name }));
      node.appendChild(document.createTextNode("." + q.slice(prefix.length)));
    } else {
      node.textContent = q;
    }
  };

  Widget.prototype.showTeaser = function () {
    var ctx = this.pageContext || detectPageContext(this.cfg);
    this.pageContext = ctx;
    if (this.state.open) return;
    if (isGloballySnoozed(this.cfg) || isTeaserSnoozed(this.cfg, ctx.key)) return;
    this.renderTeaserText(ctx);
    if (this.ui.teaser) {
      this.ui.teaser.classList.add("is-visible");
      this.ui.teaser.removeAttribute("hidden");
    }
    this.state.teaser = true;
  };

  Widget.prototype.clearAutoPrompt = function () {
    if (this._teaserTimer) {
      clearTimeout(this._teaserTimer);
      this._teaserTimer = null;
    }
    if (this._scrollWait) {
      global.removeEventListener("scroll", this._scrollWait);
      global.removeEventListener("resize", this._scrollWait);
      global.removeEventListener("load", this._scrollWait);
      this._scrollWait = null;
    }
  };

  Widget.prototype.scheduleAutoPrompt = function (kind) {
    var self = this;
    if (this.state.open) return;
    if (kind === "teaser") {
      var ctx = this.pageContext || detectPageContext(this.cfg);
      this.pageContext = ctx;
      if (isGloballySnoozed(this.cfg) || isTeaserSnoozed(this.cfg, ctx.key)) return;
    } else if (isGloballySnoozed(this.cfg)) {
      return;
    }
    this.clearAutoPrompt();
    this._autoPromptKind = kind;
    this._delayElapsed = false;

    var tryShow = function () {
      if (self.state.open) {
        self.clearAutoPrompt();
        return;
      }
      if (isGloballySnoozed(self.cfg)) {
        self.clearAutoPrompt();
        return;
      }
      if (kind === "teaser") {
        var key = self.pageContext && self.pageContext.key;
        if (isTeaserSnoozed(self.cfg, key)) {
          self.clearAutoPrompt();
          return;
        }
      }
      if (!self._delayElapsed) return;
      if (!hasReachedScrollTrigger(self.cfg)) return;
      self.clearAutoPrompt();
      if (kind === "panel") {
        setPageChatOpen(true);
        self.open({ focus: false });
      } else if (!self.state.open) {
        self.showTeaser();
      }
    };

    this._scrollWait = tryShow;
    global.addEventListener("scroll", tryShow, { passive: true });
    global.addEventListener("resize", tryShow, { passive: true });
    if (document.readyState !== "complete") {
      global.addEventListener("load", tryShow, { passive: true });
    }

    this._teaserTimer = setTimeout(function () {
      self._teaserTimer = null;
      self._delayElapsed = true;
      tryShow();
    }, teaserDelayMs(this.cfg));
  };

  Widget.prototype.scheduleTeaser = function () {
    this.scheduleAutoPrompt("teaser");
  };

  Widget.prototype.dismissTeaser = function () {
    var ctx = this.pageContext || detectPageContext(this.cfg);
    rememberTeaserDismissed(this.cfg, ctx && ctx.key);
    rememberDismissal(this.cfg);
    this.hideTeaser();
  };

  Widget.prototype.openFromTeaser = function () {
    this.hideTeaser();
    this.open({ focus: true });
  };

  Widget.prototype.open = function (opts) {
    this.clearAutoPrompt();
    this.hideTeaser();
    this.state.open = true;
    setPageChatOpen(true);
    this.ui.panel.classList.add("is-open");
    this.ui.panel.removeAttribute("hidden");
    this.ui.launcher.classList.add("is-open");
    this.ui.launcher.setAttribute("aria-expanded", "true");
    this.ui.launcher.setAttribute("aria-label", "Close chat");
    var self = this;
    if (!opts || opts.focus !== false) {
      setTimeout(function () { self.ui.input && self.ui.input.focus(); }, 50);
    }
    this.scrollToEnd();
  };

  Widget.prototype.close = function () {
    this.state.open = false;
    rememberClosed(this.cfg);
    rememberDismissal(this.cfg);
    if (!isHomePage(this.cfg)) {
      var ctx = this.pageContext || detectPageContext(this.cfg);
      rememberTeaserDismissed(this.cfg, ctx && ctx.key);
    }
    setPageChatOpen(false);
    this.ui.panel.classList.remove("is-open");
    this.ui.panel.setAttribute("hidden", "hidden");
    this.ui.launcher.classList.remove("is-open");
    this.ui.launcher.setAttribute("aria-expanded", "false");
    this.ui.launcher.setAttribute("aria-label", "Open chat");
    this.stopMic();
  };

  Widget.prototype.toggle = function () {
    if (this.state.open) this.close();
    else this.open();
  };

  Widget.prototype.reset = function () {
    this.state.messages = [];
    this.state.flow = null;
    this.state.step = null;
    this.state.home = { area: null, budget: null, beds: null, timeline: null };
    this.state.fthb = { timeline: null, preapproval: null };
    this.state.seller = { area: null, timeline: null, condition: null, plan: null };
    this.state.intent = null;
    this.state.lead = { name: "", email: "", phone: "" };
    this.state.leadAfter = null;
    this.greet();
  };

  Widget.prototype.greet = function (override) {
    var seller = isSellerPage(this.cfg);
    if (seller) this.state.intent = "seller";
    var ctx = this.pageContext || detectPageContext(this.cfg);
    this.pageContext = ctx;
    var text;
    if (override && override.text) {
      text = override.text;
    } else if (!isHomePage(this.cfg) && ctx && ctx.question) {
      text = teaserLeadIn(ctx, this.cfg);
    } else if (seller) {
      text = this.cfg.sellerGreeting || "Hi, I'm Ricky B. Thinking about selling? How can I help today?";
    } else {
      text = this.cfg.greeting;
    }
    this.pushBot({
      text: text,
      chips: (override && override.chips) || starterChips(this.cfg)
    }, true);
  };

  Widget.prototype.nextId = function () {
    this._id += 1;
    return "m" + this._id;
  };

  Widget.prototype.pushUser = function (text) {
    this.state.messages.push({ id: this.nextId(), role: "user", text: text });
    this.renderMessages();
    this.scrollToEnd();
  };

  Widget.prototype.pushBot = function (msg, immediate) {
    var self = this;
    var payload = Object.assign({ id: this.nextId(), role: "bot" }, msg);
    if (immediate) {
      this.state.messages.push(payload);
      this.state.typing = false;
      this.renderMessages();
      this.scrollToEnd();
      return;
    }
    this.state.typing = true;
    this.renderMessages();
    this.scrollToEnd();
    var delay = 450 + Math.min(800, String(msg.text || "").length * 8);
    setTimeout(function () {
      self.state.typing = false;
      self.state.messages.push(payload);
      self.renderMessages();
      self.scrollToEnd();
    }, delay);
  };

  Widget.prototype.avatarNode = function (cls) {
    var cfg = this.cfg;
    var wrap = $("div", { class: cls });
    if (cfg.avatarUrl) wrap.appendChild($("img", { src: cfg.avatarUrl, alt: "" }));
    else wrap.textContent = initials(cfg);
    return wrap;
  };

  Widget.prototype.renderMessages = function () {
    var self = this;
    var box = this.ui.messages;
    box.innerHTML = "";
    if (this.state.notice) {
      box.appendChild($("div", { class: "pre-note", role: "status", text: this.state.notice }));
    }
    this.state.messages.forEach(function (m) {
      if (m.role === "user") {
        box.appendChild(
          $("div", { class: "pre-row pre-row--user" }, [
            $("div", { class: "pre-bubble pre-bubble--user", text: m.text })
          ])
        );
        return;
      }
      var bubbleKids = [];
      if (m.text) {
        /* Design A: set the "Hi, I'm Ricky B." opener in the heading face (presentation only). */
        var greetPrefix = "Hi, I'm " + ((self.cfg && self.cfg.botName) || "Ricky B") + ".";
        if (m.text.indexOf(greetPrefix) === 0 && m.text.length > greetPrefix.length + 1) {
          bubbleKids.push($("span", { class: "pre-greet", text: greetPrefix }));
          bubbleKids.push(document.createTextNode(m.text.slice(greetPrefix.length).replace(/^\s+/, "")));
        } else {
          bubbleKids.push(document.createTextNode(m.text));
        }
      }
      if (m.links && m.links.length) {
        var links = $("div", { class: "pre-links" });
        m.links.forEach(function (l) {
          var isPhone = /^(tel|sms):/i.test(l.href || "");
          var attrs = { class: "pre-link", href: l.href };
          if (!isPhone) {
            attrs.target = "_blank";
            attrs.rel = "noopener noreferrer";
          }
          links.appendChild($("a", attrs, [l.label + (isPhone ? "" : " ↗")]));
        });
        bubbleKids.push(links);
      }
      if (m.form) bubbleKids.push(self.renderLeadForm(m));
      if (m.chips && m.chips.length) {
        var chips = $("div", { class: "pre-chips" });
        m.chips.forEach(function (c) {
          if (c.group) {
            chips.appendChild($("div", { class: "pre-chip pre-chip--group", text: c.label }));
            return;
          }
          var btn = $("button", {
            class: "pre-chip",
            type: "button",
            dataset: { id: c.id },
            onclick: function () { self.onChip(c, m); }
          });
          if (c.icon && ICONS()[c.icon]) {
            var ic = svg(ICONS()[c.icon]);
            btn.appendChild(ic);
          }
          btn.appendChild(document.createTextNode(c.label));
          chips.appendChild(btn);
        });
        bubbleKids.push(chips);
      }
      box.appendChild(
        $("div", { class: "pre-row" }, [
          self.avatarNode("pre-mini-av"),
          $("div", { class: "pre-bubble pre-bubble--bot" }, bubbleKids)
        ])
      );
    });
    if (this.state.typing) {
      box.appendChild(
        $("div", { class: "pre-row" }, [
          this.avatarNode("pre-mini-av"),
          $("div", { class: "pre-bubble pre-bubble--bot pre-typing" }, [
            $("i"), $("i"), $("i")
          ])
        ])
      );
    }
  };

  Widget.prototype.renderLeadForm = function (/* msg */) {
    var self = this;
    var lead = this.state.lead;
    var form = $("form", { class: "pre-form" });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = form.querySelector('[name="name"]').value.trim();
      var email = form.querySelector('[name="email"]').value.trim();
      var phone = form.querySelector('[name="phone"]').value.trim();
      if (!name || !email || !phone) {
        self.showNotice("Please add a name, email, and phone so Kevin can follow up.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        self.showNotice("That email doesn't look quite right. Want to try again?");
        return;
      }
      self.state.lead = { name: name, email: email, phone: phone };
      self.pushUser("Name: " + name + " · " + email + " · " + prettyPhone(phone));
      self.submitLead();
    });
    form.appendChild($("label", { text: "Name" }));
    form.appendChild($("input", { name: "name", type: "text", required: true, value: lead.name, autocomplete: "name" }));
    form.appendChild($("label", { text: "Email" }));
    form.appendChild($("input", { name: "email", type: "email", required: true, value: lead.email, autocomplete: "email" }));
    form.appendChild($("label", { text: "Phone" }));
    form.appendChild($("input", { name: "phone", type: "tel", required: true, value: lead.phone, autocomplete: "tel" }));
    form.appendChild($("button", { class: "pre-form-go", type: "submit", text: "Send to Kevin" }));
    return form;
  };

  Widget.prototype.scrollToEnd = function () {
    var box = this.ui.messages;
    if (!box) return;
    setTimeout(function () { box.scrollTop = box.scrollHeight; }, 30);
  };

  Widget.prototype.onChip = function (chip) {
    if (chip.id.indexOf("flow:") === 0) {
      this.pushUser(chip.label);
      this.startFlow(chip.id.slice(5));
      return;
    }
    if (chip.id.indexOf("area:") === 0) {
      this.pushUser(chip.label);
      this.homeSetArea(chip.id === "area:unsure" ? { name: "Not sure yet", path: "/property-search/results/" } : ALL_AREAS.filter(function (a) { return "area:" + a.path === chip.id; })[0]);
      return;
    }
    if (chip.id.indexOf("budget:") === 0) {
      this.pushUser(chip.label);
      this.homeSetBudget(chip.label);
      return;
    }
    if (chip.id.indexOf("beds:") === 0) {
      this.pushUser(chip.label);
      this.homeSetBeds(chip.label);
      return;
    }
    if (chip.id.indexOf("time:") === 0) {
      this.pushUser(chip.label);
      this.homeSetTimeline(chip.label);
      return;
    }
    if (chip.id.indexOf("sell-area:") === 0) {
      this.pushUser(chip.label);
      this.sellerSetArea(chip.id === "sell-area:unsure" ? { name: "Not sure yet", path: "" } : ALL_AREAS.filter(function (a) { return "sell-area:" + a.path === chip.id; })[0]);
      return;
    }
    if (chip.id.indexOf("sell-time:") === 0) {
      this.pushUser(chip.label);
      this.sellerSetTimeline(chip.label);
      return;
    }
    if (chip.id.indexOf("sell-cond:") === 0) {
      this.pushUser(chip.label);
      this.sellerSetCondition(chip.label);
      return;
    }
    if (chip.id.indexOf("sell-plan:") === 0) {
      this.pushUser(chip.label);
      this.sellerSetPlan(chip.label);
      return;
    }
    if (chip.id === "sell-skip") {
      this.pushUser(chip.label);
      this.sellerFinishCurrent();
      return;
    }
    if (chip.id.indexOf("fthb-time:") === 0) {
      this.pushUser(chip.label);
      this.fthbSetTimeline(chip.label);
      return;
    }
    if (chip.id.indexOf("fthb-pre:") === 0) {
      this.pushUser(chip.label);
      this.fthbSetPreapproval(chip.label);
      return;
    }
    if (chip.id === "lead:yes") {
      this.pushUser("Yes, have Kevin follow up");
      this.startLead();
      return;
    }
    if (chip.id === "lead:no") {
      this.pushUser("No thanks");
      this.pushBot({
        text: "No problem. I'm here if you have another question, or you can keep browsing the links above.",
        chips: starterChips(this.cfg)
      });
      return;
    }
    if (chip.id === "more:home") {
      this.pushUser("Help me find a home");
      this.startFlow("home");
    }
  };

  Widget.prototype.startFlow = function (name) {
    this.state.flow = name;
    if (isSellerPage(this.cfg) || this.state.intent === "seller" || name.indexOf("sell-") === 0) {
      this.state.intent = "seller";
    }
    if (name === "sell-timing") {
      this.state.leadAfter = "When's the best time to sell?";
      this.state.step = "sell-timing";
      this.state.seller.timeline = null;
      this.pushBot({
        text: "Timing depends on your situation as much as the calendar. What's your timeline for selling?",
        chips: TIMELINES.map(function (b) { return { id: "sell-time:" + b, label: b }; })
      });
      return;
    }
    if (name === "sell-prep") {
      this.state.leadAfter = "What should I fix before listing?";
      this.state.step = "sell-prep";
      this.state.seller.condition = null;
      this.pushBot({
        text: "A little context helps. How would you describe the home's condition right now?",
        chips: [
          { id: "sell-cond:repairs", label: "Needs repairs" },
          { id: "sell-cond:cosmetic", label: "Mostly cosmetic" },
          { id: "sell-cond:prepped", label: "Already prepped" },
          { id: "sell-cond:unsure", label: "Not sure" }
        ]
      });
      return;
    }
    if (name === "sell-net") {
      this.state.leadAfter = "How much will I net?";
      this.state.step = "sell-net-area";
      this.state.seller.area = null;
      this.pushBot({
        text: "I can't quote a net figure in this chat — it depends on the home and the contract — but I can show you how Kevin looks at proceeds. Which area is the home in?",
        chips: sellerAreaChips()
      });
      return;
    }
    if (name === "sell-both") {
      this.state.leadAfter = "Selling and buying at the same time";
      this.state.step = "sell-both";
      this.state.seller.plan = null;
      this.pushBot({
        text: "Plenty of people need to sell and buy in the same move. What's the plan you're trying to make work?",
        chips: [
          { id: "sell-plan:sell-first", label: "Need to sell first" },
          { id: "sell-plan:buy-first", label: "Want to buy first" },
          { id: "sell-plan:overlap", label: "Need them to overlap" },
          { id: "sell-plan:rentback", label: "Need a rent-back" },
          { id: "sell-plan:unsure", label: "Not sure yet" }
        ]
      });
      return;
    }
    if (name === "home") {
      this.state.home = { area: null, budget: null, beds: null, timeline: null };
      this.state.step = "area";
      this.pushBot({
        text: "Happy to help you look. Which area are you most interested in? You can pick one below or type a town name.",
        chips: areaChipList()
      });
      return;
    }
    if (name === "value") {
      this.state.step = "value";
      if (this.state.intent === "seller") this.state.leadAfter = "What's my home worth?";
      this.pushBot({
        text: this.state.intent === "seller"
          ? "Online estimates are a starting point. A real pricing analysis should also consider the property, recent comparable sales, today's competition, buyer activity, and condition. You can run a starting estimate here, and Kevin can prepare a comparative market analysis with a likely pricing range, a listing strategy, and estimated seller proceeds."
          : "For a home-value estimate, the site points sellers to GuessItImateNoMore. You can run an estimate there, and there's also a Portland pricing-strategy guide if you want the bigger picture.",
        links: [
          { label: "Get a home-value estimate", href: this.cfg.homeValueUrl },
          { label: "How to price your Portland home to sell", href: pathUrl(this.cfg, this.cfg.pricingPath) },
          { label: "Pricing strategy (seller guide)", href: pathUrl(this.cfg, this.cfg.pricingStrategyPath) }
        ],
        chips: this.state.intent === "seller"
          ? [
              { id: "lead:yes", label: "Have Kevin prepare a CMA" },
              { id: "lead:no", label: "Just browsing" }
            ]
          : [
              { id: "lead:yes", label: "Have Kevin walk me through it" },
              { id: "lead:no", label: "Just browsing" }
            ]
      });
      return;
    }
    if (name === "relocating") {
      this.state.step = "relocating";
      this.pushBot({
        text: "Kevin wrote a local Portland relocation guide — neighborhood and suburb profiles, everyday spots, and practical move details. The guide page also notes that he completed the Relocation Certification held by Revenos. You can read a preview there and open the full guide.",
        links: [
          { label: "Portland Relocation Guide", href: pathUrl(this.cfg, this.cfg.relocatingPath) }
        ],
        chips: [
          { id: "more:home", label: "Help me pick an area to search" },
          { id: "lead:yes", label: "Have Kevin help with my move" },
          { id: "lead:no", label: "Just browsing" }
        ]
      });
      return;
    }
    if (name === "probate") {
      this.state.step = "probate";
      this.pushBot({
        text: "If you're handling an inherited home, Kevin offers personal-representative support: options for the property, preparation, and sale decisions. That's real estate guidance, not legal advice — probate legal questions belong with an attorney. There's also a Portland probate-properties resource if you're looking at this kind of inventory.",
        links: [
          { label: "Personal representative support", href: pathUrl(this.cfg, this.cfg.probateOnsitePath) },
          { label: "Portland probate properties", href: this.cfg.probateUrl }
        ],
        chips: [
          { id: "lead:yes", label: "Have Kevin get in touch" },
          { id: "lead:no", label: "Just browsing" }
        ]
      });
      return;
    }
    if (name === "senior") {
      this.state.step = "senior";
      this.pushBot({
        text: "Kevin helps families coordinate a senior housing transition — placement, the home sale, belongings, and the move, shaped around the older adult's wishes. The site notes that senior-living placement guidance is free to families; participating care providers pay a referral fee. Housing, care, real estate, and third-party services have separate costs.",
        links: [
          { label: "Senior housing transition", href: pathUrl(this.cfg, this.cfg.seniorOnsitePath) },
          { label: "Portland senior transition resource", href: this.cfg.seniorUrl }
        ],
        chips: [
          { id: "lead:yes", label: "Have Kevin get in touch" },
          { id: "lead:no", label: "Just browsing" }
        ]
      });
      return;
    }
    if (name === "fthb") {
      this.state.fthb = { timeline: null, preapproval: null };
      this.state.leadAfter = "First home? Keep your down-payment";
      this.state.step = "fthb-timeline";
      this.pushBot({
        text: "Happy to help you look at first-time buyer financing and down-payment assistance. Kevin helps first-time buyers explore grants, down-payment assistance, and loan options that may include little or no down payment — availability, eligibility, closing costs, and lender approval vary, and Kevin is not the lender. What's your timeline for buying?",
        chips: TIMELINES.map(function (b) { return { id: "fthb-time:" + b, label: b }; })
      });
      return;
    }
    if (name === "talk") {
      this.state.leadAfter = "Talk to Kevin now";
      this.state.step = "talk";
      var phoneOk = !!digitsPhone(this.cfg.phoneNumber);
      var talkText = phoneOk
        ? "You can call or text Kevin now at " + prettyPhone(this.cfg.phoneNumber) + ". Use Call me or Text me below, or the links here. If you'd rather have him reach out, I can take your name, email, and phone."
        : "Call and text aren't configured yet. I can take your name so Kevin can follow up, or you can use the contact page.";
      var talkLinks = phoneOk
        ? [
            { label: "Call " + prettyPhone(this.cfg.phoneNumber), href: telHref(this.cfg.phoneNumber) },
            { label: "Text " + prettyPhone(this.cfg.phoneNumber), href: smsHref(this.cfg.phoneNumber) }
          ]
        : [{ label: "Contact page", href: pathUrl(this.cfg, "/contact/") }];
      this.pushBot({
        text: talkText,
        links: talkLinks,
        chips: [
          { id: "lead:yes", label: "Have Kevin call me back" },
          { id: "lead:no", label: "I'll reach out myself" }
        ]
      });
    }
  };

  Widget.prototype.homeSetArea = function (area) {
    this.state.home.area = area || { name: "Not sure yet", path: "/property-search/results/" };
    this.state.step = "budget";
    this.pushBot({
      text: "Got it — " + this.state.home.area.name + ". What's a comfortable budget range?",
      chips: BUDGETS.map(function (b) { return { id: "budget:" + b, label: b }; })
    });
  };

  Widget.prototype.homeSetBudget = function (budget) {
    this.state.home.budget = budget;
    this.state.step = "beds";
    this.pushBot({
      text: "And how many bedrooms do you need?",
      chips: BEDS.map(function (b) { return { id: "beds:" + b, label: b }; })
    });
  };

  Widget.prototype.homeSetBeds = function (beds) {
    this.state.home.beds = beds;
    this.state.step = "timeline";
    this.pushBot({
      text: "What's your timeline?",
      chips: TIMELINES.map(function (b) { return { id: "time:" + b, label: b }; })
    });
  };

  Widget.prototype.homeSetTimeline = function (timeline) {
    this.state.home.timeline = timeline;
    this.state.step = "home-done";
    var h = this.state.home;
    var links = [];
    if (h.area && h.area.path && h.area.path !== "/property-search/results/") {
      links.push({ label: h.area.name + " area guide", href: pathUrl(this.cfg, h.area.path) });
    } else {
      links.push({ label: "Explore communities", href: pathUrl(this.cfg, "/communities/") });
    }
    links.push({ label: "Search homes", href: pathUrl(this.cfg, "/property-search/results/") });
    this.pushBot({
      text:
        "Here's a starting point for " +
        (h.area ? h.area.name : "the Portland area") +
        ", " +
        h.budget +
        ", " +
        h.beds +
        " bedrooms, timeline: " +
        h.timeline +
        ". I can send you to the matching area guide and the site's home search. (Search filters for budget and beds would be applied later if this is wired into Sierra's search.)",
      links: links,
      chips: [
        { id: "lead:yes", label: "Have Kevin follow up with homes" },
        { id: "lead:no", label: "I'll browse on my own" }
      ]
    });
  };

  Widget.prototype.fthbSetTimeline = function (timeline) {
    this.state.fthb.timeline = timeline;
    this.state.step = "fthb-pre";
    this.pushBot({
      text: "Got it — " + timeline + ". Are you already pre-approved for a mortgage?",
      chips: [
        { id: "fthb-pre:yes", label: "Yes, pre-approved" },
        { id: "fthb-pre:working", label: "Working on it" },
        { id: "fthb-pre:notyet", label: "Not yet" },
        { id: "fthb-pre:unsure", label: "Not sure" }
      ]
    });
  };

  Widget.prototype.fthbSetPreapproval = function (preapproval) {
    this.state.fthb.preapproval = preapproval;
    this.state.step = "fthb-done";
    this.pushBot({
      text: "Thanks. For Oregon buyers, some conventional loans can start around 3% down, FHA around 3.5%, and eligible VA or USDA loans may be 0% down — but that is not a universal minimum, and a lender has to run your numbers. Cash to close also includes closing costs, which commonly run about 2% to 5% of the price. OHCS Flex Lending can sometimes pair a first mortgage with assistance that may cover up to 100% of cash to close. Kevin's guide walks through the options, and there's a preferred-vendors list if you want lending contacts.",
      links: [
        { label: "Low- to no-down-payment loans", href: pathUrl(this.cfg, this.cfg.financingPath) },
        { label: "2026 NextGen homebuyer report", href: pathUrl(this.cfg, this.cfg.nextgenPath) },
        { label: "Preferred vendors (lending)", href: pathUrl(this.cfg, this.cfg.lendingVendorsPath) },
        { label: "USDA-qualified homes", href: pathUrl(this.cfg, this.cfg.usdaSearchPath) }
      ],
      chips: [
        { id: "lead:yes", label: "Have Kevin follow up" },
        { id: "more:home", label: "See homes for sale" },
        { id: "lead:no", label: "I'll browse on my own" }
      ]
    });
  };

  Widget.prototype.sellerSetArea = function (area) {
    this.state.seller.area = area || { name: "Not sure / another area", path: "" };
    this.sellerFinishCurrent();
  };

  Widget.prototype.sellerSetTimeline = function (timeline) {
    this.state.seller.timeline = timeline;
    this.sellerFinishCurrent();
  };

  Widget.prototype.sellerSetCondition = function (condition) {
    this.state.seller.condition = condition;
    this.sellerFinishCurrent();
  };

  Widget.prototype.sellerSetPlan = function (plan) {
    this.state.seller.plan = plan;
    this.sellerFinishCurrent();
  };

  Widget.prototype.sellerFinishCurrent = function () {
    var name = this.state.flow;
    var areaName = this.state.seller.area && this.state.seller.area.name;
    var pricingLinks = [
      { label: "How to price your Portland home to sell", href: pathUrl(this.cfg, this.cfg.pricingPath) },
      { label: "Pricing strategy (seller guide)", href: pathUrl(this.cfg, this.cfg.pricingStrategyPath) }
    ];
    var leadChips = [
      { id: "lead:yes", label: "Have Kevin follow up" },
      { id: "lead:no", label: "I'll browse on my own" }
    ];
    this.state.step = (name || "seller") + "-done";

    if (name === "sell-timing") {
      this.pushBot({
        text: "There's no single best week on the calendar in Kevin's guides. The advice is to price the home correctly from day one — the first two weeks on the market typically see the most buyer interest — and to weigh any wait against your carrying costs, such as the mortgage, taxes, insurance, utilities, upkeep, and HOA dues. The pricing guide includes an illustrative example of that math; your numbers will be different. A launch price should fit your timeline" + (this.state.seller.timeline ? " (" + this.state.seller.timeline + ")" : "") + " and the homes you're competing with.",
        links: pricingLinks,
        chips: [{ id: "lead:yes", label: "Have Kevin look at my timing" }, { id: "lead:no", label: "I'll browse on my own" }]
      });
      return;
    }
    if (name === "sell-prep") {
      this.pushBot({
        text: "Kevin groups prep into three buckets: repairs that can worry buyers or inspectors (leaks, rot, electrical or safety issues, deferred maintenance), presentation (paint, cleaning, landscaping, lighting, decluttering), and major renovations — which don't automatically return dollar-for-dollar and are sometimes better left for the next owner. Qualified sellers listing with an eXp Realty agent may be able to use eXp Ready, powered by Notable, to fund pre-listing prep and repay at closing. Eligibility, fees, interest, and approval terms are on the guide, and approval is not guaranteed.",
        links: [
          { label: "eXp Ready: prep now, pay at closing", href: pathUrl(this.cfg, this.cfg.expReadyPath) },
          { label: "How to price your Portland home to sell", href: pathUrl(this.cfg, this.cfg.pricingPath) },
          { label: "Preferred vendors", href: pathUrl(this.cfg, "/preferred-vendors/") }
        ],
        chips: [{ id: "lead:yes", label: "Have Kevin walk me through prep" }, { id: "lead:no", label: "I'll browse on my own" }]
      });
      return;
    }
    if (name === "sell-net") {
      this.pushBot({
        text: (areaName ? "Got it — " + areaName + ". " : "") + "Two offers at the same price can leave you with different proceeds, depending on credits, repairs, inspection terms, financing, and the closing date. Kevin looks at net proceeds and time, not just the asking price, and can include estimated seller proceeds in a comparative market analysis. If you're weighing speed, his cash-offer guide also compares a highest-and-best cash offer with what a traditional listing might net. You're not obligated to accept any offer.",
        links: pricingLinks.concat([
          { label: "Cash offers in Portland", href: pathUrl(this.cfg, this.cfg.cashOfferPath) }
        ]),
        chips: [{ id: "lead:yes", label: "Have Kevin estimate my proceeds" }, { id: "lead:no", label: "I'll browse on my own" }]
      });
      return;
    }
    if (name === "sell-both") {
      this.pushBot({
        text: "Kevin's pricing guide notes that offer terms — closing timeline, contingencies, and rent-back needs — can matter as much as price. A slightly lower offer with stronger terms can be the better result. Cash offers can make the closing more predictable, but cash isn't automatically better or risk-free. I can have Kevin walk through a plan for selling and buying in your timeframe.",
        links: pricingLinks.concat([
          { label: "Cash offers in Portland", href: pathUrl(this.cfg, this.cfg.cashOfferPath) }
        ]),
        chips: [{ id: "lead:yes", label: "Have Kevin help me plan both moves" }, { id: "lead:no", label: "I'll browse on my own" }]
      });
      return;
    }
    /* Fallback if a skip arrived without a known flow */
    this.pushBot({
      text: "I can share Kevin's seller guides on pricing, prep, and proceeds, or take your info so he can follow up.",
      links: pricingLinks,
      chips: leadChips
    });
  };

  Widget.prototype.startLead = function () {
    this.state.flow = "lead";
    this.state.step = "lead";
    this.pushBot({
      text: "I can collect a name, email, and phone so Kevin can follow up. This prototype will not send your information anywhere until a lead destination is configured.",
      form: true
    });
  };

  Widget.prototype.submitLead = function () {
    var self = this;
    var lead = this.state.lead;
    var payload = {
      source: "portlandrealestate.guide-chat-widget",
      name: lead.name,
      email: lead.email,
      phone: lead.phone,
      topic: this.state.leadAfter || this.state.home.area || this.state.step,
      intent: this.state.intent || (isSellerPage(this.cfg) ? "seller" : ""),
      homeSearch: this.state.home,
      seller: this.state.seller,
      pageUrl: pageHref(this.cfg) || (global.location && global.location.href),
      capturedAt: new Date().toISOString(),
      transcript: this.state.messages
        .filter(function (m) { return m.role === "user" || m.role === "bot"; })
        .map(function (m) { return { role: m.role, text: m.text || "" }; })
    };

    var url = this.cfg.leadWebhookUrl;
    if (!isUsableUrl(url)) {
      this.pushBot({
        text:
          "Thanks, " +
          lead.name +
          ". I have your info in this chat only — nothing was sent. When a lead webhook is added to the widget config (for example, later to Cloze CRM), this is where it would go.",
        chips: starterChips(this.cfg)
      });
      this.state.flow = null;
      return;
    }

    this.pushBot({ text: "Thanks, " + lead.name + ". Sending your note through now…" }, true);
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      mode: "cors",
      credentials: "omit"
    })
      .then(function (res) {
        if (!res.ok) throw new Error("bad status");
        self.pushBot({
          text: "All set — Kevin can follow up with you. I'm here if you have another question.",
          chips: starterChips(this.cfg)
        });
      })
      .catch(function () {
        self.pushBot({
          text: "I couldn't reach the lead destination just now. Please use the contact page, or try Call me / Text me if a number is configured.",
          links: [{ label: "Contact page", href: pathUrl(self.cfg, "/contact/") }],
          chips: starterChips(this.cfg)
        });
      });
    this.state.flow = null;
  };

  Widget.prototype.submitInput = function () {
    var raw = (this.ui.input.value || "").trim();
    if (!raw) return;
    this.ui.input.value = "";
    this.pushUser(raw);
    this.handleText(raw);
  };

  Widget.prototype.handleText = function (text) {
    var self = this;
    if (this.state.flow === "home" && this.state.step === "area") {
      var area = matchArea(text);
      if (area) { this.homeSetArea(area); return; }
      if (/not sure|anywhere|all (homes|areas)|open|flexible|don'?t know/.test(text.toLowerCase())) {
        this.homeSetArea({ name: "Not sure yet", path: "/property-search/results/" });
        return;
      }
      this.pushBot({
        text: "I may not have a dedicated page for that exact name. You can pick an area below, or choose “Not sure yet” and we'll use the main home search.",
        chips: areaChipList()
      });
      return;
    }
    if (this.state.flow === "home" && this.state.step === "budget") {
      this.homeSetBudget(text);
      return;
    }
    if (this.state.flow === "home" && this.state.step === "beds") {
      this.homeSetBeds(text);
      return;
    }
    if (this.state.flow === "home" && this.state.step === "timeline") {
      this.homeSetTimeline(text);
      return;
    }
    if (this.state.flow === "sell-timing" && this.state.step === "sell-timing") {
      this.sellerSetTimeline(normalizeFthbTimeline(text));
      return;
    }
    if (this.state.flow === "sell-prep" && this.state.step === "sell-prep") {
      this.sellerSetCondition(String(text || "").trim() || "Not sure");
      return;
    }
    if (this.state.flow === "sell-both" && this.state.step === "sell-both") {
      this.sellerSetPlan(String(text || "").trim() || "Not sure yet");
      return;
    }
    if (this.state.flow === "sell-net" && this.state.step === "sell-net-area") {
      var sellArea = matchArea(text);
      if (sellArea) { this.sellerSetArea(sellArea); return; }
      if (/not sure|skip|other|another|n\/a/.test(text.toLowerCase())) {
        this.sellerSetArea({ name: "Not sure / another area", path: "" });
        return;
      }
      this.sellerSetArea({ name: String(text || "").trim(), path: "" });
      return;
    }
    if (this.state.flow === "fthb" && this.state.step === "fthb-timeline") {
      this.fthbSetTimeline(normalizeFthbTimeline(text));
      return;
    }
    if (this.state.flow === "fthb" && this.state.step === "fthb-pre") {
      this.fthbSetPreapproval(normalizeFthbPreapproval(text));
      return;
    }

    var intent = intentOf(text);
    if (intent) {
      this.startFlow(intent);
      return;
    }

    var areaOnly = matchArea(text);
    if (areaOnly && /live|look|buy|move|area|neighborhood|home|house|in /.test(text.toLowerCase())) {
      this.state.flow = "home";
      this.homeSetArea(areaOnly);
      return;
    }

    if (isUsableUrl(this.cfg.apiUrl)) {
      this.callAi(text);
      return;
    }

    var faq = faqMatch(text, this.cfg);
    if (faq) {
      faq.chips = starterChips(this.cfg);
      this.pushBot(faq);
      return;
    }

    this.pushBot({
      text: "I don't have a scripted answer for that yet, and an AI backend isn't configured. I can help with homes for sale, a value estimate, first-time buyer financing and down-payment assistance, moving to Portland, selling a home in probate, or helping a parent downsize — or you can talk to Kevin now.",
      chips: starterChips(this.cfg).concat([{ id: "lead:yes", label: "Leave my contact info" }])
    });
  };

  Widget.prototype.callAi = function (text) {
    var self = this;
    this.state.typing = true;
    this.renderMessages();
    var history = this.state.messages.slice(-12).map(function (m) {
      return { role: m.role === "user" ? "user" : "assistant", content: m.text || "" };
    });
    fetch(this.cfg.apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: text,
        history: history,
        pageUrl: pageHref(self.cfg) || (global.location && global.location.href),
        pageContext: self.pageContext || detectPageContext(self.cfg),
        source: "portlandrealestate.guide-chat-widget"
      }),
      mode: "cors",
      credentials: "omit"
    })
      .then(function (res) { return res.json().then(function (j) { return { ok: res.ok, j: j }; }); })
      .then(function (out) {
        self.state.typing = false;
        var j = out.j || {};
        var reply = j.reply || j.message || (j.replies && j.replies[0]) || "";
        if (!out.ok || !reply) throw new Error("empty");
        var chips = Array.isArray(j.chips) && j.chips.length ? j.chips : starterChips(this.cfg);
        if (j.suggestLead) {
          chips = chips.concat([
            { id: "lead:yes", label: "Have Kevin follow up" },
            { id: "lead:no", label: "Just browsing" }
          ]);
        }
        var links = Array.isArray(j.links) ? j.links.filter(function (l) {
          return l && isUsableUrl(l.href) && l.label;
        }) : [];
        self.pushBot({ text: String(reply), links: links, chips: chips }, true);
      })
      .catch(function () {
        self.state.typing = false;
        self.pushBot({
          text: "I couldn't reach the AI assistant just now. I can still help with the main topics below, or you can use the contact page.",
          links: [{ label: "Contact page", href: pathUrl(self.cfg, "/contact/") }],
          chips: starterChips(this.cfg)
        }, true);
      });
  };

  Widget.prototype.toggleMic = function () {
    var Speech = global.SpeechRecognition || global.webkitSpeechRecognition;
    if (!Speech) {
      this.showNotice("Voice input isn't available in this browser. You can type your question instead.");
      return;
    }
    if (this.state.listening) {
      this.stopMic();
      return;
    }
    var self = this;
    var rec = new Speech();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = function (e) {
      var t = e.results && e.results[0] && e.results[0][0] && e.results[0][0].transcript;
      if (t) {
        self.ui.input.value = t;
        self.submitInput();
      }
    };
    rec.onerror = function () { self.stopMic(); };
    rec.onend = function () { self.stopMic(); };
    this.recognition = rec;
    this.state.listening = true;
    this.ui.mic.classList.add("is-on");
    this.ui.mic.setAttribute("aria-label", "Stop listening");
    try { rec.start(); } catch (err) { this.stopMic(); }
  };

  Widget.prototype.stopMic = function () {
    if (this.recognition) {
      try { this.recognition.stop(); } catch (e) {}
      this.recognition = null;
    }
    this.state.listening = false;
    if (this.ui.mic) {
      this.ui.mic.classList.remove("is-on");
      this.ui.mic.setAttribute("aria-label", "Speak a question");
    }
  };

  function isLeftPosition(pos) {
    var p = String(pos || "").toLowerCase();
    return p === "left" || p === "bottom-left";
  }

  /* Theme CSS hides .call-widget at min-width:768px, so it only shows below 768px. */
  var HOST_CSS = [
    "@media (max-width: 767px){",
    "  html.pre-chat-open .call-widget{display:none !important;}",
    "}",
    ".call-widget__button,",
    ".call-widget__button a,",
    ".call-widget__button .si-phone-link{",
    "  border-radius:999px !important;",
    "  overflow:hidden;",
    "}"
  ].join("\n");

  function injectHostStyles() {
    if (document.getElementById("pre-chat-host-css")) return;
    var el = document.createElement("style");
    el.id = "pre-chat-host-css";
    el.textContent = HOST_CSS;
    (document.head || document.documentElement).appendChild(el);
  }

  function setPageChatOpen(open) {
    var root = document.documentElement;
    if (!root) return;
    if (open) root.classList.add("pre-chat-open");
    else root.classList.remove("pre-chat-open");
  }

  var CLOSED_AT_KEY = "pre_chat_closed_at";

  function storageGet(key) {
    try {
      return global.localStorage.getItem(key) || "";
    } catch (e) {}
    try {
      return global.sessionStorage.getItem(key) || "";
    } catch (e2) {}
    try {
      var re = new RegExp("(?:^|; )" + key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "=([^;]*)");
      var m = document.cookie.match(re);
      return m ? decodeURIComponent(m[1]) : "";
    } catch (e3) {}
    return "";
  }

  function storageSet(key, value) {
    try {
      global.localStorage.setItem(key, value);
      return;
    } catch (e) {}
    try {
      global.sessionStorage.setItem(key, value);
      return;
    } catch (e2) {}
    try {
      document.cookie = key + "=" + encodeURIComponent(value) + "; path=/; max-age=31536000; SameSite=Lax";
    } catch (e3) {}
  }

  function snoozeHours(cfg) {
    var n = Number(cfg && cfg.autoOpenSnoozeHours);
    if (!isFinite(n) || n < 0) n = 24;
    return n;
  }

  function isAutoOpenSnoozed(cfg) {
    var ts = parseInt(storageGet(CLOSED_AT_KEY), 10);
    if (!ts) return false;
    var hours = snoozeHours(cfg);
    if (hours === 0) return false;
    return (Date.now() - ts) < hours * 60 * 60 * 1000;
  }

  function rememberClosed(cfg) {
    storageSet(CLOSED_AT_KEY, String(Date.now()));
  }

  function shouldOpenOnLoad(cfg) {
    var v = cfg && cfg.openOnLoad;
    if (v === false || v === "false" || v === "0") return false;
    return !isAutoOpenSnoozed(cfg);
  }

  function init() {
    if (document.getElementById("pre-chat-root")) return;
    injectHostStyles();
    var cfg = readConfig();
    var w = new Widget(cfg);
    w.mount();
    global.PREChat = {
      open: function () { w.open(); },
      close: function () { w.close(); },
      toggle: function () { w.toggle(); },
      reset: function () { w.reset(); },
      config: cfg,
      _widget: w
    };
    if (hasChatOpenHash()) {
      setPageChatOpen(true);
      w.open({ focus: false });
    } else if (shouldOpenFullOnLoad(cfg)) {
      w.scheduleAutoPrompt("panel");
    } else if (shouldScheduleTeaser(cfg)) {
      w.scheduleTeaser();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
