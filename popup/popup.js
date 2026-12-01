(async () => {
  'use strict';
  const { load, save, siteKey, normHost, LEARN_KEY, LEARN_GLOBAL_HITS, loadLearned } = self.SR_SHARED;
  const $ = (id) => document.getElementById(id);

  const THEMES = [
    { id: 'code', name: 'Code', bg: '#1e1e1e', lines: ['#569cd6', '#7fae6b', '#7fae6b', '#ce9178'] },
    { id: 'doc', name: 'Văn bản', bg: '#ffffff', lines: ['#202124', '#9aa0a6', '#9aa0a6', '#9aa0a6'] },
    { id: 'sheet', name: 'Bảng tính', bg: '#ffffff', lines: ['#188038', '#c8e6c9', '#dadce0', '#dadce0'] },
    { id: 'terminal', name: 'Terminal', bg: '#0d1117', lines: ['#3fb950', '#c9d1d9', '#6e7681', '#c9d1d9'] }
  ];

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  let host = null;
  try {
    const u = new URL(tab.url);
    if (/^https?:$/.test(u.protocol)) host = normHost(u.hostname);
  } catch {}

  let s = await load();
  const key = host ? siteKey(s, host) || host : null;

  async function update(fn) {
    s = await load(); // đọc lại để không ghi đè thay đổi từ trang (vd. cỡ chữ)
    fn(s);
    await save(s);
    renderSites();
  }

  /* ---- site section */
  if (!host) {
    $('siteSec').hidden = true;
    $('noSite').hidden = false;
  } else {
    $('host').textContent = key;
    const cfg = s.sites[key] || {};
    $('disguise').checked = !!cfg.disguise;
    $('adblock').checked = !!cfg.adblock;

    const setSite = (field, value) => update((x) => {
      const c = { ...(x.sites[key] || {}), [field]: value };
      if (!c.disguise && !c.adblock) delete x.sites[key];
      else x.sites[key] = c;
    });
    $('disguise').addEventListener('change', (e) => setSite('disguise', e.target.checked));
    $('adblock').addEventListener('change', (e) => {
      setSite('adblock', e.target.checked);
      $('reloadNote').hidden = false;
    });
    $('reload').addEventListener('click', () => { chrome.tabs.reload(tab.id); window.close(); });
    $('boss').addEventListener('click', () => {
      chrome.tabs.sendMessage(tab.id, { type: 'boss-key' }).catch(() => {});
      window.close();
    });

    const n = await chrome.runtime.sendMessage({ type: 'getCount', tabId: tab.id }).catch(() => 0);
    if (n) $('stat').textContent = `Đã chặn ${n} popup/quảng cáo trên tab này.`;
  }

  /* ---- themes */
  const themesEl = $('themes');
  for (const t of THEMES) {
    const b = document.createElement('button');
    b.className = 'theme' + (s.theme === t.id ? ' on' : '');
    b.innerHTML = `<div class="pv" style="background:${t.bg}">${t.lines.map((c, i) => `<i style="background:${c};width:${[60, 90, 75, 45][i]}%"></i>`).join('')}</div><span>${t.name}</span>`;
    b.addEventListener('click', () => {
      themesEl.querySelectorAll('.theme').forEach((x) => x.classList.remove('on'));
      b.classList.add('on');
      update((x) => { x.theme = t.id; });
    });
    themesEl.appendChild(b);
  }

  /* ---- sliders & inputs */
  const seg = $('comicMask');
  const markSeg = (v) => seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === v));
  markSeg(s.comicMask);
  seg.addEventListener('click', (e) => {
    const v = e.target.dataset?.v;
    if (!v) return;
    markSeg(v);
    update((x) => { x.comicMask = v; });
  });

  for (const [id, fmt] of [['fontSize', (v) => v + 'px'], ['lineHeight', (v) => (+v).toFixed(1)], ['comicWidth', (v) => v + '%']]) {
    const el = $(id);
    el.value = s[id];
    $(id + 'Out').textContent = fmt(s[id]);
    el.addEventListener('input', () => { $(id + 'Out').textContent = fmt(el.value); });
    el.addEventListener('change', () => update((x) => { x[id] = +el.value; }));
  }

  let titleT;
  $('customTitle').value = s.customTitle;
  $('customTitle').addEventListener('input', (e) => {
    clearTimeout(titleT);
    titleT = setTimeout(() => update((x) => { x.customTitle = e.target.value; }), 400);
  });

  for (const id of ['closeAdTabs', 'blurOnLeave', 'comicCover']) {
    $(id).checked = !!s[id];
    $(id).addEventListener('change', (e) => update((x) => { x[id] = e.target.checked; }));
  }

  $('extraAdDomains').value = s.extraAdDomains;
  $('extraAdDomains').addEventListener('change', (e) => update((x) => { x.extraAdDomains = e.target.value; }));

  $('allowPopupDomains').value = s.allowPopupDomains || '';
  $('allowPopupDomains').addEventListener('change', (e) => update((x) => { x.allowPopupDomains = e.target.value; }));

  /* ---- tên miền quảng cáo đã ghi nhận */
  const SRC = { popup: 'popup tự mở', overlay: 'lớp phủ', tab: 'tab tự mở' };
  async function setLearned(fn) {
    const all = await loadLearned();
    fn(all);
    await chrome.storage.local.set({ [LEARN_KEY]: all });
    renderLearned();
  }
  async function renderLearned() {
    const all = await loadLearned();
    const ul = $('learned');
    ul.textContent = '';
    const entries = Object.entries(all).sort((a, b) => b[1].last - a[1].last);
    $('learnedCount').textContent = entries.length ? `(${entries.length})` : '';
    $('learnedClear').hidden = !entries.length;
    if (!entries.length) {
      ul.innerHTML = '<li class="muted">Chưa có — tự ghi nhận khi trang truyện mở popup quảng cáo</li>';
      return;
    }
    for (const [d, e] of entries) {
      const weak = e.src === 'tab' && e.hits < LEARN_GLOBAL_HITS;
      const li = document.createElement('li');
      if (weak) li.className = 'weak';
      li.title = `${SRC[e.src] || e.src} · ${e.hits} lần · từ ${e.from || '?'}` +
        (weak ? `\nChỉ chặn trên trang truyện; chặn mọi nơi khi đạt ${LEARN_GLOBAL_HITS} lần.` : '\nĐang chặn ở mọi nơi.');
      const name = document.createElement('span');
      name.textContent = d;
      const em = document.createElement('em');
      em.textContent = `${e.hits}×`;
      name.appendChild(em);
      const acts = document.createElement('span');
      acts.className = 'acts';
      const allow = document.createElement('button');
      allow.className = 'link';
      allow.textContent = 'Bỏ chặn';
      allow.title = 'Thêm vào danh sách cho phép, không ghi nhận lại nữa';
      allow.addEventListener('click', async () => {
        await update((x) => {
          const cur = String(x.allowPopupDomains || '').trim();
          x.allowPopupDomains = cur ? cur + '\n' + d : d;
        });
        $('allowPopupDomains').value = (await load()).allowPopupDomains;
        setLearned((a) => { delete a[d]; });
      });
      const del = document.createElement('button');
      del.className = 'link';
      del.textContent = 'Xóa';
      del.title = 'Xóa khỏi danh sách (có thể bị ghi nhận lại)';
      del.addEventListener('click', () => setLearned((a) => { delete a[d]; }));
      acts.append(allow, del);
      li.append(name, acts);
      ul.appendChild(li);
    }
  }
  $('learnedClear').addEventListener('click', () => setLearned((a) => { for (const k of Object.keys(a)) delete a[k]; }));
  renderLearned();

  /* ---- site list */
  function renderSites() {
    const ul = $('sites');
    ul.textContent = '';
    const entries = Object.entries(s.sites);
    if (!entries.length) {
      ul.innerHTML = '<li class="muted">Chưa có</li>';
      return;
    }
    for (const [h, c] of entries) {
      const li = document.createElement('li');
      const tags = [c.disguise && 'ngụy trang', c.adblock && 'chặn QC'].filter(Boolean).join(', ');
      li.innerHTML = `<span></span><button class="link">Xóa</button>`;
      li.firstChild.textContent = h;
      const em = document.createElement('em');
      em.textContent = tags;
      li.firstChild.appendChild(em);
      li.lastChild.addEventListener('click', () => update((x) => { delete x.sites[h]; }));
      ul.appendChild(li);
    }
  }
  renderSites();

  /* ---- buy me a coffee */
  $('coffeeBtn').addEventListener('click', () => {
    const panel = $('coffeePanel');
    panel.hidden = !panel.hidden;
    $('coffeeBtn').setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden) panel.scrollIntoView({ behavior: 'smooth', block: 'end' });
  });

  /* ---- shortcuts (hiển thị theo hệ điều hành + trình duyệt) */
  const { os } = await chrome.runtime.getPlatformInfo().catch(() => ({ os: '' }));
  const isMac = os === 'mac';
  const brands = (navigator.userAgentData?.brands || []).map((b) => b.brand).join(' ');
  const ua = navigator.userAgent;
  const browser =
    /Edg\//.test(ua) || /Edge/.test(brands) ? 'edge' :
    /OPR\//.test(ua) || /Opera/.test(brands) ? 'opera' : 'chrome';
  const shortcutsUrl = { edge: 'edge://extensions/shortcuts', opera: 'opera://extensions/shortcuts' }[browser]
    || 'chrome://extensions/shortcuts';

  // Chrome trên Mac thường trả về ký hiệu sẵn (⌥⇧X); vẫn chuẩn hóa phòng khi trả về dạng chữ.
  const MAC_SYM = { Alt: '⌥', Option: '⌥', Shift: '⇧', Ctrl: '⌃', MacCtrl: '⌃', Command: '⌘', Cmd: '⌘' };
  const fmt = (k) => {
    if (!k) return '';
    if (!isMac) return k;
    const parts = k.split('+');
    return parts.map((x) => MAC_SYM[x] || x).join('');
  };

  const cmds = await chrome.commands.getAll();
  const shortcut = (name) => fmt(cmds.find((c) => c.name === name)?.shortcut) || 'chưa đặt';
  const keys = [
    ['Boss key (mọi lúc)', shortcut('boss-key')],
    ['Bật/tắt ngụy trang', shortcut('toggle-disguise')],
    ['Boss key trong trang', 'Esc / `'],
    ['Chương trước / sau', '← / →'],
    ['Cỡ chữ', '+ / −']
  ];
  $('keys').innerHTML = keys.map(([a, b]) => `<li><span>${a}</span><kbd></kbd></li>`).join('');
  $('keys').querySelectorAll('kbd').forEach((k, i) => { k.textContent = keys[i][1]; });

  const unset = keys.slice(0, 2).some(([, v]) => v === 'chưa đặt');
  const hint = $('keysHint');
  hint.textContent = (isMac
    ? '⌥ = phím Option, ⇧ = Shift, ⌘ = Command. '
    : os === 'win' ? 'Alt nằm cạnh phím cách; giữ Alt + Shift rồi bấm phím chữ. ' : '') +
    (unset ? 'Có phím tắt bị trùng với extension khác — ' : '');
  const a = document.createElement('button');
  a.className = 'link';
  a.textContent = unset ? 'đặt lại phím tắt' : 'Đổi phím tắt';
  a.addEventListener('click', () => { chrome.tabs.create({ url: shortcutsUrl }); window.close(); });
  hint.appendChild(a);
})();
