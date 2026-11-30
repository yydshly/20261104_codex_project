let connection;
function database() {
  if (!connection)
    connection = new Promise((resolve, reject) => {
      const request = indexedDB.open("xingye-sky-journal", 1);
      request.onupgradeneeded = () =>
        request.result.createObjectStore("notes", { keyPath: "id" });
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          connection = undefined;
        };
        resolve(db);
      };
      request.onerror = () => reject(request.error);
    }).catch((error) => {
      connection = undefined;
      throw error;
    });
  return connection;
}
async function transact(mode, work) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("notes", mode),
      req = work(tx.objectStore("notes"));
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error || Error("保存中断"));
    tx.onerror = () => reject(tx.error);
  });
}
export const allNotes = () => transact("readonly", (s) => s.getAll());
export const addNote = (n) => transact("readwrite", (s) => s.add(n));
let audio;
export function stopMusic() {
  const old = audio;
  audio = null;
  if (old && old.state !== "closed") old.close().catch(() => {});
}
export async function playMusic(melody, timbre = "sine") {
  stopMusic();
  const ctx = new AudioContext();
  audio = ctx;
  await ctx.resume();
  const scale = [0, 2, 4, 7, 9, 12, 14, 16];
  const start = ctx.currentTime + 0.06;
  for (const [i, s] of melody.entries()) {
    const freq =
      261.626 * 2 ** (scale[Math.min(7, Math.floor((s.alt / 90) * 8))] / 12);
    const osc = ctx.createOscillator(),
      gain = ctx.createGain(),
      at = start + i * 0.48;
    osc.type = timbre;
    osc.frequency.value = freq;
    const loud = 0.09 + Math.min(1, Math.max(0, (3 - s.mag) / 5)) * 0.065;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(loud, at + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.75);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(at);
    osc.stop(at + 0.8);
  }
  return new Promise((resolve) =>
    setTimeout(
      () => {
        if (audio === ctx) stopMusic();
        resolve();
      },
      (melody.length * 0.48 + 0.7) * 1000,
    ),
  );
}
