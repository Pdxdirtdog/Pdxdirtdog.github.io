/**
 * Kevin Donahue chat for PortlandProbateService.com
 * Separate from the Ricky B widget on PortlandRealEstate.guide.
 *
 * Config (window.KevinProbateConfig):
 *   apiUrl, leadWebhookUrl, avatarUrl (unset or the old Ricky B photo -> green REALTOR R), phoneNumber, position
 *   openOnScrollBottom, // default true; open the full panel at page bottom
 *   scrollBottomPct,    // default 0.98; also treats remaining scroll <= 80px as bottom
 *   autoOpenSnoozeHours,// default 24; close skips auto-open for this many hours
 *   shortPageDelayMs    // default 4000; wait before auto-open on pages that cannot scroll
 *
 * No teaser bubble. The launcher always opens the panel.
 * Auto-open fires when the visitor scrolls to the bottom of the page.
 * A short, unscrollable page waits shortPageDelayMs instead of opening on first paint.
 * Closing the panel snoozes auto-open for autoOpenSnoozeHours. The launcher is never blocked.
 * Auto-open does not focus the input (avoids the mobile keyboard). Launcher opens still do.
 * Public API: window.KevinProbate.open() / close() / toggle()
 */
(function (global) {
  "use strict";

  var SITE = "https://portlandprobateservice.com";
  var AVATAR = "https://pdxdirtdog.github.io/chat-widget/realtor-r-green.svg";
  var API = "https://pre-chat-api.portlandrealestate-guide.workers.dev";

  var DEFAULTS = {
    botName: "Kevin",
    headerTitle: "Chat with Kevin",
    headerSubtitle: "Kevin Donahue, Broker, eXp Realty · Portland Probate Service",
    companyName: "Portland Probate Service",
    avatarUrl: AVATAR,
    avatarInitials: "KD",
    phoneNumber: "5035016468",
    apiUrl: API + "/chat",
    leadWebhookUrl: API + "/lead",
    persona: "kevin-probate",
    position: "right",
    openOnLoad: false,
    teaserMode: "off",
    openOnScrollBottom: true,
    scrollBottomPct: 0.98,
    autoOpenSnoozeHours: 24,
    shortPageDelayMs: 4000
  };

  var ROOT_ID = "kevin-probate-root";
  var CLOSED_AT_KEY = "kevin_probate_closed_at";
  var BOTTOM_REMAINING_PX = 80;

  function storageGet(key) {
    try {
      return global.localStorage.getItem(key) || "";
    } catch (e) {}
    try {
      return global.sessionStorage.getItem(key) || "";
    } catch (e2) {}
    return "";
  }

  function storageSet(key, value) {
    try {
      global.localStorage.setItem(key, value);
      return;
    } catch (e) {}
    try {
      global.sessionStorage.setItem(key, value);
    } catch (e2) {}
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

  function rememberClosed() {
    storageSet(CLOSED_AT_KEY, String(Date.now()));
  }

  function isOpenOnScrollBottom(cfg) {
    var v = cfg && cfg.openOnScrollBottom;
    if (v === false || v === "false" || v === "0" || v === 0) return false;
    return true;
  }

  function shortPageDelayMs(cfg) {
    var delay = Number(cfg && cfg.shortPageDelayMs);
    if (!isFinite(delay) || delay < 0) delay = 4000;
    if (delay > 15000) delay = 15000;
    return delay;
  }

  function scrollBottomPct(cfg) {
    var n = Number(cfg && cfg.scrollBottomPct);
    if (!isFinite(n) || n <= 0) n = 0.98;
    if (n > 1 && n <= 100) n = n / 100;
    if (n > 1) n = 0.98;
    return n;
  }

  function pageMetrics() {
    var se = document.scrollingElement || document.documentElement;
    var height = Math.max(
      (se && se.scrollHeight) || 0,
      (document.documentElement && document.documentElement.scrollHeight) || 0,
      (document.body && document.body.scrollHeight) || 0
    );
    var y = (global.scrollY || global.pageYOffset || (se && se.scrollTop) || 0);
    var vh = global.innerHeight || (document.documentElement && document.documentElement.clientHeight) || 0;
    return { height: height, y: y, vh: vh };
  }

  function pageScrollDepth() {
    var m = pageMetrics();
    if (!m.height) return 1;
    return (m.y + m.vh) / m.height;
  }

  function remainingScrollPx() {
    var m = pageMetrics();
    return Math.max(0, m.height - (m.y + m.vh));
  }

  function hasReachedBottom(cfg) {
    return pageScrollDepth() >= scrollBottomPct(cfg) || remainingScrollPx() <= BOTTOM_REMAINING_PX;
  }

  function pageIsUnscrollable() {
    var m = pageMetrics();
    return m.height <= m.vh + BOTTOM_REMAINING_PX;
  }

  /* Kevin's mark is the REALTOR R on light green, never a headshot. Any config
     that is unset or still points at the old Ricky B photo gets the green R. */
  var GREEN_R = AVATAR;
  function resolveAvatar(url) {
    var u = String(url || "").trim();
    if (!u || /ricky-b-avatar/i.test(u)) return GREEN_R;
    return u;
  }

  function readConfig() {
    var cfg = {};
    Object.keys(DEFAULTS).forEach(function (k) { cfg[k] = DEFAULTS[k]; });
    var fromWin = global.KevinProbateConfig || {};
    Object.keys(DEFAULTS).forEach(function (k) {
      if (fromWin[k] != null && fromWin[k] !== "") cfg[k] = fromWin[k];
    });
    cfg.avatarUrl = resolveAvatar(cfg.avatarUrl);
    cfg.phoneNumber = String(cfg.phoneNumber || DEFAULTS.phoneNumber).replace(/\D/g, "");
    if (cfg.phoneNumber.length === 11 && cfg.phoneNumber.charAt(0) === "1") {
      cfg.phoneNumber = cfg.phoneNumber.slice(1);
    }
    return cfg;
  }

  function prettyPhone(d) {
    d = String(d || "").replace(/\D/g, "");
    if (d.length === 10) return "(" + d.slice(0, 3) + ") " + d.slice(3, 6) + "-" + d.slice(6);
    return d;
  }

  function telHref(d) { return "tel:+1" + String(d || "").replace(/\D/g, ""); }
  function smsHref(d) { return "sms:+1" + String(d || "").replace(/\D/g, ""); }

  function titleCase(s) {
    return String(s || "").split(/[-_\s]+/).filter(Boolean).map(function (w) {
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    }).join(" ");
  }

  function textOf(sel) {
    var el = document.querySelector(sel);
    return el ? String(el.textContent || "").replace(/\s+/g, " ").trim() : "";
  }

  function detectPageContext() {
    var href = (global.location && global.location.href) || "";
    var path = "/";
    try { path = new URL(href, SITE + "/").pathname || "/"; } catch (e) {}
    path = String(path).replace(/\/+$/, "") || "/";
    var ctx = {
      persona: "kevin-probate",
      type: "home",
      url: href,
      surname: "",
      caseNumber: "",
      prName: "",
      propertyAddress: "",
      question: ""
    };
    var slugMatch = path.match(/\/([a-z][a-z0-9]*)-(\d{2}[a-z]{2}\d+)$/i);
    if (slugMatch) {
      ctx.type = "pr-page";
      ctx.surname = titleCase(slugMatch[1]);
      ctx.caseNumber = String(slugMatch[2] || "").toUpperCase();
    }
    var h1 = textOf("h1");
    var named = h1 && h1.match(/^\s*([A-Za-z][A-Za-z .'-]{1,60}?)\s*,\s*personal representatives?\.?\s*$/i);
    if (named) {
      ctx.prName = named[1].replace(/\s+/g, " ").trim();
      if (!ctx.surname) {
        var bits = ctx.prName.split(/\s+/);
        if (bits.length) ctx.surname = bits[bits.length - 1];
      }
    }
    ctx.propertyAddress = extractPropertyAddress();
    return ctx;
  }

  function extractPropertyAddress() {
    var re = /\d{1,5}\s+[\w.'-]+(?:\s+[\w.'-]+){0,6}\s+(?:Street|St|Avenue|Ave|Road|Rd|Drive|Dr|Lane|Ln|Way|Blvd|Court|Ct|Place|Pl|Circle|Cir|Terrace|Ter)\.?(?:,?\s+[A-Za-z][A-Za-z\s]+,?\s+OR\s+\d{5})?/i;
    var nodes = document.querySelectorAll("h1, h2, h3, h4, p, li, address, [class*='property'], [class*='address']");
    var i, t, m;
    for (i = 0; i < nodes.length && i < 100; i++) {
      t = String(nodes[i].textContent || "").replace(/\s+/g, " ").trim();
      if (t.length < 8 || t.length > 200) continue;
      m = t.match(re);
      if (m) return m[0].replace(/\s+/g, " ").trim();
    }
    return "";
  }

  function defaultGreeting(ctx) {
    if (ctx && ctx.surname) {
      return "Hi, I'm Kevin. If you're helping with the " + ctx.surname + " estate, I know this can be a lot. There's no pressure and no obligation. What would be most useful to talk through?";
    }
    return "Hi, I'm Kevin. Being a personal representative is a lot to carry. I'm glad you're here — there's no pressure and no obligation. How can I help?";
  }

  function starterChips(ctx) {
    var chips = [
      { id: "keep-rent-sell", label: "Keep, rent, or sell?" },
      { id: "cleanout", label: "Cleanout or estate sale" },
      { id: "vacant", label: "Securing a vacant house" },
      { id: "timeline", label: "What to expect on timing" },
      { id: "value", label: "Free market value estimate" },
      { id: "talk", label: "Talk with Kevin" }
    ];
    if (ctx && ctx.surname) chips[0].label = "Options for this property";
    return chips;
  }

  function $(tag, attrs, children) {
    var el = document.createElement(tag);
    var k, v;
    attrs = attrs || {};
    for (k in attrs) {
      if (!Object.prototype.hasOwnProperty.call(attrs, k)) continue;
      v = attrs[k];
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k === "html") el.innerHTML = v;
      else if (k.slice(0, 2) === "on" && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
      else el.setAttribute(k, v === true ? "" : String(v));
    }
    (children || []).forEach(function (c) { if (c) el.appendChild(c); });
    return el;
  }

  var CSS = [
    ":host{all:initial;}",
    ".kp{--ink:#263521;--ink-2:#404040;--teal:#245b74;--green:#78ac00;--paper:#fffdf8;--line:#e4e6df;--font:'Montserrat',system-ui,sans-serif;font-family:var(--font);color:var(--ink-2);}",
    ".kp-launcher{",
    "  position:fixed;right:20px;bottom:20px;z-index:2147483000;",
    "  width:64px;height:64px;border-radius:50%;border:0;padding:0;cursor:pointer;",
    "  background:#c0dca9;box-shadow:0 6px 20px rgba(38,53,33,.22);",
    "  overflow:hidden;display:flex;align-items:center;justify-content:center;",
    "}",
    ".kp-launcher img{width:100%;height:100%;object-fit:contain;display:block;}",
    ".kp-launcher .kp-initials{font:700 18px var(--font);color:var(--ink);}",
    ".kp-launcher:hover,.kp-launcher:focus-visible{transform:scale(1.05);outline:none;box-shadow:0 8px 24px rgba(38,53,33,.28);}",
    ".kp-launcher[aria-expanded='true']{display:none;}",
    ".kp-dot{position:absolute;right:4px;bottom:4px;width:12px;height:12px;background:var(--green);border:2px solid #fff;border-radius:50%;}",
    ".kp-panel{",
    "  position:fixed;right:20px;bottom:96px;z-index:2147483001;",
    "  width:min(400px, calc(100vw - 24px));height:min(640px, calc(100dvh - 120px));",
    "  background:var(--paper);border-radius:16px;overflow:hidden;",
    "  box-shadow:0 16px 48px rgba(38,53,33,.22);",
    "  display:none;flex-direction:column;",
    "  opacity:0;transform:translateY(8px);",
    "}",
    ".kp-panel.is-open{display:flex;opacity:1;transform:none;}",
    ".kp-head{",
    "  flex:0 0 auto;background:var(--ink);color:#fffdf8;padding:12px 14px 12px 14px;",
    "  display:flex;align-items:center;gap:10px;",
    "}",
    ".kp-head-av{position:relative;flex:0 0 auto;width:40px;height:40px;border-radius:50%;overflow:hidden;background:#c0dca9;}",
    ".kp-head-av img{width:100%;height:100%;object-fit:contain;display:block;}",
    ".kp-head-text{flex:1;min-width:0;}",
    ".kp-head-title{font:700 15px/1.2 var(--font);margin:0;color:#fffdf8;}",
    ".kp-head-sub{font:500 10px/1.35 var(--font);margin:2px 0 0;color:rgba(255,253,248,.88);}",
    ".kp-x{flex:0 0 auto;width:32px;height:32px;border:0;background:transparent;color:#fffdf8;border-radius:8px;cursor:pointer;font-size:22px;line-height:1;}",
    ".kp-x:hover,.kp-x:focus-visible{background:rgba(255,253,248,.12);outline:none;}",
    ".kp-log{flex:1;overflow:auto;padding:14px 14px 8px;display:flex;flex-direction:column;gap:10px;background:#f7f6f2;}",
    ".kp-row{display:flex;gap:8px;align-items:flex-start;}",
    ".kp-row.me{justify-content:flex-end;}",
    ".kp-bubble{max-width:86%;padding:10px 12px;border-radius:14px;font:500 13.5px/1.45 var(--font);background:#fff;color:var(--ink-2);box-shadow:0 1px 2px rgba(38,53,33,.06);}",
    ".kp-row.me .kp-bubble{background:var(--teal);color:#fff;}",
    ".kp-mini{width:24px;height:24px;border-radius:50%;overflow:hidden;flex:0 0 auto;background:#c0dca9;}",
    ".kp-mini img{width:100%;height:100%;object-fit:contain;display:block;}",
    ".kp-chips{display:flex;flex-wrap:wrap;gap:6px;padding:0 14px 10px;background:#f7f6f2;}",
    ".kp-chip{border:1px solid var(--line);background:#fff;color:var(--teal);border-radius:999px;padding:7px 11px;font:600 12px var(--font);cursor:pointer;}",
    ".kp-chip:hover,.kp-chip:focus-visible{border-color:var(--teal);outline:none;}",
    ".kp-foot{flex:0 0 auto;background:#fff;border-top:1px solid var(--line);padding:8px 10px 10px;}",
    ".kp-form{display:flex;gap:6px;align-items:center;}",
    ".kp-input{flex:1;border:1px solid var(--line);border-radius:999px;padding:9px 12px;font:500 13px var(--font);background:#fff;color:var(--ink-2);}",
    ".kp-input:focus{outline:none;border-color:var(--teal);}",
    ".kp-send{width:40px;height:40px;border:0;border-radius:50%;background:var(--green);color:#263521;cursor:pointer;font-weight:700;font-size:16px;}",
    ".kp-send:hover,.kp-send:focus-visible{filter:brightness(.96);outline:none;}",
    ".kp-actions{display:flex;gap:8px;margin-top:8px;}",
    ".kp-btn{flex:1;text-align:center;text-decoration:none;border-radius:10px;padding:8px 10px;font:700 12.5px var(--font);border:1px solid var(--teal);color:var(--teal);background:#fff;}",
    ".kp-btn.solid{background:var(--green);border-color:var(--green);color:#263521;}",
    ".kp-note{margin:6px 0 0;text-align:center;font:500 10px/1.3 var(--font);color:#64716b;}",
    ".kp-lead{display:flex;flex-direction:column;gap:6px;padding:6px 0 0;}",
    ".kp-lead input{border:1px solid var(--line);border-radius:8px;padding:8px 10px;font:500 13px var(--font);}",
    ".kp-typing{font:500 12px var(--font);color:#64716b;padding:0 4px;}",
    ".kp-links{display:flex;flex-direction:column;gap:4px;margin-top:6px;}",
    ".kp-links a{color:var(--teal);font:600 12.5px var(--font);}",
    "@media (max-width: 767px){",
    "  .kp-launcher{right:16px;bottom:20px;}",
    "  .kp-panel{right:8px;left:8px;width:auto;bottom:92px;height:min(72dvh, 620px);}",
    "}"
  ].join("\n");

  function Widget(cfg) {
    this.cfg = cfg;
    this.pageContext = detectPageContext();
    this.state = { open: false, autoOpened: false, messages: [], busy: false, lead: null, stopped: false };
    this.ui = {};
  }

  Widget.prototype.mount = function () {
    if (document.getElementById(ROOT_ID)) return;
    var host = $("div", { id: ROOT_ID });
    var shadow = host.attachShadow({ mode: "open" });
    var font = document.createElement("link");
    font.rel = "stylesheet";
    font.href = "https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700&display=swap";
    (document.head || document.documentElement).appendChild(font);
    shadow.appendChild($("style", { text: CSS }));
    var wrap = $("div", { class: "kp" });
    wrap.appendChild(this.renderPanel());
    wrap.appendChild(this.renderLauncher());
    shadow.appendChild(wrap);
    document.body.appendChild(host);
    this.greet();
  };

  Widget.prototype.renderLauncher = function () {
    var self = this;
    var img = this.cfg.avatarUrl
      ? $("img", { src: this.cfg.avatarUrl, alt: "Open chat with Kevin" })
      : $("span", { class: "kp-initials", text: this.cfg.avatarInitials || "KD" });
    var btn = $("button", {
      class: "kp-launcher",
      type: "button",
      "aria-label": "Chat with Kevin",
      "aria-expanded": "false"
    }, [img, $("span", { class: "kp-dot" })]);
    btn.addEventListener("click", function () { self.toggle(); });
    this.ui.launcher = btn;
    return btn;
  };

  Widget.prototype.renderPanel = function () {
    var self = this;
    var av = this.cfg.avatarUrl
      ? $("img", { src: this.cfg.avatarUrl, alt: "" })
      : $("span", { text: this.cfg.avatarInitials || "KD" });
    var close = $("button", { class: "kp-x", type: "button", "aria-label": "Close chat", text: "×" });
    close.addEventListener("click", function () { self.close(); });
    var log = $("div", { class: "kp-log", role: "log", "aria-live": "polite" });
    var chips = $("div", { class: "kp-chips" });
    var input = $("input", {
      class: "kp-input",
      type: "text",
      placeholder: "Write a message…",
      "aria-label": "Message Kevin"
    });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); self.sendInput(); }
    });
    var send = $("button", { class: "kp-send", type: "button", "aria-label": "Send", text: "↑" });
    send.addEventListener("click", function () { self.sendInput(); });
    var phone = this.cfg.phoneNumber;
    var actions = $("div", { class: "kp-actions" }, [
      $("a", { class: "kp-btn", href: telHref(phone), text: "Call me" }),
      $("a", { class: "kp-btn solid", href: smsHref(phone), text: "Text me" })
    ]);
    var panel = $("div", { class: "kp-panel", hidden: "hidden", role: "dialog", "aria-label": "Chat with Kevin" }, [
      $("div", { class: "kp-head" }, [
        $("div", { class: "kp-head-av" }, [av]),
        $("div", { class: "kp-head-text" }, [
          $("p", { class: "kp-head-title", text: this.cfg.headerTitle }),
          $("p", { class: "kp-head-sub", text: this.cfg.headerSubtitle })
        ]),
        close
      ]),
      log,
      chips,
      $("div", { class: "kp-foot" }, [
        $("div", { class: "kp-form" }, [input, send]),
        actions,
        $("p", { class: "kp-note", text: "No pressure, no obligation. " + prettyPhone(phone) })
      ])
    ]);
    this.ui.panel = panel;
    this.ui.log = log;
    this.ui.chips = chips;
    this.ui.input = input;
    return panel;
  };

  Widget.prototype.greet = function () {
    var ctx = this.pageContext || detectPageContext();
    this.pageContext = ctx;
    this.state.messages = [];
    this.ui.log.innerHTML = "";
    this.addMessage("assistant", defaultGreeting(ctx));
    this.renderChips(starterChips(ctx));
  };

  Widget.prototype.renderChips = function (chips) {
    var self = this;
    this.ui.chips.innerHTML = "";
    (chips || []).forEach(function (c) {
      var b = $("button", { class: "kp-chip", type: "button", text: c.label });
      b.addEventListener("click", function () { self.useChip(c); });
      self.ui.chips.appendChild(b);
    });
  };

  Widget.prototype.useChip = function (chip) {
    var prompts = {
      "keep-rent-sell": "I'd like to talk through whether to keep, rent, or sell the property.",
      cleanout: "I could use help thinking through a cleanout or estate sale.",
      vacant: "How should I go about securing and insuring a vacant house?",
      timeline: "What should I expect on timing, in general terms?",
      value: "Could I get a free market value estimate?",
      talk: "I'd like to talk with you, Kevin."
    };
    var text = prompts[chip.id] || chip.label;
    this.renderChips([]);
    this.sendUser(text);
  };

  Widget.prototype.addMessage = function (role, text, links) {
    this.state.messages.push({ role: role, text: text, links: links || [] });
    var row = $("div", { class: "kp-row" + (role === "user" ? " me" : "") });
    if (role !== "user" && this.cfg.avatarUrl) {
      row.appendChild($("div", { class: "kp-mini" }, [
        $("img", { src: this.cfg.avatarUrl, alt: "" })
      ]));
    }
    var bubble = $("div", { class: "kp-bubble", text: text });
    if (links && links.length) {
      var box = $("div", { class: "kp-links" });
      links.forEach(function (l) {
        if (!l || !l.href) return;
        box.appendChild($("a", { href: l.href, target: "_blank", rel: "noopener", text: l.label || l.href }));
      });
      bubble.appendChild(box);
    }
    row.appendChild(bubble);
    this.ui.log.appendChild(row);
    this.ui.log.scrollTop = this.ui.log.scrollHeight;
  };

  Widget.prototype.setBusy = function (on) {
    this.state.busy = !!on;
    if (on) {
      this._typing = $("div", { class: "kp-typing", text: "Kevin is writing…" });
      this.ui.log.appendChild(this._typing);
      this.ui.log.scrollTop = this.ui.log.scrollHeight;
    } else if (this._typing && this._typing.parentNode) {
      this._typing.parentNode.removeChild(this._typing);
      this._typing = null;
    }
  };

  Widget.prototype.sendInput = function () {
    var text = (this.ui.input.value || "").replace(/\s+/g, " ").trim();
    if (!text) return;
    this.ui.input.value = "";
    this.renderChips([]);
    this.sendUser(text);
  };

  Widget.prototype.isStop = function (text) {
    return /^(stop|please stop|stop please|that's enough|thats enough|no more|not now|leave me alone)\b/i.test(String(text || "").trim());
  };

  Widget.prototype.sendUser = function (text) {
    if (this.state.busy) return;
    this.addMessage("user", text);
    if (this.isStop(text) || this.state.stopped) {
      this.state.stopped = true;
      this.addMessage("assistant", "Of course. I'll stop here. If you want to pick this up later, you can write again, or call or text me at " + prettyPhone(this.cfg.phoneNumber) + ".");
      return;
    }
    this.callAi(text);
  };

  Widget.prototype.historyPayload = function () {
    return this.state.messages.slice(-16).map(function (m) {
      return { role: m.role === "user" ? "user" : "assistant", content: m.text };
    });
  };

  Widget.prototype.callAi = function (text) {
    var self = this;
    var url = this.cfg.apiUrl;
    if (!url) {
      this.addMessage("assistant", this.fallbackReply(text));
      return;
    }
    this.setBusy(true);
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: text,
        history: this.historyPayload(),
        pageUrl: (this.pageContext && this.pageContext.url) || (global.location && global.location.href) || "",
        persona: "kevin-probate",
        pageContext: this.pageContext || detectPageContext()
      })
    }).then(function (res) { return res.json().then(function (data) { return { ok: res.ok, data: data }; }); })
      .then(function (out) {
        self.setBusy(false);
        if (!out.ok || !out.data || !out.data.reply) {
          self.addMessage("assistant", self.fallbackReply(text));
          return;
        }
        self.addMessage("assistant", out.data.reply, out.data.links || []);
        if (out.data.suggestLead && !self.state.lead) self.offerLead();
      })
      .catch(function () {
        self.setBusy(false);
        self.addMessage("assistant", self.fallbackReply(text));
      });
  };

  Widget.prototype.fallbackReply = function (text) {
    var t = String(text || "").toLowerCase();
    if (/lawyer|attorney|legal|tax|court|judge|statute|filing deadline|probate law/.test(t)) {
      return "I'm a real estate broker, not an attorney or tax adviser, so I can't give legal, tax, or court advice. For those questions, please talk with the estate's probate attorney. If it would help to talk through the property itself, I'm here.";
    }
    if (/out of (town|area|state)|not in portland|another (city|state)|i live in/.test(t)) {
      return "Yes — I have trusted team members in your area who can help in the same way I do here in Portland, and I'll connect you. There's no pressure and no obligation. If you'd like, you can share your name, email, and phone, or call me at " + prettyPhone(this.cfg.phoneNumber) + ".";
    }
    return "Thank you for writing. I'm having a little trouble loading a full reply just now. You can call or text me at " + prettyPhone(this.cfg.phoneNumber) + ", or try your question again. There's no pressure and no obligation.";
  };

  Widget.prototype.offerLead = function () {
    var self = this;
    if (this._leadForm) return;
    var box = $("div", { class: "kp-lead" });
    var name = $("input", { type: "text", placeholder: "Your name", "aria-label": "Your name" });
    var email = $("input", { type: "email", placeholder: "Email", "aria-label": "Email" });
    var phone = $("input", { type: "tel", placeholder: "Phone", "aria-label": "Phone" });
    var go = $("button", { class: "kp-chip", type: "button", text: "Send to Kevin" });
    go.addEventListener("click", function () {
      var n = (name.value || "").trim();
      var e = (email.value || "").trim();
      var p = (phone.value || "").trim();
      if (!n || !e || p.replace(/\D/g, "").length < 10) {
        self.addMessage("assistant", "Please include your name, email, and a phone number so I can follow up. There's no pressure if you'd rather not.");
        return;
      }
      self.submitLead(n, e, p, box);
    });
    box.appendChild(name); box.appendChild(email); box.appendChild(phone); box.appendChild(go);
    this.ui.log.appendChild(box);
    this._leadForm = box;
    this.ui.log.scrollTop = this.ui.log.scrollHeight;
  };

  Widget.prototype.submitLead = function (name, email, phone, box) {
    var self = this;
    var url = this.cfg.leadWebhookUrl;
    var payload = {
      name: name,
      email: email,
      phone: phone,
      persona: "kevin-probate",
      intent: "probate",
      leadType: "probate",
      pageUrl: (this.pageContext && this.pageContext.url) || "",
      caseNumber: (this.pageContext && this.pageContext.caseNumber) || "",
      pageContext: this.pageContext,
      transcript: this.state.messages.map(function (m) { return (m.role === "user" ? "Visitor: " : "Kevin: ") + m.text; }).join("\n")
    };
    if (!url) {
      this.addMessage("assistant", "Thank you. I wasn't able to save that just now. Please call or text me at " + prettyPhone(this.cfg.phoneNumber) + ".");
      return;
    }
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    }).then(function (res) {
      if (!res.ok) throw new Error("lead");
      self.state.lead = payload;
      if (box && box.parentNode) box.parentNode.removeChild(box);
      self._leadForm = null;
      self.addMessage("assistant", "Thank you, " + name.split(" ")[0] + ". I'll follow up with you. There's no pressure and no obligation in the meantime.");
    }).catch(function () {
      self.addMessage("assistant", "Thank you. I wasn't able to save that just now. Please call or text me at " + prettyPhone(self.cfg.phoneNumber) + ".");
    });
  };

  Widget.prototype.placeLauncher = function () {
    var launcher = this.ui && this.ui.launcher;
    if (!launcher) return;
    var narrow = (global.innerWidth || 0) <= 767;
    var base = 20;
    var right = narrow ? 16 : 20;
    var size = 64;
    var gap = 12;
    var vw = global.innerWidth || 0;
    var vh = global.innerHeight || 0;
    var left = vw - right - size;
    var needed = base;
    var host = this.host;
    var nodes = document.querySelectorAll("a, button, input, textarea, select, label, [role='button']");
    var i, el, r, ox, launchTop, oy, cand;
    for (i = 0; i < nodes.length; i++) {
      el = nodes[i];
      if (host && host.contains(el)) continue;
      r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) continue;
      if (r.bottom <= 0 || r.top >= vh) continue;
      ox = Math.min(r.right, left + size) - Math.max(r.left, left);
      if (ox <= 4) continue;
      launchTop = vh - needed - size;
      oy = Math.min(r.bottom, vh - needed) - Math.max(r.top, launchTop);
      if (oy > 4) {
        cand = Math.ceil(vh - r.top + gap);
        if (cand > needed) needed = cand;
      }
    }
    var cap = Math.round(vh * 0.42);
    if (needed > cap) needed = cap;
    if (needed < base) needed = base;
    launcher.style.right = right + "px";
    launcher.style.bottom = needed + "px";
    if (this.ui.panel) {
      var panelBottom = narrow ? Math.max(92, needed + size + 8) : 96;
      this.ui.panel.style.bottom = panelBottom + "px";
    }
  };

  Widget.prototype.open = function (opts) {
    this.state.open = true;
    this.ui.panel.classList.add("is-open");
    this.ui.panel.removeAttribute("hidden");
    this.ui.launcher.setAttribute("aria-expanded", "true");
    var skipFocus = opts && opts.skipFocus;
    if (skipFocus) return;
    var self = this;
    setTimeout(function () { self.ui.input && self.ui.input.focus(); }, 50);
  };

  Widget.prototype.close = function () {
    this.state.open = false;
    this.ui.panel.classList.remove("is-open");
    this.ui.panel.setAttribute("hidden", "hidden");
    this.ui.launcher.setAttribute("aria-expanded", "false");
    rememberClosed();
  };

  Widget.prototype.maybeAutoOpen = function (ctx) {
    if (!this.ui || !this.ui.panel) return;
    if (this.state.open || this.state.autoOpened) return;
    if (!isOpenOnScrollBottom(this.cfg)) return;
    if (isAutoOpenSnoozed(this.cfg)) return;
    if (!hasReachedBottom(this.cfg)) return;
    var unscrollable = pageIsUnscrollable();
    if (!ctx.hasUserScrolled && !unscrollable) return;
    if (!ctx.hasUserScrolled && unscrollable && !ctx.delayElapsed) return;
    this.state.autoOpened = true;
    this.open({ skipFocus: true });
  };

  Widget.prototype.toggle = function () {
    if (this.state.open) this.close();
    else this.open();
  };

  function init() {
    if (document.getElementById(ROOT_ID)) return;
    var cfg = readConfig();
    var w = new Widget(cfg);
    w.mount();
    w.placeLauncher();
    var startY = pageMetrics().y;
    var ctx = {
      startY: startY,
      hasUserScrolled: startY > 8,
      delayElapsed: false
    };
    var onPlace = function () {
      w.placeLauncher();
      w.maybeAutoOpen(ctx);
    };
    var onScroll = function () {
      var y = pageMetrics().y;
      if (Math.abs(y - ctx.startY) > 8) ctx.hasUserScrolled = true;
      w.placeLauncher();
      w.maybeAutoOpen(ctx);
    };
    global.addEventListener("resize", onPlace);
    global.addEventListener("scroll", onScroll, { passive: true });
    if (global.document && global.document.fonts && global.document.fonts.ready) {
      global.document.fonts.ready.then(onPlace).catch(function () {});
    }
    global.setTimeout(onPlace, 400);
    global.setTimeout(onPlace, 1200);
    global.setTimeout(function () {
      ctx.delayElapsed = true;
      w.maybeAutoOpen(ctx);
    }, shortPageDelayMs(cfg));
    global.KevinProbate = {
      open: function () { w.open(); },
      close: function () { w.close(); },
      toggle: function () { w.toggle(); },
      config: cfg,
      _widget: w
    };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})(window);
