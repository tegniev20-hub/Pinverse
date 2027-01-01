// Сжатие фото, тема недели, интересы, приглашение
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

export async function compress(file) {
  const heavy = file.type === "image/png" ? 2e6 : 4e5;
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < heavy) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const k = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = el("canvas", { width: Math.round(bitmap.width * k), height: Math.round(bitmap.height * k) });
    const g = canvas.getContext("2d");
    g.fillStyle = "#fff";
    g.fillRect(0, 0, canvas.width, canvas.height);
    g.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(done => canvas.toBlob(done, "image/jpeg", .85));
    return blob && blob.size < file.size ? new File([blob], "photo.jpg", { type: "image/jpeg" }) : file;
  } catch { return file; }
}

const THEMES = [["Лучший зимний кадр", "#зима"], ["Уют дома", "#уют"], ["Мой город", "#город"], ["Еда недели", "#еда"], ["Машины мечты", "#авто"], ["Небо и закаты", "#закат"]];
export function weekTheme(search) {
  const [name, tag] = THEMES[Math.floor(Date.now() / 6048e5) % THEMES.length];
  return el("section", { className: "theme" },
    el("div", {}, el("small", { textContent: "Тема недели" }), el("b", { textContent: `${name} ${tag}` })),
    el("a", { href: `create.html?tag=${encodeURIComponent(tag)}`, textContent: "Участвовать" }),
    el("button", { type: "button", textContent: "Смотреть", onclick: () => { search.value = tag; search.dispatchEvent(new Event("input")); } }));
}

export function askInterests(categories, done) {
  const picked = new Set();
  const box = el("section", { className: "interests" });
  box.append(el("b", { textContent: "Что вам интересно?" }), ...categories.map(c => {
    const b = el("button", { type: "button", className: "off", textContent: c });
    b.onclick = () => { picked.has(c) ? picked.delete(c) : picked.add(c); b.className = picked.has(c) ? "" : "off"; };
    return b;
  }), el("button", { type: "button", className: "ready", textContent: "Готово", onclick: () => { box.remove(); done([...picked]); } }));
  return box;
}

export async function invite(notify) {
  const url = new URL("login.html", location.href).href;
  try {
    if (navigator.share) await navigator.share({ title: "PINVERSE", text: "Заходи в PINVERSE: фото, видео и идеи", url });
    else { await navigator.clipboard.writeText(url); notify("Ссылка-приглашение скопирована."); }
  } catch (e) { if (e.name !== "AbortError") notify(url); }
}
