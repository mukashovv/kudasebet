/* Куда Себет — слой маркетплейса: города, магазины, продавцы.
   Подключается после site.js и build/js/google-sheet-catalog.js.
   В таблице «Себеттер» понимает необязательные столбцы «Магазин» и «Город». */
(function () {
  "use strict";
  const KS = window.KS;
  const SC = window.KudaSebetSheetCatalog;
  const DEFAULT_SHOP = "KeyMarket";
  const DEFAULT_CITY = "Бишкек";
  const CITY_KEY = "kuda_sebet_city_v2";

  const REGIONS = [
    { name: "Бишкек", cities: ["Бишкек"] },
    { name: "Чуйская область", cities: ["Токмок", "Кант", "Кара-Балта", "Шопоков"] },
    { name: "Ошская область", cities: ["Ош", "Узген", "Ноокат", "Кара-Суу"] },
    { name: "Джалал-Абадская область", cities: ["Джалал-Абад", "Кара-Куль", "Майлуу-Суу", "Токтогул", "Таш-Кумыр"] },
    { name: "Иссык-Кульская область", cities: ["Каракол", "Чолпон-Ата", "Балыкчы"] },
    { name: "Нарынская область", cities: ["Нарын", "Ат-Баши"] },
    { name: "Таласская область", cities: ["Талас"] },
    { name: "Баткенская область", cities: ["Баткен", "Кызыл-Кия", "Сулюкта"] }
  ];
  const SOON = ["Москва"];

  const key = (s) => String(s ?? "").replace(/\s+/g, " ").trim().toLocaleLowerCase("ru");
  const esc = KS.esc;
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }
  };
  const wa = (text) => "https://wa.me/" + KS.WA + "?text=" + encodeURIComponent(text);

  /* ---------- Город ---------- */
  const subs = [];
  let current = store.get(CITY_KEY) || DEFAULT_CITY;
  const city = {
    get: () => current,
    set(v) {
      current = v; store.set(CITY_KEY, v);
      document.querySelectorAll("[data-city-label]").forEach((e) => { e.textContent = v; });
      subs.forEach((f) => f(v));
    },
    onChange: (f) => subs.push(f)
  };

  function openCityPicker() {
    const groups = REGIONS.map((r) => `<div class="city-group"><h3>${esc(r.name)}</h3><div class="city-list">${r.cities.map((c) => `<button class="chip${key(c) === key(current) ? " is-on" : ""}" type="button" data-pick-city="${esc(c)}">${esc(c)}</button>`).join("")}</div></div>`).join("");
    const soon = `<div class="city-group"><h3>Скоро</h3><div class="city-list">${SOON.map((c) => `<button class="chip chip--soon" type="button" data-soon-city="${esc(c)}">${esc(c)} · скоро</button>`).join("")}</div><p class="note">Запускаем сервис в Москве. Нажмите, чтобы написать нам, и мы сообщим о старте.</p></div>`;
    const body = KS.modal("Выберите город", `<p class="note">Показываем магазины и подарки, которые доставляют в выбранный город.</p>${groups}${soon}`);
    body.addEventListener("click", (e) => {
      const p = e.target.closest("[data-pick-city]"), s = e.target.closest("[data-soon-city]");
      if (p) { city.set(p.dataset.pickCity); KS.closeAll(); }
      if (s) window.open(wa("Здравствуйте! Хочу узнать о запуске «Куда Себет» в городе " + s.dataset.soonCity + "."), "_blank", "noopener");
    });
  }

  /* ---------- Разбор столбцов «Магазин» и «Город» ---------- */
  function cityInfo(raw) {
    const s = String(raw ?? "").trim();
    if (!s) return { all: false, list: [DEFAULT_CITY] };
    if (/^(все|весь|вся|кыргызстан|по всему)/i.test(s)) return { all: true, list: [] };
    return { all: false, list: s.split(/[,;/]+/).map((x) => x.trim()).filter(Boolean) };
  }
  function ownPrice(v) {
    const raw = String(v ?? "").trim(), n = Number(raw.replace(/\s+/g, "").replace(",", "."));
    return raw && Number.isFinite(n) && n >= 0;
  }

  if (SC && !SC.__marketplace) {
    const original = SC.parseRows;
    SC.parseRows = function (rows) {
      const items = original(rows);
      try {
        if (!Array.isArray(rows) || !rows.length) return items;
        const h = rows[0].map(key);
        const idx = (re) => h.findIndex((x) => re.test(x));
        const si = idx(/^магазин$|^продавец$|^shop$/), ci = idx(/^город|^регион|^city$/);
        const cat = Math.max(0, idx(/катег/)), nameI = idx(/себет|корзин|товар|наимен/), pi = idx(/цен|price|стоим/);
        const ni = nameI < 0 ? 1 : nameI, pr = pi < 0 ? 2 : pi;
        const meta = rows.slice(1).flatMap((r) => {
          const category = String(r?.[cat] ?? "").trim(), name = String(r?.[ni] ?? "").trim();
          return category && name ? [{ name, pop: SC.isPopular(category), own: ownPrice(r?.[pr]), shop: si >= 0 ? String(r?.[si] ?? "").trim() : "", city: ci >= 0 ? String(r?.[ci] ?? "").trim() : "" }] : [];
        });
        const base = new Map();
        meta.forEach((m) => { if (!m.pop && m.own && !base.has(key(m.name))) base.set(key(m.name), m); });
        const kept = meta.filter((m) => m.own || (m.pop && base.has(key(m.name))));
        const aligned = kept.length === items.length;
        items.forEach((it, i) => {
          const m = aligned ? kept[i] : (base.get(key(it.name)) || {});
          const b = m.pop ? base.get(key(m.name)) : null;
          it.shop = m.shop || b?.shop || DEFAULT_SHOP;
          const c = cityInfo(m.city || b?.city || "");
          it.allCities = c.all; it.cities = c.list;
          // Товары других продавцов доступны к заказу сразу, если не указано иное.
          if (it.available === null && key(it.shop) !== key(DEFAULT_SHOP)) it.available = true;
        });
      } catch (e) { console.warn("Магазины и города из таблицы не прочитаны.", e); }
      return items;
    };
    SC.__marketplace = true;
  }

  const inCity = (it, c) => { c = c || current; if (!it) return false; if (it.allCities) return true; return (it.cities || [DEFAULT_CITY]).some((x) => key(x) === key(c)); };
  const shopOf = (it) => (it && it.shop) || DEFAULT_SHOP;
  const shopSlug = (s) => key(s).replace(/[^a-zа-яёөүң0-9]+/gi, "-").replace(/^-+|-+$/g, "") || "shop";

  /* ---------- Шапка ---------- */
  const PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
  function mountHeader() {
    const meta = document.querySelector(".header-meta");
    const btnHtml = `<button class="city-btn" type="button" data-open-city aria-label="Выбрать город">${PIN}<span data-city-label>${esc(current)}</span></button>`;
    const searchHtml = `<form class="header-search" role="search" data-header-search><input type="search" name="q" placeholder="Найти подарок или магазин" aria-label="Поиск подарков" autocomplete="off" value="${esc(new URLSearchParams(location.search).get("q") || "")}"><button type="submit" aria-label="Найти"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg></button></form>`;
    if (meta) meta.innerHTML = searchHtml + btnHtml;
    const actions = document.querySelector(".header-actions");
    if (actions) {
      actions.insertAdjacentHTML("afterbegin", btnHtml.replace('class="city-btn"', 'class="city-btn city-btn--m"'));
      const cart = actions.querySelector("[data-open-cart]");
      const link = document.createElement("a");
      link.className = "btn desktop-only"; link.href = "./sell.html"; link.textContent = "Стать продавцом";
      if (cart) actions.insertBefore(link, cart); else actions.prepend(link);
    }
    const compact = document.querySelector(".compact-menu .container");
    if (compact) compact.insertAdjacentHTML("afterbegin", `<div class="compact-menu__actions"><button class="btn" type="button" data-open-city>${PIN.replace("<svg", '<svg width="16" height="16"')} <span data-city-label>${esc(current)}</span></button><a class="btn btn--primary" href="./sell.html">Стать продавцом</a></div>`);
    const brandSpan = document.querySelector(".footer__brand div");
    if (brandSpan) brandSpan.innerHTML = "<b>Куда Себет</b>Сервис доставки подарков по Кыргызстану · Москва скоро";
  }
  // Поиск в шапке: на главной фильтрует каталог, на других страницах ведёт на главную с запросом
  document.addEventListener("submit", (e) => {
    const f = e.target.closest("[data-header-search]"); if (!f) return;
    e.preventDefault();
    const q = f.elements.q.value.trim(), home = document.getElementById("homeSearch"), form = document.getElementById("homeSearchForm");
    if (home && form) { home.value = q; form.requestSubmit(); if (!q) home.dispatchEvent(new Event("input")); }
    else location.href = "./index.html" + (q ? "?q=" + encodeURIComponent(q) : "");
  });
  document.addEventListener("click", (e) => { if (e.target.closest("[data-open-city]")) { e.preventDefault(); openCityPicker(); } });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountHeader); else mountHeader();

  /* ---------- Товары продавцов из кабинета (/admin) ---------- */
  const SB_URL = "https://fvepumfkvxggdkwdoexs.supabase.co", SB_KEY = "sb_publishable_lYwkxkrJpQpQFv2MzPDMQA__9JW2zXQ";
  let sellerPromise = null;
  function sellerItems() {
    if (sellerPromise) return sellerPromise;
    sellerPromise = fetch(SB_URL + "/rest/v1/seller_products?select=*&published=eq.true&order=created_at.desc", { headers: { apikey: SB_KEY, Authorization: "Bearer " + SB_KEY } })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => (Array.isArray(rows) ? rows : []).map((r) => {
        const photos = Array.isArray(r.photos) ? r.photos.filter((u) => /^https:\/\//.test(u)) : [];
        const c = cityInfo(r.cities);
        return { category: r.category, name: r.name, price: Number(r.price), slug: "sp-" + r.id, code: "sp-" + r.id, desc: r.description || "", composition: r.composition || "",
          photo: photos.join(","), photos, available: true, shop: r.shop_name || "Магазин", allCities: c.all, cities: c.list, sellerItem: true };
      }))
      .catch(() => []);
    return sellerPromise;
  }

  window.KSM = { sellerItems, DEFAULT_SHOP, DEFAULT_CITY, REGIONS, SOON, city, openCityPicker, inCity, shopOf, shopSlug, key, wa };
})();
