// Отметка «в сети»
export function presence(db, user) {
  const ping = online => db.from("pv_presence").upsert({ user_id: user.id, online }).then(() => {}, () => {});
  ping(true);
  setInterval(() => { if (!document.hidden) ping(true); }, 25000);
  document.addEventListener("visibilitychange", () => ping(!document.hidden));
}
