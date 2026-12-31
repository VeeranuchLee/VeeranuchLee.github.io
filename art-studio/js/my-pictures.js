/* My pictures (owner, 2026-12-30: "add [save image] from color garden such that we can put in
   the art studio for animation"). Color Garden keeps its My Art album in this same browser, on
   this same site, so Art Studio can show it. Art Studio only ever READS that album: it never
   adds, changes or deletes a picture there. Nothing leaves the device. */

const LIVE_ALBUM = 'color-garden-art';
const STORE = 'pictures';

/** Album names to look in. On the Test Hub each staged Color Garden has its own album too. */
export function albumNames(pathname, existing) {
  if (!String(pathname || '').includes('/test-apps/')) return [LIVE_ALBUM];
  const extra = (existing || []).filter((name) => String(name).startsWith(LIVE_ALBUM + '@')).sort();
  return [LIVE_ALBUM, ...extra];
}

/** Open an album that is already there. Opening must never create one: an empty album made here
    would have no shelves in it, and Color Garden could not save into it afterwards. */
function openExisting(name) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (db) => {
      if (settled) { if (db) db.close(); return; }
      settled = true;
      resolve(db);
    };
    setTimeout(() => done(null), 4000);
    let req;
    try { req = indexedDB.open(name); } catch (err) { done(null); return; }
    req.onupgradeneeded = () => req.transaction.abort();
    req.onblocked = () => done(null);
    req.onerror = (event) => { event.preventDefault(); done(null); };
    req.onsuccess = () => done(req.result);
  });
}

async function readAlbum(name) {
  const db = await openExisting(name);
  if (!db) return [];
  try {
    if (!db.objectStoreNames.contains(STORE)) return [];
    const rows = await new Promise((resolve, reject) => {
      const req = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    return rows.filter((row) => row && row.bytes && /^image\//.test(row.type || '')).map((row) => ({
      key: name + ':' + row.id,
      title: row.title || 'My picture',
      createdAt: Number(row.createdAt) || 0,
      blob: new Blob([row.bytes], { type: row.type }),
    }));
  } catch (err) {
    return [];
  } finally {
    db.close();
  }
}

export async function listMyPictures(pathname) {
  if (typeof indexedDB === 'undefined') return [];
  let existing = [];
  try {
    if (typeof indexedDB.databases === 'function') existing = (await indexedDB.databases()).map((db) => db.name);
  } catch (err) { /* the live album is still tried */ }
  const lists = await Promise.all(albumNames(pathname, existing).map(readAlbum));
  return lists.flat().sort((a, b) => b.createdAt - a.createdAt);
}

/** Where a picture sits on the page: whole, as large as it can be, in the middle. */
export function fitInside(width, height, pageWidth, pageHeight) {
  const scale = Math.min(pageWidth / width, pageHeight / height);
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  return { x: Math.round((pageWidth - w) / 2), y: Math.round((pageHeight - h) / 2), w, h };
}

/** Clear the white paper around a picture, coming in from its edges only, so white inside an
    outline (an eye, a cloud, a wedding dress) stays. Returns the box that still has paint. */
export function clearPaper(data, width, height, floor = 232) {
  const seen = new Uint8Array(width * height);
  const stack = [];
  const paper = (i) => data[i * 4 + 3] < 8
    || (data[i * 4] >= floor && data[i * 4 + 1] >= floor && data[i * 4 + 2] >= floor);
  const visit = (i) => { if (!seen[i] && paper(i)) { seen[i] = 1; stack.push(i); } };
  for (let x = 0; x < width; x += 1) { visit(x); visit((height - 1) * width + x); }
  for (let y = 0; y < height; y += 1) { visit(y * width); visit(y * width + width - 1); }
  while (stack.length) {
    const i = stack.pop();
    const x = i % width;
    if (x > 0) visit(i - 1);
    if (x < width - 1) visit(i + 1);
    if (i >= width) visit(i - width);
    if (i < width * (height - 1)) visit(i + width);
  }
  let left = width; let top = height; let right = -1; let bottom = -1;
  for (let i = 0; i < seen.length; i += 1) {
    if (seen[i]) { data[i * 4 + 3] = 0; continue; }
    const x = i % width; const y = (i - x) / width;
    /* The pale rim beside cleared paper: let it fade, or the sticker wears a white line. */
    const beside = (x > 0 && seen[i - 1]) || (x < width - 1 && seen[i + 1]) || (y > 0 && seen[i - width]) || (y < height - 1 && seen[i + width]);
    if (beside) {
      const low = Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]);
      if (low > 150) data[i * 4 + 3] = Math.round(data[i * 4 + 3] * (255 - low) / 105);
    }
    if (x < left) left = x;
    if (x > right) right = x;
    if (y < top) top = y;
    if (y > bottom) bottom = y;
  }
  return right < 0 ? null : { x: left, y: top, w: right - left + 1, h: bottom - top + 1 };
}

/** A picture as a sticker: paper cleared, cut close, small enough to stamp quickly. */
export function cutSticker(img) {
  const scale = Math.min(1, 640 / Math.max(img.naturalWidth, img.naturalHeight));
  const width = Math.max(1, Math.round(img.naturalWidth * scale));
  const height = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, width, height);
  const image = ctx.getImageData(0, 0, width, height);
  const box = clearPaper(image.data, width, height);
  if (!box) return canvas.toDataURL('image/png');
  ctx.putImageData(image, 0, 0);
  const cut = document.createElement('canvas');
  cut.width = box.w;
  cut.height = box.h;
  cut.getContext('2d').drawImage(canvas, -box.x, -box.y);
  return cut.toDataURL('image/png');
}
