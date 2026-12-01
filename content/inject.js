// Chạy trong MAIN world (cùng ngữ cảnh với script của trang) từ document_start,
// chỉ trên các site đã bật "Chặn quảng cáo". Vô hiệu hóa các thủ đoạn mở popup/popunder.
// window.open tới chính site hoặc tên miền tin cậy (đăng nhập, chia sẻ, thanh toán) vẫn được mở bình thường.
(() => {
  'use strict';
  if (window.__stealthReaderGuard) return;
  Object.defineProperty(window, '__stealthReaderGuard', { value: true });

  // lib/shared.js được nạp trước file này (cùng MAIN world). Giữ tham chiếu để trang không sửa được về sau.
  const SHARED = window.SR_SHARED || {};
  const SAFE = (SHARED.SAFE_DOMAINS || []).slice();
  try { delete window.SR_SHARED; } catch {}
  const html = document.documentElement;
  // Danh sách cho phép thêm của người dùng: content.js ghi vào thuộc tính data-sr-allow.
  const userSafe = () => String(html.getAttribute('data-sr-allow') || '').split(',').filter(Boolean);
  const isSafeHost = (h) => [...SAFE, ...userSafe()].some((d) => h === d || h.endsWith('.' + d));

  const report = (what, url) => {
    try {
      window.postMessage({ __stealthReader: 'blocked', what, url: String(url || '').slice(0, 300) }, '*');
    } catch {}
  };

  const norm = (h) => String(h || '').toLowerCase().replace(/^www\./, '');
  const here = norm(location.hostname);
  const sameSite = (href) => {
    try {
      const u = new URL(href, location.href);
      if (!/^https?:$/.test(u.protocol)) return true;
      const h = norm(u.hostname);
      return h === here || h.endsWith('.' + here) || here.endsWith('.' + h);
    } catch {
      return true;
    }
  };

  // Trả về cửa sổ giả để script quảng cáo tưởng đã mở thành công (không chuyển sang phương án redirect).
  const fakeWindow = () => {
    const noop = () => {};
    return {
      closed: false,
      close() { this.closed = true; },
      focus: noop, blur: noop, postMessage: noop, addEventListener: noop, removeEventListener: noop,
      moveTo: noop, resizeTo: noop, print: noop,
      document: document.implementation.createHTMLDocument(''),
      location: { href: 'about:blank', assign: noop, replace: noop, reload: noop },
      opener: null, name: '', length: 0
    };
  };

  // Chỉ cho mở khi là link http(s) tới chính site hoặc tên miền tin cậy.
  // about:blank / rỗng bị chặn: popunder hay mở cửa sổ trống rồi mới gán location sang trang quảng cáo.
  const allowedPopup = (url) => {
    if (url == null || url === '') return false;
    try {
      const u = new URL(String(url), location.href);
      if (!/^https?:$/.test(u.protocol)) return false;
      return sameSite(u.href) || isSafeHost(norm(u.hostname));
    } catch {
      return false;
    }
  };

  const patchOpen = (win) => {
    try {
      if (!win || win.__srPatched) return;
      const realOpen = win.open;
      const open = function open(url, ...rest) {
        if (allowedPopup(url)) return realOpen.call(win, url, ...rest);
        report('window.open', url);
        return fakeWindow();
      };
      Object.defineProperty(win, 'open', { value: open, writable: false, configurable: false });
      Object.defineProperty(win, '__srPatched', { value: true });
    } catch {}
  };
  patchOpen(window);

  // Script quảng cáo hay tạo iframe about:blank để lấy window.open "sạch".
  for (const prop of ['contentWindow', 'contentDocument']) {
    const desc = Object.getOwnPropertyDescriptor(HTMLIFrameElement.prototype, prop);
    if (!desc || !desc.get) continue;
    Object.defineProperty(HTMLIFrameElement.prototype, prop, {
      ...desc,
      get() {
        const v = desc.get.call(this);
        try { patchOpen(prop === 'contentWindow' ? v : v && v.defaultView); } catch {}
        return v;
      }
    });
  }

  const okNav = (href) => {
    if (sameSite(href)) return true;
    try { return isSafeHost(norm(new URL(href, location.href).hostname)); } catch { return false; }
  };

  // Chặn click "giả" (do script gọi) vào link sang site khác.
  const origClick = HTMLElement.prototype.click;
  HTMLElement.prototype.click = function click() {
    if (this instanceof HTMLAnchorElement && this.href && !okNav(this.href)) {
      report('a.click', this.href);
      return;
    }
    return origClick.call(this);
  };

  const origDispatch = EventTarget.prototype.dispatchEvent;
  EventTarget.prototype.dispatchEvent = function dispatchEvent(ev) {
    if (ev && ev.type === 'click' && this instanceof HTMLAnchorElement && this.href && !okNav(this.href)) {
      report('dispatch', this.href);
      return false;
    }
    return origDispatch.call(this, ev);
  };

  const origSubmit = HTMLFormElement.prototype.submit;
  HTMLFormElement.prototype.submit = function submit() {
    if (this.target && this.target !== '_self' && !okNav(this.action)) {
      report('form', this.action);
      return;
    }
    return origSubmit.call(this);
  };

  // Chặn spam xin quyền thông báo đẩy (push ads).
  try {
    if (window.Notification) {
      Object.defineProperty(Notification, 'requestPermission', {
        value: () => Promise.resolve('denied'),
        configurable: true
      });
    }
  } catch {}
})();
