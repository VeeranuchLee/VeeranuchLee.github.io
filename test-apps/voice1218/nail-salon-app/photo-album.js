(() => {
  'use strict';

  const { say } = window.NailSalonVoice;
  const MAX_PHOTOS = 30;
  const PHOTO_WIDTH = 800;
  const PHOTO_HEIGHT = 1000;
  // Test Hub shares the live origin. Keep each staging slot's photos apart.
  const testSlot = location.pathname.match(/\/test-apps\/([^/]+)/);
  const dbName = testSlot ? 'nail-salon-photos@' + testSlot[1] : 'nail-salon-photos';
  const storeName = 'photos';
  const fullMessage = 'Your album is full. You can delete a photo to make room.';
  const sessionMessage = 'Photos taken now are here until you close the salon.';
  const byId = (id) => document.getElementById(id);
  const hand = byId('handSvg');
  const camera = byId('takePhoto');
  const openButton = byId('openAlbum');
  const salonStatus = byId('photoStatus');
  const flash = byId('photoFlash');
  const album = byId('photoAlbum');
  const albumStatus = byId('albumStatus');
  const back = byId('albumBack');
  const gridPage = byId('albumGridPage');
  const grid = byId('albumGrid');
  const viewer = byId('albumPhotoView');
  const largePhoto = byId('albumLargePhoto');
  const deleteButton = byId('albumDelete');
  const confirm = byId('albumConfirm');
  const keepButton = byId('albumKeep');
  const removeButton = byId('albumRemove');

  let dbPromise;
  let storageLimited = false;
  let savedPhotos = [];
  let sessionPhotos = [];
  let sessionId = 0;
  let currentPhoto = null;
  let deleting = false;
  let statusTimer;
  let gridRequest = 0;
  const urls = new Map();

  function openDb() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const request = indexedDB.open(dbName, 1);
        let timedOut = false;
        const timer = setTimeout(() => {
          timedOut = true;
          reject(new Error('Album storage timed out'));
        }, 3000);
        request.onupgradeneeded = () => {
          try {
            request.result.createObjectStore(storeName, { keyPath: 'id', autoIncrement: true });
          } catch (error) {
            request.transaction.abort();
            reject(error);
          }
        };
        request.onerror = () => {
          clearTimeout(timer);
          reject(request.error);
        };
        request.onsuccess = () => {
          clearTimeout(timer);
          const db = request.result;
          if (timedOut) {
            db.close();
            return;
          }
          db.onversionchange = () => {
            db.close();
            dbPromise = null;
          };
          resolve(db);
        };
      }).catch(() => null);
    }
    return dbPromise;
  }

  async function transaction(mode, work) {
    const db = await openDb();
    if (!db) throw new Error('Album storage is unavailable');
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      let result;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error || new Error('Album storage was interrupted'));
      work(tx.objectStore(storeName), (value) => { result = value; });
    });
  }

  async function refreshSaved() {
    try {
      savedPhotos = await transaction('readonly', (store, finish) => {
        const request = store.getAll();
        request.onsuccess = () => finish(request.result);
      });
    } catch (_) {
      storageLimited = true;
    }
  }

  function photos() {
    return [...savedPhotos, ...sessionPhotos].sort((a, b) => b.takenAt - a.takenAt || Number(!!b.temporary) - Number(!!a.temporary)
      || Math.abs(b.id) - Math.abs(a.id));
  }

  // Stored as bytes plus a type rather than as a Blob: older iPad Safari versions, and
  // Safari private browsing, refuse Blobs in IndexedDB while accepting an ArrayBuffer.
  function blobBytes(blob) {
    if (blob.arrayBuffer) return blob.arrayBuffer();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(blob);
    });
  }

  async function saveBlob(blob) {
    const takenAt = Date.now();
    const photo = { bytes: await blobBytes(blob), type: blob.type, takenAt };
    try {
      const id = await transaction('readwrite', (store, finish) => {
        // Count and add in the same transaction so two tabs share the same limit.
        const count = store.count();
        count.onsuccess = () => {
          if (count.result + sessionPhotos.length >= MAX_PHOTOS) {
            finish(null);
            return;
          }
          try {
            const add = store.add(photo);
            add.onsuccess = () => finish(add.result);
          } catch (_) {
            store.transaction.abort();
          }
        };
      });
      await refreshSaved();
      return id === null ? fullMessage : 'Photo saved!';
    } catch (_) {
      storageLimited = true;
      if (photos().length >= MAX_PHOTOS) return fullMessage;
      sessionPhotos.push({ blob, takenAt, id: --sessionId, temporary: true });
      return 'Photo kept for this visit.';
    }
  }

  // Prepare the existing local artwork whenever the SVG changes. The shutter
  // only uses these in-memory assets, so taking a photo issues no requests.
  const art = new Map();
  const background = './assets/art/salon-portrait.webp';

  function dataUrl(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  function prepareArt(href) {
    if (!href || art.has(href)) return;
    const url = new URL(href, document.baseURI);
    if (url.origin !== location.origin) return;
    art.set(href, fetch(url, { cache: 'force-cache' })
      .then((response) => {
        if (!response.ok) throw new Error('Salon art could not load');
        return response.blob();
      })
      .then(dataUrl)
      .catch(() => {
        art.delete(href);
        return null;
      }));
  }

  function prepareHand(source = hand) {
    for (const image of source.querySelectorAll('image')) prepareArt(image.getAttribute('href'));
  }

  prepareArt(background);
  prepareHand();
  new MutationObserver(() => prepareHand()).observe(hand, { childList: true, subtree: true });
  window.addEventListener('online', () => {
    prepareArt(background);
    prepareHand();
  });

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Photo image could not load'));
      img.src = src;
    });
  }

  function handStyles() {
    const selectors = /\.(nail-|decoration|topcoat|glitter-|glint|light-glint|shine-band|holo-|worn-accessory|accessory-layer)/;
    const css = [];
    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) {
          if (selectors.test(rule.selectorText || '')) css.push(rule.cssText);
        }
      } catch (_) { /* A stylesheet from another origin cannot be read. */ }
    }
    return css.join('\n') + `
      * { animation: none !important; transition: none !important }
      .shine-band { opacity: .78; transform: translateX(90%) }
    `;
  }

  async function renderPhoto(snapshot) {
    const canvas = document.createElement('canvas');
    canvas.width = PHOTO_WIDTH;
    canvas.height = PHOTO_HEIGHT;
    const ctx = canvas.getContext('2d');

    const viewBox = hand.viewBox.baseVal;
    snapshot.setAttribute('width', viewBox.width);
    snapshot.setAttribute('height', viewBox.height);
    snapshot.querySelectorAll('.nail-hit, .nail-selected, .accessory-hit, .accessory-lift').forEach((node) => node.remove());
    const style = snapshot.ownerDocument.createElementNS(hand.namespaceURI, 'style');
    style.textContent = handStyles();
    snapshot.prepend(style);
    await Promise.all(Array.from(snapshot.querySelectorAll('image'), async (image) => {
      const src = await art.get(image.getAttribute('href'));
      if (!src) throw new Error('Salon art is unavailable');
      image.setAttribute('href', src);
      image.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', src);
    }));

    ctx.fillStyle = '#fff9fd';
    ctx.fillRect(0, 0, PHOTO_WIDTH, PHOTO_HEIGHT);
    const frame = 24;
    const width = PHOTO_WIDTH - 2 * frame;
    const height = PHOTO_HEIGHT - 2 * frame;
    const backdrop = await art.get(background);
    ctx.save();
    ctx.beginPath();
    ctx.rect(frame, frame, width, height);
    ctx.clip();
    ctx.fillStyle = '#f8cade';
    ctx.fillRect(frame, frame, width, height);
    if (backdrop) {
      const image = await loadImage(backdrop);
      const scale = Math.max(width / image.width, height / image.height);
      ctx.drawImage(image, (PHOTO_WIDTH - image.width * scale) / 2,
        (PHOTO_HEIGHT - image.height * scale) / 2, image.width * scale, image.height * scale);
    }

    const xml = new XMLSerializer().serializeToString(snapshot);
    const svgUrl = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml' }));
    try {
      const image = await loadImage(svgUrl);
      const scale = Math.min(width / viewBox.width, height / viewBox.height);
      const w = viewBox.width * scale;
      const h = viewBox.height * scale;
      ctx.drawImage(image, (PHOTO_WIDTH - w) / 2, (PHOTO_HEIGHT - h) / 2, w, h);
    } finally {
      URL.revokeObjectURL(svgUrl);
      ctx.restore();
    }

    const encode = (type) => new Promise((resolve) => canvas.toBlob(resolve, type, .86));
    let blob = await encode('image/webp');
    if (blob?.type !== 'image/webp') blob = await encode('image/jpeg');
    if (blob?.type !== 'image/webp' && blob?.type !== 'image/jpeg') throw new Error('Photo could not be encoded');
    return blob;
  }

  function setSalonStatus(message) {
    clearTimeout(statusTimer);
    salonStatus.textContent = message;
    if (salonStatus.getClientRects().length) say(message);
    if (message) statusTimer = setTimeout(() => { salonStatus.textContent = ''; }, 5500);
  }

  function urlFor(photo) {
    if (!urls.has(photo.id)) urls.set(photo.id, URL.createObjectURL(photo.blob || new Blob([photo.bytes], { type: photo.type })));
    return urls.get(photo.id);
  }

  function showGrid(focusId) {
    currentPhoto = null;
    confirm.hidden = true;
    deleteButton.hidden = false;
    viewer.hidden = true;
    gridPage.hidden = false;
    largePhoto.removeAttribute('src');
    back.setAttribute('aria-label', 'Back to Nail Salon');

    const entries = photos();
    const ids = new Set(entries.map((photo) => photo.id));
    for (const [id, url] of urls) {
      if (!ids.has(id)) {
        URL.revokeObjectURL(url);
        urls.delete(id);
      }
    }
    byId('albumCount').textContent = entries.length + ' / ' + MAX_PHOTOS;
    byId('albumEmpty').hidden = entries.length !== 0;
    albumStatus.textContent = storageLimited ? sessionMessage : '';
    let focusTarget;
    grid.replaceChildren(...entries.map((photo, index) => {
      const tile = document.createElement('button');
      tile.className = 'album-thumbnail';
      tile.type = 'button';
      tile.setAttribute('aria-label', 'View photo ' + (index + 1));
      const image = document.createElement('img');
      image.alt = '';
      image.loading = 'lazy';
      image.src = urlFor(photo);
      tile.append(image);
      tile.addEventListener('click', () => showPhoto(photo));
      if (photo.id === focusId) focusTarget = tile;
      return tile;
    }));
    focusTarget?.focus();
  }

  function showPhoto(photo) {
    currentPhoto = photo;
    largePhoto.src = urlFor(photo);
    gridPage.hidden = true;
    viewer.hidden = false;
    back.setAttribute('aria-label', 'Back to photo album');
    back.focus();
  }

  async function openAlbum() {
    if (album.open) return;
    grid.replaceChildren();
    byId('albumEmpty').hidden = true;
    byId('albumCount').textContent = '';
    albumStatus.textContent = 'Opening your album…';
    const request = ++gridRequest;
    try {
      album.showModal();
      await refreshSaved();
      if (album.open && request === gridRequest) {
        showGrid();
        if (storageLimited) say(sessionMessage);
        else if (!byId('albumEmpty').hidden) say(byId('albumEmpty').textContent);
        else say(byId('albumTitle').textContent);
      }
    } catch (_) {
      albumStatus.textContent = 'Your album could not open. Please try again.';
      if (album.open) say(albumStatus.textContent);
    }
  }

  function keepPhoto() {
    confirm.hidden = true;
    deleteButton.hidden = false;
    deleteButton.focus();
  }

  function goBack() {
    if (deleting) return;
    if (!confirm.hidden) {
      keepPhoto();
    } else if (currentPhoto) {
      showGrid(currentPhoto.id);
    } else {
      album.close();
    }
  }

  async function takePhoto(report = setSalonStatus, source = hand) {
    if (camera.disabled) return;
    if (!source.querySelector('.nail-base')) {
      report('The salon is getting ready. Try again in a moment.');
      return;
    }
    report('');
    camera.disabled = true;
    // Copied into an inert document: a clone in this document would start fetching every
    // <image> href again before the copies are swapped for the prepared data URLs.
    const snapshot = document.implementation.createHTMLDocument('').importNode(source, true);
    if (source !== hand) prepareHand(source);
    try {
      if (photos().length >= MAX_PHOTOS) await refreshSaved();
      if (photos().length >= MAX_PHOTOS) {
        report(fullMessage);
        return;
      }
      camera.dispatchEvent(new Event('nail-shutter'));
      flash.classList.remove('shutter');
      void flash.offsetWidth;
      flash.classList.add('shutter');
      const message = await saveBlob(await renderPhoto(snapshot));
      report(message);
      if (album.open && !currentPhoto) {
        gridRequest += 1;
        showGrid();
        if (message === fullMessage) albumStatus.textContent = message;
      }
    } catch (_) {
      report('The photo did not work. Try again.');
    } finally {
      camera.disabled = false;
    }
  }

  async function deletePhoto() {
    if (deleting || !currentPhoto) return;
    deleting = true;
    removeButton.disabled = keepButton.disabled = true;
    try {
      const photo = currentPhoto;
      if (photo.temporary) {
        sessionPhotos = sessionPhotos.filter((entry) => entry.id !== photo.id);
      } else {
        await transaction('readwrite', (store) => store.delete(photo.id));
        savedPhotos = savedPhotos.filter((entry) => entry.id !== photo.id);
      }
      showGrid();
      albumStatus.textContent = 'Photo deleted.';
      if (album.open) say(albumStatus.textContent);
      setSalonStatus('');
      back.focus();
    } catch (_) {
      albumStatus.textContent = 'That photo is still here. Try again.';
      if (album.open) say(albumStatus.textContent);
      keepPhoto();
    } finally {
      deleting = false;
      removeButton.disabled = keepButton.disabled = false;
    }
  }

  album.addEventListener('click', event => {
    const label = event.target.closest('#albumTitle, #albumEmpty, #albumStatus, #albumConfirm p, #albumKeep, #albumRemove');
    if (label) say(label.textContent);
  }, true);
  camera.addEventListener('click', () => takePhoto());
  window.NailSalonPhoto = { takePhoto };
  openButton.addEventListener('click', openAlbum);
  back.addEventListener('click', goBack);
  album.addEventListener('cancel', (event) => {
    event.preventDefault();
    goBack();
  });
  album.addEventListener('close', () => {
    if (!album.open) openButton.focus();
  });
  deleteButton.addEventListener('click', () => {
    deleteButton.hidden = true;
    confirm.hidden = false;
    say(confirm.querySelector('p').textContent);
    keepButton.focus();
  });
  keepButton.addEventListener('click', keepPhoto);
  removeButton.addEventListener('click', deletePhoto);
  refreshSaved();
})();
