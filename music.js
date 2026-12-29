// Библиотека музыки: файлы лежат в хранилище Supabase, bucket "music"
export function musicPicker(db, notify) {
  const el = (tag, props = {}) => Object.assign(document.createElement(tag), props);
  const open = document.getElementById("pickmusic"), clear = document.getElementById("nomusic");
  const box = el("dialog", { className: "people" }), player = clip(el("audio"));
  const cut = el("div", { hidden: true });
  const list = el("div"), search = el("input", { type: "search", placeholder: "Найти музыку..." });
  let chosen = null;
  box.append(el("h2", { textContent: "🎵 Музыка" }), search, list, cut, el("button", { type: "button", textContent: "Закрыть", onclick: () => box.close() }));
  box.onclose = () => { player.pause(); cut.hidden = true; list.hidden = search.hidden = false; };
  const trim = track => {
    const label = el("p"), slider = el("input", { type: "range", min: 0, max: 0, value: 0, step: 1 });
    const time = s => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
    const src = () => `${track.url}#t=${slider.value},${+slider.value + 25}`;
    const show = () => label.textContent = `Отрывок: ${time(+slider.value)} – ${time(+slider.value + 25)}`;
    const listen = () => { player.src = src(); player.play().catch(() => notify("Не удалось включить музыку.")); };
    player.onloadedmetadata = () => slider.max = Math.max(0, Math.floor(player.duration - 25));
    slider.oninput = show;
    slider.onchange = listen;
    cut.replaceChildren(el("b", { textContent: track.title }), label, slider,
      el("button", { type: "button", className: "second", textContent: "▶ Послушать", onclick: listen }),
      el("button", { type: "button", textContent: "Готово", onclick: () => pick({ title: track.title, url: src() }) }));
    list.hidden = search.hidden = true;
    cut.hidden = false;
    show();
    listen();
  };
  document.body.append(box);
  const pick = track => {
    chosen = track;
    open.textContent = track ? "🎵 " + track.title : "🎵 Выбрать музыку";
    clear.hidden = !track;
    box.close();
  };
  clear.onclick = () => pick(null);
  search.oninput = () => [...list.children].forEach(r => r.hidden = !r.textContent.toLowerCase().includes(search.value.toLowerCase()));
  open.onclick = async () => {
    box.showModal();
    list.textContent = "Загрузка...";
    const { data, error } = await db.storage.from("music").list("", { limit: 200, sortBy: { column: "name", order: "asc" } });
    if (error) { list.textContent = ""; box.close(); return notify("Ошибка: " + error.message); }
    const tracks = data.filter(f => /\.(mp3|m4a|wav|ogg)$/i.test(f.name)).map(f => ({
      title: f.name.replace(/\.[^.]+$/, "").replace(/_/g, " "),
      url: db.storage.from("music").getPublicUrl(f.name).data.publicUrl
    }));
    list.replaceChildren(...tracks.map(t => {
      const row = el("div", { className: "track" });
      const play = el("button", { type: "button", className: "second", textContent: "▶", onclick: () => {
        if (player.src === t.url && !player.paused) { player.pause(); play.textContent = "▶"; return; }
        list.querySelectorAll(".second").forEach(b => b.textContent = "▶");
        player.src = t.url; player.play().catch(() => notify("Не удалось включить музыку.")); play.textContent = "⏸";
      } });
      row.append(play, el("span", { textContent: t.title }), el("button", { type: "button", textContent: "Выбрать", onclick: () => trim(t) }));
      return row;
    }));
    if (!tracks.length) list.textContent = "Музыки пока нет.";
  };
  return () => chosen;
}

// Играет только отрывок, записанный в адресе как #t=начало,конец
export function clip(audio) {
  const range = () => (audio.src.split("#t=")[1] || "").split(",").map(Number);
  const fix = () => {
    const [start, end] = range();
    if (end && (audio.currentTime < start - .5 || audio.currentTime >= end)) audio.currentTime = start;
  };
  audio.addEventListener("loadedmetadata", fix);
  audio.addEventListener("play", fix);
  audio.addEventListener("timeupdate", fix);
  audio.addEventListener("ended", () => { fix(); audio.play().catch(() => {}); });
  return audio;
}
