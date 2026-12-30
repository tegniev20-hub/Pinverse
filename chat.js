// Личные сообщения
export async function chat(db, user, notify) {
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const check = ({ data, error }) => { if (error) throw error; return data; };
  const $ = id => document.getElementById(id);
  const box = $("chatbox"), form = $("send"), input = $("msg"), head = $("chathead");
  const other = new URLSearchParams(location.search).get("u");
  const people = async ids => ids.length ? check(await db.from("profiles").select("id,username,pv_handle,avatar_url").in("id", ids)) : [];
  const nameOf = p => p?.username || p?.pv_handle || "Пользователь";
  const face = (p, cls = "face") => el("img", { className: cls, src: p?.avatar_url || "logo.svg", alt: "" });

  if (!other) {
    form.hidden = true;
    const all = check(await db.from("pv_messages").select("*").or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`).order("created_at", { ascending: false }).limit(500));
    const hidden = check(await db.from("pv_hidden").select("other_id,hidden_at").eq("user_id", user.id));
    const last = new Map();
    for (const m of all) {
      const id = m.sender_id === user.id ? m.recipient_id : m.sender_id;
      if (!last.has(id)) last.set(id, m);
    }
    for (const h of hidden) if (last.has(h.other_id) && last.get(h.other_id).created_at <= h.hidden_at) last.delete(h.other_id);
    const list = await people([...last.keys()]);
    box.replaceChildren(...[...last].map(([id, m]) => {
      const p = list.find(x => x.id === id);
      return el("a", { className: "owner note" + (!m.is_read && m.recipient_id === user.id ? " new" : ""), href: `chat.html?u=${id}` },
        face(p, ""), el("span", {}, el("b", { textContent: nameOf(p) }), el("small", { textContent: m.body.slice(0, 60) })));
    }));
    if (!last.size) box.textContent = "Сообщений пока нет. Найдите друга по @нику, подпишитесь и нажмите «Написать».";
    return;
  }

  const [friend] = await people([other]);
  const [me] = await people([user.id]);
  document.body.classList.add("talk");
  const status = el("small", { className: "status" });
  let blocked = check(await db.from("pv_blocks").select("blocked_id").eq("user_id", user.id).eq("blocked_id", other)).length > 0;
  const menu = el("div", { className: "menu", hidden: true });
  const item = (text, fn) => el("button", { type: "button", textContent: text, onclick: async () => {
    menu.hidden = true;
    try { await fn(); } catch (e) { notify(e.message); }
  } });
  const blockItem = item(blocked ? "Разблокировать" : "Заблокировать", async () => {
    check(blocked ? await db.from("pv_blocks").delete().eq("user_id", user.id).eq("blocked_id", other)
                  : await db.from("pv_blocks").insert({ user_id: user.id, blocked_id: other }));
    blocked = !blocked;
    blockItem.textContent = blocked ? "Разблокировать" : "Заблокировать";
    notify(blocked ? "Пользователь заблокирован." : "Пользователь разблокирован.");
  });
  menu.append(el("small", { textContent: "Параметры сообщений" }),
    item("Скрыть переписку", async () => {
      check(await db.from("pv_hidden").upsert({ user_id: user.id, other_id: other, hidden_at: new Date().toISOString() }));
      location.href = "chat.html";
    }), blockItem,
    item("Пожаловаться", async () => {
      check(await db.from("pv_user_reports").insert({ user_id: user.id, reported_id: other }));
      notify("Жалоба отправлена.");
    }));
  head.replaceChildren(
    el("a", { className: "back", href: "chat.html", textContent: "‹", title: "Назад" }),
    el("a", { className: "who2", href: `profile.html?id=${other}` }, face(friend), el("span", {}, el("b", { textContent: nameOf(friend) }), status)),
    el("button", { type: "button", className: "dots", textContent: "•••", title: "Параметры", onclick: () => menu.hidden = !menu.hidden }), menu);

  const presence = async () => {
    const [row] = check(await db.from("pv_presence").select("online,last_seen").eq("user_id", other));
    if (!row) return status.textContent = "";
    const min = Math.floor((Date.now() - new Date(row.last_seen)) / 60000);
    const online = !!row.online && min < 1;
    status.classList.toggle("on", online);
    status.textContent = online ? "в сети" : min < 1 ? "был(а) только что" : min < 60 ? `был(а) ${min} мин. назад`
      : min < 1440 ? `был(а) ${Math.floor(min / 60)} ч. назад` : `был(а) ${new Date(row.last_seen).toLocaleDateString("ru-RU")}`;
  };

  const thumb = p => p.media_type === "video"
    ? el("video", { src: p.image_url + "#t=0.1", muted: true, playsInline: true, preload: "metadata" })
    : el("img", { src: p.image_url, alt: p.title || "", loading: "lazy" });
  const cache = new Map();
  let shown = "";
  const load = async () => {
    const data = check(await db.from("pv_messages").select("*")
      .or(`and(sender_id.eq.${user.id},recipient_id.eq.${other}),and(sender_id.eq.${other},recipient_id.eq.${user.id})`)
      .order("created_at", { ascending: false }).limit(200)).reverse();
    const key = "k" + data.map(m => m.id).join();
    if (key === shown) return;
    const ids = [...new Set(data.map(m => m.post_id).filter(i => i && !cache.has(String(i))))];
    if (ids.length) check(await db.from("posts").select("*").in("id", ids)).forEach(p => cache.set(String(p.id), p));
    shown = key;
    box.replaceChildren(...data.map(m => {
      const time = el("small", { textContent: new Date(m.created_at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) });
      const side = m.sender_id === user.id ? " mine" : "";
      if (!m.post_id) return el("div", { className: "bubble" + side }, el("span", { textContent: m.body }), time);
      const p = cache.get(String(m.post_id));
      if (!p) return el("div", { className: "bubble" + side }, el("span", { textContent: "Пин удалён" }), time);
      return el("a", { className: "pinmsg" + side, href: `pin.html?id=${p.id}` }, thumb(p), el("b", { textContent: p.title || "Пин" }), time);
    }));
    if (!data.length) box.replaceChildren(el("div", { className: "hello" },
      el("div", { className: "faces" }, face(friend), face(me)), el("b", { textContent: nameOf(friend) }),
      el("p", { textContent: "Это может стать началом чего-то хорошего" })));
    box.scrollTop = box.scrollHeight;
    if (data.some(m => !m.is_read && m.recipient_id === user.id))
      await db.from("pv_messages").update({ is_read: true }).eq("sender_id", other).eq("recipient_id", user.id);
  };

  const send = async extra => {
    const { error } = await db.from("pv_messages").insert({ sender_id: user.id, recipient_id: other, ...extra });
    if (error) {
      notify(/policy/i.test(error.message) ? "Не отправлено: подпишитесь на пользователя. Также отправка невозможна при блокировке." : error.message);
      return false;
    }
    await load();
    return true;
  };
  form.onsubmit = async e => {
    e.preventDefault();
    const body = input.value.trim();
    if (!body) return;
    input.value = "";
    if (!await send({ body })) input.value = body;
  };

  // выбор пина для отправки
  const grid = el("div", { className: "pickgrid" }), search = el("input", { type: "search", placeholder: "Найти пин..." });
  const picker = el("dialog", { className: "people picker" }, el("h2", { textContent: "Отправить пин" }), search, grid,
    el("button", { type: "button", textContent: "Закрыть", onclick: () => picker.close() }));
  document.body.append(picker);
  search.oninput = () => [...grid.children].forEach(b => b.hidden = !b.title.toLowerCase().includes(search.value.toLowerCase()));
  $("addpin").onclick = async () => {
    picker.showModal();
    grid.textContent = "Загрузка...";
    const { data, error } = await db.from("posts").select("*").order("created_at", { ascending: false }).limit(60);
    if (error) return grid.textContent = error.message;
    grid.replaceChildren(...data.map(p => el("button", { type: "button", title: p.title || "", onclick: async () => {
      picker.close();
      await send({ body: "📌 Пин", post_id: p.id });
    } }, thumb(p))));
  };

  await load();
  presence().catch(() => {});
  setInterval(() => { if (!document.hidden) load().catch(() => {}); }, 3000);
  setInterval(() => { if (!document.hidden) presence().catch(() => {}); }, 15000);
}
