'use strict';

(() => {
  const STORAGE_KEY = 'dieu-uoc-tet:v1';
  const DAY = 86400000;
  const MIN_YEAR = 2000;
  const MAX_YEAR = 2100;
  const UPCOMING_TET_DAYS = 60;

  // Ngày mùng 1 Tết (âm lịch Việt Nam)
  const TET_DATES = {
    2020: '2020-01-25', 2021: '2021-02-12', 2022: '2022-02-01', 2023: '2023-01-22',
    2024: '2024-02-10', 2025: '2025-01-29', 2026: '2026-02-17', 2027: '2027-02-06',
    2028: '2028-01-26', 2029: '2029-02-13', 2030: '2030-02-03', 2031: '2031-01-23',
    2032: '2032-02-11', 2033: '2033-01-31', 2034: '2034-02-19', 2035: '2035-02-08',
  };
  const CAN = ['Canh', 'Tân', 'Nhâm', 'Quý', 'Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ'];
  const CHI = ['Thân', 'Dậu', 'Tuất', 'Hợi', 'Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi'];
  const ZODIAC = ['🐒', '🐓', '🐕', '🐖', '🐀', '🐃', '🐅', '🐈', '🐉', '🐍', '🐎', '🐐'];

  const CATEGORIES = {
    health: { label: 'Sức khỏe', icon: '💪', color: '#2e9e5b' },
    family: { label: 'Gia đình', icon: '🏠', color: '#e67e22' },
    career: { label: 'Sự nghiệp', icon: '💼', color: '#2f6fd6' },
    money: { label: 'Tài chính', icon: '💰', color: '#d4a017' },
    study: { label: 'Học tập', icon: '📚', color: '#8e44ad' },
    love: { label: 'Tình cảm', icon: '❤️', color: '#e0457b' },
    travel: { label: 'Du lịch', icon: '✈️', color: '#16a2a8' },
    other: { label: 'Khác', icon: '✨', color: '#7f8c8d' },
  };
  const STATUS = { pending: 'Đang ước', done: 'Đã thành', missed: 'Chưa thành', carried: 'Chuyển sang năm sau' };

  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (sel) => document.querySelector(sel);

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'style') node.style.cssText = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat()) if (c != null && c !== false) node.append(c);
    return node;
  }

  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
  }

  // ---------- Năm âm lịch ----------
  const canChi = (y) => `${CAN[y % 10]} ${CHI[y % 12]}`;
  const zodiac = (y) => ZODIAC[y % 12];
  const tetDate = (y) => (TET_DATES[y] ? new Date(`${TET_DATES[y]}T00:00:00`) : null);
  const approxTet = (y) => tetDate(y) || new Date(y, 1, 1);

  // Năm mặc định: năm âm lịch hiện tại, hoặc năm tới nếu Tết đã cận kề.
  function defaultYear(now = new Date()) {
    const y = now.getFullYear();
    const current = now >= approxTet(y) ? y : y - 1;
    return approxTet(current + 1) - now <= UPCOMING_TET_DAYS * DAY ? current + 1 : current;
  }

  // ---------- Dữ liệu ----------
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const emptyState = () => ({ version: 1, wishes: [], yearNotes: {}, reviewed: [] });

  function normalize(data) {
    if (!data || !Array.isArray(data.wishes)) throw new Error('Dữ liệu không hợp lệ');
    const s = emptyState();
    s.wishes = data.wishes
      .filter((w) => w && typeof w.title === 'string' && Number.isInteger(w.year))
      .map((w) => ({
        id: String(w.id || uid()),
        year: w.year,
        title: w.title.slice(0, 60),
        content: typeof w.content === 'string' ? w.content.slice(0, 1000) : '',
        category: CATEGORIES[w.category] ? w.category : 'other',
        status: STATUS[w.status] ? w.status : 'pending',
        reflection: typeof w.reflection === 'string' ? w.reflection.slice(0, 200) : '',
        carriedFrom: w.carriedFrom ? String(w.carriedFrom) : null,
        createdAt: typeof w.createdAt === 'string' ? w.createdAt : new Date().toISOString(),
        doneAt: typeof w.doneAt === 'string' ? w.doneAt : null,
      }));
    if (data.yearNotes && typeof data.yearNotes === 'object') {
      for (const [k, v] of Object.entries(data.yearNotes)) if (typeof v === 'string') s.yearNotes[k] = v;
    }
    s.reviewed = Array.isArray(data.reviewed) ? data.reviewed.filter(Number.isInteger) : [];
    return s;
  }

  function load() {
    let raw = null;
    try {
      raw = localStorage.getItem(STORAGE_KEY);
      return raw ? normalize(JSON.parse(raw)) : emptyState();
    } catch {
      // Giữ lại bản lỗi để không mất dữ liệu khi lưu đè.
      if (raw) try { localStorage.setItem(`${STORAGE_KEY}:loi-${Date.now()}`, raw); } catch { /* bỏ qua */ }
      return emptyState();
    }
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      toast('⚠️ Không lưu được vào trình duyệt. Hãy sao lưu ra file!');
    }
  }

  let state = load();
  let year = defaultYear();
  let viewingId = null;
  let editingId = null;
  let reviewYear = null;

  const findWish = (id) => state.wishes.find((w) => w.id === id);
  const wishesOf = (y) => state.wishes
    .filter((w) => w.year === y)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  function newWish(y, { title, content = '', category = 'other' }) {
    return {
      id: uid(), year: y, title, content, category,
      status: 'pending', reflection: '', carriedFrom: null,
      createdAt: new Date().toISOString(), doneAt: null,
    };
  }

  // ---------- Pháo hoa ----------
  const fireworks = (() => {
    const canvas = $('#fireworks');
    const ctx = canvas.getContext('2d');
    const colors = ['#ffc300', '#ff3b3b', '#f72585', '#ff8c00', '#e0115f', '#ffd166', '#c51d8a', '#00b4d8'];
    const pick = () => colors[Math.floor(Math.random() * colors.length)];
    let rockets = [];
    let sparks = [];
    let raf = null;
    let until = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = innerWidth * dpr;
      canvas.height = innerHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    function launch() {
      rockets.push({
        x: innerWidth * (0.15 + Math.random() * 0.7), y: innerHeight,
        vx: (Math.random() - 0.5) * 2, vy: -(innerHeight / 75 + Math.random() * 4),
        ty: innerHeight * (0.12 + Math.random() * 0.3), color: pick(),
      });
    }
    function explode(r) {
      const n = 60 + Math.floor(Math.random() * 40);
      const color = pick();
      for (let i = 0; i < n; i++) {
        const a = (Math.PI * 2 * i) / n;
        const sp = 1.5 + Math.random() * 4.5;
        sparks.push({
          x: r.x, y: r.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: 1, decay: 0.01 + Math.random() * 0.012, color: Math.random() < 0.2 ? '#ffe066' : color,
        });
      }
    }
    function dot(x, y, r, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    function tick() {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(0, 0, innerWidth, innerHeight);
      ctx.globalCompositeOperation = 'source-over';

      rockets = rockets.filter((r) => {
        r.x += r.vx; r.y += r.vy; r.vy += 0.12;
        dot(r.x, r.y, 2.5, r.color);
        if (r.vy >= -1 || r.y <= r.ty) { explode(r); return false; }
        return true;
      });
      sparks = sparks.filter((p) => {
        p.vx *= 0.98; p.vy = p.vy * 0.98 + 0.05;
        p.x += p.vx; p.y += p.vy; p.life -= p.decay;
        if (p.life <= 0) return false;
        ctx.globalAlpha = p.life;
        dot(p.x, p.y, 2.4, p.color);
        ctx.globalAlpha = 1;
        return true;
      });

      const active = performance.now() < until;
      if (active && Math.random() < 0.06) launch();
      if (active || rockets.length || sparks.length) {
        raf = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, innerWidth, innerHeight);
        canvas.classList.remove('on');
        raf = null;
      }
    }
    return {
      burst(ms = 2500) {
        if (reducedMotion) return;
        if (!raf) resize();
        canvas.classList.add('on');
        until = Math.max(until, performance.now() + ms);
        for (let i = 0; i < 3; i++) setTimeout(launch, i * 220);
        if (!raf) raf = requestAnimationFrame(tick);
      },
    };
  })();

  // ---------- Cành đào ----------
  const SVGNS = 'http://www.w3.org/2000/svg';
  const MAIN_BRANCH = 'M -30 92 C 150 50, 330 150, 520 118 S 820 50, 1030 104';
  const TWIGS = [
    ['M 40 84 C 30 60, 15 45, -10 35', 6],
    ['M 120 72 C 140 42, 150 26, 185 12', 7],
    ['M 220 84 C 240 60, 232 40, 252 20', 4],
    ['M 300 112 C 322 72, 352 46, 412 32', 8],
    ['M 380 122 C 400 98, 420 88, 448 82', 4],
    ['M 470 122 C 480 102, 498 92, 505 66', 3],
    ['M 560 112 C 592 72, 632 54, 692 46', 7],
    ['M 640 98 C 650 70, 668 55, 662 28', 4],
    ['M 780 66 C 802 40, 832 28, 878 24', 6],
    ['M 900 76 C 932 60, 962 58, 1010 40', 5],
  ];
  let yOnBranch = () => 100;

  function svgEl(tag, attrs = {}) {
    const n = document.createElementNS(SVGNS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  }

  function mulberry32(a) {
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function buildTree() {
    const branches = $('#branches');
    const blossoms = $('#blossoms');
    const bark = '#4a2a1d';
    const addPath = (d, w, extra = {}) => {
      const p = svgEl('path', { d, fill: 'none', stroke: bark, 'stroke-width': w, 'stroke-linecap': 'round', ...extra });
      branches.append(p);
      return p;
    };

    const twigs = TWIGS.map(([d, w]) => addPath(d, w));
    const main = addPath(MAIN_BRANCH, 12);
    addPath(MAIN_BRANCH, 18, { pathLength: 100, 'stroke-dasharray': '72 100' });
    addPath(MAIN_BRANCH, 24, { pathLength: 100, 'stroke-dasharray': '40 100' });
    addPath(MAIN_BRANCH, 3, { stroke: '#7a4b35', opacity: 0.6, transform: 'translate(0 -5)' });

    // Bảng tra y theo x trên cành chính để treo thẻ.
    const L = main.getTotalLength();
    const pts = [];
    for (let i = 0; i <= 300; i++) {
      const p = main.getPointAtLength((L * i) / 300);
      pts.push([p.x, p.y]);
    }
    yOnBranch = (x) => {
      for (let i = 1; i < pts.length; i++) {
        if (pts[i][0] >= x) {
          const [x0, y0] = pts[i - 1];
          const [x1, y1] = pts[i];
          return y0 + (y1 - y0) * ((x - x0) / (x1 - x0 || 1));
        }
      }
      return pts[pts.length - 1][1];
    };

    const rand = mulberry32(20270206);
    const scatter = (path, count, spread) => {
      const len = path.getTotalLength();
      for (let i = 0; i < count; i++) {
        const p = path.getPointAtLength(rand() * len);
        const x = p.x + (rand() - 0.5) * spread;
        const y = p.y + (rand() - 0.5) * spread - 4;
        const r = rand();
        const kind = r < 0.12 ? '#leaf' : r < 0.32 ? '#bud' : '#flower';
        const scale = kind === '#flower' ? 0.8 + rand() * 0.9 : 0.8 + rand() * 0.5;
        blossoms.append(svgEl('use', {
          href: kind,
          transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${Math.round(rand() * 360)}) scale(${scale.toFixed(2)})`,
        }));
      }
    };
    scatter(main, 60, 30);
    twigs.forEach((t) => scatter(t, Math.max(4, Math.round(t.getTotalLength() / 18)), 18));
  }

  // Vị trí treo thẻ: nhiều hàng với độ dài dây khác nhau, so le để không chồng lên nhau.
  const SLOT_LAYOUTS = {
    normal: { sp: 85, lens: [18, 148, 278] },
    dense: { sp: 62, lens: [14, 98, 182, 266] },
  };
  function makeSlots(dense) {
    const { sp, lens } = dense ? SLOT_LAYOUTS.dense : SLOT_LAYOUTS.normal;
    const perRow = Math.floor(840 / sp) + 1;
    const slots = [];
    lens.forEach((len, row) => {
      const count = row % 2 ? perRow - 1 : perRow;
      const start = 500 - ((count - 1) * sp) / 2;
      for (let i = 0; i < count; i++) {
        const x = start + i * sp;
        slots.push({ x, y: yOnBranch(x), len, row });
      }
    });
    const byCenter = (a, b) => Math.abs(a.x - 500) - Math.abs(b.x - 500) || a.row - b.row;
    // Hai hàng đầu xen kẽ, ưu tiên hàng sát cành và gần giữa.
    const score = (s) => Math.abs(s.x - 500) + s.row * 60;
    return [
      ...slots.filter((s) => s.row < 2).sort((a, b) => score(a) - score(b)),
      ...slots.filter((s) => s.row >= 2).sort((a, b) => a.row - b.row || byCenter(a, b)),
    ];
  }

  // ---------- Hiển thị ----------
  function heroSubtitle(y, list) {
    const t = tetDate(y);
    if (t) {
      const now = new Date();
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const days = Math.round((t - today) / DAY);
      if (days > 0) return `Còn ${days} ngày nữa là đến Tết ${canChi(y)} (${t.toLocaleDateString('vi-VN')})`;
      if (days === 0) return `🎉 Chúc mừng năm mới ${canChi(y)}! Vạn sự như ý!`;
    }
    if (!list.length) return 'Cành đào đang chờ những điều ước đầu tiên của năm.';
    const done = list.filter((w) => w.status === 'done').length;
    return `${list.length} điều ước · ${done} đã thành hiện thực`;
  }

  function renderTags(list) {
    const normalCount = makeSlots(false).length;
    const dense = list.length > normalCount;
    const slots = makeSlots(dense);
    $('#stage').classList.toggle('dense', dense);

    const tags = list.map((w, i) => {
      const lap = Math.floor(i / slots.length);
      const base = slots[i % slots.length];
      const slot = { ...base, x: base.x + lap * 22, len: base.len + lap * 30 };
      const c = CATEGORIES[w.category];
      const amp = (4.5 * 60) / (slot.len + 60);
      const style = [
        `left:${slot.x / 10}%`, `top:${slot.y / 6.4}%`,
        `--len:${slot.len / 10}cqw`, `--cat:${c.color}`, `--z:${10 - slot.row}`,
        `--amp:${amp.toFixed(2)}deg`, `--delay:${(-((i * 0.77) % 4)).toFixed(2)}s`,
        `--dur:${(3 + (i % 5) * 0.35).toFixed(2)}s`,
      ].join(';');
      const seal = w.status === 'done' ? el('span', { class: 'seal', text: 'Đã thành' })
        : w.status === 'carried' ? el('span', { class: 'seal carried', text: '➡ Năm sau' }) : null;

      return el('button', {
        type: 'button', class: `tag ${w.status}`, 'data-id': w.id, style,
        'aria-label': `${w.title} (${c.label}, ${STATUS[w.status]})`,
        onclick: () => openView(w.id),
      }, el('span', { class: 'swing' },
        el('span', { class: 'knot' }),
        el('span', { class: 'string' }),
        el('span', { class: 'card' },
          el('span', { class: 'ico', text: c.icon }),
          el('span', { class: 'ttl', text: w.title }),
          seal)));
    });
    $('#tags').replaceChildren(...tags);
    $('#emptyHint').hidden = list.length > 0;
  }

  function renderList(list) {
    $('#listSection').hidden = list.length === 0;
    const done = list.filter((w) => w.status === 'done').length;
    $('#listCount').textContent = `(${done}/${list.length} đã thành)`;
    $('#wishList').replaceChildren(...list.map((w) => {
      const c = CATEGORIES[w.category];
      return el('li', {}, el('button', { type: 'button', class: 'wish-row', onclick: () => openView(w.id) },
        el('span', { class: 'dot', style: `--cat:${c.color}`, text: c.icon }),
        el('span', { class: 'wr-title', text: w.title }),
        el('span', { class: `pill ${w.status}`, text: STATUS[w.status] })));
    }));
  }

  function render() {
    const list = wishesOf(year);
    $('#yearCanChi').textContent = `${zodiac(year)} ${canChi(year)}`;
    $('#yearNum').textContent = `Năm ${year}`;
    $('#prevYear').disabled = year <= MIN_YEAR;
    $('#nextYear').disabled = year >= MAX_YEAR;
    $('#heroTitle').textContent = `Xuân ${canChi(year)} ${year}`;
    $('#heroSub').textContent = heroSubtitle(year, list);
    document.title = `Điều Ước Tết ${canChi(year)}`;

    renderTags(list);
    renderList(list);

    const note = state.yearNotes[year];
    $('#yearNoteSection').hidden = !note;
    $('#yearNote').textContent = note || '';

    const reviewBtn = $('#reviewBtn');
    reviewBtn.hidden = wishesOf(year - 1).length === 0;
    reviewBtn.textContent = `🔁 Nhìn lại năm ${canChi(year - 1)}`;
  }

  function flyIn(id) {
    if (reducedMotion) return;
    const tag = document.querySelector(`.tag[data-id="${CSS.escape(id)}"]`);
    if (!tag) return;
    const r = tag.getBoundingClientRect();
    const dx = innerWidth / 2 - (r.left + r.width / 2);
    const dy = innerHeight * 0.8 - (r.top + r.height / 2);
    tag.animate([
      { transform: `translate(${dx}px, ${dy}px) scale(1.8) rotate(-10deg)`, opacity: 0 },
      { opacity: 1, offset: 0.3 },
      { transform: 'none', opacity: 1 },
    ], { duration: 1100, easing: 'cubic-bezier(.2,.75,.25,1)' });
  }

  // ---------- Thêm / sửa ----------
  function buildCategoryChips() {
    $('#catChips').replaceChildren(...Object.entries(CATEGORIES).map(([key, c]) =>
      el('label', { style: `--c:${c.color}` },
        el('input', { type: 'radio', name: 'category', value: key }),
        el('span', { text: `${c.icon} ${c.label}` }))));
  }

  function openWishDialog(id = null) {
    const w = id ? findWish(id) : null;
    editingId = w ? w.id : null;
    const f = $('#wishForm');
    f.reset();
    $('#wishDialogTitle').textContent = w ? 'Sửa điều ước' : `Điều ước Xuân ${canChi(year)}`;
    $('#wishSubmit').textContent = w ? '💾 Lưu' : '🧧 Treo lên cành';
    f.elements.wishTitle.value = w ? w.title : '';
    f.elements.wishContent.value = w ? w.content : '';
    f.elements.category.value = w ? w.category : 'health';
    $('#wishDialog').showModal();
    f.elements.wishTitle.focus();
  }

  $('#wishForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const f = e.target;
    const title = f.elements.wishTitle.value.trim();
    if (!title) {
      f.elements.wishTitle.focus();
      toast('Hãy viết điều ước của bạn nhé!');
      return;
    }
    const data = {
      title,
      content: f.elements.wishContent.value.trim(),
      category: CATEGORIES[f.elements.category.value] ? f.elements.category.value : 'other',
    };
    $('#wishDialog').close();

    const existing = editingId && findWish(editingId);
    if (existing) {
      Object.assign(existing, data);
      save();
      render();
      toast('Đã lưu thay đổi');
      return;
    }
    const w = newWish(year, data);
    state.wishes.push(w);
    save();
    render();
    flyIn(w.id);
    setTimeout(() => fireworks.burst(2200), 650);
    toast('Đã treo điều ước lên cành đào 🌸');
  });

  // ---------- Xem chi tiết ----------
  const fmtDate = (iso) => new Date(iso).toLocaleDateString('vi-VN');

  function openView(id) {
    const w = findWish(id);
    if (!w) return;
    viewingId = id;
    const c = CATEGORIES[w.category];
    $('.wish-card').style.setProperty('--cat', c.color);
    $('#vCat').textContent = `${c.icon} ${c.label} · Xuân ${canChi(w.year)} ${w.year}`;
    $('#vTitle').textContent = w.title;
    const content = $('#vContent');
    content.textContent = w.content || 'Chưa có mô tả chi tiết.';
    content.classList.toggle('empty', !w.content);

    const refl = $('#vReflection');
    refl.hidden = !w.reflection;
    refl.textContent = w.reflection ? `💭 ${w.reflection}` : '';

    const meta = [`Treo ngày ${fmtDate(w.createdAt)}`];
    if (w.carriedFrom) {
      const src = findWish(w.carriedFrom);
      meta.push(`Chuyển tiếp từ năm ${canChi(src ? src.year : w.year - 1)}`);
    }
    if (w.status === 'done' && w.doneAt) meta.push(`Thành hiện thực ngày ${fmtDate(w.doneAt)}`);
    $('#vMeta').textContent = meta.join(' · ');

    const stamp = $('#vStamp');
    stamp.hidden = w.status === 'pending';
    stamp.textContent = STATUS[w.status];
    stamp.classList.toggle('muted-stamp', w.status !== 'done');

    const toggle = $('#vToggle');
    toggle.hidden = w.status === 'carried';
    toggle.textContent = w.status === 'done' ? '↩️ Bỏ đánh dấu' : '✅ Đã thành hiện thực';
    $('#viewDialog').showModal();
    (toggle.hidden ? $('#vEdit') : toggle).focus();
  }

  $('#vToggle').addEventListener('click', () => {
    const w = findWish(viewingId);
    if (!w) return;
    const becameDone = w.status !== 'done';
    w.status = becameDone ? 'done' : 'pending';
    w.doneAt = becameDone ? new Date().toISOString() : null;
    save();
    $('#viewDialog').close();
    render();
    if (becameDone) {
      fireworks.burst(3000);
      playFireworksSound();
      toast('Chúc mừng! Điều ước đã thành hiện thực 🎉');
    }
  });

  $('#vEdit').addEventListener('click', () => {
    $('#viewDialog').close();
    openWishDialog(viewingId);
  });

  $('#vDelete').addEventListener('click', () => {
    const w = findWish(viewingId);
    if (!w || !confirm(`Xóa điều ước "${w.title}"?`)) return;
    state.wishes = state.wishes.filter((x) => x.id !== w.id);
    // Xóa bản chuyển tiếp thì trả điều ước gốc về "Chưa thành".
    const src = w.carriedFrom && findWish(w.carriedFrom);
    if (src && src.status === 'carried') src.status = 'missed';
    save();
    $('#viewDialog').close();
    render();
    toast('Đã xóa điều ước');
  });

  // ---------- Nhìn lại năm cũ ----------
  function openReview() {
    const ry = year - 1;
    const list = wishesOf(ry);
    if (!list.length) return;
    reviewYear = ry;
    $('#reviewTitle').textContent = `Nhìn lại năm ${canChi(ry)} ${ry}`;

    $('#reviewList').replaceChildren(...list.map((w) => {
      const c = CATEGORIES[w.category];
      const choices = w.status === 'carried'
        ? el('p', { class: 'muted', style: 'margin:0', text: `➡️ Đã chuyển sang năm ${canChi(ry + 1)}` })
        : el('div', { class: 'seg', role: 'radiogroup', 'aria-label': `Kết quả: ${w.title}` },
          [['done', '✅ Đã thành'], ['missed', '❌ Chưa thành'], ['carry', `➡️ Chuyển sang ${ry + 1}`]].map(([v, label]) =>
            el('label', {},
              el('input', { type: 'radio', name: `r-${w.id}`, value: v, checked: w.status === v }),
              el('span', { text: label }))));
      return el('li', { class: 'review-item' },
        el('div', { class: 'ri-head' },
          el('span', { class: 'dot', style: `--cat:${c.color}`, text: c.icon }),
          el('strong', { text: w.title })),
        choices,
        el('input', {
          type: 'text', class: 'input', name: `note-${w.id}`, maxlength: 200,
          placeholder: 'Ghi chú, cảm nghĩ ngắn (tùy chọn)', value: w.reflection,
        }));
    }));
    $('#reviewForm').elements.yearNote.value = state.yearNotes[ry] || '';
    $('#reviewDialog').showModal();
  }

  $('#reviewForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const ry = reviewYear;
    let done = 0;
    let newlyDone = 0;
    let carried = 0;
    for (const w of wishesOf(ry)) {
      w.reflection = String(fd.get(`note-${w.id}`) || '').trim();
      if (w.status === 'carried') continue;
      const choice = fd.get(`r-${w.id}`);
      if (choice === 'done') {
        if (w.status !== 'done') {
          w.doneAt = new Date().toISOString();
          newlyDone++;
        }
        w.status = 'done';
        done++;
      } else if (choice === 'missed') {
        w.status = 'missed';
        w.doneAt = null;
      } else if (choice === 'carry') {
        w.status = 'carried';
        w.doneAt = null;
        state.wishes.push({ ...newWish(ry + 1, w), carriedFrom: w.id });
        carried++;
      }
    }
    const note = String(fd.get('yearNote') || '').trim();
    if (note) state.yearNotes[ry] = note;
    else delete state.yearNotes[ry];
    if (!state.reviewed.includes(ry)) state.reviewed.push(ry);

    save();
    $('#reviewDialog').close();
    year = ry + 1;
    render();
    if (done) fireworks.burst(2500);
    if (newlyDone) playFireworksSound();
    const parts = [`${done} điều đã thành`];
    if (carried) parts.push(`${carried} điều chuyển sang năm ${canChi(ry + 1)}`);
    toast(`Đã nhìn lại năm ${canChi(ry)}: ${parts.join(', ')}`);
  });

  // ---------- Nhạc nền & âm thanh ----------
  const audio = $('#bgm');
  audio.volume = 0.45;
  const fireworksSound = $('#sfxFireworks');
  function setMusicUI(on) {
    const btn = $('#musicBtn');
    btn.textContent = on ? '🎵' : '🔇';
    btn.title = on ? 'Tắt nhạc' : 'Bật nhạc';
    btn.setAttribute('aria-pressed', String(on));
  }
  // Một số trình duyệt không phát được audio trực tiếp qua file:// — dự phòng bằng cách nạp file vào bộ nhớ.
  async function playAudio(media) {
    try {
      await media.play();
    } catch (err) {
      if (media.src.startsWith('blob:')) throw err;
      const res = await fetch(media.getAttribute('src'));
      if (!res.ok) throw err;
      media.src = URL.createObjectURL(await res.blob());
      await media.play();
    }
  }
  function playFireworksSound() {
    fireworksSound.currentTime = 0;
    playAudio(fireworksSound).catch(() => { /* thiếu file âm thanh thì chỉ bắn pháo hoa */ });
  }
  $('#musicBtn').addEventListener('click', async () => {
    if (!audio.paused) {
      audio.pause();
      setMusicUI(false);
      return;
    }
    try {
      await playAudio(audio);
      setMusicUI(true);
    } catch {
      setMusicUI(false);
      toast('Chưa có nhạc: hãy đặt file vào assets/nhac-tet.mp3');
    }
  });

  // ---------- Sao lưu / khôi phục ----------
  $('#exportBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = el('a', { href: URL.createObjectURL(blob), download: `dieu-uoc-tet-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Đã xuất file sao lưu');
  });

  $('#importBtn').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const data = normalize(JSON.parse(await file.text()));
      if (!confirm(`Thay thế toàn bộ dữ liệu hiện tại bằng ${data.wishes.length} điều ước trong file?`)) return;
      state = data;
      save();
      render();
      toast('Đã khôi phục dữ liệu');
    } catch {
      toast('File không hợp lệ');
    }
  });

  // ---------- Khởi động ----------
  document.querySelectorAll('dialog').forEach((d) => {
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  });
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-close]');
    if (btn) btn.closest('dialog').close();
  });
  $('#addBtn').addEventListener('click', () => openWishDialog());
  $('#reviewBtn').addEventListener('click', openReview);
  $('#prevYear').addEventListener('click', () => { if (year > MIN_YEAR) { year--; render(); } });
  $('#nextYear').addEventListener('click', () => { if (year < MAX_YEAR) { year++; render(); } });

  buildTree();
  buildCategoryChips();
  render();

  const prev = year - 1;
  if (!state.reviewed.includes(prev) && wishesOf(prev).some((w) => w.status === 'pending')) {
    setTimeout(openReview, 800);
  }
  const tet = tetDate(year);
  if (tet && new Date().toDateString() === tet.toDateString()) setTimeout(() => fireworks.burst(5000), 600);
})();
