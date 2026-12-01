// Trích nội dung chương truyện từ một Document (trang hiện tại hoặc trang tải bằng fetch).
(() => {
  'use strict';
  const SR = (window.__SR = window.__SR || {});

  const CONTENT_SEL = [
    '#chapter-c', '#chapter-content', '.chapter-c', '.chapter-content', '#content-chapter',
    '.content-chapter', '#chr-content', '.chr-c', '.reading-content', '.box-chap', '#vungdoc',
    '.chapter__content', '#chapterContent', '#ChapterContent', '.chapter-body', '.chapter_content',
    '#bookContent', '.read-content', '.reading-detail', 'article .entry-content', '.entry-content'
  ];
  const TITLE_SEL = [
    '.chapter-title', '.chapter-name', '.chapter_title', '.chr-title', '.chapter-text',
    '#chapter-title', '.reading-title', '.title-chapter', '.chapter h2', 'h2.chapter', 'h1', 'h2'
  ];
  const NEXT_SEL = [
    '#next_chap', '#next-chap', '#nextchap', 'a.next_chap', 'a.next-chap', 'a[rel="next"]',
    '#btnNextChapter', '.next-chapter a', 'a.next-chapter', 'a.btn-next', 'a.next', 'a#next'
  ];
  const PREV_SEL = [
    '#prev_chap', '#prev-chap', '#prevchap', 'a.prev_chap', 'a.prev-chap', 'a[rel="prev"]',
    '#btnPreChapter', '#btnPrevChapter', '.prev-chapter a', 'a.prev-chapter', 'a.btn-prev', 'a.prev', 'a#prev'
  ];
  const NEXT_RE = /chương\s*(sau|tiếp)|chap\s*(sau|tiếp)|tiếp\s*theo|^\s*(sau|tiếp)\s*[»›>]*\s*$|\bnext\b|^\s*[»›→]\s*$/i;
  const PREV_RE = /chương\s*trước|chap\s*trước|^\s*[«‹<]*\s*trước\s*$|\bprev(ious)?\b|^\s*[«‹←]\s*$/i;

  const BLOCK = new Set(['P', 'DIV', 'SECTION', 'ARTICLE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'LI',
    'BLOCKQUOTE', 'PRE', 'TR', 'UL', 'OL', 'TABLE', 'HEADER', 'FOOTER', 'CENTER']);
  const INLINE_TEXT = new Set(['P', 'SPAN', 'FONT', 'I', 'EM', 'B', 'STRONG', 'U', 'SMALL']);
  const DROP = [
    'script', 'style', 'noscript', 'iframe', 'ins', 'button', 'select', 'input', 'textarea', 'form',
    'svg', 'canvas', 'video', 'audio', 'object', 'embed', '[hidden]', '[aria-hidden="true"]',
    '[style*="display:none"]', '[style*="display: none"]', '.ads', '.ad', '[class*="ads-"]',
    '[class*="-ads"]', '[id^="ads"]', '[id*="-ads"]', '.adsbygoogle'
  ].join(',');
  const JUNK_RE = /^(quảng cáo|advertisement|ads)$/i;

  function ownTextLen(el) {
    let n = 0;
    for (const ch of el.childNodes) {
      if (ch.nodeType === 3) n += ch.nodeValue.trim().length;
      else if (ch.nodeType === 1 && INLINE_TEXT.has(ch.tagName)) n += (ch.textContent || '').trim().length;
    }
    return n;
  }

  function findContent(doc) {
    for (const sel of CONTENT_SEL) {
      const el = doc.querySelector(sel);
      if (el && (el.textContent || '').trim().length > 300) return el;
    }
    let best = null;
    let bestScore = 0;
    if (!doc.body) return null;
    doc.body.querySelectorAll('div,article,section,td,main').forEach((el) => {
      const s = ownTextLen(el);
      if (s > bestScore) { best = el; bestScore = s; }
    });
    return bestScore > 400 ? best : null;
  }

  function collect(node, out) {
    for (const ch of node.childNodes) {
      if (ch.nodeType === 3) out.push(ch.nodeValue);
      else if (ch.nodeType === 1) {
        if (ch.tagName === 'BR') { out.push('\n'); continue; }
        const block = BLOCK.has(ch.tagName);
        if (block) out.push('\n');
        collect(ch, out);
        if (block) out.push('\n');
      }
    }
  }

  function paragraphsOf(el) {
    const clone = el.cloneNode(true);
    clone.querySelectorAll(DROP).forEach((n) => n.remove());
    const out = [];
    collect(clone, out);
    return out.join('')
      .replace(/ /g, ' ')
      .split(/\n+/)
      .map((s) => s.replace(/[ \t\r\f\v]+/g, ' ').trim())
      .filter((s) => s && !JUNK_RE.test(s));
  }

  function hrefOf(a, base) {
    if (!a) return null;
    if (/disabled/i.test(a.className || '') || a.getAttribute('aria-disabled') === 'true') return null;
    const raw = a.getAttribute('href');
    if (!raw || raw.startsWith('#') || /^javascript:/i.test(raw)) return null;
    try {
      const u = new URL(raw, base);
      if (!/^https?:$/.test(u.protocol)) return null;
      const here = new URL(base);
      u.hash = '';
      here.hash = '';
      return u.href === here.href ? null : u.href;
    } catch {
      return null;
    }
  }

  function findLink(doc, base, sels, re) {
    for (const s of sels) {
      const u = hrefOf(doc.querySelector(s), base);
      if (u) return u;
    }
    for (const a of doc.querySelectorAll('a[href]')) {
      const t = [(a.textContent || '').trim(), a.title || '', a.getAttribute('aria-label') || ''].join(' ').trim();
      if (t.length < 40 && re.test(t)) {
        const u = hrefOf(a, base);
        if (u) return u;
      }
    }
    return null;
  }

  /* ------------------------------------------------------- truyện tranh */

  const COMIC_SEL = [
    '.reading-detail', '.page-chapter', '#chapter_content', '.chapter_content', '.container-chapter-reader',
    '.chapter-images', '#chapter-images', '#readerarea', '.read-container', '.reading-content', '.manga-reader',
    '.reader-content', '.comic-images', '.list-image', '.box_doc', '.chapter-content', '#chapter-content', '.chapter-c'
  ];
  // Thứ tự ưu tiên: thuộc tính lazy-load trước, src sau (src thường là ảnh "loading").
  const IMG_ATTRS = ['data-original', 'data-src', 'data-lazy-src', 'data-lazy', 'data-cdn', 'data-url', 'data-img',
    'data-srcset', 'srcset', 'src'];
  const BAD_IMG = /logo|avatar|favicon|icon[s_.-]|banner|(^|[/_.-])ads?([/_.-]|$)|quang-?cao|loading|placeholder|blank\.(gif|png)|lazy\.|1x1|pixel\.|emoji|spacer/i;

  const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

  function imgUrls(img, base) {
    const out = [];
    for (const attr of IMG_ATTRS) {
      let v = (img.getAttribute(attr) || '').trim();
      if (attr.endsWith('srcset') && v) v = v.split(',').map((s) => s.trim().split(/\s+/)[0]).pop();
      if (!v || v.startsWith('data:')) continue;
      try {
        const u = new URL(v, base);
        if (!/^https?:$/.test(u.protocol) || BAD_IMG.test(u.pathname)) continue;
        if (!out.includes(u.href)) out.push(u.href);
      } catch {}
    }
    return out;
  }

  function imagesIn(el, base) {
    const here = hostOf(base);
    const res = [];
    const seen = new Set();
    for (const img of el.querySelectorAll('img')) {
      const w = +img.getAttribute('width') || 0;
      const h = +img.getAttribute('height') || 0;
      if ((w && w < 120) || (h && h < 120)) continue;
      // Ảnh bọc trong link dẫn sang site khác = banner quảng cáo.
      const a = img.closest('a[href]');
      if (a) {
        const ah = hostOf(new URL(a.getAttribute('href'), base).href);
        if (ah && ah !== here && !ah.endsWith('.' + here) && !here.endsWith('.' + ah)) continue;
      }
      const urls = imgUrls(img, base);
      if (!urls.length || seen.has(urls[0])) continue;
      seen.add(urls[0]);
      res.push({ src: urls[0], alts: urls.slice(1) });
    }
    return res;
  }

  function findImages(doc, base) {
    for (const sel of COMIC_SEL) {
      const el = doc.querySelector(sel);
      if (!el) continue;
      const r = imagesIn(el, base);
      if (r.length >= 3) return r;
    }
    if (!doc.body) return [];
    // Không khớp selector nào → nhóm ảnh theo vùng chứa chung, lấy nhóm đông nhất.
    const groups = new Map();
    for (const img of doc.body.querySelectorAll('img')) {
      let p = img.parentElement;
      for (let k = 0; k < 3 && p && p.parentElement && p.children.length === 1; k++) p = p.parentElement;
      if (p) groups.set(p, (groups.get(p) || 0) + 1);
    }
    let best = null;
    let max = 0;
    groups.forEach((n, el) => { if (n > max) { max = n; best = el; } });
    return max >= 3 ? imagesIn(best, base) : [];
  }

  function findTitle(doc, contentEl) {
    for (const sel of TITLE_SEL) {
      for (const el of doc.querySelectorAll(sel)) {
        if (contentEl && contentEl.contains(el)) continue;
        const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
        if (t.length >= 2 && t.length <= 200) return t;
      }
    }
    return (doc.title || '').trim();
  }

  SR.extract = (doc, baseUrl = location.href) => {
    const el = findContent(doc);
    let paragraphs = el ? paragraphsOf(el) : [];
    const textLen = paragraphs.join('').length;
    const images = findImages(doc, baseUrl);
    // Chương truyện chữ thường > 2000 ký tự; trang truyện tranh có nhiều ảnh và ít chữ.
    const comic = images.length >= 8 || (images.length >= 3 && textLen < 2000);
    if (!comic && textLen < 300) return null;
    const title = findTitle(doc, comic ? null : el);
    if (comic) paragraphs = [];
    else if (paragraphs[0] && paragraphs[0] === title) paragraphs.shift();
    const next = findLink(doc, baseUrl, NEXT_SEL, NEXT_RE);
    let prev = findLink(doc, baseUrl, PREV_SEL, PREV_RE);
    if (prev === next) prev = null;
    return {
      kind: comic ? 'comic' : 'novel',
      title,
      docTitle: doc.title || '',
      paragraphs,
      images: comic ? images : [],
      next,
      prev,
      url: baseUrl
    };
  };
})();
