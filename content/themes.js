// Các giao diện ngụy trang. Mỗi theme: { name, title, panicTitle, icon, css, render(vm) }
// vm = { title, paras, prev, next, panic }. Mọi theme phải có phần tử .scroll (vùng cuộn).
(() => {
  'use strict';
  const SR = (window.__SR = window.__SR || {});

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (bg, fg, text) => 'data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="${bg}"/>` +
    `<text x="16" y="21.5" font-family="Arial,sans-serif" font-size="14" font-weight="700" fill="${fg}" text-anchor="middle">${text}</text></svg>`
  );
  // Sinh số giả ngẫu nhiên ổn định theo chỉ số (để render lại không bị nhảy).
  const rnd = (i, mod) => ((i * 2654435761) >>> 0) % mod;
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  const clock = (i, base = 9 * 3600 + 12 * 60) => {
    const t = base + Math.floor(i * 1.37);
    return `${pad(Math.floor(t / 3600) % 24)}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)}.${pad(rnd(i, 1000), 3)}`;
  };

  SR.esc = esc;

  SR.BASE_CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; }
    .app { position: fixed; inset: 0; display: flex; flex-direction: column; overflow: hidden;
      font-size: var(--fs); line-height: var(--lh); -webkit-font-smoothing: antialiased; }
    .scroll { flex: 1; overflow: auto; overscroll-behavior: contain; outline: none; transition: filter .15s; }
    .app.blur .scroll { filter: blur(8px); }
    .app.loading .scroll { opacity: .45; pointer-events: none; }
    a[data-act] { cursor: pointer; text-decoration: none; }
    a[data-act]:hover { text-decoration: underline; }
    ::selection { background: rgba(100, 150, 255, .35); }

    /* Truyện tranh: --cw = độ rộng ảnh (%), m-gray / m-blur = che ảnh, rê chuột mới hiện rõ */
    .cwrap { position: relative; display: block; width: calc(var(--cw) * 1%); max-width: 100%; overflow: hidden; }
    .cimg { display: block; width: 100%; height: auto; margin: 0;
      background: rgba(127, 127, 127, .12); transition: filter .2s, opacity .2s; }
    .cimg:not(.ok) { min-height: 320px; }
    .cimg.bad { min-height: 40px; }
    .app.m-gray .cimg { filter: grayscale(1) contrast(.85); opacity: .32; }
    .app.m-blur .cimg { filter: blur(14px) grayscale(.6); opacity: .6; }
    .app.m-gray .cwrap:hover .cimg, .app.m-blur .cwrap:hover .cimg { filter: none; opacity: 1; }

    /* Chữ giả phủ lên ảnh (bật khi có che ảnh + tùy chọn "chữ đè"); rê chuột vào thì ẩn. */
    .cover { display: none; position: absolute; inset: 0; overflow: hidden; pointer-events: none;
      padding: 10px 14px; white-space: pre-wrap; word-break: break-word; transition: opacity .2s; }
    .app.covered .cover { display: block; }
    .app.covered .cwrap:hover .cover { opacity: 0; }
  `;

  // Ảnh truyện tranh; data-alt = các URL dự phòng khi ảnh chính lỗi (content.js xử lý).
  // cover = HTML chữ giả của theme để phủ lên ảnh.
  const img = (im, cover = '') =>
    `<span class="cwrap"><img class="cimg" loading="lazy" decoding="async" alt="" src="${esc(im.src)}" data-alt="${esc(im.alts.join('|'))}">` +
    `<span class="cover" aria-hidden="true">${cover}</span></span>`;
  SR.img = img;
  // Lấy n phần tử liên tiếp (xoay vòng) từ list bắt đầu tại offset.
  const take = (list, offset, n) => Array.from({ length: n }, (_, k) => list[(offset + k) % list.length]);

  /* ---------------------------------------------------------------- CODE */

  const KW = 'import|from|export|default|class|const|let|var|return|await|async|new|if|else|throw|private|public|protected|readonly|constructor|for|of|in|try|catch|finally|interface|type|extends|implements|this|null|undefined|true|false|void|function';
  const HL_RE = new RegExp(
    `(\\/\\/.*$)|('(?:[^'\\\\]|\\\\.)*'|"(?:[^"\\\\]|\\\\.)*"|\`[^\`]*\`)|\\b(${KW})\\b|\\b(\\d+(?:\\.\\d+)?)\\b|(@?\\b[A-Z][A-Za-z0-9_]*)\\b|\\b([a-z_$][\\w$]*)(?=\\s*\\()`,
    'g'
  );
  function hl(src) {
    let out = '';
    let last = 0;
    let m;
    HL_RE.lastIndex = 0;
    while ((m = HL_RE.exec(src))) {
      out += esc(src.slice(last, m.index));
      const cls = m[1] ? 'c' : m[2] ? 's' : m[3] ? 'k' : m[4] ? 'n' : m[5] ? 't' : 'f';
      out += `<span class="${cls}">${esc(m[0])}</span>`;
      last = HL_RE.lastIndex;
    }
    return out + esc(src.slice(last));
  }

  const CODE_HEAD = [
    "import { Injectable, Logger, NotFoundException } from '@nestjs/common';",
    "import { InjectRepository } from '@nestjs/typeorm';",
    "import { Repository } from 'typeorm';",
    "import { Order, OrderStatus } from '../entities/order.entity';",
    "import { CacheService } from '../cache/cache.service';",
    '',
    '@Injectable()',
    'export class OrderService {',
    '  private readonly logger = new Logger(OrderService.name);',
    '',
    '  constructor(',
    '    @InjectRepository(Order) private readonly repo: Repository<Order>,',
    '    private readonly cache: CacheService,',
    '  ) {}',
    ''
  ];
  const CODE_FILL = [
    '  const total = items.reduce((sum, i) => sum + i.price * i.qty, 0);',
    "  if (!order) throw new NotFoundException(`Order ${id} not found`);",
    '  await this.cache.del(`order:${order.id}`);',
    '  return this.repo.save({ ...order, status: OrderStatus.CONFIRMED });',
    '  this.logger.debug(`sync batch size=${batch.length}`);',
    "  const { data } = await this.http.get('/v2/inventory', { params: { sku } });",
    "  await this.queue.add('invoice.generate', { orderId: order.id }, { attempts: 3 });"
  ];
  const CODE_TAIL = [
    '  async findOne(id: string): Promise<Order> {',
    '    const cached = await this.cache.get<Order>(`order:${id}`);',
    '    if (cached) return cached;',
    "    const order = await this.repo.findOne({ where: { id }, relations: ['items'] });",
    '    if (!order) throw new NotFoundException(`Order ${id} not found`);',
    '    await this.cache.set(`order:${id}`, order, 300);',
    '    return order;',
    '  }',
    '}'
  ];
  const FAKE_TS = [
    ...CODE_HEAD,
    '  async create(dto: CreateOrderDto, userId: string): Promise<Order> {',
    '    const items = await this.validateItems(dto.items);',
    '    const total = items.reduce((sum, i) => sum + i.price * i.qty, 0);',
    '',
    '    const order = this.repo.create({',
    '      userId,',
    '      items,',
    '      total,',
    '      currency: dto.currency ?? \'VND\',',
    '      status: OrderStatus.PENDING,',
    '    });',
    '',
    '    const saved = await this.repo.save(order);',
    "    this.logger.log(`order created id=${saved.id} total=${total}`);",
    '    return saved;',
    '  }',
    '',
    '  async confirm(id: string): Promise<Order> {',
    '    const order = await this.findOne(id);',
    '    if (order.status !== OrderStatus.PENDING) {',
    "      throw new BadRequestException('Only pending orders can be confirmed');",
    '    }',
    '    order.status = OrderStatus.CONFIRMED;',
    '    order.confirmedAt = new Date();',
    '    await this.cache.del(`order:${id}`);',
    '    return this.repo.save(order);',
    '  }',
    '',
    '  // TODO(khoa): chuyển sang batch update khi bảng order_items > 5M rows',
    '  async cancelExpired(before: Date): Promise<number> {',
    '    const result = await this.repo',
    "      .createQueryBuilder('o')",
    '      .update()',
    '      .set({ status: OrderStatus.CANCELLED })',
    "      .where('o.status = :status', { status: OrderStatus.PENDING })",
    "      .andWhere('o.createdAt < :before', { before })",
    '      .execute();',
    '    return result.affected ?? 0;',
    '  }',
    '',
    '  private async validateItems(items: OrderItemDto[]): Promise<OrderItem[]> {',
    '    if (!items?.length) {',
    "      throw new BadRequestException('Order must contain at least one item');",
    '    }',
    '    const skus = items.map((i) => i.sku);',
    '    const products = await this.products.findBySkus(skus);',
    '    return items.map((i) => {',
    '      const p = products.find((x) => x.sku === i.sku);',
    '      if (!p) throw new NotFoundException(`SKU ${i.sku} not found`);',
    '      return { sku: p.sku, name: p.name, price: p.price, qty: i.qty };',
    '    });',
    '  }',
    '',
    ...CODE_TAIL
  ];

  const code = {
    name: 'Code editor',
    title: 'order.service.ts — backend-api',
    icon: icon('#1f6feb', '#ffffff', '{}'),
    css: `
      .app { background: #1e1e1e; color: #d4d4d4; font-family: Menlo, Consolas, "DejaVu Sans Mono", monospace; }
      .ui { font-family: -apple-system, "Segoe UI", Roboto, sans-serif; }
      .titlebar { height: 30px; background: #323233; color: #ccc; font-size: 12px; display: flex; align-items: center; justify-content: center; flex: none; position: relative; }
      .dots { position: absolute; left: 12px; display: flex; gap: 8px; }
      .dots i { width: 12px; height: 12px; border-radius: 50%; display: block; }
      .main { flex: 1; display: flex; min-height: 0; }
      .activity { width: 48px; background: #333333; flex: none; padding-top: 10px; display: flex; flex-direction: column; align-items: center; gap: 22px; }
      .activity i { width: 22px; height: 22px; border: 2px solid #858585; border-radius: 4px; display: block; }
      .activity i.on { border-color: #fff; }
      .side { width: 230px; background: #252526; flex: none; font-size: 13px; color: #ccc; overflow: hidden; }
      .side h4 { font-size: 11px; font-weight: 400; letter-spacing: .6px; margin: 0; padding: 10px 20px; color: #bbb; }
      .tree div { padding: 2px 0 2px calc(10px + var(--d, 0) * 14px); white-space: nowrap; line-height: 20px; }
      .tree .on { background: #37373d; color: #fff; }
      .tree .ts::before { content: "TS"; color: #519aba; font-size: 9px; font-weight: 700; margin-right: 6px; }
      .tree .dir::before { content: "›"; margin-right: 6px; color: #999; }
      .tree .dir.open::before { content: "⌄"; }
      .editor { flex: 1; display: flex; flex-direction: column; min-width: 0; }
      .tabs { height: 35px; background: #252526; display: flex; flex: none; }
      .tab { padding: 0 16px; display: flex; align-items: center; font-size: 13px; color: #969696; background: #2d2d2d; border-right: 1px solid #252526; }
      .tab.on { background: #1e1e1e; color: #fff; }
      .crumbs { font-size: 12px; color: #a0a0a0; padding: 3px 18px 5px; flex: none; }
      .code { counter-reset: ln; padding: 2px 0 45vh; }
      .ln { display: flex; }
      .ln::before { counter-increment: ln; content: counter(ln); width: 66px; flex: none; text-align: right; padding-right: 26px; color: #6e7681; user-select: none; }
      .ln .tx { flex: 1; min-width: 0; padding-right: 48px; white-space: pre-wrap; word-break: break-word; }
      .ln.p .tx { padding-left: 5ch; text-indent: -5ch; }
      .ln.im .tx { padding: 2px 48px 6px 2ch; }
      .cover { background: rgba(30, 30, 30, .86); color: #d4d4d4; font-size: .9em; line-height: 1.5; }
      .k { color: #569cd6; } .s { color: #ce9178; } .f { color: #dcdcaa; } .t { color: #4ec9b0; }
      .n { color: #b5cea8; } .c { color: #7fae6b; }
      .ln a { color: #4fc1ff; }
      .status { height: 22px; background: #007acc; color: #fff; font-size: 12px; display: flex; align-items: center; gap: 16px; padding: 0 10px; flex: none; }
      .status .r { margin-left: auto; display: flex; gap: 18px; }
      @media (max-width: 900px) { .side { display: none; } }
    `,
    render(vm) {
      const L = [];
      const ln = (html, cls = '') => L.push(`<div class="ln ${cls}"><span class="tx">${html}</span></div>`);
      if (vm.panic) {
        FAKE_TS.forEach((l) => ln(hl(l)));
      } else {
        const navParts = [];
        if (vm.prev) navParts.push('<a data-act="prev">← prevChapter()</a>');
        if (vm.next) navParts.push('<a data-act="next">nextChapter() →</a>');
        const nav = navParts.length ? '<span class="c">  // </span>' + navParts.join('<span class="c">  ·  </span>') : '';
        CODE_HEAD.forEach((l) => ln(hl(l)));
        ln('<span class="c">  /**</span>');
        ln(`<span class="c">   * ${esc(vm.title)}</span>`);
        ln('<span class="c">   */</span>');
        if (nav) ln(nav);
        ln('');
        vm.paras.forEach((p, i) => {
          ln(`<span class="c">  // ${esc(p)}</span>`, 'p');
          if (i % 9 === 8) ln(hl(CODE_FILL[Math.floor(i / 9) % CODE_FILL.length]));
          ln('');
        });
        vm.images.forEach((im, i) => {
          ln(`<span class="c">  // fixtures/snapshots/render_${pad(i + 1, 3)}.png</span>`);
          ln(img(im, take(FAKE_TS, i * 13, 80).map(hl).join('\n')), 'im');
        });
        if (vm.images.length) ln('');
        if (nav) { ln(nav); ln(''); }
        CODE_TAIL.forEach((l) => ln(hl(l)));
      }
      const tree = [
        [0, 'dir', '.github'], [0, 'dir open', 'src'], [1, 'dir', 'auth'], [1, 'dir', 'cache'],
        [1, 'dir open', 'orders'], [2, 'ts', 'order.controller.ts'], [2, 'ts', 'order.module.ts'],
        [2, 'ts on', 'order.service.ts'], [2, 'ts', 'order.service.spec.ts'], [1, 'dir', 'payments'],
        [1, 'dir', 'users'], [1, 'ts', 'app.module.ts'], [1, 'ts', 'main.ts'], [0, 'dir', 'test'],
        [0, '', '.env.example'], [0, '', 'docker-compose.yml'], [0, '', 'package.json'], [0, '', 'README.md'],
        [0, '', 'tsconfig.json']
      ].map(([d, c, n]) => `<div class="${c}" style="--d:${d}">${n}</div>`).join('');
      return `
        <div class="titlebar ui"><div class="dots"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i></div>order.service.ts — backend-api</div>
        <div class="main">
          <div class="activity"><i class="on"></i><i></i><i></i><i></i></div>
          <div class="side ui"><h4>EXPLORER</h4><div class="tree"><div class="dir open"><b>BACKEND-API</b></div>${tree}</div></div>
          <div class="editor">
            <div class="tabs ui"><div class="tab on">order.service.ts</div><div class="tab">order.controller.ts</div><div class="tab">order.entity.ts</div></div>
            <div class="crumbs ui">src › orders › order.service.ts › OrderService</div>
            <div class="scroll" tabindex="-1"><div class="code">${L.join('')}</div></div>
          </div>
        </div>
        <div class="status ui"><span>⎇ main*</span><span>⊗ 0  ⚠ 2</span><div class="r"><span>Ln ${Math.min(L.length, 42)}, Col 17</span><span>Spaces: 2</span><span>UTF-8</span><span>LF</span><span>TypeScript</span></div></div>`;
    }
  };

  /* ----------------------------------------------------------------- DOC */

  const FAKE_DOC = [
    '1. Tổng quan: Trong tháng 11, nhóm dự án đã hoàn thành 86% khối lượng công việc theo kế hoạch quý IV. Các hạng mục trọng tâm gồm chuẩn hóa dữ liệu khách hàng, nâng cấp hệ thống báo cáo và tối ưu quy trình phê duyệt nội bộ.',
    '2. Kết quả chính: Thời gian xử lý đơn hàng trung bình giảm từ 4,2 giờ xuống 2,7 giờ. Tỷ lệ lỗi nhập liệu giảm 31% so với cùng kỳ nhờ áp dụng biểu mẫu kiểm tra tự động. Mức độ hài lòng của người dùng nội bộ đạt 4,3/5 theo khảo sát định kỳ.',
    '3. Rủi ro và vướng mắc: Việc tích hợp với hệ thống kho cũ chậm hơn dự kiến khoảng một tuần do thay đổi định dạng API từ phía nhà cung cấp. Nhóm đã đề xuất phương án chuyển đổi trung gian và đang chờ phê duyệt.',
    '4. Kế hoạch tháng 12: Hoàn tất kiểm thử chấp nhận người dùng (UAT) cho phân hệ báo cáo; triển khai thí điểm tại hai chi nhánh; tổ chức đào tạo cho 45 nhân sự vận hành; chuẩn bị tài liệu bàn giao.',
    '5. Ngân sách: Chi phí lũy kế đạt 1,84 tỷ đồng, tương đương 78% ngân sách được duyệt. Dự kiến không phát sinh chi phí ngoài kế hoạch trong quý.',
    '6. Đề xuất: Bổ sung một nhân sự phân tích dữ liệu trong giai đoạn triển khai mở rộng; ưu tiên xử lý các yêu cầu thay đổi đã được ban điều hành thông qua; rà soát lại SLA với các đối tác vận chuyển.',
    '7. Phụ lục: Chi tiết số liệu theo từng chi nhánh được đính kèm trong tệp KPI_Theo_doi_2026.xlsx, sheet "Tổng hợp".'
  ];

  const doc = {
    name: 'Văn bản',
    title: 'Bao_cao_tien_do_Q4.docx',
    icon: icon('#2b579a', '#ffffff', 'W'),
    css: `
      .app { background: #f0f2f5; color: #202124; font-family: "Segoe UI", -apple-system, Roboto, Arial, sans-serif; }
      .top { background: #fff; border-bottom: 1px solid #dadce0; flex: none; font-size: 13px; }
      .row1 { display: flex; align-items: center; gap: 12px; padding: 8px 16px 0; }
      .logo { width: 28px; height: 36px; background: #2b579a; border-radius: 3px; color: #fff; font: 700 15px Arial; display: flex; align-items: center; justify-content: center; }
      .fname { font-size: 17px; }
      .menu { display: flex; gap: 14px; color: #444; padding: 2px 0 4px; }
      .share { margin-left: auto; background: #2b579a; color: #fff; border-radius: 18px; padding: 7px 18px; }
      .tools { display: flex; gap: 4px; align-items: center; padding: 5px 14px; background: #edf2fa; margin: 6px 10px 8px; border-radius: 20px; color: #444; flex-wrap: wrap; }
      .tools span { padding: 2px 8px; border-radius: 4px; }
      .tools .sep { width: 1px; height: 18px; background: #c7c7c7; padding: 0; margin: 0 4px; }
      .page { width: min(816px, calc(100% - 32px)); margin: 22px auto 60px; background: #fff; box-shadow: 0 1px 3px rgba(60,64,67,.3); padding: 72px 88px; min-height: 1056px; font-family: "Times New Roman", Georgia, serif; }
      .page h1 { font-size: 1.45em; font-weight: 700; margin: 0 0 1em; text-align: center; }
      .page p { margin: 0 0 .7em; text-align: justify; text-indent: 2em; }
      .page figure { margin: 0 0 1.2em; }
      .page figure .cwrap { margin: 0 auto; }
      .page .cover { background: rgba(255, 255, 255, .88); color: #202124; text-align: justify; padding: 16px 20px; font-size: .95em; line-height: 1.55; }
      .page figcaption { text-align: center; font: italic 12px Arial, sans-serif; color: #5f6368; margin-top: 4px; }
      .foot { font-family: Arial, sans-serif; font-size: 13px; color: #5f6368; display: flex; justify-content: space-between; border-top: 1px solid #eee; padding-top: 16px; margin-top: 36px; }
      .foot a { color: #1a73e8; }
      .statusbar { height: 24px; flex: none; background: #f8f9fa; border-top: 1px solid #dadce0; font-size: 12px; color: #5f6368; display: flex; align-items: center; gap: 18px; padding: 0 14px; }
      @media (max-width: 700px) { .page { padding: 32px 20px; } .menu, .tools { display: none; } }
    `,
    render(vm) {
      const paras = vm.panic ? FAKE_DOC : vm.paras;
      const title = vm.panic ? 'BÁO CÁO TIẾN ĐỘ DỰ ÁN – QUÝ IV/2026' : vm.title;
      const words = paras.length ? paras.join(' ').split(/\s+/).length : 0;
      const nav = vm.panic || !(vm.prev || vm.next) ? '' :
        `<div class="foot">${vm.prev ? '<a data-act="prev">‹ Trang trước</a>' : '<span></span>'}${vm.next ? '<a data-act="next">Trang sau ›</a>' : ''}</div>`;
      return `
        <div class="top">
          <div class="row1"><div class="logo">W</div><div><div class="fname">Bao_cao_tien_do_Q4</div>
            <div class="menu"><span>Tệp</span><span>Chỉnh sửa</span><span>Xem</span><span>Chèn</span><span>Định dạng</span><span>Công cụ</span><span>Trợ giúp</span></div></div>
            <div class="share">Chia sẻ</div></div>
          <div class="tools"><span>↶</span><span>↷</span><span class="sep"></span><span>100%</span><span class="sep"></span><span>Văn bản thường ▾</span><span class="sep"></span><span>Times New Roman ▾</span><span>12</span><span class="sep"></span><span><b>B</b></span><span><i>I</i></span><span><u>U</u></span><span class="sep"></span><span>≡</span><span>☰</span></div>
        </div>
        <div class="scroll" tabindex="-1"><div class="page"><h1>${esc(title)}</h1>${paras.map((p) => `<p>${esc(p)}</p>`).join('')}${
          vm.panic ? '' : vm.images.map((im, i) => `<figure>${img(im, esc(take(FAKE_DOC, i, 10).join('\n\n')))}<figcaption>Hình ${i + 1}</figcaption></figure>`).join('')
        }${nav}</div></div>
        <div class="statusbar"><span>Trang 1/${Math.max(1, Math.ceil(words / 450))}</span><span>${words.toLocaleString('vi-VN')} từ${vm.panic || !vm.images.length ? '' : ` · ${vm.images.length} hình`}</span><span>Tiếng Việt</span><span style="margin-left:auto">Đã lưu</span></div>`;
    }
  };

  /* --------------------------------------------------------------- SHEET */

  const TASKS = [
    'Rà soát dữ liệu khách hàng tháng 11', 'Cập nhật dashboard doanh thu theo vùng', 'Đối soát công nợ nhà cung cấp',
    'Chuẩn bị tài liệu họp giao ban tuần', 'Kiểm thử phân hệ báo cáo (UAT)', 'Tối ưu truy vấn báo cáo tồn kho',
    'Tổng hợp phản hồi từ chi nhánh Hà Nội', 'Lập kế hoạch đào tạo nhân sự vận hành', 'Cập nhật quy trình phê duyệt chi phí',
    'Đánh giá nhà cung cấp dịch vụ logistics', 'Chuẩn hóa mã sản phẩm trên hệ thống ERP', 'Báo cáo tiến độ cho ban điều hành',
    'Xử lý yêu cầu thay đổi CR-2311', 'Kiểm tra số liệu KPI chi nhánh miền Nam', 'Rà soát hợp đồng dịch vụ năm 2027'
  ];
  const PEOPLE = ['Minh Anh', 'Quốc Bảo', 'Thu Hà', 'Đức Huy', 'Ngọc Lan', 'Văn Nam', 'Thanh Tâm'];
  const STATUS = [['done', 'Hoàn thành'], ['prog', 'Đang làm'], ['todo', 'Chưa bắt đầu'], ['done', 'Hoàn thành'], ['prog', 'Đang làm']];

  // Bảng số liệu giả phủ lên ảnh trong ô.
  const sheetCover = (i) => '<table class="ct">' + take(TASKS, i * 4, 45).map((t, k) => {
    const j = i * 45 + k;
    return `<tr><td>Q${1 + rnd(j, 4)}</td><td>${esc(t)}</td><td class="num">${(rnd(j, 9000) / 10).toFixed(1)}</td><td class="num">${rnd(j + 5, 100)}%</td></tr>`;
  }).join('') + '</table>';

  const sheet = {
    name: 'Bảng tính',
    title: 'KPI_Theo_doi_2026.xlsx',
    icon: icon('#188038', '#ffffff', 'X'),
    css: `
      .app { background: #fff; color: #202124; font-family: Arial, Roboto, sans-serif; font-size: 13px; }
      .top { flex: none; }
      .r1 { display: flex; align-items: center; gap: 10px; padding: 8px 12px 2px; }
      .logo { width: 26px; height: 32px; background: #188038; border-radius: 3px; color: #fff; font: 700 14px Arial; display: flex; align-items: center; justify-content: center; }
      .fname { font-size: 17px; }
      .menu { display: flex; gap: 14px; color: #444; padding: 2px 0 6px; }
      .tools { display: flex; gap: 14px; padding: 5px 14px; background: #edf2fa; margin: 2px 10px 6px; border-radius: 20px; color: #444; }
      .fbar { display: flex; align-items: center; border-top: 1px solid #e0e0e0; border-bottom: 1px solid #e0e0e0; height: 28px; }
      .fbar .ref { width: 90px; border-right: 1px solid #e0e0e0; padding: 0 10px; color: #444; }
      .fbar .fx { padding: 0 10px; color: #999; font-style: italic; border-right: 1px solid #e0e0e0; }
      .fbar .fval { padding: 0 10px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1; }
      table { border-collapse: separate; border-spacing: 0; table-layout: fixed; width: 100%; min-width: 760px; font-size: var(--fs); line-height: var(--lh); }
      th { background: #f8f9fa; color: #5f6368; font-weight: 400; border-right: 1px solid #e0e0e0; border-bottom: 1px solid #e0e0e0; height: 22px; position: sticky; top: 0; z-index: 2; font-size: 12px; line-height: 22px; }
      .rh { background: #f8f9fa; color: #5f6368; text-align: center; font-size: 12px; position: sticky; left: 0; z-index: 1; border-right: 1px solid #e0e0e0; border-bottom: 1px solid #e0e0e0; }
      th.rh { z-index: 3; }
      td { border-right: 1px solid #e2e2e2; border-bottom: 1px solid #e2e2e2; padding: 3px 6px; vertical-align: top; overflow: hidden; }
      td.sel { outline: 2px solid #1a73e8; outline-offset: -2px; }
      tr.hd td { font-weight: 700; background: #e6f4ea; }
      tr.tt td { font-weight: 700; }
      .st { display: inline-block; padding: 0 8px; border-radius: 10px; font-size: 12px; line-height: 20px; white-space: nowrap; }
      .st.done { background: #e6f4ea; color: #137333; } .st.prog { background: #fef7e0; color: #b06000; } .st.todo { background: #e8f0fe; color: #1967d2; }
      .num { text-align: right; color: #444; }
      .tabsbar { flex: none; height: 38px; background: #f8f9fa; border-top: 1px solid #e0e0e0; display: flex; align-items: center; gap: 2px; padding: 0 8px; }
      .stab { padding: 8px 14px; color: #444; }
      .stab.on { color: #188038; font-weight: 600; border-bottom: 3px solid #188038; background: #e6f4ea; }
      .tabsbar a { padding: 8px 10px; color: #444; }
      .tabsbar .sum { margin-left: auto; color: #5f6368; font-size: 12px; }
      .cover { background: rgba(255, 255, 255, .9); padding: 0; white-space: normal; }
      .cover table.ct { width: 100%; min-width: 0; table-layout: auto; font-size: 12px; line-height: 1.7; color: #202124; }
      .cover .ct td { border-right: 1px solid #e2e2e2; border-bottom: 1px solid #e2e2e2; padding: 1px 6px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 0; }
      .cover .ct td:nth-child(2) { width: 60%; }
    `,
    render(vm) {
      const rows = [];
      const cell = (html, cls = '') => `<td data-act="cell" class="${cls}">${html}</td>`;
      rows.push(`<tr class="hd"><td class="rh">1</td>${cell('Mã')}${cell('Ngày')}${cell('Nội dung')}${cell('Trạng thái')}${cell('Phụ trách')}${cell('Giờ')}</tr>`);
      let items;
      if (vm.panic) {
        items = Array.from({ length: 48 }, (_, i) => TASKS[i % TASKS.length] + (i >= TASKS.length ? ` (đợt ${Math.floor(i / TASKS.length) + 1})` : ''));
      } else {
        rows.push(`<tr class="tt"><td class="rh">2</td>${cell('')}${cell('')}${cell(esc(vm.title))}${cell('')}${cell('')}${cell('')}</tr>`);
        items = vm.images.length ? vm.images : vm.paras;
      }
      items.forEach((item, i) => {
        const [sc, sl] = STATUS[rnd(i + 3, STATUS.length)];
        const day = 20 - (Math.floor(i / 6) % 19);
        const content = typeof item === 'string' ? esc(item) : img(item, sheetCover(i));
        rows.push(`<tr><td class="rh">${rows.length + 1}</td>${cell('TK-' + (1201 + i))}${cell(`${pad(day)}/11/2026`)}${cell(content)}${cell(`<span class="st ${sc}">${sl}</span>`)}${cell(PEOPLE[rnd(i, PEOPLE.length)])}${cell((1 + rnd(i, 16) / 2).toFixed(1), 'num')}</tr>`);
      });
      const nav = vm.panic ? '' : `${vm.prev ? '<a data-act="prev">◀</a>' : ''}${vm.next ? '<a data-act="next">▶</a>' : ''}`;
      return `
        <div class="top">
          <div class="r1"><div class="logo">X</div><div><div class="fname">KPI_Theo_doi_2026</div>
          <div class="menu"><span>Tệp</span><span>Chỉnh sửa</span><span>Xem</span><span>Chèn</span><span>Định dạng</span><span>Dữ liệu</span><span>Công cụ</span></div></div></div>
          <div class="tools"><span>↶</span><span>↷</span><span>100%</span><span>₫</span><span>%</span><span>.0</span><span>123 ▾</span><span>Arial ▾</span><span>10</span><span><b>B</b></span><span><i>I</i></span></div>
          <div class="fbar"><div class="ref">D3</div><div class="fx">fx</div><div class="fval">=SUMIFS(G:G, E:E, "Hoàn thành")</div></div>
        </div>
        <div class="scroll" tabindex="-1"><table>
          <colgroup><col style="width:46px"><col style="width:84px"><col style="width:96px"><col><col style="width:120px"><col style="width:110px"><col style="width:60px"></colgroup>
          <thead><tr><th class="rh"></th><th>A</th><th>B</th><th>C</th><th>D</th><th>E</th><th>F</th></tr></thead>
          <tbody>${rows.join('')}</tbody></table></div>
        <div class="tabsbar">${nav}<span class="stab on">Tổng hợp</span><span class="stab">Tháng 11</span><span class="stab">Tháng 10</span><span class="stab">Dữ liệu gốc</span><span class="sum">Tổng: ${items.length} dòng</span></div>`;
    }
  };

  /* ------------------------------------------------------------ TERMINAL */

  const FAKE_LOG = (i) => {
    const ms = 8 + rnd(i, 240);
    const t = [
      `GET /api/v2/orders?page=${1 + rnd(i, 40)}&limit=20 200 ${ms}ms`,
      `POST /api/v2/payments/confirm 201 ${ms + 40}ms`,
      `[cache] hit ratio=0.9${rnd(i, 9)} keys=${18000 + rnd(i, 900)}`,
      `[queue] invoice.generate completed job=#${88000 + i}`,
      `GET /api/v2/products/sku-${1000 + rnd(i, 8999)} 200 ${ms}ms`,
      `[db] pool active=${2 + rnd(i, 10)} idle=${rnd(i, 6)} waiting=0`,
      `PATCH /api/v2/orders/${rnd(i * 7, 99999)}/status 200 ${ms}ms`,
      `[scheduler] cron:cancel-expired-orders affected=${rnd(i, 12)}`
    ];
    return t[rnd(i + 11, t.length)];
  };

  const terminal = {
    name: 'Terminal',
    title: 'deploy@prod-api-01: ~/app',
    icon: icon('#111111', '#3fb950', '>_'),
    css: `
      .app { background: #0d1117; color: #c9d1d9; font-family: Menlo, Consolas, "Ubuntu Mono", monospace; }
      .bar { height: 28px; background: #2b2b2b; color: #bbb; font: 12px -apple-system, "Segoe UI", sans-serif; flex: none; display: flex; align-items: center; justify-content: center; position: relative; }
      .dots { position: absolute; left: 12px; display: flex; gap: 8px; }
      .dots i { width: 12px; height: 12px; border-radius: 50%; display: block; }
      .scroll { padding: 10px 16px 45vh; }
      .l { white-space: pre-wrap; word-break: break-word; padding-left: 31ch; text-indent: -31ch; }
      .cmd { padding: 0; text-indent: 0; margin: 4px 0; }
      .im { margin: 2px 0 8px; }
      .cover { background: rgba(13, 17, 23, .88); color: #c9d1d9; font-size: .88em; line-height: 1.5; padding: 8px 10px; }
      .ts { color: #6e7681; } .i { color: #3fb950; } .w { color: #d29922; } .d { color: #58a6ff; } .src { color: #a371f7; }
      .pr { color: #3fb950; } .path { color: #58a6ff; }
      a { color: #58a6ff; }
    `,
    render(vm) {
      const out = [];
      const prompt = (cmd) => `<div class="l cmd"><span class="pr">deploy@prod-api-01</span>:<span class="path">~/app</span>$ ${cmd}</div>`;
      const line = (i, lvl, text) => {
        const cls = lvl === 'WARN' ? 'w' : lvl === 'DEBUG' ? 'd' : 'i';
        out.push(`<div class="l"><span class="ts">${clock(i)}</span> <span class="${cls}">${lvl.padEnd(5)}</span> <span class="src">[worker-${1 + rnd(i, 4)}]</span> ${text}</div>`);
      };
      out.push(prompt('kubectl logs -f deploy/order-api --tail=200'));
      if (vm.panic) {
        for (let i = 0; i < 90; i++) line(i, rnd(i, 13) === 0 ? 'WARN' : rnd(i, 5) === 0 ? 'DEBUG' : 'INFO', esc(FAKE_LOG(i)));
      } else {
        line(0, 'INFO', `<b>${esc(vm.title)}</b>`);
        vm.paras.forEach((p, i) => {
          line(i + 1, 'INFO', esc(p));
          if (i % 10 === 9) line(i + 1, 'DEBUG', esc(FAKE_LOG(i)));
        });
        vm.images.forEach((im, i) => {
          out.push(prompt(`imgcat ./screenshots/grafana_${pad(i + 1, 3)}.png`));
          const cover = Array.from({ length: 70 }, (_, k) => {
            const j = i * 70 + k;
            return `<span class="ts">${clock(j, 10 * 3600)}</span> <span class="i">INFO </span> ${esc(FAKE_LOG(j))}`;
          }).join('\n');
          out.push(`<div class="im">${img(im, cover)}</div>`);
        });
        const nav = [];
        if (vm.prev) nav.push('<a data-act="prev">./prev.sh</a>');
        if (vm.next) nav.push('<a data-act="next">./next.sh</a>');
        if (nav.length) out.push(prompt(nav.join('  ')));
      }
      return `
        <div class="bar"><div class="dots"><i style="background:#ff5f57"></i><i style="background:#febc2e"></i><i style="background:#28c840"></i></div>deploy@prod-api-01: ~/app — ssh — 160×48</div>
        <div class="scroll" tabindex="-1">${out.join('')}</div>`;
    }
  };

  SR.themes = { code, doc, sheet, terminal };
})();
