(function () {
  'use strict';

  let DATA = null;
  const CART_KEY = 'spx_cart';
  let cart = loadCart();

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#039;');
  }

  function priceNumber(price) {
    const digits = String(price == null ? '' : price).replace(/[^\d]/g, '');
    return digits ? parseInt(digits, 10) : 0;
  }

  function formatPrice(price, currency) {
    if (price === '' || price == null) return '';
    const num = String(price).replace(/\s/g, '');
    if (/^\d+$/.test(num)) return Number(num).toLocaleString('ru-RU') + ' ' + (currency || '₽');
    return esc(price) + (currency ? ' ' + esc(currency) : '');
  }

  function formatSum(sum, currency) {
    return Number(sum || 0).toLocaleString('ru-RU') + ' ' + (currency || '₽');
  }

  function toEmbed(url) {
    if (!url) return null;
    const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
    if (yt) return { type: 'iframe', src: 'https://www.youtube.com/embed/' + yt[1] };
    const vm = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (vm) return { type: 'iframe', src: 'https://player.vimeo.com/video/' + vm[1] };
    if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) return { type: 'video', src: url };
    if (/\.pdf(\?.*)?$/i.test(url)) return { type: 'pdf', src: url };
    return { type: 'iframe', src: url };
  }

  function normalizeLink(val, base) {
    if (/^https?:\/\//i.test(val)) return val;
    if (base.includes('wa.me')) return base + val.replace(/[^\d]/g, '');
    return base + val.replace(/^@/, '');
  }

  // ---------- Загрузка данных ----------
  async function loadData() {
    try {
      const res = await fetch('/api/data');
      DATA = await res.json();
      applyTheme();
      render();
    } catch (e) {
      console.error('Не удалось загрузить данные', e);
    }
  }

  function applyTheme() {
    const theme = (DATA.site && DATA.site.theme) === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    if (window.SpaceBG) {
      if (theme === 'light') window.SpaceBG.disable();
      else window.SpaceBG.enable();
    }
  }

  function render() {
    renderHeader();
    renderBanners();
    renderAbout();
    renderCatalog();
    renderNavCatalog();
    renderInstructions();
    renderContacts();
    updateCartCount();
    initReveal();
    observeSections();
  }

  // ---------- Шапка ----------
  function renderHeader() {
    const h = DATA.header || {};
    const title = (DATA.site && DATA.site.title) || 'SPACEXTEN';
    $('#brand-name').textContent = title;
    $('#hero-badge').textContent = h.badge || '';
    $('#hero-badge').style.display = h.badge ? '' : 'none';
    $('#hero-title').textContent = h.title || '';
    $('#hero-title').style.display = h.title ? '' : 'none';
    $('#hero-subtitle').textContent = h.subtitle || '';
    $('#hero-subtitle').style.display = h.subtitle ? '' : 'none';
    const bg = $('#hero-bg');
    if (h.image) { bg.style.backgroundImage = `url('${esc(h.image)}')`; bg.classList.add('has-image'); }
    else { bg.style.backgroundImage = ''; bg.classList.remove('has-image'); }
    document.title = title + ' — профессиональное оборудование';
  }

  // ---------- Баннеры (слайдер) ----------
  let slider = { timer: null, idx: 0, slides: [], variant: '' };

  function pickBannerSet() {
    const b = DATA.banners || { desktop: [], mobile: [] };
    const isMobile = window.matchMedia('(max-width: 680px)').matches;
    const primary = isMobile ? b.mobile : b.desktop;
    const fallback = isMobile ? b.desktop : b.mobile;
    const list = (primary && primary.length) ? primary : (fallback || []);
    return { list, variant: isMobile ? 'mobile' : 'desktop' };
  }

  function renderBanners() {
    const { list, variant } = pickBannerSet();
    const sliderEl = $('#banner-slider');
    const track = $('#slider-track');
    const dots = $('#slider-dots');

    if (slider.timer) { clearInterval(slider.timer); slider.timer = null; }
    slider.idx = 0; slider.slides = list; slider.variant = variant;

    if (!list.length) { sliderEl.style.display = 'none'; return; }
    sliderEl.style.display = '';

    track.innerHTML = list.map((src) => `<div class="slide" style="background-image:url('${esc(src)}')"></div>`).join('');
    dots.innerHTML = list.length > 1
      ? list.map((_, i) => `<button class="slider__dot ${i === 0 ? 'active' : ''}" data-i="${i}" aria-label="Слайд ${i + 1}"></button>`).join('')
      : '';
    const showArrows = list.length > 1;
    $('#slider-prev').style.display = showArrows ? '' : 'none';
    $('#slider-next').style.display = showArrows ? '' : 'none';

    function go(n) {
      slider.idx = (n + list.length) % list.length;
      track.style.transform = `translateX(-${slider.idx * 100}%)`;
      $$('#slider-dots .slider__dot').forEach((d, i) => d.classList.toggle('active', i === slider.idx));
    }
    function next() { go(slider.idx + 1); }
    function prev() { go(slider.idx - 1); }
    function restart() { if (slider.timer) clearInterval(slider.timer); if (list.length > 1) slider.timer = setInterval(next, 5000); }

    $('#slider-next').onclick = () => { next(); restart(); };
    $('#slider-prev').onclick = () => { prev(); restart(); };
    $$('#slider-dots .slider__dot').forEach((d) => d.addEventListener('click', () => { go(Number(d.dataset.i)); restart(); }));
    restart(); go(0);
  }

  // ---------- О компании ----------
  function renderAbout() {
    const a = DATA.about || {};
    $('#about-title').textContent = a.title || 'О компании';
    $('#about-text').textContent = a.text || '';
    $('#about-features').innerHTML = (a.features || []).map((f) => `
      <div class="feature reveal">
        <h3>${esc(f.title)}</h3>
        <p>${esc(f.text)}</p>
      </div>`).join('');
  }

  // ---------- Навигация: выпадающий Каталог ----------
  function renderNavCatalog() {
    const cats = DATA.productCategories || [];
    const menu = $('#nav-catalog-menu');
    const opts = [{ id: '__all', name: 'Все товары' }].concat(cats.map((c) => ({ id: c.id, name: c.name })));
    menu.innerHTML = opts.map((o) => `<button class="nav__menu-item" data-cat="${esc(o.id)}">${esc(o.name)}</button>`).join('');
    $$('#nav-catalog-menu .nav__menu-item').forEach((b) => b.addEventListener('click', () => {
      activeCatId = b.dataset.cat;
      searchTerm = '';
      $('#catalog-search').value = '';
      renderCatalog();
      closeCatalogDropdown();
      closeMobileNav();
      document.getElementById('catalog').scrollIntoView({ behavior: 'smooth' });
    }));
  }

  function openCatalogDropdown() { $('#nav-catalog-dd').classList.add('open'); $('#nav-catalog-btn').setAttribute('aria-expanded', 'true'); }
  function closeCatalogDropdown() { $('#nav-catalog-dd').classList.remove('open'); $('#nav-catalog-btn').setAttribute('aria-expanded', 'false'); }

  // ---------- Каталог ----------
  let activeCatId = '__all';
  let searchTerm = '';

  function renderCatalog() {
    const products = DATA.products || [];
    const cats = DATA.productCategories || [];
    $('#catalog-empty').hidden = products.length > 0;

    const chips = [{ id: '__all', name: 'Все товары' }];
    cats.forEach((c) => chips.push({ id: c.id, name: c.name }));
    const hasUncat = products.some((p) => !p.categoryId || !cats.some((c) => c.id === p.categoryId));
    if (hasUncat && cats.length) chips.push({ id: '__none', name: 'Прочее' });
    if (!chips.some((c) => c.id === activeCatId)) activeCatId = '__all';

    const chipsEl = $('#catalog-chips');
    chipsEl.innerHTML = cats.length
      ? chips.map((c) => `<button class="chip ${c.id === activeCatId ? 'chip--active' : ''}" data-cat="${esc(c.id)}" role="tab">
          ${esc(c.name)}<span class="chip__count">${countInCat(c.id, products, cats)}</span></button>`).join('')
      : '';
    $$('#catalog-chips .chip').forEach((ch) => ch.addEventListener('click', () => { activeCatId = ch.dataset.cat; renderCatalog(); }));

    renderCatalogGrid(products, cats);
  }

  function countInCat(catId, products, cats) {
    if (catId === '__all') return products.length;
    if (catId === '__none') return products.filter((p) => !p.categoryId || !cats.some((c) => c.id === p.categoryId)).length;
    return products.filter((p) => p.categoryId === catId).length;
  }

  function renderCatalogGrid(products, cats) {
    const grid = $('#catalog-grid');
    let list = products;
    if (activeCatId === '__none') list = products.filter((p) => !p.categoryId || !cats.some((c) => c.id === p.categoryId));
    else if (activeCatId !== '__all') list = products.filter((p) => p.categoryId === activeCatId);

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      list = list.filter((p) => (p.name || '').toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q));
    }

    if (!list.length) {
      grid.innerHTML = products.length
        ? `<p class="empty-note">${searchTerm ? 'Ничего не найдено по запросу «' + esc(searchTerm) + '».' : 'В этой категории пока нет товаров.'}</p>`
        : '';
      return;
    }

    grid.innerHTML = list.map((p) => {
      const imgs = (p.images && p.images.length) ? p.images : [];
      const relCount = (p.relatedIds || []).filter((id) => products.some((x) => x.id === id)).length;
      const hasInstr = !!(p.instruction && (p.instruction.videoUrl || p.instruction.pdf || p.instruction.text));
      const plaque = p.badge === 'best' ? '<span class="card__plaque card__plaque--best">Лучший выбор</span>'
        : p.badge === 'sale' ? '<span class="card__plaque card__plaque--sale">Распродажа</span>' : '';
      const layers = imgs.length
        ? imgs.map((src, i) => `<div class="card__layer ${i === 0 ? 'active' : ''}" style="background-image:url('${esc(src)}')"></div>`).join('')
        : '<div class="card__layer active card__layer--empty"></div>';
      const tags = [];
      if (relCount) tags.push(`<span class="card__tag">+${relCount} запчасти</span>`);
      if (hasInstr) tags.push(`<span class="card__tag">Инструкция</span>`);
      return `
      <article class="card reveal" data-id="${p.id}">
        ${plaque}
        <div class="card__gallery" data-count="${imgs.length}">
          ${layers}
          ${imgs.length > 1 ? `<div class="card__gallery-dots">${imgs.map((_, i) => `<span class="cgd ${i === 0 ? 'active' : ''}"></span>`).join('')}</div>` : ''}
        </div>
        <div class="card__info">
          <h3 class="card__name">${esc(p.name)}</h3>
          ${tags.length ? `<div class="card__tags">${tags.join('')}</div>` : ''}
          ${p.price ? `<div class="card__price">${formatPrice(p.price, p.currency)}</div>` : '<div class="card__price card__price--na">Цена по запросу</div>'}
          <div class="card__actions">
            <button class="btn btn--primary btn--sm card__buy" data-id="${p.id}">В корзину</button>
            <button class="btn btn--ghost btn--sm card__more" data-id="${p.id}">Подробнее</button>
          </div>
        </div>
      </article>`;
    }).join('');

    $$('.card', grid).forEach((card) => {
      initHoverGallery(card);
      $('.card__more', card).addEventListener('click', (e) => { e.stopPropagation(); openProduct(card.dataset.id); });
      $('.card__buy', card).addEventListener('click', (e) => { e.stopPropagation(); addToCart(card.dataset.id); });
      card.addEventListener('click', (e) => { if (!e.target.closest('button')) openProduct(card.dataset.id); });
    });
    initReveal();
  }

  // ---------- Автопрокрутка фото при наведении ----------
  function initHoverGallery(card) {
    const gallery = $('.card__gallery', card);
    const layers = $$('.card__layer', gallery);
    const dots = $$('.cgd', gallery);
    if (layers.length < 2) return;
    let idx = 0, timer = null;
    function show(n) {
      idx = (n + layers.length) % layers.length;
      layers.forEach((l, i) => l.classList.toggle('active', i === idx));
      dots.forEach((d, i) => d.classList.toggle('active', i === idx));
    }
    card.addEventListener('mouseenter', () => {
      if (timer) return;
      timer = setInterval(() => show(idx + 1), 1100);
    });
    card.addEventListener('mouseleave', () => {
      if (timer) { clearInterval(timer); timer = null; }
      show(0);
    });
  }

  // ---------- Модалка товара ----------
  function openProduct(id) {
    const products = DATA.products || [];
    const p = products.find((x) => x.id === id);
    if (!p) return;
    const imgs = p.images && p.images.length ? p.images : [];
    const related = (p.relatedIds || []).map((rid) => products.find((x) => x.id === rid)).filter(Boolean);
    const hasInstr = !!(p.instruction && (p.instruction.videoUrl || p.instruction.pdf || p.instruction.text));

    const plaque = p.badge === 'best' ? '<span class="pm__plaque pm__plaque--best">Лучший выбор</span>'
      : p.badge === 'sale' ? '<span class="pm__plaque pm__plaque--sale">Распродажа</span>' : '';

    const slides = imgs.length
      ? imgs.map((src) => `<div class="pm__slide" style="background-image:url('${esc(src)}')"></div>`).join('')
      : `<div class="pm__slide pm__slide--empty"></div>`;
    const dots = imgs.length > 1 ? `<div class="pm__dots">${imgs.map((_, i) => `<button class="pm__dot ${i === 0 ? 'active' : ''}" data-i="${i}"></button>`).join('')}</div>` : '';
    const arrows = imgs.length > 1 ? `<button class="pm__arrow pm__arrow--prev" data-dir="-1">‹</button><button class="pm__arrow pm__arrow--next" data-dir="1">›</button>` : '';

    const relatedHtml = related.length ? `
      <div class="pm__section-title">Дополнительные товары и запчасти</div>
      <div class="pm__related">
        ${related.map((r) => `
          <div class="pm__rel-card" data-rel="${r.id}">
            <div class="pm__rel-img" style="${r.images && r.images[0] ? `background-image:url('${esc(r.images[0])}')` : ''}"></div>
            <div>
              <div class="pm__rel-name">${esc(r.name)}</div>
              ${r.price ? `<div class="pm__rel-price">${formatPrice(r.price, r.currency)}</div>` : ''}
            </div>
          </div>`).join('')}
      </div>` : '';

    $('#product-modal-body').innerHTML = `
      <div class="pm__carousel">
        ${plaque}
        <div class="pm__slides">${slides}</div>
        ${arrows}${dots}
      </div>
      <div class="pm__content">
        <h2 class="pm__title">${esc(p.name)}</h2>
        ${p.price ? `<div class="pm__price">${formatPrice(p.price, p.currency)}</div>` : '<div class="pm__price pm__price--na">Цена по запросу</div>'}
        ${p.description ? `<p class="pm__desc">${esc(p.description)}</p>` : ''}
        <div class="pm__actions">
          <button class="btn btn--primary" id="pm-buy">В корзину</button>
          ${hasInstr ? `<button class="btn btn--ghost" id="pm-instr">Инструкция к товару</button>` : ''}
        </div>
        ${relatedHtml}
      </div>`;

    let idx = 0;
    const slidesEl = $('#product-modal-body .pm__slides');
    function go(n) {
      idx = (n + imgs.length) % imgs.length;
      slidesEl.style.transform = `translateX(-${idx * 100}%)`;
      $$('#product-modal-body .pm__dot').forEach((d, i) => d.classList.toggle('active', i === idx));
    }
    $$('#product-modal-body .pm__arrow').forEach((a) => a.addEventListener('click', () => go(idx + Number(a.dataset.dir))));
    $$('#product-modal-body .pm__dot').forEach((d) => d.addEventListener('click', () => go(Number(d.dataset.i))));

    $('#pm-buy').addEventListener('click', () => { addToCart(p.id); });
    const instrBtn = $('#pm-instr');
    if (instrBtn) instrBtn.addEventListener('click', () => openViewer(p.name, p.instruction));

    $$('#product-modal-body .pm__rel-card').forEach((c) =>
      c.addEventListener('click', () => { closeModal($('#product-modal')); setTimeout(() => openProduct(c.dataset.rel), 160); }));

    openModal($('#product-modal'));
  }

  // ---------- Просмотр инструкции ----------
  function openViewer(title, instruction) {
    const ins = instruction || {};
    const hasVideo = !!ins.videoUrl;
    const hasText = !!(ins.text && ins.text.trim());
    const hasPdf = !!ins.pdf;

    const tabs = [];
    if (hasVideo) tabs.push({ key: 'video', label: 'Видео-инструкция' });
    if (hasText) tabs.push({ key: 'text', label: 'Текстовая инструкция' });
    if (hasPdf) tabs.push({ key: 'pdf', label: 'PDF-инструкция' });

    const head = `<h3 class="viewer__title">${esc(title)} — инструкция</h3>`;
    const tabsHtml = tabs.length > 1
      ? `<div class="viewer__tabs">${tabs.map((t, i) => `<button class="viewer__tab ${i === 0 ? 'active' : ''}" data-key="${t.key}">${t.label}</button>`).join('')}</div>`
      : '';
    $('#viewer-modal-body').innerHTML = `${head}${tabsHtml}<div class="viewer__stage" id="viewer-stage"></div>`;

    function showPane(key) {
      const stage = $('#viewer-stage');
      if (key === 'video') {
        const v = toEmbed(ins.videoUrl);
        if (v && v.type === 'video') stage.innerHTML = `<video class="viewer__video" controls src="${esc(v.src)}"></video>`;
        else if (v && v.type === 'pdf') stage.innerHTML = `<iframe class="viewer__frame" src="${esc(v.src)}"></iframe>`;
        else if (v) stage.innerHTML = `<iframe class="viewer__video" src="${esc(v.src)}" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
        else stage.innerHTML = `<div class="viewer__pad"><p class="viewer__muted">Видео недоступно.</p></div>`;
      } else if (key === 'text') {
        stage.innerHTML = `<div class="viewer__text">${esc(ins.text).replace(/\n/g, '<br>')}</div>`;
      } else if (key === 'pdf') {
        stage.innerHTML = `<iframe class="viewer__frame" src="${esc(ins.pdf)}"></iframe>
          <div class="viewer__pad viewer__pad--row">
            <a class="btn btn--primary btn--sm" href="${esc(ins.pdf)}" download>Скачать PDF</a>
            <a class="btn btn--ghost btn--sm" href="${esc(ins.pdf)}" target="_blank" rel="noopener">Открыть в новой вкладке</a>
          </div>`;
      }
    }
    $$('#viewer-modal-body .viewer__tab').forEach((b) => b.addEventListener('click', () => {
      $$('#viewer-modal-body .viewer__tab').forEach((x) => x.classList.toggle('active', x === b));
      showPane(b.dataset.key);
    }));
    if (tabs.length) showPane(tabs[0].key);
    else $('#viewer-stage').innerHTML = `<div class="viewer__pad"><p class="viewer__muted">Инструкция пока не добавлена.</p></div>`;
    openModal($('#viewer-modal'));
  }

  // ---------- Инструкции ----------
  let activeInstrCat = null;
  function renderInstructions() {
    const cats = DATA.instructionCategories || [];
    $('#instructions-empty').hidden = cats.length > 0;
    const chipsEl = $('#instr-chips');
    if (!cats.length) { chipsEl.innerHTML = ''; $('#instr-list').innerHTML = ''; return; }
    if (!activeInstrCat || !cats.some((c) => c.id === activeInstrCat)) activeInstrCat = cats[0].id;
    chipsEl.innerHTML = cats.map((c) => `<button class="chip ${c.id === activeInstrCat ? 'chip--active' : ''}" data-cat="${c.id}" role="tab">
        ${esc(c.name)}<span class="chip__count">${(c.items || []).length}</span></button>`).join('');
    $$('#instr-chips .chip').forEach((ch) => ch.addEventListener('click', () => { activeInstrCat = ch.dataset.cat; renderInstructions(); }));
    renderInstrList(cats);
  }

  function renderInstrList(cats) {
    const cat = cats.find((c) => c.id === activeInstrCat);
    const listEl = $('#instr-list');
    const items = (cat && cat.items) || [];
    if (!items.length) { listEl.innerHTML = '<p class="empty-note">В этой категории пока нет инструкций.</p>'; return; }
    listEl.innerHTML = items.map((it) => {
      const kinds = [];
      if (it.videoUrl) kinds.push('видео');
      if (it.text && it.text.trim()) kinds.push('текст');
      if (it.pdf) kinds.push('PDF');
      return `
      <button class="instr-row reveal" data-cat="${cat.id}" data-item="${it.id}">
        <span class="instr-row__body">
          <span class="instr-row__title">${esc(it.title)}</span>
          <span class="instr-row__meta">${kinds.join(' · ')}</span>
        </span>
        <span class="instr-row__chev">→</span>
      </button>`;
    }).join('');
    $$('#instr-list .instr-row').forEach((row) => row.addEventListener('click', () => {
      const c = cats.find((x) => x.id === row.dataset.cat);
      const it = c && c.items.find((x) => x.id === row.dataset.item);
      if (it) openViewer(it.title, it);
    }));
    initReveal();
  }

  // ---------- Заявка на оптовый прайс ----------
  function initLeadForm() {
    const form = $('#lead-form');
    if (!form) return;
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const phone = $('#lead-phone').value.trim();
      const city = $('#lead-city').value.trim();
      const comment = $('#lead-comment').value.trim();
      const status = $('#lead-status');
      const btn = $('#lead-submit');
      if (phone.replace(/\D/g, '').length < 5) { status.textContent = 'Укажите корректный номер телефона.'; status.className = 'wholesale__status error'; return; }
      btn.disabled = true; status.textContent = 'Отправляем…'; status.className = 'wholesale__status';
      try {
        const res = await fetch('/api/leads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ phone, city, comment }) });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Не удалось отправить');
        form.reset();
        status.textContent = 'Готово! Менеджер свяжется с вами в ближайшее время.'; status.className = 'wholesale__status success';
      } catch (err) { status.textContent = err.message; status.className = 'wholesale__status error'; }
      finally { btn.disabled = false; }
    });
  }

  // ---------- Контакты ----------
  function renderContacts() {
    const c = DATA.contacts || {};
    $('#contacts-note').textContent = c.note || '';
    const items = [];
    if (c.address) items.push({ label: 'Адрес', value: esc(c.address) });
    if (c.phone) items.push({ label: 'Телефон', value: `<a href="tel:${esc(c.phone.replace(/[^+\d]/g, ''))}">${esc(c.phone)}</a>` });
    if (c.email) items.push({ label: 'E-mail', value: `<a href="mailto:${esc(c.email)}">${esc(c.email)}</a>` });
    if (c.telegram) items.push({ label: 'Telegram', value: `<a href="${esc(normalizeLink(c.telegram, 'https://t.me/'))}" target="_blank" rel="noopener">${esc(c.telegram)}</a>` });
    if (c.whatsapp) items.push({ label: 'WhatsApp', value: `<a href="${esc(normalizeLink(c.whatsapp, 'https://wa.me/'))}" target="_blank" rel="noopener">${esc(c.whatsapp)}</a>` });
    if (c.hours) items.push({ label: 'Часы работы', value: esc(c.hours) });

    $('#contacts-grid').innerHTML = items.map((it) => `
      <div class="contact-card reveal">
        <div class="contact-card__label">${it.label}</div>
        <div class="contact-card__value">${it.value}</div>
      </div>`).join('');
  }

  // ====================== КОРЗИНА ======================
  function loadCart() {
    try { const raw = localStorage.getItem(CART_KEY); const arr = raw ? JSON.parse(raw) : []; return Array.isArray(arr) ? arr : []; }
    catch (e) { return []; }
  }
  function saveCart() { try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (e) {} }

  function cartCount() { return cart.reduce((s, it) => s + it.qty, 0); }
  function cartTotal() { return cart.reduce((s, it) => s + priceNumber(it.price) * it.qty, 0); }

  function updateCartCount() {
    const el = $('#cart-count');
    const n = cartCount();
    el.textContent = n;
    el.hidden = n === 0;
    $('#cart-btn').classList.toggle('has-items', n > 0);
  }

  function addToCart(id) {
    const p = (DATA.products || []).find((x) => x.id === id);
    if (!p) return;
    const existing = cart.find((it) => it.id === id);
    if (existing) existing.qty += 1;
    else cart.push({ id: p.id, name: p.name, price: p.price, currency: p.currency || '₽', image: (p.images && p.images[0]) || '', qty: 1 });
    saveCart();
    updateCartCount();
    flashCartBtn();
    toast(`«${p.name}» добавлен в корзину`);
  }

  function setQty(id, qty) {
    const it = cart.find((x) => x.id === id);
    if (!it) return;
    it.qty = Math.max(1, Math.min(999, qty));
    saveCart(); updateCartCount(); renderCart();
  }
  function removeItem(id) { cart = cart.filter((x) => x.id !== id); saveCart(); updateCartCount(); renderCart(); }

  function flashCartBtn() {
    const b = $('#cart-btn');
    b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse');
  }

  let checkoutMode = false;
  function openCart() { checkoutMode = false; renderCart(); openModal($('#cart-modal')); }

  function renderCart() {
    const body = $('#cart-modal-body');
    if (!cart.length) {
      body.innerHTML = `<div class="cart"><h2 class="cart__title">Корзина</h2><p class="cart__empty">Корзина пуста. Добавьте товары из каталога.</p>
        <button class="btn btn--ghost" data-close>Вернуться к покупкам</button></div>`;
      return;
    }
    const cur = cart[0].currency || '₽';
    const rows = cart.map((it) => `
      <div class="cart-row">
        <div class="cart-row__img" style="${it.image ? `background-image:url('${esc(it.image)}')` : ''}"></div>
        <div class="cart-row__main">
          <div class="cart-row__name">${esc(it.name)}</div>
          <div class="cart-row__price">${it.price ? formatPrice(it.price, it.currency) : 'Цена по запросу'}</div>
        </div>
        <div class="cart-row__qty">
          <button class="qty-btn" data-act="dec" data-id="${it.id}">−</button>
          <span class="qty-val">${it.qty}</span>
          <button class="qty-btn" data-act="inc" data-id="${it.id}">+</button>
        </div>
        <button class="cart-row__del" data-id="${it.id}" aria-label="Удалить">×</button>
      </div>`).join('');

    if (!checkoutMode) {
      body.innerHTML = `
        <div class="cart">
          <h2 class="cart__title">Корзина</h2>
          <div class="cart__list">${rows}</div>
          <div class="cart__summary">
            <span>Итого${cartTotal() ? '' : ' (уточняется)'}:</span>
            <strong class="cart__total">${cartTotal() ? formatSum(cartTotal(), cur) : '—'}</strong>
          </div>
          <div class="cart__actions">
            <button class="btn btn--ghost" data-close>Продолжить покупки</button>
            <button class="btn btn--primary" id="cart-checkout">Оформить заказ</button>
          </div>
        </div>`;
      $('#cart-checkout').addEventListener('click', () => { checkoutMode = true; renderCart(); });
    } else {
      body.innerHTML = `
        <div class="cart">
          <h2 class="cart__title">Оформление заказа</h2>
          <div class="cart__mini">${cart.length} тов. на сумму <strong>${cartTotal() ? formatSum(cartTotal(), cur) : 'по запросу'}</strong></div>
          <form class="checkout" id="checkout-form">
            <label class="field-label">Имя*</label>
            <input class="winput" id="co-name" placeholder="Как к вам обращаться" required />
            <label class="field-label">Телефон*</label>
            <input class="winput" id="co-phone" type="tel" placeholder="+7 (900) 000-00-00" required />
            <label class="field-label">Способ получения</label>
            <div class="radio-row">
              <label class="radio"><input type="radio" name="delivery" value="pickup" checked /> <span>Самовывоз</span></label>
              <label class="radio"><input type="radio" name="delivery" value="delivery" /> <span>Доставка</span></label>
            </div>
            <div id="delivery-fields" hidden>
              <label class="field-label">Город</label>
              <input class="winput" id="co-city" placeholder="Город" />
              <label class="field-label">Улица, дом, квартира</label>
              <input class="winput" id="co-street" placeholder="Адрес доставки" />
            </div>
            <label class="field-label">Комментарий</label>
            <textarea class="winput winput--area" id="co-comment" placeholder="Необязательно"></textarea>
            <p class="checkout__status" id="co-status"></p>
            <div class="cart__actions">
              <button type="button" class="btn btn--ghost" id="co-back">Назад</button>
              <button type="submit" class="btn btn--primary" id="co-submit">Оформить заказ</button>
            </div>
          </form>
        </div>`;

      const radios = $$('#checkout-form input[name="delivery"]');
      radios.forEach((r) => r.addEventListener('change', () => {
        $('#delivery-fields').hidden = $('#checkout-form input[name="delivery"]:checked').value !== 'delivery';
      }));
      $('#co-back').addEventListener('click', () => { checkoutMode = false; renderCart(); });
      $('#checkout-form').addEventListener('submit', submitOrder);
    }

    $$('#cart-modal-body .qty-btn').forEach((b) => b.addEventListener('click', () => {
      const it = cart.find((x) => x.id === b.dataset.id); if (!it) return;
      setQty(b.dataset.id, it.qty + (b.dataset.act === 'inc' ? 1 : -1));
    }));
    $$('#cart-modal-body .cart-row__del').forEach((b) => b.addEventListener('click', () => removeItem(b.dataset.id)));
  }

  async function submitOrder(e) {
    e.preventDefault();
    const name = $('#co-name').value.trim();
    const phone = $('#co-phone').value.trim();
    const method = $('#checkout-form input[name="delivery"]:checked').value;
    const status = $('#co-status');
    if (!name) { status.textContent = 'Укажите имя.'; status.className = 'checkout__status error'; return; }
    if (phone.replace(/\D/g, '').length < 5) { status.textContent = 'Укажите корректный телефон.'; status.className = 'checkout__status error'; return; }
    const payload = {
      name, phone,
      delivery: { method, city: method === 'delivery' ? $('#co-city').value.trim() : '', street: method === 'delivery' ? $('#co-street').value.trim() : '' },
      comment: $('#co-comment').value.trim(),
      items: cart.map((it) => ({ id: it.id, name: it.name, price: it.price, currency: it.currency, qty: it.qty })),
      total: cartTotal()
    };
    if (method === 'delivery' && !payload.delivery.city) { status.textContent = 'Укажите город доставки.'; status.className = 'checkout__status error'; return; }
    const btn = $('#co-submit');
    btn.disabled = true; status.textContent = 'Отправляем заказ…'; status.className = 'checkout__status';
    try {
      const res = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Не удалось оформить заказ');
      cart = []; saveCart(); updateCartCount();
      $('#cart-modal-body').innerHTML = `
        <div class="cart cart--done">
          <div class="cart__check">✓</div>
          <h2 class="cart__title">Заказ оформлен!</h2>
          <p class="cart__done-text">Спасибо, ${esc(name)}! Менеджер скоро свяжется с вами для уточнения деталей${method === 'delivery' ? ' доставки' : ''}.</p>
          <button class="btn btn--primary" data-close>Отлично</button>
        </div>`;
    } catch (err) {
      status.textContent = err.message; status.className = 'checkout__status error';
      btn.disabled = false;
    }
  }

  // ---------- Тосты ----------
  let toastTimer;
  function toast(msg) {
    let t = $('#site-toast');
    if (!t) { t = document.createElement('div'); t.id = 'site-toast'; t.className = 'site-toast'; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  // ---------- Модалки ----------
  function openModal(modal) { modal.classList.add('open'); modal.setAttribute('aria-hidden', 'false'); document.body.style.overflow = 'hidden'; }
  function closeModal(modal) {
    modal.classList.remove('open'); modal.setAttribute('aria-hidden', 'true'); document.body.style.overflow = '';
    const body = modal.querySelector('.modal__body');
    if (body && modal.id !== 'cart-modal') body.innerHTML = '';
  }
  $$('.modal').forEach((modal) => modal.addEventListener('click', (e) => {
    if (e.target.matches('[data-close]') || e.target.closest('[data-close]')) closeModal(modal);
  }));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $$('.modal.open').forEach(closeModal); });

  // ---------- Навигация ----------
  const nav = $('#nav');
  window.addEventListener('scroll', () => { nav.classList.toggle('nav--scrolled', window.scrollY > 30); }, { passive: true });

  const burger = $('#burger');
  const navLinks = $('#nav-links');
  function closeMobileNav() { burger.classList.remove('open'); navLinks.classList.remove('open'); }
  burger.addEventListener('click', () => { burger.classList.toggle('open'); navLinks.classList.toggle('open'); });
  $$('#nav-links a').forEach((a) => a.addEventListener('click', closeMobileNav));

  $('#nav-catalog-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    const dd = $('#nav-catalog-dd');
    if (dd.classList.contains('open')) closeCatalogDropdown(); else openCatalogDropdown();
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('#nav-catalog-dd')) closeCatalogDropdown(); });

  $('#cart-btn').addEventListener('click', openCart);

  // Поиск
  const searchInput = $('#catalog-search');
  searchInput.addEventListener('input', () => {
    searchTerm = searchInput.value.trim();
    $('#search-clear').hidden = !searchTerm;
    renderCatalog();
  });
  $('#search-clear').addEventListener('click', () => { searchInput.value = ''; searchTerm = ''; $('#search-clear').hidden = true; renderCatalog(); searchInput.focus(); });

  // Перестроить слайдер при смене десктоп/мобайл
  let bpTimer;
  window.addEventListener('resize', () => {
    clearTimeout(bpTimer);
    bpTimer = setTimeout(() => {
      if (!DATA) return;
      const wasMobile = slider.variant === 'mobile';
      const isMobile = window.matchMedia('(max-width: 680px)').matches;
      if (wasMobile !== isMobile) renderBanners();
    }, 250);
  });

  // ---------- Reveal ----------
  let observer;
  function initReveal() {
    if (!observer) {
      observer = new IntersectionObserver((entries) => {
        entries.forEach((en) => { if (en.isIntersecting) { en.target.style.opacity = 1; en.target.style.transform = 'none'; observer.unobserve(en.target); } });
      }, { threshold: 0.12 });
    }
    $$('.reveal').forEach((el) => {
      if (el.dataset.revealed) return;
      el.dataset.revealed = '1';
      el.style.opacity = 0; el.style.transform = 'translateY(24px)';
      el.style.transition = 'opacity .6s ease, transform .6s ease';
      observer.observe(el);
    });
  }

  // ---------- Подсветка активного блока при скролле ----------
  let sectionObserver;
  function observeSections() {
    if (sectionObserver) return;
    const targets = $$('section.section, .wholesale');
    sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach((en) => en.target.classList.toggle('section--active', en.isIntersecting && en.intersectionRatio >= 0.45));
    }, { threshold: [0, 0.45, 0.75] });
    targets.forEach((t) => sectionObserver.observe(t));
  }

  // ---------- Старт ----------
  $('#year').textContent = new Date().getFullYear();
  initLeadForm();
  loadData();
})();
