// Dùng chung cho background (importScripts), popup và content script.
(function (g) {
  'use strict';

  const KEY = 'sr';

  const DEFAULTS = {
    theme: 'code',          // code | doc | sheet | terminal
    fontSize: 15,
    lineHeight: 1.7,
    customTitle: '',
    comicMask: 'gray',      // truyện tranh: none | gray | blur (rê chuột vào ảnh mới hiện rõ)
    comicWidth: 70,         // % độ rộng vùng nội dung
    comicCover: true,       // phủ chữ giả lên ảnh đang bị che
    blurOnLeave: false,
    closeAdTabs: true,
    extraAdDomains: '',
    allowPopupDomains: '',  // tên miền người dùng cho phép mở popup/tab (không bao giờ bị ghi nhận là QC)
    sites: {}               // { 'truyenabc.com': { disguise: true, adblock: true } }
  };

  // Các mạng quảng cáo / popunder phổ biến.
  const AD_DOMAINS = [
    'doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'adservice.google.com',
    'popads.net', 'popcash.net', 'propellerads.com', 'propellerclick.com', 'onclickads.net',
    'onclkds.com', 'onclickperformance.com', 'adsterra.com', 'adsterratech.com', 'exoclick.com',
    'exosrv.com', 'juicyads.com', 'trafficjunky.net', 'hilltopads.net', 'hilltopads.com',
    'adcash.com', 'clickadu.com', 'mgid.com', 'taboola.com', 'outbrain.com', 'revcontent.com',
    'a-ads.com', 'admaven.com', 'ad-maven.com', 'monetag.com', 'galaksion.com', 'clickaine.com',
    'zeropark.com', 'rollerads.com', 'evadav.com', 'adskeeper.com', 'bidvertiser.com', 'yllix.com',
    'adnium.com', 'trafficstars.com', 'tsyndicate.com', 'highperformanceformat.com',
    'profitabledisplaynetwork.com', 'highcpmgate.com', 'pushground.com', 'richads.com',
    'popmyads.com', 'adxpansion.com', 'clickadilla.com', 'realsrv.com', 'acint.net',
    'admicro.vn', 'eclick.vn', 'adtima.vn', 'ambientplatform.vn', 'adnetwork.vn'
  ];

  // Tên miền tin cậy: được mở popup (đăng nhập, chia sẻ, thanh toán) và không bao giờ bị ghi nhận là quảng cáo.
  const SAFE_DOMAINS = [
    'google.com', 'google.com.vn', 'youtube.com', 'gstatic.com', 'googleapis.com',
    'facebook.com', 'fb.com', 'messenger.com', 'instagram.com', 'zalo.me', 'zaloapp.com', 'zalo.vn',
    'twitter.com', 'x.com', 't.me', 'telegram.org', 'discord.com', 'discord.gg', 'reddit.com', 'pinterest.com',
    'apple.com', 'icloud.com', 'microsoft.com', 'live.com', 'microsoftonline.com', 'github.com',
    'paypal.com', 'momo.vn', 'vnpay.vn', 'zalopay.vn', 'shopee.vn', 'tiki.vn', 'lazada.vn',
    'wikipedia.org', 'cloudflare.com', 'recaptcha.net', 'hcaptcha.com'
  ];

  const LEARN_KEY = 'srAds';   // chrome.storage.local: { [domain]: { hits, src, from, last } }
  const LEARN_MAX = 500;
  const LEARN_GLOBAL_HITS = 3; // tab tự mở (nguồn yếu) cần ≥ 3 lần mới chặn ở mọi nơi

  const normHost = (h) => String(h || '').toLowerCase().replace(/^www\./, '');

  const isSameSite = (href, baseHost) => {
    try {
      const u = new URL(href, location.href);
      if (!/^https?:$/.test(u.protocol)) return true; // javascript:, mailto:... không phải điều hướng sang site khác
      const h = normHost(u.hostname);
      const b = normHost(baseHost);
      return h === b || h.endsWith('.' + b) || b.endsWith('.' + h);
    } catch {
      return true;
    }
  };

  function siteKey(settings, hostname) {
    const h = normHost(hostname);
    return Object.keys(settings.sites || {})
      .filter((s) => h === s || h.endsWith('.' + s))
      .sort((a, b) => b.length - a.length)[0] || null;
  }

  async function load() {
    const r = await chrome.storage.sync.get(KEY);
    const v = r[KEY] || {};
    return { ...DEFAULTS, ...v, sites: { ...(v.sites || {}) } };
  }

  function save(settings) {
    return chrome.storage.sync.set({ [KEY]: settings });
  }

  function adDomains(settings) {
    const extra = domainList(settings.extraAdDomains);
    return [...new Set([...AD_DOMAINS, ...extra])];
  }

  const domainList = (str) => String(str || '')
    .split(/[\s,]+/)
    .map(normHost)
    .filter((d) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d));

  const matchDomain = (host, list) => {
    const h = normHost(host);
    return list.some((d) => h === d || h.endsWith('.' + d));
  };

  // Tên miền được phép mở popup / không bao giờ bị chặn.
  const safeDomains = (settings) => [...new Set([...SAFE_DOMAINS, ...domainList(settings.allowPopupDomains)])];

  async function loadLearned() {
    try {
      const r = await chrome.storage.local.get(LEARN_KEY);
      return r[LEARN_KEY] || {};
    } catch {
      return {};
    }
  }

  g.SR_SHARED = {
    KEY, DEFAULTS, AD_DOMAINS, SAFE_DOMAINS, LEARN_KEY, LEARN_MAX, LEARN_GLOBAL_HITS,
    normHost, isSameSite, siteKey, load, save, adDomains, domainList, matchDomain, safeDomains, loadLearned
  };
})(self);
