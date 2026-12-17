/* Куда Себет — быстрый просмотр товара в окне на главной.
   Адрес при этом меняется на ссылку товара: если отправить её другу, откроется полноценная страница товара (product.html). */
(function () {
  "use strict";
  const KS = window.KS, H = window.KSHome, SC = window.KudaSebetSheetCatalog;
  if (!H) return;
  const esc = KS.esc, fmt = KS.fmt;
  let overlay = null, opened = false, prevTitle = document.title, token = 0, observer = null;

  const slugOf = (href) => { try { return new URL(href, location.href).searchParams.get("item"); } catch (e) { return null; } };
  const hrefOf = (p) => "product.html?item=" + encodeURIComponent(p.slug);
  const ICON = {
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 8.9c0 5.2-8.8 10.1-8.8 10.1S3.2 14.1 3.2 8.9A4.7 4.7 0 0 1 12 6.1a4.7 4.7 0 0 1 8.8 2.8Z"/></svg>',
    share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
    shop: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h16l-1.2-4.2A1 1 0 0 0 17.8 4H6.2a1 1 0 0 0-1 .8L4 9Zm0 0v10a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V9M9 20v-6h6v6"/></svg>',
    truck: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7M7 19a2 2 0 1 0 0-.01M17 19a2 2 0 1 0 0-.01"/></svg>',
    camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>'
  };

  async function photosFor(p) {
    if (p.sellerItem && p.photos && p.photos.length) return p.photos;
    try { return await SC.resolvePhotos(p.photo); } catch (e) { return [p.img || SC.DEFAULT_PHOTO]; }
  }
  // «Апельсин, банан; Шоколад» → по строке на позицию
  const compLines = (s) => String(s || "").split(/\r?\n|[;,]\s*/).map((x) => x.trim()).filter(Boolean);

  function simCard(x) {
    return `<a class="qv-sim__card" href="${esc(hrefOf(x))}" data-qv-open="${esc(x.slug)}">
      <span class="qv-sim__img"><img src="${esc(x.img || SC.DEFAULT_PHOTO)}" alt="" loading="lazy"></span>
      <span class="qv-sim__name">${esc(x.name)}</span>
      <span class="qv-sim__row"><small>${esc(window.KSM ? window.KSM.shopOf(x) : "")}</small><b>${fmt(x.price)}</b></span></a>`;
  }

  async function open(p, href, replace) {
    const keepScroll = !!overlay;
    close(true);
    const my = ++token;
    const active = p.available ?? false;
    const shop = window.KSM ? window.KSM.shopOf(p) : "";
    const favId = p.slug || (SC && SC.slug ? SC.slug(p.name) : "");
    const lines = compLines(p.composition);
    const similar = H.similar ? H.similar(p, 12) : [];
    const buy = active
      ? `<div class="qv-stepper" role="group" aria-label="Количество"><button type="button" data-qv-qty="-1" aria-label="Меньше">−</button><span data-qv-count>1</span><button type="button" data-qv-qty="1" aria-label="Больше">+</button></div>`
      : "";
    const buttons = active
      ? `<button class="btn btn--primary btn--lg" type="button" data-qv-add>Добавить в корзину</button><button class="btn btn--lg qv-btn-outline" type="button" data-qv-buy>Купить сейчас</button>`
      : `<button class="btn btn--lg" type="button" disabled>Скоро в продаже</button>`;

    overlay = document.createElement("div");
    overlay.className = "overlay overlay--center qv";
    overlay.innerHTML = `<div class="modal modal--product" role="dialog" aria-modal="true" aria-label="${esc(p.name)}">
      <button class="icon-btn modal__close" type="button" data-qv-close aria-label="Закрыть">×</button>
      <div class="qv__top">
        <div class="qv__gallery">
          <div class="qv__main"><img id="qvImg" src="${esc(p.img || SC.DEFAULT_PHOTO)}" alt="${esc(p.name)}"></div>
          <div class="qv__thumbs" id="qvThumbs"></div>
          <a class="qv__full" href="${esc(href)}" data-qv-full>Открыть страницу товара ${ICON.arrow}</a>
        </div>
        <div class="qv__info">
          <p class="qv__eyebrow">${esc(p.category || "")}</p>
          <div class="qv__title">
            <h2>${esc(p.name)}</h2>
            <div class="qv__icons">
              <button class="qv-ico" type="button" data-favorite-id="${esc(favId)}" aria-label="Сохранить в избранное">♡</button>
              <button class="qv-ico" type="button" data-qv-share aria-label="Поделиться">${ICON.share}</button>
            </div>
          </div>
          <div class="qv__buyrow">
            <div class="qv__price">${active ? fmt(p.price) : "Скоро"}</div>
            ${buy}
          </div>
          <div class="qv__actions" id="qvActions">${buttons}</div>
          <ul class="qv__facts">
            <li>${ICON.shop}<span><b>${esc(shop)}</b><small>Магазин собирает и доставляет подарок</small></span></li>
            <li>${ICON.truck}<span><b>Доставка по городу</b><small>Время и стоимость магазин уточнит при подтверждении</small></span></li>
            <li>${ICON.camera}<span><b>Фото перед доставкой</b><small>Пришлём фото готового подарка до выезда курьера</small></span></li>
          </ul>
          ${lines.length ? `<div class="qv__block"><h3>Состав</h3><ul class="qv__comp${lines.length > 5 ? " is-clamped" : ""}" id="qvComp">${lines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>${lines.length > 5 ? `<button class="qv__more" type="button" data-qv-more>Показать ещё</button>` : ""}</div>` : ""}
          ${p.desc ? `<div class="qv__block"><h3>Описание</h3><p class="qv__desc">${esc(p.desc)}</p></div>` : ""}
        </div>
      </div>
      ${similar.length ? `<section class="qv-sim" aria-label="Также может понравиться">
        <div class="qv-sim__head"><div><h3>Также может понравиться</h3><p>Похожие подарки из этой и других категорий</p></div>
          <div class="qv-sim__nav"><button type="button" data-qv-scroll="-1" aria-label="Назад">←</button><button type="button" data-qv-scroll="1" aria-label="Вперёд">→</button></div></div>
        <div class="qv-sim__track" id="qvSim">${similar.map(simCard).join("")}</div></section>` : ""}
      ${active ? `<div class="qv-bar" id="qvBar" hidden>
        <div class="qv-bar__price">${fmt(p.price)}<small>${esc(p.name)}</small></div>
        ${buy}
        <button class="btn btn--primary btn--lg" type="button" data-qv-add>Добавить в корзину</button>
        <button class="btn btn--lg qv-btn-outline" type="button" data-qv-buy>Купить сейчас</button></div>` : ""}
    </div>`;
    document.body.appendChild(overlay);
    document.body.style.overflow = "hidden";
    if (!keepScroll) prevTitle = document.title;
    if (replace && opened) history.replaceState({ qv: 1 }, "", href); else history.pushState({ qv: 1 }, "", href);
    document.title = p.name + " — Куда Себет";
    opened = true;
    if (window.KudaSebetAccount) window.KudaSebetAccount.catalogChanged();

    let qty = 1;
    const modal = overlay.querySelector(".modal");
    overlay.addEventListener("click", (e) => {
      if (e.target === overlay || e.target.closest("[data-qv-close]")) { close(); return; }
      const q = e.target.closest("[data-qv-qty]");
      if (q) { qty = Math.max(1, Math.min(99, qty + Number(q.dataset.qvQty))); overlay.querySelectorAll("[data-qv-count]").forEach((n) => { n.textContent = qty; }); return; }
      const addBtn = e.target.closest("[data-qv-add]");
      if (addBtn) {
        for (let i = 0; i < qty; i++) KS.add(p.name, p.price, "", shop);
        const t = addBtn.textContent; addBtn.textContent = "✓ Добавлено"; setTimeout(() => { addBtn.textContent = t; }, 1000); return;
      }
      if (e.target.closest("[data-qv-buy]")) { for (let i = 0; i < qty; i++) KS.add(p.name, p.price, "", shop); close(); KS.openCart(); return; }
      if (e.target.closest("[data-qv-share]")) { share(p, e.target.closest("button")); return; }
      if (e.target.closest("[data-qv-more]")) {
        const c = overlay.querySelector("#qvComp"), b = e.target.closest("[data-qv-more]");
        b.textContent = c.classList.toggle("is-clamped") ? "Показать ещё" : "Скрыть"; return;
      }
      const sc = e.target.closest("[data-qv-scroll]");
      if (sc) { const tr = overlay.querySelector("#qvSim"); tr.scrollBy({ left: Number(sc.dataset.qvScroll) * tr.clientWidth * 0.8, behavior: "smooth" }); return; }
      const sim = e.target.closest("[data-qv-open]");
      if (sim && !(e.metaKey || e.ctrlKey || e.shiftKey)) {
        const np = H.find(sim.dataset.qvOpen);
        if (np) { e.preventDefault(); open(np, hrefOf(np), true); }
        return;
      }
      const th = e.target.closest("[data-qv-thumb]"); if (th) pick(Number(th.dataset.qvThumb));
    });

    // Нижняя панель с ценой появляется, когда основные кнопки ушли из виду
    const bar = overlay.querySelector("#qvBar"), acts = overlay.querySelector("#qvActions");
    if (bar && acts && "IntersectionObserver" in window) {
      observer = new IntersectionObserver(([en]) => { bar.hidden = en.isIntersecting || en.boundingClientRect.top > 0; }, { root: modal, threshold: 0 });
      observer.observe(acts);
    }
    overlay.querySelector("[data-qv-close]").focus({ preventScroll: true });

    const imgs = await photosFor(p);
    if (my !== token || !overlay) return;
    overlay._imgs = imgs;
    if (imgs.length) { overlay.querySelector("#qvImg").src = imgs[0]; }
    if (imgs.length > 1) overlay.querySelector("#qvThumbs").innerHTML = imgs.map((u, i) => `<button class="thumb${i === 0 ? " is-active" : ""}" type="button" data-qv-thumb="${i}" aria-label="Фото ${i + 1}"><img src="${esc(u)}" alt=""></button>`).join("");
  }
  function pick(i) {
    if (!overlay || !overlay._imgs) return;
    overlay.querySelector("#qvImg").src = overlay._imgs[i];
    overlay.querySelectorAll("[data-qv-thumb]").forEach((t, n) => t.classList.toggle("is-active", n === i));
  }
  async function share(p, btn) {
    const url = location.href;
    try {
      if (navigator.share) { await navigator.share({ title: p.name, url }); return; }
      await navigator.clipboard.writeText(url);
      btn.classList.add("is-done"); btn.setAttribute("aria-label", "Ссылка скопирована");
      setTimeout(() => { btn.classList.remove("is-done"); btn.setAttribute("aria-label", "Поделиться"); }, 1500);
    } catch (e) { /* пользователь отменил */ }
  }
  function close(silent) {
    if (!overlay) return;
    if (observer) { observer.disconnect(); observer = null; }
    overlay.remove(); overlay = null;
    if (silent) return;
    document.body.style.overflow = ""; document.title = prevTitle;
    if (opened) { opened = false; if (history.state && history.state.qv) history.back(); }
  }

  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (e.target.closest(".qv")) return;
    const a = e.target.closest('#catalog a[href^="product.html?item="], #popular a[href^="product.html?item="], .showcase a[href^="product.html?item="]');
    if (!a) return;
    const slug = slugOf(a.getAttribute("href")), p = slug && H.find(slug);
    if (!p) return;                       // данных ещё нет — обычный переход на страницу товара
    e.preventDefault(); open(p, a.getAttribute("href"));
  });
  window.addEventListener("popstate", () => { if (overlay) { opened = false; close(true); document.body.style.overflow = ""; document.title = prevTitle; } });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && overlay) close(); });
})();
