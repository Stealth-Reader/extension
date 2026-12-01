(() => {
  'use strict';
  if (window.top !== window || window.__srContent) return;
  window.__srContent = true;

  const { KEY, load, save, siteKey, normHost, isSameSite, domainList } = self.SR_SHARED;
  const SR = window.__SR;
  const HOST = normHost(location.hostname);
  const ATTR = 'data-sr-host';
  const html = document.documentElement;

  let S = null;
  const st = {
    disguise: false,   // site bật ngụy trang
    active: false,     // đang hiển thị truyện trong giao diện ngụy trang
    panic: false,      // boss mode: chỉ hiện nội dung giả
    adblock: false,
    data: null,
    host: null,
    root: null,
    titleOn: false,
    origTitle: null,
    icon: null,
    removedIcons: [],
    tries: 0,
    resetScroll: false
  };

  const whenReady = (fn) => {
    if (document.readyState !== 'loading') fn();
    else document.addEventListener('DOMContentLoaded', fn, { once: true });
  };
  // url/via: link quảng cáo vừa bị chặn → background ghi nhận tên miền để chặn chính xác về sau.
  const report = (url, via) => chrome.runtime.sendMessage({ type: 'blocked', url: url ? String(url).slice(0, 500) : '', via }).catch(() => {});
  const theme = () => SR.themes[S.theme] || SR.themes.code;

  /* ------------------------------------------------------------ page CSS */

  const pageCss = document.createElement('style');
  pageCss.textContent = `
    html.sr-pending > body { visibility: hidden !important; }
    html.sr-on, html.sr-on > body { overflow: hidden !important; }
    html.sr-on > :not(head):not([${ATTR}]) { display: none !important; }
    [${ATTR}] { all: initial !important; position: fixed !important; inset: 0 !important;
      z-index: 2147483647 !important; display: block !important; }
  `;
  const ensurePageCss = () => { if (!pageCss.isConnected) html.appendChild(pageCss); };

  const adCss = document.createElement('style');
  adCss.textContent = `
    ins.adsbygoogle, .adsbygoogle, [id^="google_ads"], div[id^="div-gpt-ad"], [data-ad-slot], [data-ad-client],
    iframe[src*="doubleclick.net"], iframe[src*="googlesyndication"], iframe[src*="exoclick"], iframe[src*="adsterra"],
    .advertisement, .ad-container, .ads-container, .banner-ads, .ads-banner, .popup-ads, #popup-ads, .float-ads,
    .ads-float, .catfish, #catfish, [id*="catfish"], [class*="catfish"], .balloon-ads, [class^="ads-"], [class^="ads_"],
    [id^="ads_"], [id^="ads-"], [id^="adsense"], [class*="ads-sticky"], [class*="sticky-ads"]
    { display: none !important; visibility: hidden !important; pointer-events: none !important; }
  `;

  /* -------------------------------------------------------- settings flow */

  load().then((s) => { S = s; refresh(); });
  chrome.storage.onChanged.addListener((ch, area) => {
    if (area === 'sync' && ch[KEY]) load().then((s) => { S = s; refresh(); });
  });

  function refresh() {
    const k = siteKey(S, HOST);
    const cfg = (k && S.sites[k]) || {};
    setAdblock(!!cfg.adblock);
    // Tên miền người dùng cho phép mở popup → inject.js (MAIN world) đọc qua thuộc tính này.
    if (cfg.adblock) html.setAttribute('data-sr-allow', domainList(S.allowPopupDomains).join(','));
    else html.removeAttribute('data-sr-allow');
    const want = !!cfg.disguise;
    if (want && !st.disguise) startDisguise();
    else if (!want && st.disguise) stopDisguise();
    else {
      if (st.titleOn) setTitle();
      render();
    }
  }

  /* ------------------------------------------------------------ disguise */

  function startDisguise() {
    st.disguise = true;
    st.tries = 0;
    ensurePageCss();
    html.classList.add('sr-pending');
    titleOn();
    whenReady(tryActivate);
    setTimeout(() => { if (!st.active) html.classList.remove('sr-pending'); }, 4000);
  }

  function stopDisguise() {
    st.disguise = false;
    st.active = false;
    html.classList.remove('sr-pending');
    if (!st.panic) titleOff();
    render();
  }

  function tryActivate() {
    if (!st.disguise || st.active) return;
    const data = SR.extract(document, location.href);
    if (data) {
      st.data = data;
      st.active = true;
      st.resetScroll = true;
      render();
    } else if (++st.tries < 4) {
      setTimeout(tryActivate, st.tries === 1 ? 800 : 1500);
    } else {
      // Không phải trang chương (trang chủ, mục lục...) → hiện trang gốc, vẫn giữ tiêu đề/icon giả & boss key.
      html.classList.remove('sr-pending');
    }
  }

  function ensureHost() {
    if (st.host && st.host.isConnected) return;
    if (!st.host) {
      st.host = document.createElement('div');
      st.host.setAttribute(ATTR, '');
      st.root = st.host.attachShadow({ mode: 'open' });
      // Ảnh truyện tranh: lỗi → thử URL dự phòng; tải xong → bỏ chiều cao giữ chỗ.
      st.root.addEventListener('error', (e) => {
        const im = e.target;
        if (im.tagName !== 'IMG') return;
        const [nextSrc, ...rest] = (im.dataset.alt || '').split('|').filter(Boolean);
        if (nextSrc) {
          im.dataset.alt = rest.join('|');
          im.src = nextSrc;
        } else {
          im.classList.add('bad');
        }
      }, true);
      st.root.addEventListener('load', (e) => {
        if (e.target.tagName === 'IMG') e.target.classList.add('ok');
      }, true);
    }
    html.appendChild(st.host);
  }

  function render() {
    if (!S) return;
    const showing = st.active || st.panic;
    if (!showing) {
      html.classList.remove('sr-on');
      if (st.host) st.host.remove();
      return;
    }
    ensurePageCss();
    ensureHost();
    html.classList.add('sr-on');
    html.classList.remove('sr-pending');

    const oldScroll = st.root.querySelector('.scroll');
    const keep = oldScroll && !st.resetScroll && !st.lastPanic === !st.panic ? oldScroll.scrollTop : 0;
    const t = theme();
    const vm = {
      title: st.data?.title || '',
      paras: st.data?.paragraphs || [],
      images: st.data?.images || [],
      prev: st.data?.prev,
      next: st.data?.next,
      panic: st.panic || !st.active
    };
    if (vm.panic) vm.images = [];
    let mask = ['gray', 'blur'].includes(S.comicMask) ? 'm-' + S.comicMask : '';
    if (mask && S.comicCover) mask += ' covered';
    st.root.innerHTML =
      `<style>${SR.BASE_CSS}${t.css}</style>` +
      `<div class="app ${mask}" style="--fs:${+S.fontSize}px;--lh:${+S.lineHeight};--cw:${+S.comicWidth || 70}">${t.render(vm)}</div>`;
    const sc = st.root.querySelector('.scroll');
    if (sc) {
      sc.scrollTop = keep;
      sc.focus({ preventScroll: true });
    }
    st.resetScroll = false;
    st.lastPanic = st.panic;
  }

  function togglePanic() {
    if (!S) return;
    st.panic = !st.panic;
    if (st.panic) {
      titleOn();
      document.querySelectorAll('video, audio').forEach((m) => { try { m.pause(); } catch {} });
    } else if (!st.disguise) {
      titleOff();
    }
    render();
  }

  async function toggleSite() {
    const s = await load();
    const k = siteKey(s, HOST) || HOST;
    const cfg = { ...(s.sites[k] || {}) };
    cfg.disguise = !cfg.disguise;
    if (!cfg.disguise && !cfg.adblock) delete s.sites[k];
    else s.sites[k] = cfg;
    await save(s);
  }

  async function changeFont(delta) {
    const s = await load();
    s.fontSize = Math.min(32, Math.max(10, (+s.fontSize || 15) + delta));
    await save(s);
  }

  /* ---------------------------------------------------- chapter loading */

  async function go(url, push = true) {
    if (!url) return;
    const app = st.root?.querySelector('.app');
    app?.classList.add('loading');
    try {
      const res = await fetch(url, { credentials: 'include' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const buf = await res.arrayBuffer();
      let charset = ((res.headers.get('content-type') || '').match(/charset=([\w-]+)/i) || [])[1] || 'utf-8';
      let text = new TextDecoder(charset).decode(buf);
      const meta = text.slice(0, 4096).match(/<meta[^>]+charset=["']?([\w-]+)/i);
      if (meta && meta[1].toLowerCase() !== charset.toLowerCase()) {
        try { text = new TextDecoder(meta[1]).decode(buf); } catch {}
      }
      const d = new DOMParser().parseFromString(text, 'text/html');
      const data = SR.extract(d, res.url);
      if (!data) throw new Error('no content');
      st.data = data;
      st.origTitle = data.docTitle || st.origTitle;
      if (push) history.pushState({ sr: true }, '', res.url);
      st.resetScroll = true;
      render();
    } catch {
      // Không tải ngầm được (khác domain, nội dung render bằng JS...) → chuyển trang bình thường.
      location.assign(url);
    }
  }

  addEventListener('popstate', () => {
    if (st.active) go(location.href, false);
  });

  /* ------------------------------------------------------ title & icon */

  const fakeTitle = () => (S.customTitle || '').trim() || theme().title;

  function setTitle() {
    const fake = fakeTitle();
    const cur = document.title;
    if (cur !== fake) {
      // Tiêu đề do trang đặt (không phải tiêu đề giả cũ) → ghi nhớ để khôi phục.
      if (cur && cur !== st.lastFake) st.origTitle = cur;
      document.title = fake;
    }
    st.lastFake = fake;
    setIcon();
  }

  function setIcon() {
    document.querySelectorAll('link[rel~="icon"], link[rel="apple-touch-icon"]').forEach((l) => {
      if (l === st.icon) return;
      st.removedIcons.push(l);
      l.remove();
    });
    if (!st.icon) {
      st.icon = document.createElement('link');
      st.icon.rel = 'icon';
      st.icon.type = 'image/svg+xml';
    }
    if (st.icon.href !== theme().icon) st.icon.href = theme().icon;
    if (!st.icon.isConnected) (document.head || html).appendChild(st.icon);
  }

  let titleTimer = null;
  function titleOn() {
    if (st.titleOn) { setTitle(); return; }
    st.titleOn = true;
    setTitle();
    whenReady(() => { if (st.titleOn) setTitle(); });
    titleTimer = setInterval(() => { if (st.titleOn && S) setTitle(); }, 500);
  }

  function titleOff() {
    if (!st.titleOn) return;
    st.titleOn = false;
    clearInterval(titleTimer);
    if (st.origTitle) document.title = st.origTitle;
    st.lastFake = null;
    st.icon?.remove();
    const head = document.head || html;
    st.removedIcons.forEach((l) => head.appendChild(l));
    st.removedIcons = [];
  }

  /* ------------------------------------------------------------- events */

  const isOurs = (e) => !!st.host && st.host.isConnected && e.composedPath().includes(st.host);

  // Đăng ký ở capture phase trên window từ document_start → chạy trước mọi listener của trang.
  // Sự kiện trong giao diện ngụy trang bị chặn không cho script trang/quảng cáo nhìn thấy.
  const MOUSE = ['click', 'auxclick', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup',
    'touchstart', 'touchend', 'contextmenu', 'selectstart', 'copy'];
  for (const type of MOUSE) {
    addEventListener(type, (e) => {
      if (isOurs(e)) {
        e.stopImmediatePropagation();
        if (type === 'click') {
          const el = e.composedPath().find((n) => n.dataset && n.dataset.act);
          if (el) { e.preventDefault(); act(el.dataset.act, el); }
        }
        return;
      }
      if (type === 'click' && st.adblock && e.isTrusted) clickGuard(e);
    }, true);
  }

  function act(name, el) {
    if (name === 'prev') go(st.data?.prev);
    else if (name === 'next') go(st.data?.next);
    else if (name === 'cell') {
      st.root.querySelectorAll('td.sel').forEach((c) => c.classList.remove('sel'));
      el.classList.add('sel');
      const fv = st.root.querySelector('.fval');
      if (fv) fv.textContent = el.textContent;
      const ref = st.root.querySelector('.ref');
      if (ref) ref.textContent = 'ABCDEF'[el.cellIndex - 1] + el.parentElement.rowIndex;
    }
  }

  addEventListener('keydown', (e) => {
    if (!S || !(st.disguise || st.panic)) return;
    const ours = isOurs(e);
    const t = e.target;
    if (!ours && t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    const plain = !e.ctrlKey && !e.metaKey && !e.altKey;

    if (plain && (e.key === 'Escape' || e.code === 'Backquote')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      togglePanic();
      return;
    }
    if (!st.active && !st.panic) return; // đang hiện trang gốc
    e.stopImmediatePropagation();        // không cho trang (vd. phím ← → chuyển chương) xử lý
    if (!plain) return;

    const sc = st.root?.querySelector('.scroll');
    const pageH = sc ? sc.clientHeight * 0.9 : 0;
    const scroll = (top) => { e.preventDefault(); sc?.scrollBy({ top }); };
    switch (e.key) {
      case 'ArrowRight': if (!st.panic) { e.preventDefault(); go(st.data?.next); } break;
      case 'ArrowLeft': if (!st.panic) { e.preventDefault(); go(st.data?.prev); } break;
      case 'ArrowDown': scroll(60); break;
      case 'ArrowUp': scroll(-60); break;
      case 'PageDown': scroll(pageH); break;
      case 'PageUp': scroll(-pageH); break;
      case ' ': scroll(e.shiftKey ? -pageH : pageH); break;
      case 'Home': e.preventDefault(); sc && (sc.scrollTop = 0); break;
      case 'End': e.preventDefault(); sc && (sc.scrollTop = sc.scrollHeight); break;
      case '+': case '=': e.preventDefault(); changeFont(1); break;
      case '-': case '_': e.preventDefault(); changeFont(-1); break;
    }
  }, true);

  // Làm mờ khi chuột rời cửa sổ / cửa sổ mất focus.
  const setBlur = (on) => st.root?.querySelector('.app')?.classList.toggle('blur', on);
  addEventListener('mouseout', (e) => { if (!e.relatedTarget && S?.blurOnLeave) setBlur(true); });
  addEventListener('blur', () => { if (S?.blurOnLeave) setBlur(true); });
  addEventListener('mouseover', () => setBlur(false));
  addEventListener('focus', () => setBlur(false));

  chrome.runtime.onMessage.addListener((m) => {
    if (m.type === 'boss-key') togglePanic();
    else if (m.type === 'toggle-disguise') toggleSite();
  });

  // Báo cáo từ inject.js (MAIN world) mỗi khi chặn được popup.
  addEventListener('message', (e) => {
    if (e.source === window && e.data && e.data.__stealthReader === 'blocked') report(e.data.url, e.data.what);
  });

  /* -------------------------------------------------------------- adblock */

  let sweepObs = null;
  let sweepTimer = null;

  function setAdblock(on) {
    if (on === st.adblock) return;
    st.adblock = on;
    if (on) {
      html.appendChild(adCss);
      whenReady(() => {
        if (!st.adblock) return;
        sweep();
        sweepObs = new MutationObserver(() => {
          if (!sweepTimer) sweepTimer = setTimeout(() => { sweepTimer = null; sweep(); }, 400);
        });
        sweepObs.observe(html, { childList: true, subtree: true });
      });
      addEventListener('load', sweep);
    } else {
      adCss.remove();
      sweepObs?.disconnect();
      sweepObs = null;
      removeEventListener('load', sweep);
    }
  }

  const foreign = (url) => url && !isSameSite(url, HOST);

  // Phần tử fixed/sticky ngoài cùng chứa el.
  function overlayAncestor(el) {
    let found = null;
    for (let n = el; n && n !== document.body && n !== html; n = n.parentElement) {
      const p = getComputedStyle(n).position;
      if (p === 'fixed' || p === 'sticky') found = n;
    }
    return found;
  }

  function isAdBox(box, viewArea) {
    if (box === st.host) return false;
    const r = box.getBoundingClientRect();
    const area = r.width * r.height;
    const textLen = (box.innerText || '').trim().length;
    const transparent = parseFloat(getComputedStyle(box).opacity) < 0.1;
    const media = box.matches('iframe, img, video') || !!box.querySelector('iframe, img, video, ins');
    const ext = [...box.querySelectorAll('a[href]')].some((a) => foreign(a.href)) ||
      [...box.querySelectorAll('iframe[src]')].some((f) => foreign(f.src)) ||
      (box.tagName === 'A' && foreign(box.href));
    if (area > viewArea * 0.4) return transparent || (textLen < 150 && (media || ext));
    return area < viewArea * 0.4 && media && ext && textLen < 80; // banner trôi nổi
  }

  function sweep() {
    if (!st.adblock || !document.body || html.classList.contains('sr-on')) return;
    const W = innerWidth;
    const H = innerHeight;
    const points = [[W / 2, H / 2], [W * 0.25, H * 0.3], [W * 0.75, H * 0.7], [W / 2, H - 12], [W / 2, 12], [12, H / 2], [W - 12, H / 2]];
    const seen = new Set();
    let removedBig = false;
    for (const [x, y] of points) {
      const el = document.elementFromPoint(x, y);
      const box = el && overlayAncestor(el);
      if (!box || seen.has(box)) continue;
      seen.add(box);
      if (isAdBox(box, W * H)) {
        const r = box.getBoundingClientRect();
        if (r.width * r.height > W * H * 0.4) removedBig = true;
        box.remove();
        report();
      }
    }
    if (removedBig) {
      for (const el of [html, document.body]) {
        if (getComputedStyle(el).overflow === 'hidden') el.style.setProperty('overflow', 'auto', 'important');
      }
    }
  }

  // Click thật vào lớp link trong suốt/phủ toàn màn hình dẫn ra site khác.
  function clickGuard(e) {
    const a = e.composedPath().find((n) => n.tagName === 'A' && n.href);
    if (!a || !foreign(a.href)) return;
    const r = a.getBoundingClientRect();
    const big = r.width * r.height > innerWidth * innerHeight * 0.4;
    const invisible = parseFloat(getComputedStyle(a).opacity) < 0.1;
    const box = overlayAncestor(a);
    const boxBig = box && box.getBoundingClientRect().width * box.getBoundingClientRect().height > innerWidth * innerHeight * 0.4;
    if (big || invisible || boxBig) {
      e.preventDefault();
      e.stopImmediatePropagation();
      (boxBig ? box : a).remove();
      report(a.href, 'overlay');
    }
  }
})();
