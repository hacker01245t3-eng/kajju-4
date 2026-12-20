(function () {
  if (window.__kajalBridge || !window.KajalBridge) { return; }
  window.__kajalBridge = true;
  var B = window.KajalBridge;

  // Clipboard: let "Copy link" buttons work inside the app
  try {
    var writeText = function (t) { try { B.copy(String(t)); } catch (e) {} return Promise.resolve(); };
    var write = function (items) {
      try {
        var it = items && items[0];
        if (it && it.types && it.types.indexOf('text/plain') >= 0) {
          return it.getType('text/plain').then(function (b) { return b.text(); }).then(function (t) { B.copy(t); });
        }
      } catch (e) {}
      return Promise.resolve();
    };
    var c = navigator.clipboard;
    if (c) {
      try { c.writeText = writeText; } catch (e) {}
      try { c.write = write; } catch (e) {}
    } else {
      Object.defineProperty(navigator, 'clipboard', {
        value: { writeText: writeText, write: write, readText: function () { return Promise.resolve(''); } },
        configurable: true
      });
    }
  } catch (e) {}

  // Share sheet
  try {
    Object.defineProperty(navigator, 'share', {
      value: function (d) {
        d = d || {};
        B.share(String(d.title || ''), String(d.text || ''), String(d.url || ''));
        return Promise.resolve();
      },
      configurable: true, writable: true
    });
    Object.defineProperty(navigator, 'canShare', {
      value: function () { return true; }, configurable: true, writable: true
    });
  } catch (e) {}

  // Downloads from blob: / data: links
  var EXT = {
    'application/pdf': '.pdf', 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp',
    'image/gif': '.gif', 'text/plain': '.txt', 'text/csv': '.csv', 'text/html': '.html',
    'application/json': '.json', 'application/zip': '.zip',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': '.pptx'
  };
  function saveUrl(url, name) {
    fetch(url).then(function (r) { return r.blob(); }).then(function (blob) {
      var mime = blob.type || 'application/octet-stream';
      var nm = name || ('download-' + Date.now() + (EXT[mime] || ''));
      var id = B.beginSave(nm, mime);
      var fr = new FileReader();
      fr.onloadend = function () {
        var s = String(fr.result || '');
        var i = s.indexOf(',');
        var data = i >= 0 ? s.substring(i + 1) : '';
        var size = 262144;
        for (var p = 0; p < data.length; p += size) { B.chunk(id, data.substring(p, p + size)); }
        B.finish(id);
      };
      fr.readAsDataURL(blob);
    }).catch(function (e) { try { B.fail(String(e)); } catch (x) {} });
  }
  window.__kajalSaveBlob = saveUrl;

  var origClick = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () {
    var h = this.href || '';
    if (h.indexOf('blob:') === 0 || (h.indexOf('data:') === 0 && this.hasAttribute('download'))) {
      saveUrl(h, this.getAttribute('download'));
      return;
    }
    return origClick.apply(this, arguments);
  };
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a') : null;
    if (!a) { return; }
    var h = a.href || '';
    if (h.indexOf('blob:') === 0 && (a.hasAttribute('download') || a.target === '_blank')) {
      e.preventDefault();
      e.stopPropagation();
      saveUrl(h, a.getAttribute('download'));
    }
  }, true);
  // Report scrolling and typing so the app can auto-hide its toolbars
  try {
    var lastTop = new WeakMap();
    var pending = 0, sched = false;
    var flush = function () {
      sched = false;
      if (pending !== 0) { try { B.scrollBy(pending); } catch (e) {} pending = 0; }
    };
    document.addEventListener('scroll', function (e) {
      var t = e.target;
      var el = (t === document || t === document.documentElement || t === document.body)
        ? (document.scrollingElement || document.documentElement) : t;
      if (!el || typeof el.scrollTop !== 'number') { return; }
      var top = el.scrollTop;
      var prev = lastTop.get(el);
      lastTop.set(el, top);
      if (prev === undefined) { return; }
      pending += (top - prev);
      if (!sched) { sched = true; setTimeout(flush, 80); }
    }, true);
    document.addEventListener('focusin', function (e) {
      var t = e.target;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) {
        try { B.typing(true); } catch (x) {}
      }
    }, true);
    document.addEventListener('focusout', function () { try { B.typing(false); } catch (x) {} }, true);
  } catch (e) {}
})();
