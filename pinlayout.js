// Страница пина: панель действий над фото, похожие пины рядом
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
  const icon = (text, label, onclick) => el("button", { type: "button", className: "tool", textContent: text, title: label, onclick });
  const bar = el("div", { className: "pinbar" });
  bar.append(like, icon("💬", "Комментарии", () => document.getElementById("text").focus()),
    icon("📤", "Поделиться", toggle(sharePop)), icon("•••", "Ещё", toggle(morePop)), save);
  info.replaceChildren(title, owner, actions);
  const card = el("div", { className: "pincard" }), related = el("div", { className: "related" });
  card.append(bar, sharePop, morePop, media, info, comments);
  related.append(feed.previousElementSibling, feed);
  wrap.replaceChildren(card, related);
  fill(card, related, feed);
}

// Похожие пины заполняют колонки справа и место под фото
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
    const count = Math.max(2, Math.min(4, Math.floor(related.clientWidth / 180)));
    const columns = (box, n) => Array.from({ length: n }, () => box.appendChild(el("col")));
    feed.replaceChildren();
    feed.classList.add("cols");
    const all = [...columns(under, 2), ...columns(feed, count)];
    const bottom = col => col.getBoundingClientRect().bottom;
    for (const c of cards) all.reduce((a, b) => bottom(b) < bottom(a) ? b : a).append(c);
  });
  watch.observe(feed, { childList: true });
}
