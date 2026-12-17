/* Куда Себет — главная страница */
(function () {
  "use strict";
  const { esc, fmt, norm, add, FALLBACK, IMG } = window.KS;
  const $ = (id) => document.getElementById(id);

  const ACTIVE = new Set(["Куда Себет S", "Куда Себет M", "Куда Себет Vip", "Куда Себет Комбо 3в1"]);
  const SECTION_IDS = {
    "куда себеттер": "section-sebetter", "себеттер": "section-sebetter",
    "кыргыз box": "section-kyrgyz-box", "майрамдарга": "section-mayramdar",
    "тематикалык бокстор": "section-tematik-box", "белектер": "section-gifts", "веган box": "section-vegan-box"
  };
  const key = (s) => norm(s).toLocaleLowerCase("ru");
  const slugify = (s) => key(s).replace(/[^a-zа-я0-9]+/gi, "-").replace(/^-+|-+$/g, "") || "item";
  const sectionId = (c) => SECTION_IDS[key(c)] || "section-catalog-" + slugify(c);
  const price = (v) => { const n = Number(String(v ?? "").trim().replace(/\s+/g, "").replace(",", ".")); return String(v ?? "").trim() && Number.isFinite(n) && n >= 0 ? n : null; };

  const P = (category, slug, name, cost, tag, desc) => ({ category, slug, name, price: cost, tag, desc });
  let catalog = [
    P("Себеттер", "sebet-s", "Куда Себет S", 4790, "S", "Корзина S — маленький мир сладостей, подобранных с любовью."),
    P("Себеттер", "sebet-m", "Куда Себет M", 6990, "M", "Подарочная корзина со свежими фруктами, сладостями и соком Yan."),
    P("Себеттер", "sebet-vip", "Куда Себет Vip", 13790, "Vip", "Премиальная корзина для особых случаев и статуса подарка."),
    P("Себеттер", "sebet-combo", "Куда Себет Комбо 3в1", 25570, "XL", "Максимальный размер набора для больших поздравлений и щедрых подарков."),
    P("Кыргыз Box", "sebet-s", "Кыргыз Box Стандарт", 5890, "K", "Яркий набор с фруктами и сладким наполнением для семейных встреч."),
    P("Кыргыз Box", "sebet-m", "Кыргыз Box Үй-бүлө", 8390, "K", "Продуманный состав для больших столов и теплых семейных праздников."),
    P("Кыргыз Box", "sebet-vip", "Кыргыз Box Премиум", 12990, "K", "Статусная подача и премиальные ингредиенты для особенного случая."),
    P("Кыргыз Box", "sebet-vip", "Кыргыз Box Ultra", 14990, "K", "Расширенная версия для больших семейных столов и крупных подарков."),
    P("Майрамдарга", "sebet-s", "Майрам Box Classic", 5490, "M", "Универсальный выбор на праздник, день рождения или семейный ужин."),
    P("Майрамдарга", "sebet-m", "Майрам Box Family", 7990, "M", "Праздничная корзина на компанию с яркой подачей и насыщенным составом."),
    P("Майрамдарга", "sebet-vip", "Майрам Box Grand", 13990, "G", "Премиальный набор для важных мероприятий и статусных поздравлений."),
    P("Майрамдарга", "sebet-vip", "Майрам Box Special", 15990, "S", "Супернабор с акцентом на масштаб и эффектную праздничную подачу."),
    P("Тематикалык бокстор", "sebet-s", "Romantic Box", 6190, "R", "Сборка для свидания с красивой подачей и праздничной атмосферой."),
    P("Тематикалык бокстор", "sebet-m", "Kids Party Box", 7290, "K", "Идеальный тематический подарок для детей и семейных праздников."),
    P("Тематикалык бокстор", "sebet-vip", "Office Box", 9490, "O", "Практичный набор для команды, коллег и корпоративных поздравлений."),
    P("Тематикалык бокстор", "sebet-m", "Love Story Box", 8990, "L", "Нежный тематический бокс с праздничной атмосферой и красивой подачей."),
    P("Белектер", "sebet-s", "Белек Mini", 4990, "B", "Компактная подарочная корзина с аккуратной подачей и приятным составом."),
    P("Белектер", "sebet-m", "Белек Gold", 8690, "B", "Оптимальный набор для значимых дат и теплых поздравлений близким."),
    P("Белектер", "sebet-vip", "Белек Signature", 14990, "S", "Стильный премиум-набор с насыщенным составом и подачей высокого уровня."),
    P("Белектер", "sebet-vip", "Белек Platinum", 17990, "P", "Премиальный уровень подарка для особых случаев и крупных поздравлений."),
    P("Веган Box", "sebet-s", "Веган Box Fresh", 5690, "V", "Легкий и свежий состав для тех, кто выбирает растительное питание."),
    P("Веган Box", "sebet-m", "Веган Box Balance", 7990, "V", "Продуманная веган-сборка для подарка, офиса или полезного праздника."),
    P("Веган Box", "sebet-vip", "Веган Box Premium", 10490, "V", "Премиальная веган-корзина с фокусом на вкус, стиль и полезный состав."),
    P("Веган Box", "sebet-vip", "Веган Box Natural", 11990, "N", "Натуральный расширенный состав для тех, кто выбирает осознанное питание.")
  ];

  /* ---------- Каталог ---------- */
  const M = window.KSM;
  let shopFilter = "", query = "", sheetLoaded = false;
  const visible = (p) => M.inCity(p) && (!shopFilter || key(M.shopOf(p)) === key(shopFilter))
    && (!query || [p.name, p.category, M.shopOf(p), p.desc, p.composition].some((x) => key(x).includes(key(query))));
  const inScope = (p) => M.inCity(p);

  const STATIC_NAV = [["#section-app", "Приложение"]];
  const SHELF_LIMIT = 6;
  const expanded = new Set();
  let activeNav = "";

  function card(p) {
    const active = p.available ?? ACTIVE.has(p.name);
    const canOpen = active || p.sheet;
    const href = "product.html?item=" + encodeURIComponent(p.slug);
    const favoriteId = p.slug || window.KudaSebetSheetCatalog.slug(p.name);
    const media = `<div class="card__img"><img src="${esc(p.img || IMG[p.name] || window.KudaSebetSheetCatalog?.DEFAULT_PHOTO || FALLBACK)}" alt="${esc(p.name)}" loading="lazy"></div>`;
    const cost = canOpen ? fmt(p.price) : "Скоро";
    return `<article class="card pcard-m${active ? "" : " card--soon"}" data-pop data-name="${esc(p.name)}">
      ${canOpen ? `<a href="${href}">${media}</a>` : media}
      ${canOpen ? `<button class="card-favorite" type="button" data-favorite-id="${esc(favoriteId)}" aria-label="Сохранить в избранное">♡</button>` : ""}
      <h3>${canOpen ? `<a href="${href}">${esc(p.name)}</a>` : esc(p.name)}</h3>
      <div class="pcard-m__row"><span class="pcard-m__shop">${esc(M.shopOf(p))}</span><span class="pcard-m__price">${cost}</span></div>
      </article>`;
  }

  function shelf(id, title, items, sub) {
    const open = expanded.has(id) || items.length <= SHELF_LIMIT;
    const shown = open ? items : items.slice(0, SHELF_LIMIT);
    const more = items.length > SHELF_LIMIT
      ? `<button class="shelf__more" type="button" data-shelf-toggle="${esc(id)}">${open ? "Свернуть" : "Смотреть все · " + items.length}<span aria-hidden="true">${open ? "↑" : "↗"}</span></button>` : "";
    return `<section class="section shelf" id="${esc(id)}"><div class="container shelf__row">
      <div class="shelf__head"><h2 class="section-title">${esc(title)}</h2>${sub ? `<p class="section-sub">${esc(sub)}</p>` : ""}${more}</div>
      <div class="grid grid--products shelf__grid">${shown.map(card).join("")}</div></div></section>`;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-shelf-toggle]"); if (!b) return;
    const id = b.dataset.shelfToggle;
    if (expanded.has(id)) expanded.delete(id); else expanded.add(id);
    renderCatalog();
    if (!expanded.has(id)) document.getElementById(id)?.scrollIntoView({ block: "start" });
  });

  function groups() {
    const map = new Map();
    catalog.filter((p) => !window.KudaSebetSheetCatalog?.isPopular(p.category) && visible(p)).forEach((p) => {
      const id = sectionId(p.category);
      if (!map.has(id)) map.set(id, { id, title: p.category, items: [] });
      map.get(id).items.push(p);
    });
    return [...map.values()];
  }

  function emptyState() {
    const c = M.city.get();
    if (query || shopFilter) return `<section class="section"><div class="container"><div class="empty"><h3>Ничего не нашли</h3><p>Попробуйте изменить запрос или сбросить фильтры.</p><div class="empty__actions"><button class="btn btn--primary" type="button" data-reset-filters>Сбросить фильтры</button></div></div></div></section>`;
    return `<section class="section"><div class="container"><div class="empty"><h3>В городе ${esc(c)} пока нет подарков</h3><p>Мы только открываем этот город. Станьте первым продавцом в ${esc(c)} или выберите другой город.</p><div class="empty__actions"><a class="btn btn--primary" href="./sell.html">Стать продавцом</a><button class="btn" type="button" data-open-city>Выбрать другой город</button></div></div></div></section>`;
  }
  function filterBar() {
    if (!query && !shopFilter) return "";
    const what = [shopFilter ? "магазин «" + esc(shopFilter) + "»" : "", query ? "запрос «" + esc(query) + "»" : ""].filter(Boolean).join(", ");
    return `<section class="section" style="padding:20px 0 0;border:0"><div class="container"><div class="filter-bar"><span>Показано: ${what}</span><button class="link-btn" type="button" data-reset-filters>Сбросить</button></div></div></section>`;
  }
  function renderCatalog() {
    const gs = groups();
    $("catalog").innerHTML = filterBar() + (gs.length ? "" : emptyState()) + gs.map((g) => shelf(g.id, g.title, g.items)).join("");
    renderPopular();
    renderShops();
    renderShowcase();
    updateAccountCatalog();
  }

  function updateAccountCatalog() {
    const products = {};
    catalog.forEach((p) => {
      const slug = p.slug || window.KudaSebetSheetCatalog.slug(p.name);
      products[slug] = { slug, name: p.name, price: p.price, priceText: fmt(p.price), image: p.img || window.KudaSebetSheetCatalog.DEFAULT_PHOTO, href: "./product.html?item=" + encodeURIComponent(slug) };
    });
    window.KudaSebetProducts = Object.assign(window.KudaSebetProducts || {}, products);
    if (window.KudaSebetAccount) window.KudaSebetAccount.catalogChanged();
  }

  function renderNav() {
    const links = groups().map((g) => [`#${g.id}`, g.title]).concat(STATIC_NAV);
    if (!activeNav) activeNav = links[0][0];
    $("categoryNav").innerHTML = links.map(([h, t]) => `<a href="${esc(h)}"${h === activeNav ? ' class="is-active"' : ""}>${esc(t)}</a>`).join("");
  }
  $("categoryNav").addEventListener("click", (e) => {
    const a = e.target.closest("a"); if (!a) return;
    activeNav = a.getAttribute("href");
    $("categoryNav").querySelectorAll("a").forEach((x) => x.classList.toggle("is-active", x === a));
  });

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-add]"); if (!b) return;
    add(b.dataset.name, Number(b.dataset.price), "", b.dataset.shop || "");
    const prev = b.textContent; b.textContent = "✓ Добавлено";
    setTimeout(() => { b.textContent = prev; }, 1000);
  });

  function renderPopular() {
    if (!sheetLoaded) return;
    const sec = $("section-popular");
    const popular = catalog.filter((p) => window.KudaSebetSheetCatalog.isPopular(p.category) && visible(p));
    sec.hidden = !popular.length;
    $("popular").innerHTML = popular.map(card).join("");
  }

  /* ---------- Плитки категорий вверху ---------- */
  function renderShowcase() {
    if (!sheetLoaded) return;
    document.querySelectorAll("[data-showcase]").forEach((tile) => {
      const cats = tile.dataset.showcase.split(",").map(key);
      const items = catalog.filter((p) => inScope(p) && cats.includes(key(p.category)) && p.img);
      const img = tile.querySelector(".showcase__pic img");
      if (items[0] && img && img.getAttribute("src") !== items[0].img) img.src = items[0].img;
      const chips = tile.querySelector(".showcase__chips");
      if (items.length && new Set(items.map((p) => key(p.category))).size === 1) {
        // Одна категория — показываем сами товары, клик открывает окно товара
        chips.innerHTML = items.slice(0, 3).map((p) => `<a href="product.html?item=${encodeURIComponent(p.slug)}">${esc(p.name)}</a>`).join("");
      } else {
        // Несколько категорий — ссылки на разделы, которых нет в городе, прячем
        chips.querySelectorAll("a").forEach((a) => { a.hidden = !document.querySelector(a.getAttribute("href")); });
      }
      tile.hidden = !items.length;
    });
  }

  /* ---------- Магазины ---------- */
  function renderShops() {
    const sec = $("section-shops"); if (!sec || !sheetLoaded) return;
    const map = new Map();
    catalog.filter((p) => inScope(p) && !window.KudaSebetSheetCatalog?.isPopular(p.category)).forEach((p) => {
      const s = M.shopOf(p); if (!map.has(s)) map.set(s, []); map.get(s).push(p);
    });
    const shops = [...map].filter(([, items]) => items.length);
    sec.hidden = !shops.length || !!query || !!shopFilter;
    $("shopTiles").innerHTML = shops.map(([name, items]) => {
      const pics = items.map((p) => p.img).filter(Boolean).filter((u, i, a) => a.indexOf(u) === i).slice(0, 3);
      while (pics.length && pics.length < 3) pics.push(pics[0]);
      const from = Math.min(...items.map((p) => Number(p.price) || Infinity));
      return `<button class="shop-tile" type="button" data-shop-filter="${esc(name)}">
        <span class="shop-tile__pics">${pics.map((u) => `<img src="${esc(u)}" alt="" loading="lazy">`).join("")}</span>
        <strong>${esc(name)}</strong>
        <small>${items.length} ${plural(items.length, "товар", "товара", "товаров")}${Number.isFinite(from) ? " · от " + fmt(from) : ""}</small></button>`;
    }).join("");
  }
  const plural = (n, a, b, c) => { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? a : m >= 2 && m <= 4 && (h < 12 || h > 14) ? b : c; };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-shop-filter]"); if (!b) return;
    shopFilter = b.dataset.shopFilter; renderCatalog(); renderNav();
    $("catalog").scrollIntoView({ block: "start" });
  });

  /* ---------- Google Sheets ---------- */
  function sheetProducts(rows) {
    if (window.KudaSebetSheetCatalog) return window.KudaSebetSheetCatalog.parseRows(rows);
    if (!Array.isArray(rows) || rows.length < 2) return [];
    const h = rows[0].map((c) => String(c || "").trim().toLocaleLowerCase("ru"));
    const ci = Math.max(0, h.findIndex((x) => /катег/.test(x)));
    const ni = Math.max(1, h.findIndex((x) => /себет|корзин|товар|наимен/.test(x)));
    const pi = Math.max(2, h.findIndex((x) => /цен|price|стоим/.test(x)));
    return rows.slice(1).flatMap((r) => {
      const category = String(r?.[ci] ?? "").trim(), name = String(r?.[ni] ?? "").trim(), cost = price(r?.[pi]);
      return category && name && cost !== null ? [{ category, name, price: cost }] : [];
    });
  }
  async function applyBaskets(rows) {
    const items = sheetProducts(rows); if (!items.length) return;
    const pool = [...catalog], next = [];
    items.forEach((sp) => {
      let i = pool.findIndex((c) => key(c.name) === key(sp.name));
      if (i < 0) i = pool.findIndex((c) => key(c.category) === key(sp.category) && c.price === sp.price);
      const base = i >= 0 ? pool[i] : { tag: "", desc: "" };
      const slug = sp.slug;
      next.push({ ...base, ...sp, slug, desc: sp.desc || base.desc, sheet: true, tag: base.tag || sp.category.slice(0, 1) });
    });
    const extra = await M.sellerItems();
    extra.forEach((sp) => next.push({ ...sp, sheet: true, tag: "" }));
    await Promise.all(next.map(async (p) => { p.img = p.sellerItem && p.photos[0] ? p.photos[0] : await window.KudaSebetSheetCatalog.resolvePhoto(p.photo); IMG[p.name] = p.img; }));
    catalog = next;
    sheetLoaded = true;
    renderCatalog(); renderNav();
    updateAccountCatalog();
  }

  /* ---------- Конструктор ---------- */
  const DEFAULT_B = [["Виноград «Дамские пальчики»", 650], ["Фрукт «Сердце дракона»", 520], ["Гранат", 290], ["Манго", 340], ["Ананас", 430], ["Печенье в банке", 260], ["Маракуйя", 230], ["Сок Yan «Яблоко–Груша»", 180], ["Сеточка под продукты", 90], ["Шоколад «Toblerone»", 310], ["Raffaello", 320], ["Ferrero Rocher", 350], ["Большая шоколадка Merci", 420], ["Корзина", 600]];
  let bItems = DEFAULT_B.map(([name, cost]) => ({ name, price: cost, category: "Состав корзины" }));
  const bQty = new Map();

  function renderBuilder() {
    const g = new Map();
    bItems.forEach((it) => { if (!g.has(it.category)) g.set(it.category, []); g.get(it.category).push(it); });
    [...bQty.keys()].forEach((n) => { if (!bItems.some((i) => i.name === n)) bQty.delete(n); });
    $("bList").innerHTML = [...g].map(([cat, items], idx) => `<details class="b-group"${idx === 0 ? " open" : ""}>
      <summary>${esc(cat)}<small>${items.length}</small></summary><div class="b-items">${items.map((it) => `
        <div class="b-item" data-name="${esc(it.name)}"><div class="b-name">${esc(it.name)}</div><div class="b-price">${fmt(it.price)}</div>
          <div class="qty"><button type="button" data-b="dec" aria-label="Уменьшить ${esc(it.name)}">−</button><span>${bQty.get(it.name) || 0}</span><button type="button" data-b="inc" aria-label="Добавить ${esc(it.name)}">+</button></div></div>`).join("")}
      </div></details>`).join("");
    renderBSummary();
  }
  function selection() {
    let total = 0, count = 0; const sel = [];
    bItems.forEach((it) => { const q = bQty.get(it.name) || 0; if (q > 0) { sel.push({ ...it, qty: q }); total += it.price * q; count += q; } });
    return { sel, total, count };
  }
  function renderBSummary() {
    const { sel, total } = selection();
    $("bSummaryList").innerHTML = sel.length
      ? sel.map((i) => `<div class="b-summary__row"><span>${esc(i.name)} × ${i.qty}</span><span>${fmt(i.price * i.qty)}</span></div>`).join("")
      : '<div class="muted">Выберите ингредиенты для своей корзины.</div>';
    $("bTotal").textContent = "Итого: " + fmt(total);
    $("bAdd").disabled = sel.length === 0;
  }
  $("bList").addEventListener("click", (e) => {
    const b = e.target.closest("[data-b]"); if (!b) return;
    const row = b.closest(".b-item"), name = row.dataset.name;
    const q = Math.max(0, (bQty.get(name) || 0) + (b.dataset.b === "inc" ? 1 : -1));
    if (q) bQty.set(name, q); else bQty.delete(name);
    row.querySelector(".qty span").textContent = String(q);
    renderBSummary();
  });
  $("bAdd").addEventListener("click", () => {
    const { sel, total, count } = selection();
    if (!sel.length || total <= 0) { alert("Выберите хотя бы один продукт для своей корзины"); return; }
    add(`Өзүң чогулт (${count} поз.)`, total, "Состав: " + sel.map((i) => `${i.name} ×${i.qty}`).join(", "));
    bQty.clear(); renderBuilder();
  });
  function applyBuilder(rows) {
    const items = sheetProducts(rows); if (!items.length) return;
    bItems = items; renderBuilder();
  }

  /* ---------- Информация ---------- */
  const INFO = {
    delivery: ["Способы доставки", "<p>Доставка курьером по городу, самовывоз или доставка ко времени. Условия и сроки зависят от магазина и города, их уточняют при подтверждении заказа.</p><p>Перед выездом магазин присылает фото готового подарка.</p>"],
    payment: ["Способы оплаты", "<p>Оплата картой, переводом по номеру телефона или безналичным счётом для компаний. Способ согласуется с магазином при подтверждении заказа.</p>"],
    safety: ["Безопасность заказа", "<p>Каждый подарок собирается вручную и фиксируется для безопасной перевозки. Перед отправкой магазин проверяет комплектацию.</p><p>Если что-то пошло не так, напишите в поддержку, и мы разберёмся вместе с магазином.</p>"],
    policy: ["Политика конфиденциальности", "<p>1. Мы собираем только минимально необходимые данные: имя, телефон, адрес доставки, состав заказа и способ оплаты.</p><p>2. Данные используются только для обработки заказа, доставки, обратной связи и возврата средств при необходимости.</p><p>3. Для выполнения заказа данные передаются выбранному магазину, службам доставки и платёжным провайдерам; иным третьим лицам мы их не передаём.</p><p>4. Данные хранятся ограниченный срок и защищены техническими и организационными мерами.</p><p>5. Для запроса удаления данных можно написать на support@mukashov.com.</p>"]
  };
  document.querySelectorAll("[data-info]").forEach((b) => b.addEventListener("click", () => {
    const it = INFO[b.dataset.info]; if (it) window.KS.modal(it[0], it[1]);
  }));

  window.KSHome = {
    find: (slug) => catalog.find((p) => p.slug === slug && !window.KudaSebetSheetCatalog?.isPopular(p.category)) || catalog.find((p) => p.slug === slug),
    similar: (p, n) => {
      const ok = (x) => x.slug !== p.slug && ((x.available ?? ACTIVE.has(x.name)) || x.sheet) && inScope(x) && !window.KudaSebetSheetCatalog?.isPopular(x.category);
      const same = catalog.filter((x) => ok(x) && x.category === p.category), rest = catalog.filter((x) => ok(x) && x.category !== p.category);
      return same.concat(rest).filter((x, i, a) => a.findIndex((y) => y.slug === x.slug) === i).slice(0, n || 12);
    }
  };

  /* ---------- Старт ---------- */
  // Wait for the table before allowing purchases from the built-in catalog.
  if (window.KudaSebetSheetCatalog) {
    catalog.forEach(p => { p.available = false; });
  }
  renderCatalog(); renderNav(); renderBuilder();
  function renderRegions() {
    const g = $("regionsGrid"); if (!g) return;
    g.innerHTML = M.REGIONS.map((r) => `<div class="region"><h3>${esc(r.name)}</h3><div class="region__cities">${r.cities.map((c) => `<button class="chip${key(c) === key(M.city.get()) ? " is-on" : ""}" type="button" data-pick-city="${esc(c)}">${esc(c)}</button>`).join("")}</div></div>`).join("")
      + `<div class="region region--soon"><h3>Скоро</h3><div class="region__cities">${M.SOON.map((c) => `<button class="chip chip--soon" type="button" data-soon-city="${esc(c)}">${esc(c)} · скоро</button>`).join("")}</div></div>`;
  }
  document.addEventListener("click", (e) => {
    const p = e.target.closest("#regionsGrid [data-pick-city]"), s = e.target.closest("#regionsGrid [data-soon-city]");
    if (p) { M.city.set(p.dataset.pickCity); window.scrollTo({ top: 0 }); }
    if (s) window.open(M.wa("Здравствуйте! Хочу узнать о запуске «Куда Себет» в городе " + s.dataset.soonCity + "."), "_blank", "noopener");
  });
  renderRegions();
  M.city.onChange(() => { renderRegions(); renderCatalog(); renderNav(); });
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-reset-filters]")) { shopFilter = ""; query = ""; const i = $("homeSearch"); if (i) i.value = ""; renderCatalog(); renderNav(); }
  });
  const searchForm = $("homeSearchForm");
  if (searchForm) {
    const run = () => { query = norm($("homeSearch").value); renderCatalog(); renderNav(); if (query) $("catalog").scrollIntoView({ block: "start" }); };
    searchForm.addEventListener("submit", (e) => { e.preventDefault(); run(); });
    $("homeSearch").addEventListener("input", () => { if (!$("homeSearch").value) { query = ""; renderCatalog(); renderNav(); } });
    const q0 = new URLSearchParams(location.search).get("q"); if (q0) { $("homeSearch").value = q0; query = norm(q0); renderCatalog(); renderNav(); }
  }
  const SC = window.KudaSebetSheetCatalog;
  if (SC) {
    SC.loadRows("Себеттер").then(applyBaskets).catch(error => console.warn("Каталог себетов не обновлён.", error));
    SC.loadRows("Товары").then(applyBuilder).catch(error => console.warn("Каталог конструктора не обновлён.", error));
  }
})();
