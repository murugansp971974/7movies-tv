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
      ' .sevenmovies-hot {' +
      ' outline: 4px solid #e50914 !important; outline-offset: 3px !important; box-shadow: 0 0 0 6px rgba(229,9,20,.35) !important; border-radius: 6px; }' +
      ' iframe.sevenmovies-hot, frame.sevenmovies-hot, iframe:focus {' +
      ' outline: 4px solid #e50914 !important; outline-offset: -4px !important; border-radius: 0; }';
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
    CH_UP: 427, CH_DOWN: 428, PLAY_PAUSE: 10252, PLAY: 415, PAUSE: 19, RED: 403, GREEN: 404,
    REW: 412, FF: 417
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

  /* ---------- Seeking helpers (work in the page and inside the player frame) ---------- */

  var SEEK_SELECTOR = '[role="slider"], #progressTrack, [class*="progress-track" i], [class*="progressTrack" i], [class*="progress-bar" i], [class*="progressBar" i], [class*="seek-bar" i], [class*="seekbar" i], [class*="scrubber" i], [class*="timeline" i]';
  var scrubState = null;

  function notify(text) {
    if (TOP) { if (ui.toast) toast(text); }
    else { try { window.top.postMessage({ sevenToast: text }, '*'); } catch (e) {} }
  }

  // Seek on-screen display. It lives in the top window so it stays visible in fullscreen
  // (7movies' player makes the page fullscreen, not the frame); frames ask for it by message.
  function sendOsd(info) {
    if (TOP) { showSeekOsd(info); return; }
    try { window.top.postMessage({ sevenOsd: info }, '*'); } catch (e) {}
  }

  function showSeekOsd(info) {
    if (!TOP) return;
    buildUI();
    if (!ui.seek) return;
    clearTimeout(ui.osdTimer);
    if (!info) { ui.seek.style.display = 'none'; return; }
    var ratio = Math.max(0, Math.min(1, info.ratio || 0));
    var base = Math.max(0, Math.min(1, info.base == null ? ratio : info.base));
    ui.seekTitle.textContent = info.title || 'Jump to';
    ui.seekTime.textContent = timeText(info.time || 0) + '  /  ' + timeText(info.duration || 0);
    ui.seekBase.style.width = (base * 100) + '%';
    ui.seekFill.style.width = (ratio * 100) + '%';
    ui.seekHint.textContent = info.hint || 'Left/Right: aim   OK: jump   Back: cancel';
    ui.seek.style.display = 'block';
    if (info.transient) {
      ui.osdTimer = setTimeout(function () { if (ui.seek) ui.seek.style.display = 'none'; }, info.transient);
    }
  }

  function broadcastToFrames(msg) {
    var frames = document.querySelectorAll('iframe, frame');
    for (var i = 0; i < frames.length; i++) {
      try { if (frames[i].contentWindow) frames[i].contentWindow.postMessage(msg, '*'); } catch (e) {}
    }
  }

  function findVideo() {
    var vids = document.querySelectorAll('video');
    var best = null, bestArea = 0;
    for (var i = 0; i < vids.length; i++) {
      var v = vids[i];
      var r = v.getBoundingClientRect();
      var area = r.width * r.height;
      if (area > bestArea && isVisible(v)) { best = v; bestArea = area; }
    }
    return best;
  }

  function seekInFrame(delta) {
    var v = findVideo();
    if (!v) return false;
    if (!isFinite(v.duration) || v.duration <= 0) { notify('Video not ready yet'); return true; }
    var t = Math.max(0, Math.min(v.duration - 0.5, (v.currentTime || 0) + delta));
    try { v.currentTime = t; } catch (e) {}
    sendOsd({
      title: (delta >= 0 ? 'Forward ' : 'Back ') + Math.abs(Math.round(delta)) + ' s',
      ratio: t / v.duration, base: t / v.duration, time: t, duration: v.duration,
      hint: 'On the timeline, Left/Right aims at any exact point', transient: 1600
    });
    return true;
  }

  function seekAnywhere(delta) {
    if (seekInFrame(delta)) return true;
    if (TOP) broadcastToFrames({ sevenSeek: delta });
    else { try { window.top.postMessage({ sevenCmd: 'seek', delta: delta }, '*'); } catch (e) {} }
    return false;
  }

  function timeText(sec) {
    sec = Math.max(0, Math.round(sec || 0));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    function p(n) { return (n < 10 ? '0' : '') + n; }
    return (h > 0 ? h + ':' + p(m) : m) + ':' + p(s);
  }

  function isNativeRange(el) {
    return !!el && el.tagName === 'INPUT' && String(el.type || '').toLowerCase() === 'range';
  }

  function isScrubTrack(el) {
    if (!el || el.nodeType !== 1 || isNativeRange(el) || isFrame(el)) return false;
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.tagName === 'BUTTON' || el.tagName === 'A') return false;
    var role = String(el.getAttribute('role') || '').toLowerCase();
    var idc = ((el.id || '') + ' ' + (typeof el.className === 'string' ? el.className : '')).toLowerCase();
    if (role !== 'slider' && !/progress-?track|progresstrack|progress-?bar|progressbar|seek-?bar|seekbar|scrubber|timeline/.test(idc)) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 120 || r.height < 2 || r.height > 160) return false;
    if (el.querySelector && el.querySelector('button, a[href], input, select, textarea')) return false;
    return true;
  }

  function adjustRange(el, dir) {
    var min = parseFloat(el.min); if (isNaN(min)) min = 0;
    var max = parseFloat(el.max); if (isNaN(max)) max = 100;
    var step = parseFloat(el.step); if (isNaN(step) || step <= 0) step = 1;
    var v = parseFloat(el.value); if (isNaN(v)) v = min;
    v = Math.max(min, Math.min(max, v + dir * step));
    el.value = String(v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
    notify(String(Math.round(v * 100) / 100));
  }

  function pointerLike(el, type, x, y, extra) {
    var init = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0 };
    if (extra) for (var key in extra) if (extra.hasOwnProperty(key)) init[key] = extra[key];
    var ev;
    try {
      ev = (window.PointerEvent && type.indexOf('pointer') === 0) ? new PointerEvent(type, init) : new MouseEvent(type, init);
    } catch (e) { ev = new MouseEvent(type, init); }
    el.dispatchEvent(ev);
  }

  function scrubPoint(el, ratio) {
    var r = el.getBoundingClientRect();
    return { x: r.left + Math.max(0.005, Math.min(0.995, ratio)) * r.width, y: r.top + r.height / 2 };
  }

  // The timeline (progress bar) currently showing in this document: the one being scrubbed,
  // the one highlighted, or the widest visible timeline on the page.
  function findScrubTrack(includeHidden) {
    if (scrubState && scrubState.el && scrubState.el.isConnected) return scrubState.el;
    if (virtualEl && isScrubTrack(virtualEl) && virtualEl.isConnected) return virtualEl;
    var nodes = document.querySelectorAll(SEEK_SELECTOR);
    var best = null, bestW = 0;
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      if (ui.root && ui.root.contains(n)) continue;
      if (!isScrubTrack(n)) continue;
      if (!includeHidden && !isVisible(n)) continue;
      var r = n.getBoundingClientRect();
      if (r.width > bestW) { best = n; bestW = r.width; }
    }
    return best;
  }

  // "Jump mode": our own big on-screen jump box is open. It does not depend on the player's
  // own tiny controls at all — the video element in this frame is seeked directly.
  // Left/Right = 2%, Rewind/Fast-Forward = 10 s, OK = jump there, Back = close the box.
  var jumpMode = false;

  // Move the pending seek position (step is a fraction of the whole movie, e.g. 0.02 = 2%)
  // and show the player's own preview plus our OSD with the target time.
  function adjustScrub(el, step) {
    var v = findVideo();
    if (!v || !isFinite(v.duration) || v.duration <= 0) { notify('Video not ready yet'); return; }
    if (el && (!scrubState || scrubState.el !== el)) scrubState = null;
    if (!scrubState) {
      var start = Math.max(0, Math.min(1, (v.currentTime || 0) / v.duration));
      scrubState = { el: el || null, ratio: start, base: start };
    }
    jumpMode = true;
    if (step) scrubState.ratio = Math.max(0, Math.min(1, scrubState.ratio + step));
    var track = el || scrubState.el;
    if (track && track.isConnected) {
      var pt = scrubPoint(track, scrubState.ratio);
      pointerLike(track, 'pointermove', pt.x, pt.y, { pointerId: 1, pointerType: 'mouse', isPrimary: true });
    }
    sendOsd({
      title: 'JUMP TO', ratio: scrubState.ratio, base: scrubState.base,
      time: scrubState.ratio * v.duration, duration: v.duration,
      hint: 'Left/Right: 2%    Rewind/Fast-Forward: 10 s    OK: jump    Back: close'
    });
  }

  function cancelScrub() {
    jumpMode = false;
    if (!scrubState) { sendOsd(null); return; }
    scrubState = null;
    sendOsd(null);
    wake();
  }

  function commitScrub(el) {
    var v = findVideo();
    if (!v || !isFinite(v.duration) || v.duration <= 0) { notify('Video not ready yet'); return; }
    if (!scrubState) { notify('Press Left/Right to pick a point, then OK to jump'); return; }
    var ratio = scrubState.ratio;
    var target = ratio * v.duration;
    var track = el || scrubState.el;
    if (track && track.isConnected) {
      var pt = scrubPoint(track, ratio);
      var savedCapture = track.setPointerCapture;
      try { track.setPointerCapture = function () {}; } catch (e) {}
      pointerLike(track, 'pointermove', pt.x, pt.y, { pointerId: 1, pointerType: 'mouse', isPrimary: true });
      pointerLike(track, 'pointerdown', pt.x, pt.y, { pointerId: 1, pointerType: 'mouse', isPrimary: true, buttons: 1 });
      pointerLike(track, 'pointerup', pt.x, pt.y, { pointerId: 1, pointerType: 'mouse', isPrimary: true });
      try {
        if (savedCapture) track.setPointerCapture = savedCapture; else delete track.setPointerCapture;
      } catch (e) {}
    }
    // The player's own handlers normally seek on pointerup; set the time directly as well.
    try { v.currentTime = target; } catch (e) {}
    scrubState = null;
    jumpMode = false;
    sendOsd({
      title: 'JUMPED TO', ratio: ratio, base: ratio, time: target, duration: v.duration,
      hint: 'Green button: jump again    Down: player buttons', transient: 1800
    });
    wake();
  }

  // Open the jump box at the current playback position (press OK on the player area, or Green).
  function openJumpMode(quiet) {
    var v = findVideo();
    if (!v || !isFinite(v.duration) || v.duration <= 0) {
      if (!quiet) notify('Video not ready yet - press OK on the player area again in a second');
      return false;
    }
    if (!jumpMode || !scrubState) {
      var track = findScrubTrack(true);
      var start = Math.max(0, Math.min(1, (v.currentTime || 0) / v.duration));
      scrubState = { el: track || null, ratio: start, base: start };
      jumpMode = true;
      adjustScrub(scrubState.el, 0);
    }
    var vis = findScrubTrack(false);
    if (vis) focusEl(vis);
    return true;
  }

  // Left/Right while the highlight is on a slider or timeline: aim along it instead of moving away.
  function handleHorizontal(dir) {
    var sign = dir === 'right' ? 1 : -1;
    var track = null;
    if (scrubState && scrubState.el && scrubState.el.isConnected) track = scrubState.el;
    else if (virtualEl && isScrubTrack(virtualEl) && virtualEl.isConnected) track = virtualEl;
    if (track) {
      wake();
      adjustScrub(track, sign * 0.02);
      return true;
    }
    var cur = currentElement();
    if (cur && isNativeRange(cur.el)) { adjustRange(cur.el, sign); return true; }
    if (cur && cur.el.tagName === 'VIDEO') { seekInFrame(sign * 10); return true; }
    // Inside the player with nothing highlighted yet: Left/Right seek ±10 s straight away.
    if (!TOP && !cur) { wake(); seekInFrame(sign * 10); return true; }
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
    // 3px is deliberate: the player's timeline track is a thin 3px bar.
    if (r.width < 4 || r.height < 3) return false;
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
    // Player timelines / sliders that are plain <div>s are selectable too. On the site's own
    // pages only when a video is playing right there, so page decorations are never picked up.
    var tracks = document.querySelectorAll(SEEK_SELECTOR);
    if (tracks.length && (!TOP || findVideo())) {
      for (var t = 0; t < tracks.length; t++) {
        var tr = tracks[t];
        if (ui.root && ui.root.contains(tr)) continue;
        if (!isScrubTrack(tr) || !isVisible(tr)) continue;
        var dup = false;
        for (var d = 0; d < out.length; d++) { if (out[d].el === tr) { dup = true; break; } }
        if (!dup) out.push({ el: tr, r: tr.getBoundingClientRect() });
      }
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
    if (isFrame(el) || isScrubTrack(el)) {
      // Frames and timelines are highlighted "virtually" (red ring drawn on them) because
      // moving real keyboard focus into a frame would trap the arrow keys there.
      if (virtualEl === el) return;
      if (virtualEl && virtualEl !== el) virtualEl.classList.remove('sevenmovies-hot');
      if (lastFocus && lastFocus !== el && !isFrame(lastFocus) && !isScrubTrack(lastFocus) && lastFocus.isConnected) topReturnEl = lastFocus;
      virtualEl = el;
      lastFocus = el;
      el.classList.add('sevenmovies-hot');
      hover(null);
      var fr = el.getBoundingClientRect();
      if (isFrame(el)) {
        try { el.scrollIntoView({ block: 'center', inline: 'center' }); } catch (e) {}
        try { if (el.contentWindow) el.contentWindow.postMessage({ sevenPing: 1 }, '*'); } catch (e) {}
      } else if (fr.top < 0 || fr.bottom > window.innerHeight || fr.left < 0 || fr.right > window.innerWidth) {
        try { el.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) {}
      }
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
      toast('Jump box: Left/Right aims, OK jumps. Down = player buttons, Back closes the box');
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
    if (isScrubTrack(el)) {
      wake();
      if (scrubState && scrubState.el === el) commitScrub(el);
      else adjustScrub(el, 0);
      return;
    }
    if (isNativeRange(el)) return;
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
    ui.toast = el('div', 'position:absolute;left:50%;bottom:48px;transform:translateX(-50%);padding:12px 22px;border-radius:999px;background:rgba(20,20,24,.9);color:#fff;font-size:20px;opacity:0;transition:opacity .3s;white-space:nowrap;max-width:80vw;overflow:hidden;text-overflow:ellipsis;', root);
    // Seek OSD: shows the exact target time and where it sits on the movie while aiming on the timeline.
    ui.seek = el('div', 'position:absolute;left:50%;top:40px;transform:translateX(-50%);width:720px;max-width:78vw;box-sizing:border-box;padding:16px 24px 14px;border-radius:18px;background:rgba(20,20,24,.94);color:#fff;box-shadow:0 10px 40px rgba(0,0,0,.65);display:none;font:600 24px/1.25 system-ui,sans-serif;', root);
    var seekRow = el('div', 'display:flex;justify-content:space-between;align-items:baseline;', ui.seek);
    ui.seekTitle = el('span', '', seekRow);
    ui.seekTitle.textContent = 'Jump to';
    ui.seekTime = el('span', 'color:#ffb4b4;white-space:nowrap;margin-left:16px;', seekRow);
    var seekRail = el('div', 'position:relative;height:10px;border-radius:999px;background:rgba(255,255,255,.22);margin:12px 0 10px;overflow:hidden;', ui.seek);
    ui.seekBase = el('div', 'position:absolute;left:0;top:0;bottom:0;width:0;background:rgba(255,255,255,.32);', seekRail);
    ui.seekFill = el('div', 'position:absolute;left:0;top:0;bottom:0;width:0;background:#e50914;', seekRail);
    ui.seekHint = el('div', 'font-weight:400;font-size:17px;color:#c9c9cf;', ui.seek);
    ui.seekHint.textContent = 'Left/Right: aim   OK: jump   Back: cancel';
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
    // Green button: open the jump box on the player (works from the page or inside the player).
    if (k === KEY.GREEN) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (TOP) {
        var jf = virtualEl && isFrame(virtualEl) ? virtualEl : null;
        if (!jf) {
          var allFrames = document.querySelectorAll('iframe, frame');
          for (var gi = 0; gi < allFrames.length; gi++) {
            if (allFrames[gi].__sevenOk === true) { jf = allFrames[gi]; break; }
          }
          if (!jf && allFrames.length === 1) jf = allFrames[0];
        }
        if (jf) { if (virtualEl !== jf) focusEl(jf); doEnterFrame(jf); }
        else if (ui.toast) toast('Open a video first, then press Green to jump to a time');
      } else {
        wake();
        openJumpMode();
      }
      return;
    }
    // Remote's Rewind / Fast-Forward buttons: jump 10 seconds, from any page or frame.
    // While the jump box is open they fine-tune the target by 10 seconds instead.
    if (k === KEY.REW || k === KEY.FF) {
      e.preventDefault(); e.stopImmediatePropagation();
      if (jumpMode) {
        var jv = findVideo();
        if (jv && isFinite(jv.duration) && jv.duration > 0) {
          adjustScrub(scrubState ? scrubState.el : null, (k === KEY.FF ? 10 : -10) / jv.duration);
        }
        return;
      }
      if (!TOP) wake();
      seekAnywhere(k === KEY.FF ? 10 : -10);
      return;
    }

    // Jump box is open: Left/Right aim, OK jumps, Up/Down closes it and picks the player
    // buttons, Back closes it. This works even if the player's own controls are hidden.
    if (jumpMode) {
      var jt = scrubState ? scrubState.el : null;
      if (k === KEY.LEFT || k === KEY.RIGHT) {
        e.preventDefault(); e.stopImmediatePropagation();
        wake();
        adjustScrub(jt, k === KEY.RIGHT ? 0.02 : -0.02);
        return;
      }
      if (k === KEY.OK) {
        e.preventDefault(); e.stopImmediatePropagation();
        wake();
        commitScrub(jt);
        return;
      }
      if (k === KEY.BACK || k === KEY.BACK_ALT || k === KEY.ESC) {
        e.preventDefault(); e.stopImmediatePropagation();
        cancelScrub();
        return;
      }
      if (k === KEY.UP || k === KEY.DOWN) {
        e.preventDefault(); e.stopImmediatePropagation();
        var jdir = k === KEY.UP ? 'up' : 'down';
        jumpMode = false;
        scrubState = null;
        sendOsd(null);
        wake();
        setTimeout(function () { moveFocus(jdir); }, 260);
        return;
      }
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
      // Highlight on a timeline: aim along it instead of moving to a neighbour.
      if ((dir === 'left' || dir === 'right') && handleHorizontal(dir)) return;
      // Leaving the timeline vertically cancels a pending jump.
      if (scrubState) cancelScrub();
      // Inside a player frame the control bar may be hidden. Wake it, then wait a
      // moment for it to appear before looking for something to highlight.
      if (!TOP && !currentElement()) {
        wake();
        setTimeout(function () { moveFocus(dir); }, 240);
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
      // A pending jump is cancelled first; a second Back leaves the player.
      if (scrubState) {
        cancelScrub();
        notify('Seek cancelled');
        return;
      }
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
    showSeekOsd(null);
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
      if (d.sevenToast) { if (ui.toast) toast(String(d.sevenToast)); return; }
      if (d.sevenOsd !== undefined) { showSeekOsd(d.sevenOsd); return; }
      if (d.sevenCmd === 'bar') openBar();
      else if (d.sevenCmd === 'home') location.href = HOME;
      else if (d.sevenCmd === 'mode') toggleMode();
      else if (d.sevenCmd === 'seek' && typeof d.delta === 'number') { seekAnywhere(d.delta); }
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
      if (d.sevenSeek && typeof d.sevenSeek === 'number') {
        wake();
        seekInFrame(d.sevenSeek);
        return;
      }
      if (d.sevenOpenJump) {
        lastActivity = Date.now();
        wake();
        openJumpMode();
        return;
      }
      if (d.sevenEnter) {
        lastActivity = Date.now();
        // Forget any highlight left over from a previous visit so the jump box opens fresh.
        if (virtualEl && !isScrubTrack(virtualEl)) {
          try { virtualEl.classList.remove('sevenmovies-hot'); } catch (e) {}
          virtualEl = null;
        }
        wake();
        setTimeout(wake, 120);
        // Open our own big Jump box straight away so Left/Right can aim at any point.
        // The player may still be loading, so retry briefly; if the user has already
        // moved the highlight to a button, leave them to the normal button navigation.
        var tries = 0;
        (function tryOpenJump() {
          tries++;
          if (jumpMode) return;
          if (tries > 1 && virtualEl && !isScrubTrack(virtualEl)) return;
          if (openJumpMode(true)) return;
          if (tries < 20) setTimeout(tryOpenJump, 300);
        })();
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
