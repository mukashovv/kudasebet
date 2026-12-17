/* Куда Себет — кабинет продавца (/admin). Supabase: вход через Google, заявка, товары, фото. */
(function () {
  "use strict";
  const URL_ = "https://fvepumfkvxggdkwdoexs.supabase.co";
  const KEY = "sb_publishable_lYwkxkrJpQpQFv2MzPDMQA__9JW2zXQ";
  const BUCKET = "product-photos";
  const MAX_SIDE = 700;          // длинная сторона фото, px
  const MAX_PHOTOS = 5;
  const CITIES = ["Бишкек", "Токмок", "Кант", "Кара-Балта", "Шопоков", "Ош", "Узген", "Ноокат", "Кара-Суу", "Джалал-Абад", "Кара-Куль", "Майлуу-Суу", "Токтогул", "Таш-Кумыр", "Каракол", "Чолпон-Ата", "Балыкчы", "Нарын", "Ат-Баши", "Талас", "Баткен", "Кызыл-Кия", "Сулюкта"];
  const CATEGORIES = ["Подарочные корзины", "Цветы и букеты", "Сладости и десерты", "Игрушки", "Косметика и парфюм", "Наборы на праздник", "Другое"];

  const $ = (s, r) => (r || document).querySelector(s);
  const root = $("#adminRoot");
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const kb = (n) => n >= 1048576 ? (n / 1048576).toFixed(1) + " МБ" : Math.max(1, Math.round(n / 1024)) + " КБ";
  const fmt = (n) => Number(n).toLocaleString("ru-RU") + " сом";

  if (!window.supabase) { root.innerHTML = '<div class="admin-card"><h2>Нет связи</h2><p class="muted">Не удалось загрузить Supabase. Проверьте интернет и обновите страницу.</p></div>'; return; }
  const db = window.supabase.createClient(URL_, KEY, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce", storageKey: "kudasebet-web-auth-v1" } });

  let user = null, seller = null, products = [];

  /* ---------- Сжатие фото ---------- */
  async function loadBitmap(file) {
    if (window.createImageBitmap) {
      try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) { /* fallback */ }
    }
    return new Promise((resolve, reject) => {
      const img = new Image(), u = URL.createObjectURL(file);
      img.onload = () => { URL.revokeObjectURL(u); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(u); reject(new Error("Не удалось открыть изображение")); };
      img.src = u;
    });
  }
  const toBlob = (canvas, type, q) => new Promise((res) => canvas.toBlob(res, type, q));
  /* Уменьшаем ступенями (в 2 раза за шаг) с высоким качеством сглаживания: снимок остаётся чётким. */
  async function compress(file) {
    const bmp = await loadBitmap(file);
    const w0 = bmp.width, h0 = bmp.height;
    const scale = Math.min(1, MAX_SIDE / Math.max(w0, h0));
    const tw = Math.max(1, Math.round(w0 * scale)), th = Math.max(1, Math.round(h0 * scale));
    let src = bmp, sw = w0, sh = h0;
    while (sw / 2 >= tw && sh / 2 >= th) {
      const c = document.createElement("canvas"); c.width = Math.round(sw / 2); c.height = Math.round(sh / 2);
      const x = c.getContext("2d"); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = "high"; x.drawImage(src, 0, 0, c.width, c.height);
      src = c; sw = c.width; sh = c.height;
    }
    const out = document.createElement("canvas"); out.width = tw; out.height = th;
    const ctx = out.getContext("2d"); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
    ctx.drawImage(src, 0, 0, tw, th);
    let blob = await toBlob(out, "image/webp", 0.86), ext = "webp";
    if (!blob || blob.type !== "image/webp") {
      const flat = document.createElement("canvas"); flat.width = tw; flat.height = th;
      const fx = flat.getContext("2d"); fx.fillStyle = "#fff"; fx.fillRect(0, 0, tw, th); fx.drawImage(out, 0, 0);
      blob = await toBlob(flat, "image/jpeg", 0.88); ext = "jpg";
    }
    if (bmp.close) bmp.close();
    if (!blob) throw new Error("Не удалось сжать изображение");
    return { blob, ext, width: tw, height: th, before: file.size, after: blob.size };
  }

  /* ---------- Каркас ---------- */
  function setUserBar() {
    $("#adminUser").textContent = user ? (user.email || "") : "";
    $("#adminLogout").hidden = !user;
  }
  $("#adminLogout").addEventListener("click", async () => { await db.auth.signOut(); location.reload(); });

  function viewLogin() {
    root.innerHTML = `<div class="admin-card"><h1>Кабинет продавца</h1><p class="muted" style="margin-bottom:16px">Войдите, чтобы подать заявку или управлять своими товарами.</p>
      <button class="btn btn--primary btn--lg" type="button" id="gLogin">Войти через Google</button><p class="admin-msg" id="loginMsg"></p></div>`;
    $("#gLogin").addEventListener("click", async () => {
      const { error } = await db.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname } });
      if (error) { const m = $("#loginMsg"); m.className = "admin-msg is-error"; m.textContent = "Вход не выполнен. Проверьте, что адрес этой страницы добавлен в Redirect URLs в Supabase."; }
    });
  }

  function viewRegister() {
    root.innerHTML = `<div class="admin-card"><h1>Регистрация магазина</h1><p class="muted">Заполните данные. После проверки мы откроем доступ к кабинету.</p>
      <form id="regForm" novalidate><div class="form-grid">
        <div class="wide"><label class="field-label" for="rShop">Название магазина *</label><input class="input" id="rShop" maxlength="80"></div>
        <div><label class="field-label" for="rCity">Город *</label><select class="input" id="rCity">${CITIES.map((c) => `<option>${esc(c)}</option>`).join("")}</select></div>
        <div><label class="field-label" for="rPhone">WhatsApp *</label><input class="input" id="rPhone" type="tel" placeholder="+996 ___ ___ ___" maxlength="24"></div>
        <div class="wide"><label class="field-label" for="rName">Контактное лицо</label><input class="input" id="rName" maxlength="80"></div>
        <div class="wide"><button class="btn btn--primary btn--lg btn--block" type="submit">Отправить заявку</button><p class="admin-msg" id="regMsg"></p></div>
      </div></form></div>`;
    $("#regForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const shop = $("#rShop").value.trim(), phone = $("#rPhone").value.trim(), msg = $("#regMsg");
      msg.className = "admin-msg is-error";
      if (shop.length < 2) { msg.textContent = "Укажите название магазина"; return; }
      if (phone.replace(/\D/g, "").length < 9) { msg.textContent = "Укажите телефон с WhatsApp"; return; }
      msg.className = "admin-msg"; msg.textContent = "Отправляем…";
      const { error } = await db.from("sellers").insert({ shop_name: shop, city: $("#rCity").value, phone, contact_name: $("#rName").value.trim() });
      if (error) { msg.className = "admin-msg is-error"; msg.textContent = "Не удалось отправить: " + error.message; return; }
      await boot();
    });
  }

  function viewPending() {
    const blocked = seller.status === "blocked";
    root.innerHTML = `<div class="admin-card"><h1>${esc(seller.shop_name)}</h1><span class="admin-badge">${blocked ? "Доступ закрыт" : "Заявка на проверке"}</span>
      <p class="muted" style="margin-top:12px">${blocked ? "Доступ к кабинету закрыт. Свяжитесь с поддержкой." : "Мы проверим магазин и свяжемся с вами в WhatsApp. После одобрения здесь появится управление товарами."}</p></div>`;
  }

  /* ---------- Товары ---------- */
  async function loadProducts() {
    const { data, error } = await db.from("seller_products").select("*").eq("seller_id", seller.id).order("created_at", { ascending: false });
    if (error) { root.insertAdjacentHTML("afterbegin", `<p class="admin-msg is-error">Не удалось загрузить товары: ${esc(error.message)}</p>`); return; }
    products = data || [];
  }
  function viewProducts() {
    root.innerHTML = `<div class="admin-head"><div><h1>${esc(seller.shop_name)}</h1><span class="admin-badge admin-badge--ok">Одобрен</span> <span class="muted">${esc(seller.city)}</span></div>
      <button class="btn btn--primary btn--lg" type="button" id="addProduct">+ Добавить товар</button></div>
      <div class="admin-table" id="pList">${products.length ? products.map((p) => `<div class="admin-row" data-id="${p.id}">
        <img src="${esc((p.photos || [])[0] || "../assets/img/cards/kuda_sebet_s-removebg-preview_square.png")}" alt="">
        <div><strong>${esc(p.name)}</strong><small>${esc(p.category)} · ${fmt(p.price)} · ${p.published ? "виден на сайте" : "скрыт"}</small></div>
        <div class="admin-row__actions"><button class="btn btn--sm" type="button" data-act="edit">Изменить</button><button class="btn btn--sm" type="button" data-act="toggle">${p.published ? "Скрыть" : "Показать"}</button><button class="btn btn--sm" type="button" data-act="del">Удалить</button></div></div>`).join("") : '<div class="empty"><h3>Пока нет товаров</h3><p>Добавьте первый товар, и он появится в каталоге вашего города.</p></div>'}</div>`;
    $("#addProduct").addEventListener("click", () => openForm(null));
    $("#pList").addEventListener("click", async (e) => {
      const b = e.target.closest("[data-act]"); if (!b) return;
      const p = products.find((x) => x.id === b.closest("[data-id]").dataset.id); if (!p) return;
      if (b.dataset.act === "edit") openForm(p);
      if (b.dataset.act === "toggle") { await db.from("seller_products").update({ published: !p.published }).eq("id", p.id); await loadProducts(); viewProducts(); }
      if (b.dataset.act === "del" && confirm("Удалить «" + p.name + "»?")) {
        await removePhotos(p.photos || []);
        await db.from("seller_products").delete().eq("id", p.id); await loadProducts(); viewProducts();
      }
    });
  }

  const pathFromUrl = (u) => { const i = String(u).indexOf("/" + BUCKET + "/"); return i < 0 ? "" : decodeURIComponent(String(u).slice(i + BUCKET.length + 2).split("?")[0]); };
  async function removePhotos(urls) {
    const paths = urls.map(pathFromUrl).filter((p) => p.startsWith(user.id + "/"));
    if (paths.length) await db.storage.from(BUCKET).remove(paths);
  }

  const modal = $("#adminModal");
  const closeForm = () => { modal.hidden = true; $("#adminModalBody").innerHTML = ""; };
  modal.addEventListener("click", (e) => { if (e.target === modal || e.target.closest("[data-close]")) closeForm(); });

  function openForm(p) {
    const photos = (p?.photos || []).map((url) => ({ url }));   // {url} — уже загружено, {blob, ext, preview, info} — новое
    const cats = [...new Set(CATEGORIES.concat(products.map((x) => x.category)))];
    $("#adminModalBody").innerHTML = `<h2 style="margin-bottom:6px">${p ? "Изменить товар" : "Новый товар"}</h2>
      <form id="pForm" novalidate><div class="form-grid">
        <div class="wide"><label class="field-label" for="pName">Название *</label><input class="input" id="pName" maxlength="120" value="${esc(p?.name)}"></div>
        <div><label class="field-label" for="pCat">Категория *</label><input class="input" id="pCat" list="pCats" maxlength="60" value="${esc(p?.category)}"><datalist id="pCats">${cats.map((c) => `<option value="${esc(c)}">`).join("")}</datalist></div>
        <div><label class="field-label" for="pPrice">Цена, сом *</label><input class="input" id="pPrice" type="number" min="0" step="1" inputmode="numeric" value="${p ? p.price : ""}"></div>
        <div class="wide"><label class="field-label" for="pDesc">Описание</label><textarea class="input" id="pDesc" maxlength="1500">${esc(p?.description)}</textarea></div>
        <div class="wide"><label class="field-label" for="pComp">Состав</label><textarea class="input" id="pComp" maxlength="1500">${esc(p?.composition)}</textarea></div>
        <div class="wide"><span class="field-label">Фото (до ${MAX_PHOTOS})</span>
          <input type="file" id="pFiles" accept="image/*" multiple>
          <p class="note">Фото автоматически уменьшаются до ${MAX_SIDE} px по большой стороне и сжимаются без заметной потери чёткости.</p>
          <div class="photo-grid" id="pPhotos"></div></div>
        <div class="wide"><label class="check"><input type="checkbox" id="pPub" ${!p || p.published ? "checked" : ""}> Показывать на сайте</label></div>
        <div class="wide"><button class="btn btn--primary btn--lg btn--block" type="submit" id="pSave">Сохранить</button><p class="admin-msg" id="pMsg"></p></div>
      </div></form>`;
    modal.hidden = false;
    const grid = $("#pPhotos"), msg = $("#pMsg");
    const paint = () => {
      grid.innerHTML = photos.map((ph, i) => `<div class="photo-item"><img src="${esc(ph.preview || ph.url)}" alt=""><button type="button" data-rm="${i}" aria-label="Убрать фото">×</button>${ph.info ? `<small>${ph.info}</small>` : ""}</div>`).join("");
    };
    paint();
    grid.addEventListener("click", (e) => { const b = e.target.closest("[data-rm]"); if (!b) return; const [r] = photos.splice(Number(b.dataset.rm), 1); if (r.preview) URL.revokeObjectURL(r.preview); paint(); });
    $("#pFiles").addEventListener("change", async (e) => {
      const files = [...e.target.files]; e.target.value = "";
      msg.className = "admin-msg";
      for (const f of files) {
        if (photos.length >= MAX_PHOTOS) { msg.className = "admin-msg is-error"; msg.textContent = "Максимум " + MAX_PHOTOS + " фото"; break; }
        if (!/^image\//.test(f.type)) { msg.className = "admin-msg is-error"; msg.textContent = "«" + f.name + "» — это не изображение"; continue; }
        msg.textContent = "Сжимаем " + f.name + "…";
        try {
          const c = await compress(f);
          photos.push({ blob: c.blob, ext: c.ext, preview: URL.createObjectURL(c.blob), info: `${c.width}×${c.height}<br>${kb(c.before)} → ${kb(c.after)}` });
          msg.textContent = "";
        } catch (err) { msg.className = "admin-msg is-error"; msg.textContent = err.message; }
        paint();
      }
    });
    $("#pForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = $("#pName").value.trim(), category = $("#pCat").value.trim(), price = Math.round(Number($("#pPrice").value));
      msg.className = "admin-msg is-error";
      if (!name) { msg.textContent = "Укажите название"; return; }
      if (!category) { msg.textContent = "Укажите категорию"; return; }
      if (!Number.isFinite(price) || price < 0 || $("#pPrice").value === "") { msg.textContent = "Укажите цену"; return; }
      const btn = $("#pSave"); btn.disabled = true; msg.className = "admin-msg"; msg.textContent = "Сохраняем…";
      try {
        const urls = [];
        for (const ph of photos) {
          if (ph.url) { urls.push(ph.url); continue; }
          const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ph.ext}`;
          const up = await db.storage.from(BUCKET).upload(path, ph.blob, { contentType: ph.blob.type, cacheControl: "31536000", upsert: false });
          if (up.error) throw up.error;
          urls.push(db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl);
        }
        const row = { name, category, price, description: $("#pDesc").value.trim(), composition: $("#pComp").value.trim(), photos: urls, published: $("#pPub").checked };
        if (p) {
          const { error } = await db.from("seller_products").update(row).eq("id", p.id); if (error) throw error;
          await removePhotos((p.photos || []).filter((u) => !urls.includes(u)));
        } else {
          const { error } = await db.from("seller_products").insert({ ...row, seller_id: seller.id }); if (error) throw error;
        }
        photos.forEach((x) => x.preview && URL.revokeObjectURL(x.preview));
        closeForm(); await loadProducts(); viewProducts();
      } catch (err) {
        btn.disabled = false; msg.className = "admin-msg is-error"; msg.textContent = "Не удалось сохранить: " + (err.message || err);
      }
    });
  }

  /* ---------- Старт ---------- */
  async function boot() {
    const { data } = await db.auth.getSession();
    user = data?.session?.user || null; setUserBar();
    if (!user) return viewLogin();
    const { data: s, error } = await db.from("sellers").select("*").eq("owner_id", user.id).maybeSingle();
    if (error) { root.innerHTML = `<div class="admin-card"><h2>Ошибка</h2><p class="admin-msg is-error">${esc(error.message)}</p><p class="muted">Возможно, не выполнена миграция базы данных.</p></div>`; return; }
    seller = s;
    if (!seller) return viewRegister();
    if (seller.status !== "approved") return viewPending();
    await loadProducts(); viewProducts();
  }
  db.auth.onAuthStateChange((ev) => { if (ev === "SIGNED_OUT") { user = null; } });
  boot();
})();
