import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

import { pinTools } from "./tools.js?v=37";
import { collageStudio } from "./collage.js?v=37";
import { profileStats, saveToggle } from "./social.js?v=37";
import { reactions, bell, inbox } from "./notifications.js?v=37";
import { musicPicker, clip } from "./music.js?v=37";
import { autoSound, viewer } from "./player.js?v=37";
import { chat } from "./chat.js?v=37";
import { pinLayout } from "./pinlayout.js?v=37";
import { presence } from "./presence.js?v=37";
import { icon } from "./icons.js?v=37";
import { compress, weekTheme, askInterests, invite } from "./extras.js?v=37";
const db = createClient("https://ztwiwbwtrkxliyngsuay.supabase.co", "sb_publishable_YtcXIAqqA35k8AWmrndf2Q_r87BnFw0");
const $ = id => document.getElementById(id);
const page = document.body.dataset.page;
// волна при нажатии на кнопку
document.addEventListener("pointerdown", e => {
  const target = e.target.closest("button, nav a, .top a, a.row");
  if (!target || pref("motion") === "off") return;
  const box = target.getBoundingClientRect(), wave = make("span", { className: "wave" });
  wave.style.left = e.clientX - box.left + "px";
  wave.style.top = e.clientY - box.top + "px";
  target.classList.add("waves");
  target.append(wave);
  setTimeout(() => wave.remove(), 550);
});
// на компьютере сообщения выезжают панелью
if (window.self !== window.top) {
  document.documentElement.classList.add("inpanel");
  document.addEventListener("click", e => {
    const link = e.target.closest("a");
    if (link && !link.getAttribute("href")?.startsWith("chat.html")) link.target = "_top";
  }, true);
} else document.addEventListener("click", e => {
  const link = e.target.closest('nav a[href="chat.html"]');
  if (!link || window.innerWidth <= 800 || page === "chat" || page === "login") return;
  e.preventDefault();
  let panel = $("panel");
  if (panel) { panel.remove(); return document.body.classList.remove("withpanel"); }
  panel = make("aside", { id: "panel" });
  const close = make("button", { type: "button", textContent: "✕", title: "Закрыть", onclick: () => link.click() });
  panel.append(close, make("iframe", { src: "chat.html", title: "Сообщения" }));
  document.body.append(panel);
  document.body.classList.add("withpanel");
});
const CATS = ["Дизайн", "Автомобили", "Архитектура", "Мода", "Природа", "Технологии", "Цитаты", "Животные", "Города", "Горы", "Юмор", "Еда", "Спорт", "Путешествия", "Музыка", "Искусство"];
const pref = (key, value) => { try { if (value !== undefined) localStorage.setItem(key, value); return localStorage.getItem(key) || ""; } catch { return value || ""; } };
const look = () => { document.documentElement.dataset.theme = pref("theme") || "light";
  for (const key of ["captions", "motion"]) document.documentElement.dataset[key] = pref(key); };
look();
const notify = text => $("message").textContent = text;
const check = ({ data, error }) => { if (error) throw error; return data; };
const make = (tag, props = {}) => Object.assign(document.createElement(tag), props);

const media = (p, full) => p.media_type === "video"
  ? make("video", { src: p.image_url.startsWith("blob:") ? p.image_url : p.image_url + "#t=0.1", controls: !!full, muted: !full, playsInline: true, preload: !full && pref("saver") === "on" ? "none" : "metadata" })
  : make("img", { src: p.image_url, alt: p.title || "", loading: "lazy", decoding: "async" });
async function upload(user, file) {
  file = await compress(file);
  const path = `${user.id}/${crypto.randomUUID()}.${file.name.split(".").pop()}`;
  check(await db.storage.from("posts").upload(path, file));
  return db.storage.from("posts").getPublicUrl(path).data.publicUrl;
}

function show(posts) {
  $("feed").replaceChildren(...posts.map(p => {
    const a = make("a", { className: "card", href: `pin.html?id=${p.id}` });
    const thumb = make("div", { className: "thumb" });
    const save = make("button", { type: "button", className: "quicksave", textContent: "Сохранить" });
    save.onclick = async e => {
      e.preventDefault();
      const id = (await db.auth.getSession()).data.session?.user.id;
      if (!id) return location.href = "login.html";
      const { error } = await db.from("pv_saves").upsert({ user_id: id, post_id: String(p.id) }, { onConflict: "user_id,post_id", ignoreDuplicates: true });
      error ? notify(error.message) : save.textContent = "Сохранено ✓";
    };
    const share = make("button", { type: "button", className: "quickshare", title: "Поделиться", onclick: async e => {
      e.preventDefault();
      const url = new URL(a.getAttribute("href"), location.href).href;
      try {
        if (navigator.share) await navigator.share({ url });
        else { await navigator.clipboard.writeText(url); share.textContent = "✓"; }
      } catch (err) { if (err.name !== "AbortError") notify(url); }
    } });
    const preview = media(p);
    if (p.media_type === "video") {
      preview.loop = true;
      a.onmouseenter = () => { preview.muted = true; preview.play().catch(() => {}); };
      a.onmouseleave = () => preview.pause();
    }
    share.innerHTML = icon("share");
    thumb.append(preview, save, share);
    a.append(thumb, make("p", { textContent: (p.media_type === "video" ? "▶ " : "") + (p.title || "Без названия") }));
    return a;
  }));
  if (!posts.length) $("feed").textContent = "Пока пусто.";
}
const posts = () => db.from("posts").select("*").order("created_at", { ascending: false });

async function home(user) {
  const all = check(await posts().limit(100));
  for (let i = all.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [all[i], all[k]] = [all[k], all[i]];
  }
  let cat = "Все";
  const prefer = list => {
    const liked = pref("interests").split(",");
    const score = new Map(list.map(p => [p, Math.random() + (liked.includes(p.category) ? .6 : 0)]));
    list.sort((a, b) => score.get(b) - score.get(a));
  };
  prefer(all);
  const follows = user ? check(await db.from("pv_follows").select("following").eq("follower", user.id)).map(f => f.following) : [];
  const draw = () => {
    const q = $("search").value.toLowerCase();
    show(all.filter(p => (cat === "Все" || p.category === cat || (cat === "Подписки" && follows.includes(p.user_id))) && (p.title || "").toLowerCase().includes(q)));
    [...$("cats").children].forEach(b => b.className = b.textContent === cat ? "" : "off");
  };
  $("cats").append(...["Все", ...(user ? ["Подписки"] : []), ...CATS].map(c => make("button", { textContent: c, onclick: () => { cat = c; draw(); } })));
  const found = make("div", { id: "found" });
  $("cats").before(found);
  $("search").placeholder = "Поиск идей и людей (@ник)";
  let timer, last = 0;
  $("search").before(weekTheme($("search")));
  if (!pref("interests")) $("cats").before(askInterests(CATS, picked => {
    pref("interests", picked.join(",") || "-");
    prefer(all); draw();
  }));
  // следующие пины подгружаются сами при прокрутке
  if (all.length === 100) {
    const end = make("div", { className: "end" });
    let busy = false;
    const watch = new IntersectionObserver(async ([entry]) => {
      if (!entry.isIntersecting || busy) return;
      busy = true;
      try {
        const next = check(await posts().range(all.length, all.length + 99));
        all.push(...next); draw();
        if (next.length < 100) watch.disconnect();
      } catch (err) { notify(err.message); watch.disconnect(); }
      busy = false;
    }, { rootMargin: "600px" });
    $("feed").after(end);
    watch.observe(end);
  }
  $("search").oninput = () => {
    draw();
    clearTimeout(timer);
    const run = ++last;
    timer = setTimeout(async () => {
      const raw = $("search").value.trim(), term = raw.startsWith("#") ? "" : raw.replace(/[^\p{L}\p{N}_.]/gu, "");
      $("feed").hidden = raw.startsWith("@");
      if (term.length < 2) return found.replaceChildren();
      const { data, error } = await db.from("profiles").select("id,username,pv_handle,avatar_url")
        .or(`pv_handle.ilike."%${term}%",username.ilike."%${term}%"`).limit(10);
      if (run !== last) return;
      if (error) return notify(error.message);
      found.replaceChildren(...data.map(p => {
        const a = make("a", { className: "owner note", href: `profile.html?id=${p.id}` }), text = make("span");
        text.append(make("b", { textContent: p.pv_handle ? "@" + p.pv_handle : p.username }), make("small", { textContent: p.username || "" }));
        a.append(make("img", { src: p.avatar_url || "logo.svg?v=2", alt: "" }), text);
        return a;
      }));
      if (!data.length && raw.startsWith("@")) found.textContent = "Никого не нашли.";
    }, 300);
  };
  const focus = () => { if (location.hash === "#search") $("search").focus(); };
  window.addEventListener("hashchange", focus);
  focus();
  draw();
}

async function create(user) {
  $("category").append(...CATS.map(c => make("option", { textContent: c })));
  $("file").onchange = () => {
    const f = $("file").files[0];
    if (f) $("preview").replaceChildren(media({ image_url: URL.createObjectURL(f), media_type: f.type.startsWith("video/") ? "video" : "image" }, true));
  };
  const music = musicPicker(db, notify);
  $("title").value = (new URLSearchParams(location.search).get("tag") || "").slice(0, 30);
  $("create").onsubmit = async e => {
    e.preventDefault();
    const button = e.submitter;
    button.disabled = true;
    try {
      const f = $("file").files[0];
      if (!/^(image|video)\//.test(f.type)) throw new Error("Выберите фото или видео.");
      if (f.size > 50 * 1024 * 1024) throw new Error("Файл больше 50 МБ.");
      const song = f.type.startsWith("video/") ? null : music();
      notify("Загрузка...");
      const url = await upload(user, f);
      check(await db.from("posts").insert({ user_id: user.id, image_url: url, title: $("title").value.trim(), category: $("category").value, media_type: f.type.startsWith("video/") ? "video" : "image", ...(song ? { audio_url: song.url } : {}) }));
      location.href = "index.html";
    } catch (err) { notify(err.message); button.disabled = false; }
  };
}

async function pin(user) {
  const id = new URLSearchParams(location.search).get("id");
  const p = check(await db.from("posts").select("*").eq("id", id).single());
  const save = make("button", { textContent: "Сохранить" });
  const board = make("input", { placeholder: "Доска (например, Идеи для дома)", maxLength: 40 });
  save.onclick = async () => {
    if (!user) return location.href = "login.html";
    const { error } = await db.from("pv_saves").upsert({ user_id: user.id, post_id: String(p.id), board: board.value.trim() });
    error ? notify(error.message) : save.textContent = "Сохранено ✓";
  };
  const author = check(await db.from("profiles").select("username,pv_handle,avatar_url").eq("id", p.user_id).maybeSingle());
  $("media").append(media(p, true));
  if (p.audio_url) $("media").append(clip(make("audio", { src: p.audio_url, controls: true, preload: "metadata" })));
  autoSound($("media"), pref("autosound") !== "off" && pref("saver") !== "on");
  if (p.media_type !== "video") viewer($("media"), p);
  const owner = make("a", { className: "owner", href: `profile.html?id=${p.user_id}` });
  const nick = make("span");
  nick.append(make("b", { textContent: author?.pv_handle ? "@" + author.pv_handle : author?.username || "пользователь" }), make("small", { textContent: author?.pv_handle ? author.username : "" }));
  owner.append(make("img", { src: author?.avatar_url || "logo.svg?v=2", alt: "" }), nick);
  $("pin").append(owner, make("h1", { textContent: p.title || "Без названия" }),
    board, save);
  const comments = async () => {
    const list = check(await db.from("pv_comments").select("*").eq("post_id", String(p.id)).order("created_at"));
    const ids = [...new Set(list.map(c => c.user_id))];
    const names = ids.length ? check(await db.from("profiles").select("id,username,avatar_url").in("id", ids)) : [];
    $("ccount").textContent = list.length;
    $("comments").replaceChildren(...list.map(c => {
      const row = make("p");
      row.append(make("a", { className: "author", href: `profile.html?id=${c.user_id}`, textContent: (names.find(n => n.id === c.user_id)?.username || "пользователь") + ": " }), c.body);
      row.prepend(make("img", { className: "mini", alt: "", src: names.find(n => n.id === c.user_id)?.avatar_url || "logo.svg?v=2" }));
      if (c.user_id === user?.id) row.append(make("button", { type: "button", className: "second del", textContent: "Удалить", onclick: async () => {
        const { error } = await db.from("pv_comments").delete().eq("id", c.id);
        error ? notify(error.message) : await comments();
      } }));
      return row;
    }));
  };
  $("comment").onsubmit = async e => {
    e.preventDefault();
    if (!user) return location.href = "login.html";
    try {
      const me = check(await db.from("profiles").select("username").eq("id", user.id).maybeSingle());
      check(await db.from("pv_comments").insert({ post_id: String(p.id), user_id: user.id, username: me?.username || "пользователь", body: $("text").value.trim() }));
      $("text").value = "";
      await comments();
    } catch (err) { notify(err.message); }
  };
  await comments();
  const likes = async () => check(await db.from("pv_likes").select("user_id").eq("post_id", String(p.id)));
  const like = make("button");
  let list = await likes();
  const mine = () => list.some(l => l.user_id === user?.id);
  const label = () => {
    like.innerHTML = `${icon("heart")}<span>${list.length || ""}</span>`;
    like.classList.toggle("liked", mine());
    like.setAttribute("aria-label", "Нравится");
  };
  label();
  like.onclick = async () => {
    if (!user) return location.href = "login.html";
    like.disabled = true;
    try {
      check(mine()
        ? await db.from("pv_likes").delete().eq("post_id", String(p.id)).eq("user_id", user.id)
        : await db.from("pv_likes").insert({ user_id: user.id, post_id: String(p.id) }));
      list = await likes(); label();
    } catch (err) { notify(err.message); }
    like.disabled = false;
  };
  const report = make("button", { textContent: "Пожаловаться", onclick: async () => {
    if (!user) return location.href = "login.html";
    const { error } = await db.from("pv_reports").insert({ post_id: String(p.id), user_id: user.id });
    notify(!error ? "Жалоба отправлена." : error.code === "23505" ? "Вы уже жаловались на этот пин." : error.message);
  } });
  $("pin").append(like, report);
  const row = make("div", { className: "actions" });
  row.append(like);
  owner.after($("pin").querySelector("h1"), board, save, row);
  report.className = "report";
  if (p.media_type !== "video" && (user?.id === p.user_id || p.allow_download))
    $("pin").append(make("a", { className: "msgbtn", href: `collage.html?img=${encodeURIComponent(p.image_url)}`, textContent: "Сделать коллаж" }));
  pinTools(db, p, user, notify);
  if (user?.id !== p.user_id) $("pin").append(report); else report.remove();
  await saveToggle(db, p, user, save, board, notify);
  if (user?.id === p.user_id) $("pin").append(make("button", { textContent: "Удалить", onclick: async () => {
    const { error } = await db.from("posts").delete().eq("id", p.id);
    if (error) return notify(error.message);
    const path = p.image_url.split("/public/posts/")[1];
    if (path) await db.storage.from("posts").remove([decodeURIComponent(path)]);
    location.href = "profile.html";
  } }));
  pinLayout();
  const more = check(await posts().neq("id", p.id).limit(60));
  show(more.sort((x, y) => (y.category === p.category) - (x.category === p.category)));
}

async function profile(user) {
  const id = new URLSearchParams(location.search).get("id") || user.id;
  const own = id === user?.id;
  const me = check(await db.from("profiles").select("*").eq("id", id).maybeSingle());
  $("name").textContent = me?.username || "Пользователь";
  if (me?.pv_handle) $("name").after(make("p", { textContent: "@" + me.pv_handle }));
  $("bio").textContent = me?.bio || "";
  $("avatar").src = me?.avatar_url || "logo.svg?v=2";
  $("gear").hidden = $("boardsbtn").hidden = !own;
  $("editbtn").hidden = !own;
  $("editbtn").onclick = () => $("edit").hidden = !$("edit").hidden;
  $("ptitle").textContent = own ? "Ваши сохранённые идеи" : "Профиль";
  $("shareme").onclick = async () => {
    const url = new URL(`profile.html?id=${id}`, location.href).href;
    try {
      if (navigator.share) await navigator.share({ title: "PINVERSE", url });
      else { await navigator.clipboard.writeText(url); notify("Ссылка на профиль скопирована."); }
    } catch (err) { if (err.name !== "AbortError") notify(url); }
  };
  if (own) {
    $("editbtn").hidden = $("shareme").hidden = true;
    if (location.hash === "#edit") $("edit").hidden = false;
  }
  $("saved").hidden = $("logout").hidden = !own;
  $("mine").textContent = own ? "Мои пины" : "Пины";
  if (own) {
    $("newname").value = me?.username || "";
    $("newbio").value = me?.bio || "";
    $("edit").onsubmit = async e => {
      e.preventDefault();
      try {
        const file = $("newavatar").files[0];
        const change = { id, username: $("newname").value.trim(), bio: $("newbio").value.trim() };
        if (file) change.avatar_url = await upload(user, file);
        check(await db.from("profiles").upsert(change));
        location.reload();
      } catch (err) { notify(err.message); }
    };
  }
  await profileStats(db, user, id, posts, show, notify);
  const tab = async saved => {
    $("feed").className = "feed";
    $("boardsbtn").className = "off";
    $("boards").replaceChildren();
    $("mine").className = saved ? "off" : "";
    $("saved").className = saved ? "" : "off";
    try {
      if (!saved) return show(check(await posts().eq("user_id", id)));
      const rows = check(await db.from("pv_saves").select("post_id,board").eq("user_id", user.id));
      const open = async name => {
        const ids = rows.filter(r => name === null || (r.board || "") === name).map(r => r.post_id);
        show(ids.length ? check(await posts().in("id", ids)) : []);
      };
      const names = [...new Set(rows.map(r => r.board).filter(Boolean))];
      $("boards").replaceChildren(...[null, ...names].map(n => make("button", { className: "off", textContent: n ?? "Все доски", onclick: () => open(n) })));
      await open(null);
    } catch (err) { notify(err.message); }
  };
  $("mine").onclick = () => tab(false);
  $("saved").onclick = () => tab(true);
  $("boardsbtn").onclick = async () => {
    try {
      const rows = check(await db.from("pv_saves").select("post_id,board").eq("user_id", user.id));
      const pins = rows.length ? check(await posts().in("id", rows.map(r => r.post_id))) : [];
      $("boards").replaceChildren();
      $("mine").className = $("saved").className = "off";
      $("boardsbtn").className = "";
      const names = [...new Set(rows.map(r => r.board || "Без доски"))];
      $("feed").className = "boardgrid";
      $("feed").replaceChildren(...names.map(name => {
        const ids = rows.filter(r => (r.board || "Без доски") === name).map(r => String(r.post_id));
        const list = pins.filter(p => ids.includes(String(p.id)));
        const cover = make("div", { className: "cover" });
        cover.append(...list.slice(0, 3).map(p => media(p)));
        const tile = make("button", { type: "button", className: "tile", onclick: () => { $("feed").className = "feed"; show(list); } });
        tile.append(cover, make("b", { textContent: name }), make("small", { textContent: `Пинов: ${list.length}` }));
        return tile;
      }));
      if (!names.length) $("feed").textContent = "Досок пока нет. Откройте пин, напишите название доски и нажмите «Сохранить».";
    } catch (err) { notify(err.message); }
  };
  $("logout").onclick = async () => { await db.auth.signOut(); location.href = "index.html"; };
  await tab(false);
}

async function ensureProfile(user) {
  const found = check(await db.from("profiles").select("id").eq("id", user.id).maybeSingle());
  if (!found) check(await db.from("profiles").insert({ id: user.id, username: user.user_metadata.username || user.email.split("@")[0] }));
}

function settings() {
  for (const key of ["theme", "autosound", "saver", "captions", "motion"]) {
    $(key).value = pref(key) || (key === "theme" ? "light" : "");
    $(key).onchange = () => { pref(key, $(key).value); look(); };
  }
  $("newpass").onclick = async () => {
    const { error } = await db.auth.updateUser({ password: $("pass").value });
    notify(error ? error.message : "Пароль изменён.");
    if (!error) $("pass").value = "";
  };
  $("share").onclick = async () => {
    const url = new URL(`profile.html?id=${user.id}`, location.href).href;
    try {
      if (navigator.share) await navigator.share({ title: "PINVERSE", url });
      else { await navigator.clipboard.writeText(url); notify("Ссылка на профиль скопирована."); }
    } catch (err) { if (err.name !== "AbortError") notify(url); }
  };
  $("invite").onclick = () => invite(notify);
  $("out").onclick = async () => { await db.auth.signOut(); location.href = "login.html"; };
}

async function collage() {
  const { data } = await posts().limit(24);
  $("collage").replaceChildren(...(data || []).filter(p => p.media_type !== "video").map(p => make("img", { src: p.image_url, alt: "" })));
}

async function welcome(user) {
  const me = check(await db.from("profiles").select("*").eq("id", user.id).maybeSingle());
  if (me?.pv_handle) return location.replace("index.html");
  $("fullname").value = me?.username || "";
  $("welcome").onsubmit = async e => {
    e.preventDefault();
    const handle = $("handle").value.trim().replace(/^@/, "").toLowerCase();
    const name = $("fullname").value.trim();
    if (!/^[a-z0-9_.]{3,20}$/.test(handle)) return notify("Имя пользователя: 3–20 символов, латинские буквы, цифры, точка или _.");
    if (!name) return notify("Напишите своё имя.");
    const { error } = await db.from("profiles").upsert({ id: user.id, username: name, pv_handle: handle });
    if (!error) return location.replace("index.html");
    notify(error.message.includes("pv_handle") ? "Это имя уже занято, выберите другое." : error.message);
  };
}

function login() {
  collage().catch(() => {});
  let up = !pref("known");
  const mode = value => {
    up = value;
    $("tab-up").className = up ? "" : "off";
    $("tab-in").className = up ? "off" : "";
    $("username").hidden = !up;
    $("go").textContent = up ? "Создать аккаунт" : "Войти";
    $("password").autocomplete = up ? "new-password" : "current-password";
    notify("");
  };
  $("tab-up").onclick = () => mode(true);
  $("tab-in").onclick = () => mode(false);
  $("showpass").onchange = () => $("password").type = $("showpass").checked ? "text" : "password";
  mode(up);
  $("login").onsubmit = async e => {
    e.preventDefault();
    const creds = { email: $("email").value.trim().toLowerCase(), password: $("password").value };
    $("go").disabled = true;
    try {
      const data = check(up
        ? await db.auth.signUp({ ...creds, options: { data: { username: $("username").value.trim() } } })
        : await db.auth.signInWithPassword(creds));
      if (!data.session) return notify("Проверьте почту и подтвердите регистрацию.");
      pref("known", "1");
      await ensureProfile(data.user);
      location.href = "profile.html";
    } catch (err) {
      const m = err.message;
      if (/already registered/i.test(m)) { mode(false); notify("Такой аккаунт уже есть. Введите пароль и нажмите «Войти»."); }
      else if (/invalid login/i.test(m)) notify("Неверная почта или пароль.");
      else if (/not confirmed/i.test(m)) notify("Почта не подтверждена. Напишите владельцу сайта.");
      else notify("Ошибка: " + m);
    } finally { $("go").disabled = false; }
  };
}

try {
  const user = check(await db.auth.getSession()).session?.user;
  if (user) await ensureProfile(user);
  if (user) bell(db, user).catch(() => {});
  if (user && window.self === window.top) presence(db, user);
  document.body.classList.toggle("guest", !user);
  if (!user && page !== "login" && page !== "rules") location.replace("login.html");
  else if (user && page === "login") location.replace("index.html");
  else if (user && page !== "welcome" && page !== "rules" &&
    !check(await db.from("profiles").select("pv_handle").eq("id", user.id).maybeSingle())?.pv_handle) location.replace("welcome.html");
  else await { index: home, create, pin, profile, login, chat: user => chat(db, user, notify), notifications: user => inbox(db, user, notify), settings, welcome, collage: user => collageStudio(db, user, notify) }[page]?.(user);
} catch (err) { notify("Ошибка: " + err.message); }
