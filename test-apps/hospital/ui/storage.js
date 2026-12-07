/** One browser save. The storage name is read only inside try, because some browsers throw on the lookup itself. */

const KEY = "mallow-general/v1";

export function saveGame(plain) {
  try {
    localStorage.setItem(KEY, JSON.stringify(plain));
    return true;
  } catch (err) {
    return false;
  }
}

export function loadGame() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || data.version !== 1) return null;
    return data;
  } catch (err) {
    return null;
  }
}
