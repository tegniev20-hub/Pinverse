// Реакции и уведомления
export function reactions(db, p, user, notify) {
  const bar = document.createElement("div");
  bar.className = "reacts";
  document.getElementById("pin").append(bar);
  const kinds = { love: "😍", fire: "🔥", interesting: "🤔", wow: "😮" };
  const draw = async () => {
    const { data, error } = await db.from("pv_reactions").select("user_id,kind").eq("post_id", String(p.id));
    if (error) return notify(error.message);
    const mine = data.find(r => r.user_id === user?.id)?.kind;
    bar.replaceChildren(...Object.entries(kinds).map(([kind, label]) => Object.assign(document.createElement("button"), {
      type: "button", className: mine === kind ? "" : "second",
      textContent: `${label} ${data.filter(r => r.kind === kind).length || ""}`.trim(), title: kind,
      onclick: async () => {
        if (!user) return location.href = "login.html";
        const res = mine === kind
          ? await db.from("pv_reactions").delete().eq("user_id", user.id).eq("post_id", String(p.id))
          : await db.from("pv_reactions").upsert({ user_id: user.id, post_id: String(p.id), kind });
        res.error ? notify(res.error.message) : await draw();
      }
    })));
  };
  return draw();
}

export async function bell(db, user) {
  db.from("pv_messages").select("id").eq("recipient_id", user.id).eq("is_read", false).limit(100).then(({ data }) => {
    if (data?.length) document.querySelectorAll('nav a[href="chat.html"]').forEach(a => a.dataset.count = data.length);
  });
  const links = document.querySelectorAll('a[href="notifications.html"]');
  const { data } = await db.from("pv_notifications").select("id").eq("user_id", user.id).eq("is_read", false).limit(100);
  if (data?.length) links.forEach(a => a.dataset.count = data.length);
}

export async function inbox(db, user, notify) {
  const box = document.getElementById("notes");
  const read = id => {
    let q = db.from("pv_notifications").update({ is_read: true }).eq("user_id", user.id);
    return id ? q.eq("id", id) : q;
  };
  const { data, error } = await db.from("pv_notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50);
  if (error) return notify("Ошибка: " + error.message);
  const ids = [...new Set(data.map(n => n.actor_id))];
  const people = ids.length ? (await db.from("profiles").select("id,username,pv_handle,avatar_url").in("id", ids)).data || [] : [];
  const text = { follow: "подписался на вас", like: "поставил лайк", reaction: "отреагировал на ваш пин", comment: "прокомментировал ваш пин" };
  box.replaceChildren(...data.map(n => {
    const who = people.find(x => x.id === n.actor_id);
    const a = Object.assign(document.createElement("a"), { className: "note" + (n.is_read ? "" : " new"), href: n.post_id ? `pin.html?id=${n.post_id}` : `profile.html?id=${n.actor_id}` });
    const img = Object.assign(document.createElement("img"), { src: who?.avatar_url || "logo.svg?v=2", alt: "" });
    const info = document.createElement("span");
    const min = Math.floor((Date.now() - new Date(n.created_at)) / 60000);
    const ago = min < 1 ? "сейчас" : min < 60 ? `${min} мин` : min < 1440 ? `${Math.floor(min / 60)} ч` : `${Math.floor(min / 1440)} дн`;
    info.append(Object.assign(document.createElement("b"), { textContent: who?.pv_handle ? "@" + who.pv_handle : who?.username || "Кто-то" }),
      Object.assign(document.createElement("small"), { textContent: ago }),
      Object.assign(document.createElement("span"), { textContent: text[n.kind] }));
    a.append(img, info);
    a.onclick = async e => { e.preventDefault(); await read(n.id); location.href = a.href; };
    return a;
  }));
  if (!data.length) box.textContent = "Уведомлений пока нет.";
  document.getElementById("readall").onclick = async () => { const r = await read(); r.error ? notify(r.error.message) : location.reload(); };
}
