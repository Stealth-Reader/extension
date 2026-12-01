importScripts('lib/shared.js');

const {
  KEY, LEARN_KEY, LEARN_MAX, LEARN_GLOBAL_HITS,
  load, adDomains, siteKey, normHost, matchDomain, safeDomains, loadLearned
} = self.SR_SHARED;
const INJECT_ID = 'sr-inject';

const isIp = (h) => /^\d+\.\d+\.\d+\.\d+$/.test(h) || h.includes(':');
const hostOf = (url) => {
  try {
    const u = new URL(url);
    return /^https?:$/.test(u.protocol) ? normHost(u.hostname) : '';
  } catch {
    return '';
  }
};

/* ---------------------------------------------- ghi nhận tên miền quảng cáo */
// src: 'popup' (script tự mở popup / click giả / form), 'overlay' (lớp link phủ trong suốt) → nguồn mạnh;
//      'tab' (tab mới sang site khác mở từ trang truyện, có thể do người dùng Ctrl+click) → nguồn yếu.
const STRONG = new Set(['popup', 'overlay']);
let learnQueue = Promise.resolve();

function learn(url, src, fromHost) {
  learnQueue = learnQueue.then(async () => {
    const d = hostOf(url);
    if (!d || isIp(d) || !d.includes('.')) return;
    if (fromHost && (d === fromHost || d.endsWith('.' + fromHost) || fromHost.endsWith('.' + d))) return;
    const s = await load();
    if (matchDomain(d, safeDomains(s))) return;
    const all = await loadLearned();
    const e = all[d] || { hits: 0, src: src, from: fromHost || '', first: Date.now() };
    e.hits += 1;
    e.last = Date.now();
    if (STRONG.has(src)) e.src = src;  // đã từng thấy nguồn mạnh thì giữ
    if (fromHost) e.from = fromHost;
    all[d] = e;
    const keys = Object.keys(all);
    if (keys.length > LEARN_MAX) {
      keys.sort((a, b) => all[a].last - all[b].last).slice(0, keys.length - LEARN_MAX).forEach((k) => delete all[k]);
    }
    await chrome.storage.local.set({ [LEARN_KEY]: all });
  }).catch(() => {});
  return learnQueue;
}

// Tên miền đã ghi nhận đủ tin cậy để chặn ở mọi nơi (main_frame).
const globalLearned = (all) =>
  Object.entries(all).filter(([, e]) => STRONG.has(e.src) || e.hits >= LEARN_GLOBAL_HITS).map(([d]) => d);

// Đăng ký script chặn popup (MAIN world) + luật chặn mạng cho các site đã bật chặn quảng cáo.
async function sync() {
  const s = await load();
  const adSites = Object.entries(s.sites).filter(([, v]) => v.adblock).map(([k]) => k).sort();
  const learned = await loadLearned();
  const safe = safeDomains(s);
  const notSafe = (d) => !matchDomain(d, safe);
  // Chặn tài nguyên trên site truyện: danh sách có sẵn + mọi tên miền đã ghi nhận.
  const domains = [...new Set([...adDomains(s), ...Object.keys(learned)])].filter(notSafe).sort();
  // Chặn mở trang ở mọi nơi: danh sách có sẵn + tên miền ghi nhận chắc chắn (không gồm tên miền tin cậy).
  const globalDomains = [...new Set([...adDomains(s), ...globalLearned(learned)])].filter(notSafe).sort();

  const sig = JSON.stringify([adSites, domains, globalDomains]);
  const { sig: oldSig } = await chrome.storage.session.get('sig');
  if (sig === oldSig) return;

  try {
    await chrome.scripting.unregisterContentScripts({ ids: [INJECT_ID] });
  } catch {}
  if (adSites.length) {
    const matches = adSites.flatMap((h) => (isIp(h) ? [`*://${h}/*`] : [`*://${h}/*`, `*://*.${h}/*`]));
    await chrome.scripting.registerContentScripts([{
      id: INJECT_ID,
      js: ['lib/shared.js', 'content/inject.js'],
      matches,
      runAt: 'document_start',
      world: 'MAIN',
      allFrames: true
    }]);
  }

  // Popunder: chặn mở trang của mạng quảng cáo ở mọi nơi (trừ domain Google để không hỏng quảng cáo tìm kiếm).
  const popupDomains = globalDomains.filter((d) => !/google|doubleclick/.test(d));
  const rules = [{
    id: 1,
    priority: 1,
    action: { type: 'block' },
    condition: { requestDomains: popupDomains, resourceTypes: ['main_frame'] }
  }];
  if (adSites.length) {
    rules.push({
      id: 2,
      priority: 1,
      action: { type: 'block' },
      condition: {
        requestDomains: domains,
        initiatorDomains: adSites,
        resourceTypes: ['sub_frame', 'script', 'image', 'xmlhttprequest', 'media', 'stylesheet', 'font', 'ping', 'websocket', 'other']
      }
    });
  }
  const old = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: old.map((r) => r.id),
    addRules: rules
  });

  await chrome.storage.session.set({ sig });
}

async function bump(tabId) {
  const k = 'c' + tabId;
  const r = await chrome.storage.session.get(k);
  const v = (r[k] || 0) + 1;
  await chrome.storage.session.set({ [k]: v });
  chrome.action.setBadgeBackgroundColor({ tabId, color: '#555' }).catch(() => {});
  chrome.action.setBadgeText({ tabId, text: v > 99 ? '99+' : String(v) }).catch(() => {});
}

chrome.runtime.onInstalled.addListener(() => chrome.storage.session.remove('sig').then(sync));
chrome.runtime.onStartup.addListener(sync);
chrome.storage.onChanged.addListener((changes, area) => {
  if ((area === 'sync' && changes[KEY]) || (area === 'local' && changes[LEARN_KEY])) sync();
});

chrome.commands.onCommand.addListener(async (command, tab) => {
  if (!tab) [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) chrome.tabs.sendMessage(tab.id, { type: command }).catch(() => {});
});

// Đóng tab quảng cáo do trang truyện tự mở sang tên miền khác.
chrome.webNavigation.onCreatedNavigationTarget.addListener(async (d) => {
  const s = await load();
  if (!s.closeAdTabs) return;
  let src;
  try {
    src = await chrome.tabs.get(d.sourceTabId);
  } catch {
    return;
  }
  const key = siteKey(s, hostOf(src.url));
  if (!key || !s.sites[key].adblock) return;
  const dst = hostOf(d.url);
  if (dst && (dst === key || dst.endsWith('.' + key))) return;
  if (dst && matchDomain(dst, safeDomains(s))) return; // đăng nhập / chia sẻ / thanh toán: giữ nguyên tab
  chrome.tabs.remove(d.tabId).catch(() => {});
  bump(d.sourceTabId);
  if (dst) learn(d.url, 'tab', key);
});

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (msg.type === 'blocked' && sender.tab) {
    bump(sender.tab.id);
    if (msg.url) learn(msg.url, msg.via === 'overlay' ? 'overlay' : 'popup', hostOf(sender.tab.url));
  }
  if (msg.type === 'getCount') {
    const k = 'c' + msg.tabId;
    chrome.storage.session.get(k).then((r) => reply(r[k] || 0));
    return true;
  }
});

chrome.tabs.onRemoved.addListener((tabId) => chrome.storage.session.remove('c' + tabId));
