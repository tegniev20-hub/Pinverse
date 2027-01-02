// Страница пина: фото слева, действия и комментарии справа
import { icon } from "./icons.js?v=37";

export function pinLayout() {
  const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
  const info = document.getElementById("pin"), media = document.getElementById("media");
  const wrap = document.querySelector(".pinwrap"), feed = document.getElementById("feed");
  const comments = document.getElementById("comments").closest("section");
  const actions = info.querySelector(".actions"), like = actions.firstElementChild;
  const owner = info.querySelector(".owner"), title = info.querySelector("h1");
  const save = [...info.children].find(b => /сохран/i.test(b.textContent) && b.tagName === "BUTTON");
  const [share, ...rest] = info.querySelectorAll("details");
  const sharePop = el("div", { className: "pop", hidden: true }), morePop = el("div", { className: "pop", hidden: true });
  share.open = true;
  sharePop.append(share);
  const keep = [actions, owner, title, save, share];
  morePop.append(...[...info.children].filter(n => !keep.includes(n) && !rest.includes(n)), ...rest);
  const toggle = pop => () => {
    const open = pop.hidden;
    sharePop.hidden = morePop.hidden = true;
    pop.hidden = !open;
  };
  const tool = (name, label, onclick) => {
    const b = el("button", { type: "button", className: "tool", title: label, onclick });
    b.setAttribute("aria-label", label);
    b.innerHTML = icon(name);
    return b;
  };
  const input = document.getElementById("text");
  input.placeholder = "Добавьте комментарий";
  const send = document.querySelector("#comment button");
  send.innerHTML = icon("send");
  send.setAttribute("aria-label", "Отправить");
  const bar = el("div", { className: "pinbar" });
  bar.append(like, tool("comment", "Комментарии", () => input.focus()),
    tool("share", "Поделиться", toggle(sharePop)), tool("more", "Ещё", toggle(morePop)), save);
  info.replaceChildren(owner, title);
  const card = el("div", { className: "pincard" }), photo = el("div", { className: "photo" });
  const side = el("div", { className: "side" }), related = el("div", { className: "related" });
  const back = tool("back", "Назад", () => history.length > 1 ? history.back() : location.href = "index.html");
  back.className = "goback";
  photo.append(back, media);
  side.append(bar, sharePop, morePop, info, comments);
  card.append(photo, side);
  related.append(feed.previousElementSibling, feed);
  wrap.replaceChildren(card, related);
  fill(card, related, feed);
}

// Похожие пины заполняют колонки справа и место под карточкой
function fill(card, related, feed) {
  if (window.innerWidth <= 900) return;
  const el = className => Object.assign(document.createElement("div"), { className });
  const left = el("left"), under = el("cols");
  card.before(left);
  left.append(card, under);
  const ready = m => new Promise(done => {
    if (m.tagName === "IMG" ? m.complete : m.readyState > 0) return done();
    m.onload = m.onloadedmetadata = m.onerror = done;
    setTimeout(done, 3000);
  });
  const watch = new MutationObserver(async () => {
    const cards = [...feed.querySelectorAll(":scope > .card")];
    if (!cards.length) return;
    watch.disconnect();
    cards.forEach(c => { const img = c.querySelector("img"); if (img) img.loading = "eager"; });
    await Promise.all(cards.map(c => { const m = c.querySelector("img,video"); return m && ready(m); }));
    const columns = (box, n) => Array.from({ length: n }, () => box.appendChild(el("col")));
    const fit = box => Math.max(2, Math.min(4, Math.floor(box.clientWidth / 190)));
    feed.replaceChildren();
    feed.classList.add("cols");
    const all = [...columns(under, fit(left)), ...columns(feed, fit(related))];
    const bottom = col => col.getBoundingClientRect().bottom;
    for (const c of cards) all.reduce((a, b) => bottom(b) < bottom(a) ? b : a).append(c);
  });
  watch.observe(feed, { childList: true });
}
