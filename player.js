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
  const draw = () => badge.textContent = on ? "🔊" : "🔇 Нажмите для звука";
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
