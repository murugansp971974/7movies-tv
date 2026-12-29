/* 7Movies TV — a TizenBrew module that opens 7movies.mn inside TizenBrew.
   Two ways to control the page with the TV remote:
     - Selection mode (default): arrow keys move a highlight from one link/button to the next,
       OK opens it — like a normal TV app (Netflix/YouTube). No cursor needed.
     - Pointer mode: arrow keys move an on-screen cursor (press Red to toggle).
   Plus an on-screen address bar (CH up), home (CH down) and an ad/pop-up blocker.
   ES5 only (works on older Tizen Chromium too). Ad-block approach adapted from FZ-Labz/tv-browser (MIT). */
(function () {
  'use strict';
  if (window.__sevenMoviesTv) return;
  window.__sevenMoviesTv = true;

  var HOME = 'https://7movies.mn/';
  var SEARCH = 'https://www.google.com/search?q=';
  var TOP = window.top === window;
  var ui = {};

  /* ---------- Ad blocking ---------- */

  // Hosts of common ad, pop-under and tracking networks. A host matches itself and its subdomains.
  var AD_HOSTS = [
    'doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'adservice.google.com',
    'pagead2.googlesyndication.com', 'googletagservices.com', 'amazon-adsystem.com', 'adnxs.com',
    'taboola.com', 'outbrain.com', 'criteo.com', 'criteo.net', 'pubmatic.com', 'rubiconproject.com',
    'openx.net', 'adform.net', 'smartadserver.com', 'casalemedia.com', 'yieldmo.com', 'media.net',
    'moatads.com', 'adsrvr.org', 'bidswitch.net', 'sharethrough.com', 'teads.tv', 'zedo.com',
    'revcontent.com', 'mgid.com', 'popads.net', 'popcash.net', 'propellerads.com', 'propellerclick.com',
    'adsterra.com', 'adsterratech.com', 'exoclick.com', 'exosrv.com', 'juicyads.com', 'onclickads.net',
    'onclckmn.com', 'hilltopads.net', 'hilltopads.com', 'a-ads.com', 'adcash.com', 'clickadu.com',
    'trafficjunky.net', 'trafficstars.com', 'adspyglass.com', 'popmyads.com', 'admaven.com',
    'ad-maven.com', 'richpush.co', 'pushame.com', 'monetag.com', 'galaksion.com', 'clickaine.com',
    'bidvertiser.com', 'infolinks.com', 'adsco.re', 'yllix.com', 'adskeeper.com', 'adskeeper.co.uk',
    'realsrv.com', 'tsyndicate.com', 'magsrv.com', 'acint.net', 'highperformanceformat.com',
    'profitablegatecpm.com', 'effectivecpmnetwork.com', 'effectiveratecpm.com', 'highcpmgate.com',
    'scorecardresearch.com', 'quantserve.com', 'zergnet.com', 'adition.com', 'serving-sys.com',
    'unrulymedia.com', 'spotxchange.com', 'springserve.com'
  ];

  var blocked = 0;

  function hostOf(url) {
    if (!url) return '';
    try { return new URL(String(url), location.href).hostname.toLowerCase(); } catch (e) { return ''; }
  }

  function isAdUrl(url) {
    var host = hostOf(url);
    if (!host) return false;
    for (var i = 0; i < AD_HOSTS.length; i++) {
      var d = AD_HOSTS[i];
      if (host === d || host.slice(-d.length - 1) === '.' + d) return true;
    }
    return false;
  }

  function noteBlocked(what, url) {
    blocked++;
    try { console.info('[7movies-tv] blocked ' + what + ': ' + url); } catch (e) {}
    if (TOP) {
      if (ui.count) ui.count.textContent = blocked;
    } else {
      try { window.top.postMessage({ sevenMoviesBlocked: 1 }, '*'); } catch (e) {}
    }
  }

  // Scripts and frames from ad hosts never load.
  function guardElement(el) {
    if (!el || el.nodeType !== 1) return false;
    var tag = el.tagName;
    if (tag !== 'SCRIPT' && tag !== 'IFRAME' && tag !== 'IMG' && tag !== 'LINK' && tag !== 'EMBED' && tag !== 'OBJECT') return false;
    var src = el.getAttribute('src') || el.getAttribute('href') || el.getAttribute('data') || '';
    if (!isAdUrl(src)) return false;
    if (tag === 'SCRIPT') el.type = 'javascript/blocked';
    el.removeAttribute('src');
    noteBlocked(tag.toLowerCase(), src);
    return true;
  }

  function patchInsert(proto, name) {
    var original = proto[name];
    if (!original) return;
    proto[name] = function () {
      for (var i = 0; i < arguments.length; i++) {
        var node = arguments[i];
        if (node && node.nodeType === 1 && guardElement(node)) {
          // Insert a harmless placeholder so callers that expect a return value do not fail.
          return node;
        }
      }
      return original.apply(this, arguments);
    };
  }
  patchInsert(Node.prototype, 'appendChild');
  patchInsert(Node.prototype, 'insertBefore');
  patchInsert(Node.prototype, 'replaceChild');
  if (window.Element) {
    patchInsert(Element.prototype, 'append');
    patchInsert(Element.prototype, 'prepend');
    patchInsert(Element.prototype, 'before');
    patchInsert(Element.prototype, 'after');
  }

  function patchSrc(Ctor) {
    if (!Ctor) return;
    var desc = Object.getOwnPropertyDescriptor(Ctor.prototype, 'src');
    if (!desc || !desc.set) return;
    Object.defineProperty(Ctor.prototype, 'src', {
      configurable: true, enumerable: desc.enumerable,
      get: desc.get,
      set: function (value) {
        if (isAdUrl(value)) { noteBlocked('src', value); return; }
        desc.set.call(this, value);
      }
    });
  }
  patchSrc(window.HTMLScriptElement);
  patchSrc(window.HTMLIFrameElement);
  patchSrc(window.HTMLImageElement);

  var setAttribute = Element.prototype.setAttribute;
  Element.prototype.setAttribute = function (name, value) {
    var n = String(name).toLowerCase();
    if ((n === 'src' || n === 'href' || n === 'data') && /^(SCRIPT|IFRAME|IMG|EMBED|OBJECT)$/.test(this.tagName) && isAdUrl(value)) {
      noteBlocked(this.tagName.toLowerCase(), value);
      return;
    }
    return setAttribute.apply(this, arguments);
  };

  if (window.fetch) {
    var realFetch = window.fetch;
    window.fetch = function (input) {
      var url = input && input.url ? input.url : input;
      if (isAdUrl(url)) { noteBlocked('fetch', url); return Promise.reject(new TypeError('Blocked by 7Movies TV')); }
      return realFetch.apply(this, arguments);
    };
  }
  var xhrOpen = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (method, url) {
    if (isAdUrl(url)) { noteBlocked('xhr', url); arguments[1] = 'about:blank'; }
    return xhrOpen.apply(this, arguments);
  };
  if (navigator.sendBeacon) {
    var beacon = navigator.sendBeacon;
    navigator.sendBeacon = function (url) {
      if (isAdUrl(url)) { noteBlocked('beacon', url); return true; }
      return beacon.apply(navigator, arguments);
    };
  }

  // A TV has no tabs, so window.open is only ever a pop-up or pop-under. Our own UI never calls it.
  var fakeWindow = {
    closed: true, opener: null, location: { href: '' },
    focus: function () {}, blur: function () {}, close: function () {}, postMessage: function () {},
    document: { write: function () {}, writeln: function () {}, close: function () {}, open: function () {} }
  };
  window.open = function (url) { noteBlocked('pop-up', url || '(blank)'); return fakeWindow; };

  // Parser-inserted ad scripts and frames: neutralise them.
  // Work is batched once per animation frame. A flat subtree observer on a busy
  // Next.js site calls back on every DOM change, and scanning each node right away
  // makes the page feel sluggish on a TV, so nodes are queued and scanned in
  // small slices instead (max 80 nodes per frame).
  var pendingScan = [];
  var scanScheduled = false;
  var seenNodes = typeof WeakSet === 'function' ? new WeakSet() : null;

  function scanAdded(node) {
    if (!node || node.nodeType !== 1) return;
    if (seenNodes) {
      if (seenNodes.has(node)) return;
      seenNodes.add(node);
    }
    if (guardElement(node) && node.parentNode) { node.parentNode.removeChild(node); return; }
    if (!node.querySelectorAll) return;
    var inner = node.querySelectorAll('script[src],iframe[src],img[src],embed[src],object[data]');
    for (var k = 0; k < inner.length; k++) {
      if (guardElement(inner[k]) && inner[k].parentNode) inner[k].parentNode.removeChild(inner[k]);
    }
  }

  function scheduleScan() {
    if (scanScheduled) return;
    scanScheduled = true;
    var raf = window.requestAnimationFrame || function (fn) { return setTimeout(fn, 16); };
    raf(flushScan);
  }

  function flushScan() {
    scanScheduled = false;
    var batch = pendingScan;
    pendingScan = [];
    var limit = Math.min(batch.length, 80);
    for (var i = 0; i < limit; i++) scanAdded(batch[i]);
    if (batch.length > limit) {
      for (var j = limit; j < batch.length; j++) pendingScan.push(batch[j]);
      scheduleScan();
    }
  }

  var scanObserver = new MutationObserver(function (records) {
    for (var i = 0; i < records.length; i++) {
      var added = records[i].addedNodes;
      for (var j = 0; j < added.length; j++) {
        if (added[j].nodeType === 1) pendingScan.push(added[j]);
      }
    }
    if (pendingScan.length) scheduleScan();
  });
  scanObserver.observe(document, { childList: true, subtree: true });

  // Element hiding for common ad slots, like a content blocker's generic cosmetic rules.
  var HIDE = [
    'ins.adsbygoogle', '[id^="google_ads_"]', '[id^="div-gpt-ad"]', '[id^="taboola-"]', '.OUTBRAIN',
    '.trc_related_container', 'iframe[src*="doubleclick.net"]', 'iframe[id^="google_ads_iframe"]',
    'a[href*="doubleclick.net"]', 'a[href*="popads.net"]', 'a[href*="propellerads.com"]',
    'a[href*="adsterra.com"]', 'a[href*="exoclick.com"]', '.adsbox', '.ad-banner', '.ad-container',
    '.ad-slot', '.ad-wrapper', '.adunit', '.advert', '.advertisement', '.sponsored-ad',
    '[data-ad-slot]', '[data-ad-unit]', '[aria-label="Advertisement"]', '#ad-banner', '#ad_banner'
  ];
  function injectHideStyle() {
    var style = document.createElement('style');
    style.textContent = HIDE.join(',\n') + ' { display: none !important; }';
    (document.head || document.documentElement).appendChild(style);
  }
  if (document.documentElement) injectHideStyle();
  else document.addEventListener('DOMContentLoaded', injectHideStyle);

  // Highlight ring for the item currently selected with the arrow keys.
  function injectFocusStyle() {
    var style = document.createElement('style');
    style.textContent = 'a:focus, button:focus, input:focus, select:focus, textarea:focus, [tabindex]:focus, [role="button"]:focus, [role="link"]:focus, [role="tab"]:focus, [role="menuitem"]:focus, video:focus {' +
      ' outline: 4px solid #e50914 !important; outline-offset: 3px !important; box-shadow: 0 0 0 6px rgba(229,9,20,.35) !important; border-radius: 6px; }' +
      ' iframe.sevenmovies-hot, frame.sevenmovies-hot, iframe:focus {' +
      ' outline: 4px solid #e50914 !important; outline-offset: -4px !important; }';
    (document.head || document.documentElement).appendChild(style);
  }
  if (document.documentElement) injectFocusStyle();
  else document.addEventListener('DOMContentLoaded', injectFocusStyle);

  // Links that would open a new tab open here instead; links to ad hosts go nowhere.
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!a) return;
    if (isAdUrl(a.href)) { e.preventDefault(); e.stopImmediatePropagation(); noteBlocked('link', a.href); return; }
    if (a.target && a.target !== '_self' && /^https?:/.test(a.href)) { e.preventDefault(); location.href = a.href; }
  }, true);

  /* ---------- Remote keys ---------- */

  var KEY = {
    LEFT: 37, UP: 38, RIGHT: 39, DOWN: 40, OK: 13, BACK: 10009, BACK_ALT: 8, ESC: 27,
    CH_UP: 427, CH_DOWN: 428, PLAY_PAUSE: 10252, PLAY: 415, PAUSE: 19, RED: 403
  };

  function editing() {
    var a = document.activeElement;
    if (!a) return false;
    var tag = a.tagName;
    return tag === 'TEXTAREA' || a.isContentEditable || (tag === 'INPUT' && !/^(button|submit|checkbox|radio|range|color|file|image|reset)$/i.test(a.type));
  }

  function togglePlayback() {
    var videos = document.querySelectorAll('video');
    for (var i = 0; i < videos.length; i++) {
      var v = videos[i];
      try {
        if (v.readyState > 0 || v.currentSrc) {
          if (v.paused) v.play(); else v.pause();
          return true;
        }
      } catch (e) {}
    }
    return false;
  }

  /* ---------- Selection mode (arrow-key highlight navigation) ---------- */

  var SELECTOR = 'a[href], button, input:not([type="hidden"]), select, textarea, [tabindex], [role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="option"], summary, [onclick], video[controls], audio[controls], iframe[src], frame[src]';
  var lastFocus = null;
  var lastHovered = null;
  // An <iframe> (e.g. the video player) is highlighted "virtually": we draw the ring on it
  // without moving keyboard focus inside, so arrow keys can still walk past it. OK enters it.
  var virtualEl = null;
  var topReturnEl = null;
  var frameHintShown = false;
  var lastActivity = 0;
  var wakeFlip = 0;

  // Wake up hover-driven controls (like a video player's auto-hiding control bar) by
  // dispatching a synthetic mouse move with changing coordinates.
  function wake() {
    try {
      wakeFlip = wakeFlip ? 0 : 1;
      var h = window.innerHeight || 400;
      var x = 30 + wakeFlip, y = h - 30 - wakeFlip;
      var target = (document.elementFromPoint && document.elementFromPoint(x, y)) || document.body || document.documentElement;
      if (!target) return;
      var init = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, movementX: wakeFlip ? 1 : 0, movementY: 0 };
      target.dispatchEvent(new MouseEvent('mousemove', init));
    } catch (e) {}
  }

  function isFrame(el) {
    return !!el && (el.tagName === 'IFRAME' || el.tagName === 'FRAME');
  }

  function isVisible(el) {
    if (!el || el.nodeType !== 1 || !el.isConnected) return false;
    if (el.disabled) return false;
    if (el.getAttribute && el.getAttribute('aria-hidden') === 'true') return false;
    if (el.checkVisibility) {
      try {
        if (!el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false;
      } catch (e) {}
    }
    var r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    // Drop off-canvas elements (menus parked far outside the page) but keep items
    // sitting off-screen inside horizontal carousels, so they can be scrolled into view.
    if (r.right < -400 || r.bottom < -400 || r.left > window.innerWidth + 4000 || r.top > window.innerHeight + 4000) return false;
    if (!el.checkVisibility) {
      var cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse' || parseFloat(cs.opacity) === 0) return false;
    }
    return true;
  }

  function collect() {
    var nodes = document.querySelectorAll(SELECTOR);
    var out = [];
    for (var i = 0; i < nodes.length && out.length < 700; i++) {
      var el = nodes[i];
      if (ui.root && ui.root.contains(el)) continue;
      if (isFrame(el)) {
        var fsrc = el.getAttribute('src') || '';
        if (!/^https?:/i.test(fsrc)) continue;
        var fr = el.getBoundingClientRect();
        if (fr.width < 160 || fr.height < 90) continue;
      } else if (el.getAttribute('tabindex') === '-1' && !(el.matches && el.matches('[role="button"], [role="link"], [onclick]'))) continue;
      if (!isVisible(el)) continue;
      out.push({ el: el, r: el.getBoundingClientRect() });
    }
    return out;
  }

  // The element the highlight is currently on (activeElement, or the last one we focused
  // if focus has since dropped to <body> after a re-render).
  function currentElement() {
    if (virtualEl && virtualEl.isConnected && isVisible(virtualEl)) {
      return { el: virtualEl, r: virtualEl.getBoundingClientRect() };
    }
    var a = document.activeElement;
    if (a && a !== document.body && a !== document.documentElement && a.matches && a.matches(SELECTOR) && isVisible(a)) {
      return { el: a, r: a.getBoundingClientRect() };
    }
    if (lastFocus && lastFocus.isConnected && isVisible(lastFocus)) {
      return { el: lastFocus, r: lastFocus.getBoundingClientRect() };
    }
    return null;
  }

  function hover(el) {
    if (lastHovered === el) return;
    try {
      if (lastHovered) {
        lastHovered.dispatchEvent(new MouseEvent('mouseout', { bubbles: true }));
        lastHovered.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }));
      }
    } catch (e) {}
    lastHovered = el;
    if (!el) return;
    try {
      var r = el.getBoundingClientRect();
      var x = r.left + r.width / 2, y = r.top + r.height / 2;
      var init = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y };
      el.dispatchEvent(new MouseEvent('mouseover', init));
      el.dispatchEvent(new MouseEvent('mouseenter', { bubbles: false, cancelable: true, view: window, clientX: x, clientY: y }));
      el.dispatchEvent(new MouseEvent('mousemove', init));
    } catch (e) {}
  }

  function focusEl(el) {
    if (isFrame(el)) {
      // Remember where we came from so Back from the player can return the highlight there.
      if (virtualEl === el) return;
      if (virtualEl && virtualEl !== el) virtualEl.classList.remove('sevenmovies-hot');
      if (lastFocus && lastFocus !== el && !isFrame(lastFocus) && lastFocus.isConnected) topReturnEl = lastFocus;
      virtualEl = el;
      lastFocus = el;
      el.classList.add('sevenmovies-hot');
      hover(null);
      try { el.scrollIntoView({ block: 'center', inline: 'center' }); } catch (e) {}
      try { if (el.contentWindow) el.contentWindow.postMessage({ sevenPing: 1 }, '*'); } catch (e) {}
      return;
    }
    if (virtualEl) { virtualEl.classList.remove('sevenmovies-hot'); virtualEl = null; }
    lastFocus = el;
    try { el.focus({ preventScroll: true }); } catch (e) { try { el.focus(); } catch (e2) { return; } }
    var r = el.getBoundingClientRect();
    var vw = window.innerWidth, vh = window.innerHeight;
    if (r.top < 0 || r.bottom > vh || r.left < 0 || r.right > vw) {
      try { el.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) { try { el.scrollIntoView(false); } catch (e2) {} }
    }
    hover(el);
  }

  function axisOffset(a1, a2, b1, b2, deltaCenter) {
    var overlap = Math.min(a2, b2) - Math.max(a1, b1);
    if (overlap > 0) return 0;
    return Math.abs(deltaCenter);
  }

  function moveFocus(dir) {
    var cur = currentElement();
    var items = collect();
    if (!items.length) return false;

    if (!cur) {
      // Nothing selected yet: start with the topmost (then leftmost) item on screen.
      var first = null, firstScore = Infinity;
      for (var i = 0; i < items.length; i++) {
        var r0 = items[i].r;
        if (r0.bottom < 0 || r0.top > window.innerHeight || r0.right < 0 || r0.left > window.innerWidth) continue;
        var s0 = r0.top + r0.left * 0.25;
        if (s0 < firstScore) { firstScore = s0; first = items[i]; }
      }
      if (!first) first = items[0];
      focusEl(first.el);
      return true;
    }

    var cr = cur.r;
    var ccx = cr.left + cr.width / 2, ccy = cr.top + cr.height / 2;
    var best = null, bestScore = Infinity;

    for (var j = 0; j < items.length; j++) {
      var it = items[j], el = it.el;
      if (el === cur.el) continue;
      // Do not move into a child of the current item, or out to a wrapper that contains it.
      if (cur.el.contains && cur.el.contains(el)) continue;
      if (el.contains && el.contains(cur.el)) continue;
      var r2 = it.r;
      var cx = r2.left + r2.width / 2, cy = r2.top + r2.height / 2;
      var dx = cx - ccx, dy = cy - ccy;
      var gap, offAxis, score;
      if (dir === 'right') {
        if (r2.right <= cr.left + 4 || dx <= 4) continue;
        gap = Math.max(0, r2.left - cr.right);
        offAxis = axisOffset(cr.top, cr.bottom, r2.top, r2.bottom, dy);
        score = gap + offAxis * 2.5 + Math.abs(dy) * 0.01;
      } else if (dir === 'left') {
        if (r2.left >= cr.right - 4 || dx >= -4) continue;
        gap = Math.max(0, cr.left - r2.right);
        offAxis = axisOffset(cr.top, cr.bottom, r2.top, r2.bottom, dy);
        score = gap + offAxis * 2.5 + Math.abs(dy) * 0.01;
      } else if (dir === 'down') {
        if (r2.bottom <= cr.top + 4 || dy <= 4) continue;
        gap = Math.max(0, r2.top - cr.bottom);
        offAxis = axisOffset(cr.left, cr.right, r2.left, r2.right, dx);
        score = gap + offAxis * 2.5 + Math.abs(dx) * 0.01;
      } else {
        if (r2.top >= cr.bottom - 4 || dy >= -4) continue;
        gap = Math.max(0, cr.top - r2.bottom);
        offAxis = axisOffset(cr.left, cr.right, r2.left, r2.right, dx);
        score = gap + offAxis * 2.5 + Math.abs(dx) * 0.01;
      }
      if (score < bestScore) { bestScore = score; best = it; }
    }

    if (!best) return false;
    focusEl(best.el);
    return true;
  }

  function doEnterFrame(fr) {
    try { fr.focus(); } catch (e) {}
    try {
      if (fr.contentWindow) {
        fr.contentWindow.focus();
        fr.contentWindow.postMessage({ sevenEnter: 1 }, '*');
      }
    } catch (e) {}
    if (TOP && !frameHintShown && ui.toast) {
      frameHintShown = true;
      toast('Player: arrows pick controls, OK selects, Back returns to the page');
    }
  }

  // Before moving focus into a player iframe, check that our script is running inside it
  // (ping/pong). If it isn't, entering would leave the user stuck inside the frame.
  function enterFrame(fr) {
    if (fr.__sevenOk === true) { doEnterFrame(fr); return; }
    var pinged = false;
    try {
      if (fr.contentWindow) { fr.contentWindow.postMessage({ sevenPing: 1 }, '*'); pinged = true; }
    } catch (e) {}
    if (!pinged) {
      if (TOP && ui.toast) toast("This player can't be remote-controlled here.");
      return;
    }
    if (TOP && ui.toast) toast('Connecting to the player...');
    setTimeout(function () {
      if (fr.__sevenOk === true) doEnterFrame(fr);
      else if (TOP && ui.toast) toast("Player didn't answer — press OK again in a second.");
    }, 450);
  }

  function activate() {
    var cur = currentElement();
    if (!cur) { moveFocus('down'); return; }
    var el = cur.el;
    if (isFrame(el)) { enterFrame(el); return; }
    try { el.click(); } catch (e) {
      try { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window })); } catch (e2) {}
    }
  }

  /* ---------- Top window chrome: pointer mode, address bar, toasts ---------- */

  var MODE_KEY = 'sevenmovies-mode';
  function loadMode() {
    try { return localStorage.getItem(MODE_KEY) === 'pointer' ? 'pointer' : 'select'; } catch (e) { return 'select'; }
  }
  function saveMode(m) {
    try { localStorage.setItem(MODE_KEY, m); } catch (e) {}
  }
  var mode = TOP ? loadMode() : 'select';
  // Pointer never auto-hides: on a TV remote, a vanishing cursor makes the app feel broken.
  var pointer = { x: 0, y: 0, visible: true, held: 0, lastKey: 0 };

  function el(tag, css, parent) {
    var node = document.createElement(tag);
    if (css) node.style.cssText = css;
    if (parent) parent.appendChild(node);
    return node;
  }

  function buildUI() {
    if (!TOP || ui.root || !document.body) return;
    var root = ui.root = el('div', 'all:initial;position:fixed;top:0;left:0;right:0;bottom:0;pointer-events:none;z-index:2147483647;font:500 22px/1.3 system-ui,sans-serif;');
    root.id = 'sevenmovies-tv-ui';
    ui.pointer = el('div', 'position:absolute;left:0;top:0;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;background:rgba(255,255,255,.92);border:3px solid #e50914;box-shadow:0 2px 12px rgba(0,0,0,.6);will-change:transform;display:none;', root);
    var bar = ui.bar = el('div', 'position:absolute;left:40px;right:40px;top:24px;display:none;align-items:center;padding:14px 18px;border-radius:18px;background:rgba(20,20,24,.94);color:#fff;box-shadow:0 10px 40px rgba(0,0,0,.6);pointer-events:auto;', root);
    ui.input = el('input', 'flex:1;min-width:0;font:500 26px/1.2 system-ui,sans-serif;padding:12px 16px;border-radius:12px;border:2px solid #e50914;background:#fff;color:#111;outline:none;', bar);
    ui.input.type = 'url';
    ui.input.placeholder = 'Type a website or search';
    ui.input.setAttribute('autocomplete', 'off');
    var shield = el('span', 'white-space:nowrap;color:#9ad19a;margin-left:16px;', bar);
    shield.textContent = 'Blocked ';
    ui.count = el('b', '', shield);
    ui.count.textContent = blocked;
    var help = el('span', 'white-space:nowrap;color:#bbb;font-size:18px;margin-left:16px;', bar);
    help.textContent = 'OK go | Back close | CH down = 7movies home';
    ui.toast = el('div', 'position:absolute;left:50%;bottom:48px;transform:translateX(-50%);padding:12px 22px;border-radius:999px;background:rgba(20,20,24,.9);color:#fff;font-size:20px;opacity:0;transition:opacity .3s;white-space:nowrap;', root);
    document.body.appendChild(root);
    ui.input.addEventListener('keydown', function (e) {
      if (e.keyCode === KEY.OK) { e.preventDefault(); go(ui.input.value); }
    });
    pointer.x = innerWidth / 2; pointer.y = innerHeight / 2;
    pointer.visible = mode === 'pointer';
    ui.pointer.style.display = mode === 'pointer' ? 'block' : 'none';
    drawPointer();
  }

  function toast(text) {
    if (!ui.toast) return;
    ui.toast.textContent = text;
    ui.toast.style.opacity = 1;
    clearTimeout(ui.toastTimer);
    ui.toastTimer = setTimeout(function () { ui.toast.style.opacity = 0; }, 2600);
  }

  function normalise(text) {
    text = String(text || '').trim();
    if (!text) return '';
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) return text;
    if (/^[^\s]+\.[a-z]{2,}(\/.*)?$/i.test(text) || /^localhost(:\d+)?/.test(text)) return 'https://' + text;
    return SEARCH + encodeURIComponent(text);
  }

  function go(text) {
    var url = normalise(text);
    if (!url) return;
    closeBar();
    location.href = url;
  }

  function openBar() {
    buildUI();
    if (!ui.bar) return;
    ui.bar.style.display = 'flex';
    ui.input.value = location.href;
    ui.input.focus();
    ui.input.select();
  }

  function closeBar() {
    if (!ui.bar) return;
    ui.bar.style.display = 'none';
    if (document.activeElement === ui.input) ui.input.blur();
  }

  function barOpen() { return ui.bar && ui.bar.style.display !== 'none'; }

  function drawPointer() {
    if (!ui.pointer) return;
    ui.pointer.style.opacity = pointer.visible ? 1 : 0;
    ui.pointer.style.transform = 'translate3d(' + Math.round(pointer.x) + 'px,' + Math.round(pointer.y) + 'px,0)';
  }

  function scrollableAt(x, y, dy) {
    var node = document.elementFromPoint(x, y);
    while (node && node !== document.body && node !== document.documentElement) {
      var cs = getComputedStyle(node);
      if (/(auto|scroll)/.test(cs.overflowY) && node.scrollHeight > node.clientHeight + 2) {
        if ((dy < 0 && node.scrollTop > 0) || (dy > 0 && node.scrollTop + node.clientHeight < node.scrollHeight - 1)) return node;
      }
      node = node.parentElement;
    }
    return null;
  }

  function scrollBy(dy) {
    var target = scrollableAt(pointer.x, pointer.y, dy);
    if (target) target.scrollTop += dy;
    else window.scrollBy(0, dy);
  }

  function movePointer(dx, dy) {
    var now = Date.now();
    pointer.held = now - pointer.lastKey < 150 ? Math.min(pointer.held + 1, 30) : 0;
    pointer.lastKey = now;
    var step = 20 + pointer.held * 4;
    pointer.visible = true;
    var nx = pointer.x + dx * step, ny = pointer.y + dy * step;
    var margin = 6;
    if (ny < margin) { scrollBy(ny - margin); ny = margin; }
    if (ny > innerHeight - margin) { scrollBy(ny - (innerHeight - margin)); ny = innerHeight - margin; }
    pointer.x = Math.max(margin, Math.min(innerWidth - margin, nx));
    pointer.y = ny;
    drawPointer();
  }

  function fire(target, type, x, y) {
    var init = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0, buttons: type.indexOf('down') >= 0 ? 1 : 0 };
    var ev;
    if (/^pointer/.test(type) && window.PointerEvent) { init.pointerId = 1; init.pointerType = 'mouse'; init.isPrimary = true; ev = new PointerEvent(type, init); }
    else ev = new MouseEvent(type.replace(/^pointer/, 'mouse'), init);
    target.dispatchEvent(ev);
  }

  function clickAt(x, y) {
    if (!ui.root) return;
    ui.root.style.display = 'none';
    var target = document.elementFromPoint(x, y);
    ui.root.style.display = '';
    if (!target) return;
    // Transparent click-jacking overlays that link to ad hosts are removed, then the click goes to what is underneath.
    var link = target.closest ? target.closest('a[href]') : null;
    if (link && isAdUrl(link.href)) {
      link.parentNode && link.parentNode.removeChild(link);
      noteBlocked('overlay', link.href);
      toast('Removed an ad overlay');
      return;
    }
    if (target.tagName === 'IFRAME' && isAdUrl(target.src)) {
      target.parentNode && target.parentNode.removeChild(target);
      noteBlocked('overlay', target.src);
      return;
    }
    fire(target, 'pointerdown', x, y); fire(target, 'mousedown', x, y);
    if (target.focus) try { target.focus({ preventScroll: true }); } catch (e) { target.focus(); }
    fire(target, 'pointerup', x, y); fire(target, 'mouseup', x, y);
    if (typeof target.click === 'function') target.click(); else fire(target, 'click', x, y);
  }

  function toggleMode() {
    if (!TOP) return;
    mode = mode === 'select' ? 'pointer' : 'select';
    saveMode(mode);
    if (ui.pointer) {
      pointer.visible = mode === 'pointer';
      ui.pointer.style.display = mode === 'pointer' ? 'block' : 'none';
      drawPointer();
    }
    if (mode === 'pointer') hover(null);
    toast(mode === 'pointer' ? 'Pointer mode: arrows move the cursor. Press Red for Selection mode.' : 'Selection mode: arrows highlight, OK opens. Press Red for Pointer mode.');
  }

  /* ---------- Key handling (runs in top window and inside player frames) ---------- */

  function handleKey(e) {
    var k = e.keyCode;
    lastActivity = Date.now();
    if (!TOP) wake();
    buildUI();

    // Address bar open: the input owns the keyboard.
    if (TOP && barOpen()) {
      if (k === KEY.BACK || k === KEY.BACK_ALT || k === KEY.ESC || k === KEY.UP || k === KEY.DOWN) {
        e.preventDefault(); e.stopImmediatePropagation();
        closeBar();
      }
      return;
    }

    // Global keys work from any frame (forwarded to the top window when inside an iframe).
    if (k === KEY.CH_UP) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (TOP) openBar(); else try { window.top.postMessage({ sevenCmd: 'bar' }, '*'); } catch (err) {}
      return;
    }
    if (k === KEY.CH_DOWN) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (TOP) location.href = HOME; else try { window.top.postMessage({ sevenCmd: 'home' }, '*'); } catch (err) {}
      return;
    }
    if (k === KEY.RED) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (TOP) toggleMode(); else try { window.top.postMessage({ sevenCmd: 'mode' }, '*'); } catch (err) {}
      return;
    }

    // Typing in a text field: arrows left/right move the caret, up/down leaves the field.
    if (editing()) {
      var a = document.activeElement;
      if (k === KEY.UP || k === KEY.DOWN) {
        if (a && a.tagName === 'INPUT') {
          e.preventDefault(); e.stopImmediatePropagation();
          lastFocus = a;
          try { a.blur(); } catch (err) {}
          moveFocus(k === KEY.UP ? 'up' : 'down');
        }
        return;
      }
      if (k === KEY.BACK || k === KEY.ESC) {
        e.preventDefault(); e.stopImmediatePropagation();
        try { a.blur(); } catch (err) {}
      }
      return;
    }

    // Video focused: left/right seek instead of moving the highlight.
    var ae = document.activeElement;
    if (ae && ae.tagName === 'VIDEO' && (k === KEY.LEFT || k === KEY.RIGHT)) {
      e.preventDefault(); e.stopImmediatePropagation();
      try { ae.currentTime = Math.max(0, ae.currentTime + (k === KEY.RIGHT ? 10 : -10)); } catch (err) {}
      return;
    }

    // Pointer mode (top window only; frames always use selection navigation).
    if (TOP && mode === 'pointer') {
      var pdx = 0, pdy = 0;
      if (k === KEY.LEFT) pdx = -1; else if (k === KEY.RIGHT) pdx = 1; else if (k === KEY.UP) pdy = -1; else if (k === KEY.DOWN) pdy = 1;
      if (pdx || pdy) { e.preventDefault(); e.stopImmediatePropagation(); pointer.visible = true; movePointer(pdx, pdy); return; }
      if (k === KEY.OK) {
        e.preventDefault(); e.stopImmediatePropagation();
        clickAt(pointer.x, pointer.y);
        return;
      }
    }

    // Selection mode: arrow keys move the highlight.
    var dir = null;
    if (k === KEY.LEFT) dir = 'left';
    else if (k === KEY.RIGHT) dir = 'right';
    else if (k === KEY.UP) dir = 'up';
    else if (k === KEY.DOWN) dir = 'down';
    if (dir) {
      e.preventDefault(); e.stopImmediatePropagation();
      // Inside a player frame the control bar may be hidden. Wake it, then wait a
      // moment for it to appear before looking for something to highlight.
      if (!TOP && !currentElement()) {
        wake();
        setTimeout(function () { moveFocus(dir); }, 220);
      } else {
        moveFocus(dir);
      }
      return;
    }

    if (k === KEY.OK) {
      e.preventDefault(); e.stopImmediatePropagation();
      activate();
      return;
    }

    if (k === KEY.PLAY_PAUSE || k === KEY.PLAY || k === KEY.PAUSE) {
      if (togglePlayback()) { e.preventDefault(); e.stopImmediatePropagation(); }
      return;
    }

    if (k === KEY.BACK || k === KEY.BACK_ALT || k === KEY.ESC) {
      e.preventDefault(); e.stopImmediatePropagation();
      // Inside a player frame: leave real fullscreen first, otherwise hand focus back to the page.
      if (!TOP) {
        try {
          if (document.fullscreenElement) { document.exitFullscreen(); return; }
          if (document.webkitFullscreenElement) { document.webkitExitFullscreen(); return; }
        } catch (err) {}
        try { window.top.postMessage({ sevenCmd: 'unfocus' }, '*'); } catch (err) {}
        return;
      }
      // Top window: leave fullscreen first, then go back a page.
      try {
        if (document.fullscreenElement) { document.exitFullscreen(); return; }
        if (document.webkitFullscreenElement) { document.webkitExitFullscreen(); return; }
      } catch (err) {}
      if (history.length > 1) history.back();
      else location.href = HOME;
      return;
    }
  }

  window.addEventListener('keydown', handleKey, true);

  function leaveFrame() {
    if (!TOP) return;
    var active = document.activeElement;
    if (isFrame(active)) {
      try { active.blur(); } catch (e) {}
      try { window.focus(); } catch (e) {}
    }
    if (topReturnEl && topReturnEl.isConnected && !isFrame(topReturnEl) && isVisible(topReturnEl)) {
      focusEl(topReturnEl);
    } else if (document.body) {
      try { document.body.focus({ preventScroll: true }); } catch (e) {}
    }
  }

  function syncFullscreenUi() {
    if (!TOP || !ui.root) return;
    var fs = document.fullscreenElement || document.webkitFullscreenElement;
    if (fs && !/^(VIDEO|IFRAME)$/i.test(fs.tagName) && fs !== ui.root) {
      if (ui.root.parentNode !== fs) fs.appendChild(ui.root);
    } else if (document.body && ui.root.parentNode !== document.body) {
      document.body.appendChild(ui.root);
    }
  }

  if (TOP) {
    window.addEventListener('message', function (e) {
      var d = e.data;
      if (!d || typeof d !== 'object') return;
      if (d.sevenMoviesBlocked) {
        blocked++;
        if (ui.count) ui.count.textContent = blocked;
        return;
      }
      if (d.sevenPong) {
        var frames = document.querySelectorAll('iframe, frame');
        for (var fi = 0; fi < frames.length; fi++) {
          try { if (frames[fi].contentWindow === e.source) frames[fi].__sevenOk = true; } catch (err) {}
        }
        return;
      }
      if (d.sevenCmd === 'bar') openBar();
      else if (d.sevenCmd === 'home') location.href = HOME;
      else if (d.sevenCmd === 'mode') toggleMode();
      else if (d.sevenCmd === 'unfocus') leaveFrame();
      else if (d.sevenCmd === 'back') { if (history.length > 1) history.back(); else location.href = HOME; }
    });
    document.addEventListener('fullscreenchange', syncFullscreenUi);
    document.addEventListener('webkitfullscreenchange', syncFullscreenUi);
  } else {
    window.addEventListener('message', function (e) {
      var d = e.data;
      if (!d || typeof d !== 'object') return;
      if (d.sevenPing) {
        try { window.top.postMessage({ sevenPong: 1 }, '*'); } catch (e) {}
        return;
      }
      if (d.sevenEnter) {
        lastActivity = Date.now();
        wake();
        setTimeout(wake, 150);
      }
    });
    // Keep a player's auto-hiding control bar open while the user is navigating this frame.
    setInterval(function () {
      try {
        if (Date.now() - lastActivity > 15000) return;
        if (!document.hasFocus || !document.hasFocus()) return;
        if (document.visibilityState === 'hidden') return;
        wake();
      } catch (e) {}
    }, 1200);
  }

  if (document.body) buildUI();
  else document.addEventListener('DOMContentLoaded', buildUI);

  window.sevenMoviesTv = {
    open: openBar, go: go, isAdUrl: isAdUrl, blocked: function () { return blocked; },
    mode: function () { return mode; }, setMode: function (m) { if (TOP && m !== mode) toggleMode(); }
  };
})();
