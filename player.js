import { icon } from "./icons.js?v=37";
// Звук играет сам; нажатие на фото или видео включает и выключает его
export function autoSound(box, enabled) {
  const video = box.querySelector("video"), audio = box.querySelector("audio");
  const media = video || audio;
  if (!media) return;
  if (audio) audio.controls = false;
  if (video) Object.assign(video, { controls: false, loop: true, playsInline: true });
  const badge = Object.assign(document.createElement("button"), { type: "button", className: "sound" });
  box.append(badge);
  let on = false;
  const draw = () => {
    badge.innerHTML = icon(on ? "soundOn" : "soundOff");
    badge.setAttribute("aria-label", on ? "Выключить звук" : "Включить звук");
  };
  const set = async value => {
    on = value;
    if (video) video.muted = !on;
    try {
      if (on || video) await media.play(); else media.pause();
    } catch {
      // браузер не разрешил звук без нажатия
      on = false;
      if (video) { video.muted = true; video.play().catch(() => {}); }
    }
    draw();
  };
  box.addEventListener("click", () => set(!on));
  set(enabled);
}

// Мягкий фон из самого фото и просмотр на весь экран
export function viewer(box, p) {
  box.style.setProperty("--photo", `url("${p.image_url.replace(/"/g, "%22")}")`);
  box.classList.add("ambient");
  const full = Object.assign(document.createElement("dialog"), { className: "full" });
  full.append(Object.assign(document.createElement("img"), { src: p.image_url, alt: p.title || "" }));
  full.onclick = () => full.close();
  const open = Object.assign(document.createElement("button"), { type: "button", className: "expand", title: "На весь экран" });
  open.innerHTML = icon("expand");
  open.setAttribute("aria-label", "На весь экран");
  open.onclick = e => { e.stopPropagation(); full.showModal(); };
  box.append(open);
  document.body.append(full);
}
