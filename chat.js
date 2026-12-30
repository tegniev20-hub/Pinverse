// Личные сообщения
export async function chat(db, user, notify) {
  const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
  const box = document.getElementById("chatbox"), form = document.getElementById("send");
  const input = document.getElementById("msg"), head = document.getElementById("chathead");
  const check = ({ data, error }) => { if (error) throw error; return data; };
  const other = new URLSearchParams(location.search).get("u");
  const people = async ids => ids.length ? check(await db.from("profiles").select("id,username,pv_handle,avatar_url").in("id", ids)) : [];
  const row = (p, sub, href) => {
    const a = el("a", { className: "owner note", href }), text = el("span");
    text.append(el("b", { textContent: p?.pv_handle ? "@" + p.pv_handle : p?.username || "Пользователь" }), el("small", { textContent: sub }));
    a.append(el("img", { src: p?.avatar_url || "logo.svg", alt: "" }), text);
    return a;
  };
  if (!other) {
    form.hidden = true;
    const all = check(await db.from("pv_messages").select("*").or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`).order("created_at", { ascending: false }).limit(500));
    const last = new Map();
    for (const m of all) {
      const id = m.sender_id === user.id ? m.recipient_id : m.sender_id;
      if (!last.has(id)) last.set(id, m);
    }
    const list = await people([...last.keys()]);
    box.replaceChildren(...[...last].map(([id, m]) => {
      const a = row(list.find(p => p.id === id), m.body.slice(0, 60), `chat.html?u=${id}`);
      if (!m.is_read && m.recipient_id === user.id) a.classList.add("new");
      return a;
    }));
    if (!last.size) box.textContent = "Сообщений пока нет. Найдите друга по @нику, подпишитесь и нажмите «Написать».";
    return;
  }
  if (!/^[0-9a-f-]{36}$/i.test(other) && other !== "a") return notify("Пользователь не найден.");
  const [friend] = await people([other]);
  head.replaceChildren(row(friend, friend?.username || "", `profile.html?id=${other}`));
  let shown = "";
  const load = async () => {
    const data = check(await db.from("pv_messages").select("*")
      .or(`and(sender_id.eq.${user.id},recipient_id.eq.${other}),and(sender_id.eq.${other},recipient_id.eq.${user.id})`)
      .order("created_at", { ascending: false }).limit(200)).reverse();
    const key = data.map(m => m.id).join();
    if (key === shown) return;
    shown = key;
    box.replaceChildren(...data.map(m => {
      const bubble = el("div", { className: "bubble" + (m.sender_id === user.id ? " mine" : "") });
      bubble.append(el("span", { textContent: m.body }), el("small", { textContent: new Date(m.created_at).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" }) }));
      return bubble;
    }));
    box.scrollTop = box.scrollHeight;
    if (data.some(m => !m.is_read && m.recipient_id === user.id))
      await db.from("pv_messages").update({ is_read: true }).eq("sender_id", other).eq("recipient_id", user.id);
  };
  form.onsubmit = async e => {
    e.preventDefault();
    const body = input.value.trim();
    if (!body) return;
    input.value = "";
    const { error } = await db.from("pv_messages").insert({ sender_id: user.id, recipient_id: other, body });
    if (error) { input.value = body; return notify(/policy/i.test(error.message) ? "Чтобы написать, сначала подпишитесь." : error.message); }
    await load();
  };
  await load();
  setInterval(() => { if (!document.hidden) load().catch(() => {}); }, 3000);
}
