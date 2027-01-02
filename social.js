import { invite } from "./extras.js?v=37";
// Списки подписчиков, лайки и сохранение
const check = ({ data, error }) => { if (error) throw error; return data; };
const make = (tag, props = {}) => Object.assign(document.createElement(tag), props);

export async function profileStats(db, user, id, posts, show, notify) {
  const bar = make("div", { className: "stats" }), box = make("dialog", { className: "people" });
  document.getElementById("bio").after(bar);
  document.body.append(box);
  const follows = async (column, other) => check(await db.from("pv_follows").select(other).eq(column, id)).map(r => r[other]);
  const people = async (title, ids) => {
    const rows = ids.length ? check(await db.from("profiles").select("id,username,pv_handle,avatar_url").in("id", ids)) : [];
    const mine = user ? check(await db.from("pv_follows").select("following").eq("follower", user.id)).map(r => r.following) : [];
    const fans = user ? check(await db.from("pv_follows").select("follower").eq("following", user.id)).map(r => r.follower) : [];
    box.replaceChildren(make("h2", { textContent: title }), ...rows.map(p => {
      const a = make("a", { className: "owner", href: `profile.html?id=${p.id}` });
      const mutual = mine.includes(p.id) && fans.includes(p.id);
      const text = make("span");
      text.append(make("b", { textContent: p.pv_handle ? "@" + p.pv_handle : p.username }), make("small", { textContent: mutual ? "Взаимная подписка" : "" + (p.username || "") }));
      a.append(make("img", { width: 36, height: 36, src: p.avatar_url || "logo.svg?v=2", alt: "" }), text);
      return a;
    }), ...(rows.length ? [] : [make("p", { textContent: "Пока никого." })]),
      make("button", { textContent: "Закрыть", onclick: () => box.close() }));
    box.showModal();
  };
  const draw = async () => {
    const [fans, subs] = [await follows("following", "follower"), await follows("follower", "following")];
    const own = check(await posts().eq("user_id", id));
    const got = own.length ? check(await db.from("pv_likes").select("post_id").in("post_id", own.map(p => String(p.id)))).length : 0;
    const liked = check(await db.from("pv_likes").select("post_id").eq("user_id", id)).map(r => r.post_id);
    const stat = (text, n, fn) => { const b = make("button", { type: "button", className: "second", onclick: async () => { try { await fn(); } catch (e) { notify(e.message); } } }); b.append(make("b", { textContent: n }), make("span", { textContent: text })); return b; };
    const items = [
      stat("подписчиков", fans.length, () => people("Подписчики", fans)),
      stat("подписок", subs.length, () => people("Подписки", subs)),
      stat("нравится", liked.length, async () => show(liked.length ? check(await posts().in("id", liked)) : [])),];
    if (user?.id !== id) {
      const on = fans.includes(user?.id);
      const follow = make("button", { textContent: on ? "Отписаться" : "Подписаться" });
      follow.onclick = async () => {
        if (!user) return location.href = "login.html";
        follow.disabled = true;
        try {
          check(on ? await db.from("pv_follows").delete().eq("follower", user.id).eq("following", id)
                   : await db.from("pv_follows").insert({ follower: user.id, following: id }));
          await draw();
        } catch (e) { notify(e.message); follow.disabled = false; }
      };
      const actions = make("div", { className: "followrow" });
      actions.append(follow);
      if (on) actions.append(make("a", { className: "msgbtn", href: `chat.html?u=${id}`, textContent: "Написать" }));
      items.push(actions);
      if (on && subs.includes(user.id)) items.push(make("small", { textContent: "Взаимная подписка" }));
    }
    if (user?.id === id) {
      const unread = check(await db.from("pv_messages").select("id").eq("recipient_id", id).eq("is_read", false)).length;
      const actions = make("div", { className: "followrow" });
      actions.append(make("a", { className: "msgbtn", href: "chat.html", textContent: unread ? `Сообщения (${unread})` : "Сообщения" }),
        make("button", { type: "button", className: "msgbtn", textContent: "Пригласить друга", onclick: () => invite(notify) }));
      items.push(actions);
    }
    bar.replaceChildren(...items);
  };
  await draw();
}

export async function saveToggle(db, p, user, button, board, notify) {
  if (!user) return;
  const key = { user_id: user.id, post_id: String(p.id) };
  const row = () => db.from("pv_saves").select("board").eq("user_id", key.user_id).eq("post_id", key.post_id).maybeSingle();
  let saved = check(await row());
  const draw = () => button.textContent = saved ? "Сохранено" : "Сохранить";
  board.value = saved?.board || "";
  button.onclick = async () => {
    button.disabled = true;
    try {
      check(saved ? await db.from("pv_saves").delete().eq("user_id", key.user_id).eq("post_id", key.post_id)
                  : await db.from("pv_saves").upsert({ ...key, board: board.value.trim() }));
      saved = saved ? null : { board: board.value.trim() };
      draw();
    } catch (e) { notify(e.message); }
    button.disabled = false;
  };
  board.onchange = async () => {
    if (!saved) return;
    const { error } = await db.from("pv_saves").upsert({ ...key, board: board.value.trim() });
    notify(error ? error.message : "Доска изменена.");
  };
  draw();
}
