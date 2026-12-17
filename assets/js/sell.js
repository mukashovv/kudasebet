/* Куда Себет — заявка продавца */
(function () {
  "use strict";
  const KS = window.KS, M = window.KSM;
  /* Если указан адрес приёмника (Google Apps Script, Formspree и т.п.), заявка уходит туда; иначе открывается WhatsApp. */
  const SELLER_ENDPOINT = "";
  const $ = (id) => document.getElementById(id);
  const form = $("sellForm"); if (!form) return;

  $("fCity").innerHTML = M.REGIONS.map((r) => `<optgroup label="${KS.esc(r.name)}">${r.cities.map((c) => `<option>${KS.esc(c)}</option>`).join("")}</optgroup>`).join("") + '<option value="__other">Другой город</option>';
  $("fCity").addEventListener("change", () => { $("fCityOtherWrap").hidden = $("fCity").value !== "__other"; });

  const checked = (id) => [...$(id).querySelectorAll("input:checked")].map((i) => i.value);
  const showErr = (key, text) => {
    const el = form.querySelector(`[data-err="${key}"]`); if (!el) return;
    el.textContent = text || ""; el.hidden = !text;
    const input = { shop: "fShop", city: "fCity", cityOther: "fCityOther", name: "fName", phone: "fPhone" }[key];
    if (input) $(input).classList.toggle("is-invalid", !!text);
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const v = { shop: $("fShop").value.trim(), city: $("fCity").value, name: $("fName").value.trim(), phone: $("fPhone").value.trim(), insta: $("fInsta").value.trim(), comment: $("fComment").value.trim(), cats: checked("fCats"), delivery: checked("fDelivery") };
    if (v.city === "__other") v.city = $("fCityOther").value.trim();
    let ok = true;
    const need = (key, cond, text) => { showErr(key, cond ? "" : text); if (!cond) ok = false; };
    need("shop", v.shop.length >= 2, "Укажите название магазина");
    need("city", !!v.city, "Выберите город");
    need("cityOther", $("fCity").value !== "__other" || v.city.length >= 2, "Укажите город");
    need("name", v.name.length >= 2, "Укажите контактное лицо");
    need("phone", v.phone.replace(/\D/g, "").length >= 9, "Укажите номер телефона");
    need("cats", v.cats.length > 0, "Выберите хотя бы одну категорию");
    need("agree", $("fAgree").checked, "Нужно согласие на обработку данных");
    if (!ok) { const bad = form.querySelector(".is-invalid, .field-error:not([hidden])"); if (bad) bad.scrollIntoView({ block: "center" }); return; }

    const text = ["Заявка продавца «Куда Себет»", "Магазин: " + v.shop, "Город: " + v.city, "Контакт: " + v.name + ", " + v.phone,
      v.insta ? "Instagram/сайт: " + v.insta : "", "Что продаёт: " + v.cats.join(", "), v.delivery.length ? "Доставка: " + v.delivery.join(", ") : "", v.comment ? "О магазине: " + v.comment : ""].filter(Boolean).join("\n");

    const btn = $("fSubmit"); btn.disabled = true;
    let sent = false;
    if (SELLER_ENDPOINT) {
      try { const r = await fetch(SELLER_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...v, text, at: new Date().toISOString() }) }); sent = r.ok; } catch (err) { sent = false; }
    }
    $("sellFormWrap").innerHTML = `<div class="success"><h2>${sent ? "Заявка отправлена" : "Осталось отправить заявку в WhatsApp"}</h2>
      <p>${sent ? "Мы свяжемся с вами по указанному номеру." : "Мы открыли WhatsApp с готовым текстом заявки. Нажмите «Отправить», и мы свяжемся с вами."}</p>
      <div class="success__actions">${sent ? "" : `<a class="btn btn--primary" target="_blank" rel="noopener" href="${M.wa(text)}">Открыть WhatsApp</a>`}<a class="btn" href="./admin/">Кабинет продавца</a><a class="btn" href="./index.html">На главную</a></div></div>`;
    if (!sent) window.open(M.wa(text), "_blank", "noopener");
  });
})();
