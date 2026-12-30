// Редактор коллажей
export async function collageStudio(db, user, notify) {
  const $ = id => document.getElementById(id);
  const canvas = $("board"), g = canvas.getContext("2d"), cache = {};
  let items = [], sel = null, current = null, drag = null;
  const check = ({ data, error }) => { if (error) throw error; return data; };
  const run = fn => async e => { try { notify(""); await fn(e); } catch (err) { notify("Ошибка: " + err.message); } };
  const load = src => cache[src] ||= new Promise((ok, no) => {
    const i = new Image(); i.crossOrigin = "anonymous";
    i.onload = () => ok(i); i.onerror = () => { delete cache[src]; no(new Error("фото не загрузилось")); }; i.src = src;
  });
  function draw(frame = true) {
    g.fillStyle = $("bg").value; g.fillRect(0, 0, canvas.width, canvas.height);
    for (const it of items) {
      g.save(); g.translate(it.x, it.y); g.rotate(it.r * Math.PI / 180); g.scale(it.s, it.s);
      if (it.img) g.drawImage(it.img, -it.w / 2, -it.h / 2, it.w, it.h);
      else {
        g.font = "bold 80px system-ui"; g.textAlign = "center"; g.textBaseline = "middle";
        g.fillStyle = it.color; g.fillText(it.text, 0, 0);
        it.w = g.measureText(it.text).width; it.h = 100;
      }
      if (frame && it === sel) { g.lineWidth = 6 / it.s; g.strokeStyle = "#1e90ff"; g.strokeRect(-it.w / 2, -it.h / 2, it.w, it.h); }
      g.restore();
    }
  }
  function select(it) { sel = it; if (it) { $("scale").value = it.s; $("angle").value = it.r; } draw(); }
  const add = it => { items.push({ x: 450, y: 600, s: 1, r: 0, ...it }); select(items.at(-1)); };
  const point = e => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) * canvas.width / b.width, (e.clientY - b.top) * canvas.height / b.height]; };
  const hit = (it, x, y) => {
    const a = -it.r * Math.PI / 180, dx = x - it.x, dy = y - it.y;
    return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= it.w * it.s / 2 && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= it.h * it.s / 2;
  };
  canvas.onpointerdown = e => {
    const [x, y] = point(e);
    select([...items].reverse().find(it => hit(it, x, y)) || null);
    if (sel) { drag = [x - sel.x, y - sel.y]; canvas.setPointerCapture(e.pointerId); }
  };
  canvas.onpointermove = e => { if (drag && sel) { const [x, y] = point(e); sel.x = x - drag[0]; sel.y = y - drag[1]; draw(); } };
  canvas.onpointerup = canvas.onpointercancel = () => drag = null;
  $("scale").oninput = () => { if (sel) { sel.s = +$("scale").value; draw(); } };
  $("angle").oninput = () => { if (sel) { sel.r = +$("angle").value; draw(); } };
  $("bg").oninput = () => draw();
  $("front").onclick = () => { if (sel) { items = [...items.filter(i => i !== sel), sel]; draw(); } };
  $("back").onclick = () => { if (sel) { items = [sel, ...items.filter(i => i !== sel)]; draw(); } };
  $("remove").onclick = () => { items = items.filter(i => i !== sel); select(null); };
  $("addtext").onclick = () => { const text = $("word").value.trim(); if (text) add({ text, color: $("color").value }); $("word").value = ""; };
  $("stickers").append(...["❤️", "⭐", "🔥", "✨", "🌸", "🎉", "😂", "🌍"].map(text =>
    Object.assign(document.createElement("button"), { type: "button", className: "second", textContent: text, onclick: () => add({ text, color: "#000", s: 1.5 }) })));

  const upload = async (blob, ext) => {
    const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
    check(await db.storage.from("posts").upload(path, blob, { contentType: blob.type }));
    return db.storage.from("posts").getPublicUrl(path).data.publicUrl;
  };
  const photo = async (src, extra) => {
    const img = await load(src), k = Math.min(1, 500 / Math.max(img.width, img.height));
    return { src, img, w: img.width * k, h: img.height * k, ...extra };
  };
  $("photos").onchange = run(async () => {
    for (const f of $("photos").files) {
      notify("Загружаю фото...");
      add(await photo(await upload(f, f.name.split(".").pop())));
    }
    $("photos").value = ""; notify("");
  });

  const png = () => { draw(false); return new Promise((ok, no) => canvas.toBlob(b => { draw(); b ? ok(b) : no(new Error("не удалось сохранить картинку")); }, "image/png")); };
  async function list() {
    const rows = check(await db.from("pv_collages").select("*").eq("user_id", user.id).order("updated_at", { ascending: false }));
    $("drafts").replaceChildren(...rows.map(d => Object.assign(document.createElement("button"), {
      type: "button", className: "second", textContent: d.title || "Без названия",
      onclick: run(async () => {
        const next = await Promise.all((d.items || []).map(it => it.src ? photo(it.src, it) : it));
        items = next; current = d.id; $("name").value = d.title || ""; $("bg").value = d.bg || "#ffffff"; select(null);
      })
    })));
  }
  $("savec").onclick = run(async () => {
    const row = { user_id: user.id, title: $("name").value.trim(), bg: $("bg").value, items: items.map(({ img, ...it }) => it), updated_at: new Date().toISOString() };
    if (current) row.id = current;
    current = check(await db.from("pv_collages").upsert(row).select().single()).id;
    await list(); notify("Коллаж сохранён.");
  });
  $("newc").onclick = () => { items = []; current = null; $("name").value = ""; select(null); };
  $("publish").onclick = run(async () => {
    if (!items.length) throw new Error("добавьте что-нибудь на холст");
    $("publish").disabled = true;
    try {
      const url = await upload(await png(), "png");
      check(await db.from("posts").insert({ user_id: user.id, image_url: url, title: $("name").value.trim() || "Коллаж", category: "Искусство", media_type: "image" }));
      location.href = "profile.html";
    } finally { $("publish").disabled = false; }
  });
  $("dl").onclick = run(async () => {
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(await png()), download: "collage.png" });
    document.body.append(a); a.click(); a.remove();
  });
  draw();
  const start = new URLSearchParams(location.search).get("img");
  if (start?.startsWith("https://ztwiwbwtrkxliyngsuay.supabase.co/storage/")) await run(async () => add(await photo(start)))();
  await run(list)();
}
