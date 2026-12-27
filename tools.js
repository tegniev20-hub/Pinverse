// Поделиться, скачать, копировать, редактировать пин
export function pinTools(db, p, user, notify) {
  const box = document.getElementById("pin");
  const make = (tag, props = {}) => Object.assign(document.createElement(tag), props);
  const url = location.href, title = p.title || "PINVERSE", video = p.media_type === "video";
  const run = fn => async () => { try { await fn(); } catch (e) { if (e.name !== "AbortError") notify("Не получилось: " + e.message); } };
  const button = (text, fn) => make("button", { type: "button", className: "second", textContent: text, onclick: run(fn) });
  const group = (name, ...items) => { const d = make("details"); const row = make("div", { className: "tools" }); row.append(...items); d.append(make("summary", { textContent: name }), row); box.append(d); };

  const file = async () => { const r = await fetch(p.image_url); if (!r.ok) throw new Error("файл недоступен"); return r.blob(); };
  const convert = async type => {
    const bitmap = await createImageBitmap(await file());
    const canvas = make("canvas", { width: bitmap.width, height: bitmap.height });
    const g = canvas.getContext("2d");
    if (type === "image/jpeg") { g.fillStyle = "#fff"; g.fillRect(0, 0, canvas.width, canvas.height); }
    g.drawImage(bitmap, 0, 0);
    return new Promise((ok, no) => canvas.toBlob(b => b ? ok(b) : no(new Error("не удалось преобразовать")), type, .92));
  };
  const save = (blob, ext) => {
    const a = make("a", { href: URL.createObjectURL(blob), download: `pinverse-${p.id}.${ext}` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  };
  const copy = async text => { await navigator.clipboard.writeText(text); notify("Скопировано."); };

  const u = encodeURIComponent(url), t = encodeURIComponent(title);
  const links = [["WhatsApp", `https://wa.me/?text=${t}%20${u}`], ["Telegram", `https://t.me/share/url?url=${u}&text=${t}`],
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`], ["X", `https://twitter.com/intent/tweet?url=${u}&text=${t}`],
    ["Gmail", `https://mail.google.com/mail/?view=cm&su=${t}&body=${u}`]]
    .map(([name, href]) => make("a", { className: "author", textContent: name, href, target: "_blank", rel: "noopener" }));
  const qr = make("img", { hidden: true, alt: "QR-код пина" });
  const share = [...links, button("QR-код", async () => {
    const lib = (await import("https://cdn.jsdelivr.net/npm/qrcode@1.5.4/+esm")).default;
    qr.src = await lib.toDataURL(url, { width: 240 }); qr.hidden = false;
  })];
  if (navigator.share) share.push(button("Другие приложения", () => navigator.share({ title, url })),
    button("Файл в Instagram, TikTok…", async () => {
      const blob = await file();
      const f = new File([blob], `pinverse-${p.id}.${p.image_url.split(".").pop()}`, { type: blob.type });
      if (!navigator.canShare?.({ files: [f] })) throw new Error("это устройство не отправляет такой файл, скачайте его");
      await navigator.share({ files: [f] });
    }));
  group("Отправить", ...share, qr);

  const own = user?.id === p.user_id;
  const items = [button("Копировать ссылку", () => copy(url)), button("Копировать адрес файла", () => copy(p.image_url))];
  if (!video && window.ClipboardItem) items.push(button("Копировать картинку", async () => {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": convert("image/png") })]);
    notify("Картинка скопирована.");
  }));
  if (own || p.allow_download) {
    if (video) items.push(button("Скачать видео", async () => save(await file(), p.image_url.split(".").pop())));
    else items.push(button("Скачать PNG", async () => save(await convert("image/png"), "png")),
                    button("Скачать JPG", async () => save(await convert("image/jpeg"), "jpg")));
  }
  group("Копировать и скачать", ...items);

  if (own) {
    const name = make("input", { value: p.title || "", maxLength: 100, placeholder: "Название" });
    const allow = make("input", { type: "checkbox", checked: !!p.allow_download });
    const label = make("label"); label.append(allow, " Разрешить другим скачивать");
    group("Редактировать", name, label, button("Сохранить изменения", async () => {
      const { data, error } = await db.from("posts").update({ title: name.value.trim(), allow_download: allow.checked }).eq("id", p.id).select();
      if (error) throw error;
      if (!data.length) throw new Error("нет прав на изменение");
      location.reload();
    }));
  }
}
