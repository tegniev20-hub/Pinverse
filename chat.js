// Личные сообщения
export async function chat(db, user, notify) {
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
  const check = ({ data, error }) => { if (error) throw error; return data; };
  const $ = id => document.getElementById(id);
  const box = $("chatbox"), form = $("send"), input = $("msg"), head = $("chathead");
  const other = new URLSearchParams(location.search).get("u");
  const people = async ids => ids.length ? check(await db.from("profiles").select("id,username,pv_handle,avatar_url").in("id", ids)) : [];
  const nameOf = p => p?.username || p?.pv_handle || "Пользователь";
  const face = (p, cls = "face") => el("img", { className: cls, src: p?.avatar_url || "logo.svg?v=2", alt: "" });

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
    const when = d => {
      const date = new Date(d), days = (Date.now() - date) / 864e5;
      return date.toDateString() === new Date().toDateString() ? date.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" })
        : days < 7 ? date.toLocaleDateString("ru-RU", { weekday: "short" }) : date.toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" });
    };
    box.className = "dialogs";
    box.replaceChildren(...[...last].map(([id, m]) => {
      const p = list.find(x => x.id === id), mine = m.sender_id === user.id;
      const unread = !mine && !m.is_read;
      const top = el("span", { className: "d-top" }, el("b", { textContent: nameOf(p) }),
        el("small", {}, ...(mine ? [el("i", { textContent: m.is_read ? "✓✓" : "✓" })] : []), when(m.created_at)));
      const bottom = el("span", { className: "d-bottom" }, el("span", { textContent: m.body.slice(0, 120) }), ...(unread ? [el("em")] : []));
      return el("a", { className: "dialog" + (unread ? " new" : ""), href: `chat.html?u=${id}` }, face(p, ""), el("span", { className: "d-text" }, top, bottom));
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
  let shown = "", replyTo = null, popup = null;
  const short = m => m.post_id ? "Пин" : m.body.slice(0, 70);
  const bar = el("div", { className: "replybar", hidden: true }), barText = el("span");
  const reply = m => {
    replyTo = m;
    bar.hidden = !m;
    if (m) { barText.textContent = "↩ " + short(m); input.focus(); }
  };
  bar.append(barText, el("button", { type: "button", textContent: "✕", title: "Отменить ответ", onclick: () => reply(null) }));
  form.before(bar);
  const closePopup = () => { popup?.remove(); popup = null; };
  document.addEventListener("click", e => { if (!e.target.closest(".pop2, .mtools")) closePopup(); });
  const open = (anchor, node) => {
    closePopup();
    popup = node;
    anchor.closest(".msg").append(node);
    if (anchor.getBoundingClientRect().top - box.getBoundingClientRect().top < 110) node.classList.add("below");
  };
  const icons = {
    reply: '<path d="M9 7 4 12l5 5M4 12h10a6 6 0 0 1 6 6"/>',
    react: '<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14c1 1.5 2.2 2 3.500 2s2.500-.5 3.500-2M9 9.5h.01M15 9.5h.01"/>',
    more: '<path d="M6 12h.01M12 12h.01M18 12h.01"/>'
  };
  const tool = (name, title, fn) => {
    const b = el("button", { type: "button", title, onclick: () => fn(b) });
    b.innerHTML = `<svg viewBox="0 0 24 24">${icons[name]}</svg>`;
    return b;
  };
  const react = async (m, emoji, mine) => {
    const res = mine === emoji
      ? await db.from("pv_msg_reactions").delete().eq("message_id", m.id).eq("user_id", user.id)
      : await db.from("pv_msg_reactions").upsert({ message_id: m.id, user_id: user.id, emoji });
    if (res.error) return notify(res.error.message);
    closePopup();
    await load();
  };
  const load = async () => {
    const data = check(await db.from("pv_messages").select("*")
      .or(`and(sender_id.eq.${user.id},recipient_id.eq.${other}),and(sender_id.eq.${other},recipient_id.eq.${user.id})`)
      .order("created_at", { ascending: false }).limit(200)).reverse();
    const reacts = data.length ? check(await db.from("pv_msg_reactions").select("*").in("message_id", data.map(m => m.id))) : [];
    const key = "k" + data.map(m => m.id).join() + reacts.map(r => r.message_id + r.user_id + r.emoji).sort().join();
    if (key === shown) return;
    const ids = [...new Set(data.map(m => m.post_id).filter(i => i && !cache.has(String(i))))];
    if (ids.length) check(await db.from("posts").select("*").in("id", ids)).forEach(p => cache.set(String(p.id), p));
    const stick = !shown || box.scrollHeight - box.scrollTop - box.clientHeight < 80 || data.at(-1)?.sender_id === user.id;
    shown = key;
    closePopup();
    box.replaceChildren(...data.map(m => {
      const time = el("small", { textContent: new Date(m.created_at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) });
      const own = m.sender_id === user.id;
      const p = m.post_id && cache.get(String(m.post_id));
      const content = p
        ? el("a", { className: "pinmsg", href: `pin.html?id=${p.id}` }, thumb(p), el("b", { textContent: p.title || "Пин" }), time)
        : el("div", { className: "bubble" }, el("span", { textContent: m.post_id ? "Пин удалён" : m.body }), time);
      const quoted = m.reply_to && data.find(x => x.id === m.reply_to);
      const mine = reacts.find(r => r.message_id === m.id && r.user_id === user.id)?.emoji;
      const tools = el("div", { className: "mtools" },
        tool("reply", "Ответить", () => reply(m)),
        tool("react", "Реакция", b => open(b, el("div", { className: "pop2 emojis" }, ...["❤️", "😂", "😍", "😮", "👍", "👎"].map(e =>
          el("button", { type: "button", textContent: e, className: e === mine ? "on" : "", onclick: () => react(m, e, mine) }))))),
        tool("more", "Ещё", b => {
          const menu2 = el("div", { className: "pop2 actions2" }, el("button", { type: "button", textContent: "Копировать", onclick: async () => {
            try { await navigator.clipboard.writeText(p ? new URL(`pin.html?id=${p.id}`, location.href).href : m.body); }
            catch { notify("Не удалось скопировать."); }
            closePopup();
          } }));
          if (own) menu2.append(el("button", { type: "button", className: "danger", textContent: "Удалить", onclick: async () => {
            const { error } = await db.from("pv_messages").delete().eq("id", m.id);
            if (error) return notify(error.message);
            if (replyTo?.id === m.id) reply(null);
            await load();
          } }));
          open(b, menu2);
        }));
      const row = el("div", { className: "msg" + (own ? " mine" : "") });
      if (quoted) row.append(el("div", { className: "quote", textContent: "↩ " + short(quoted) }));
      row.append(el("div", { className: "line" }, content, tools));
      const found = reacts.filter(r => r.message_id === m.id);
      if (found.length) row.append(el("div", { className: "chip", textContent: found.map(r => r.emoji).join(" ") }));
      content.addEventListener("click", () => row.classList.toggle("open"));
      return row;
    }));
    if (!data.length) box.replaceChildren(el("div", { className: "hello" },
      el("div", { className: "faces" }, face(friend), face(me)), el("b", { textContent: nameOf(friend) }),
      el("p", { textContent: "Это может стать началом чего-то хорошего" })));
    if (stick) box.scrollTop = box.scrollHeight;
    if (data.some(m => !m.is_read && m.recipient_id === user.id))
      await db.from("pv_messages").update({ is_read: true }).eq("sender_id", other).eq("recipient_id", user.id);
  };

  const send = async extra => {
    const { error } = await db.from("pv_messages").insert({ sender_id: user.id, recipient_id: other, ...(replyTo ? { reply_to: replyTo.id } : {}), ...extra });
    if (error) {
      notify(/policy/i.test(error.message) ? "Не отправлено: подпишитесь на пользователя. Также отправка невозможна при блокировке." : error.message);
      return false;
    }
    reply(null);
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
      await send({ body: "Пин", post_id: p.id });
    } }, thumb(p))));
  };

  await load();
  presence().catch(() => {});
  setInterval(() => { if (!document.hidden) load().catch(() => {}); }, 3000);
  setInterval(() => { if (!document.hidden) presence().catch(() => {}); }, 15000);
}
