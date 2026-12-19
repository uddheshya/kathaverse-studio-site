import { request } from './transport.js';
import { localize, uiText } from './language.js';

let currentFilm = null;
const playerUrls = new WeakMap();
const esc = value => String(value ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const partSize = 384 * 1024;

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('kathaverse-films', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('films', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function databaseAction(mode, action) {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('films', mode);
      const result = action(tx.objectStore('films'));
      tx.oncomplete = () => resolve(result.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
export function fingerprint(project) {
  return JSON.stringify({
    style: project.style, language: project.language,
    characters: project.characters.map(({ name, description, voice }) => ({ name, description, voice })),
    story: project.story,
  });
}
export function getFilm() { return currentFilm; }
export async function loadFilm() {
  try {
    const film = await databaseAction('readonly', store => store.get('latest'));
    if (film?.blob instanceof Blob) {
      currentFilm = film;
      window.dispatchEvent(new Event('katha-film-changed'));
    }
  } catch { /* Playback still works for the current session. */ }
}
export async function saveFilm(blob, project, source) {
  currentFilm = {
    id: 'latest', blob, title: project.story.title || 'Kathaverse film',
    fingerprint: fingerprint(project), source, link: '',
  };
  try {
    await databaseAction('readwrite', store => store.put(currentFilm));
  } catch {
    currentFilm.sessionOnly = true;
  }
  window.dispatchEvent(new Event('katha-film-changed'));
  return currentFilm;
}
function shareUrl(id) {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('film', id);
  return url.href;
}
async function api(path, body) {
  const response = await request(path, body === undefined ? {} : {
    method: 'POST', body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'The studio could not complete the request.');
  return data;
}
function encode(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(binary);
}
function decode(text) {
  const binary = atob(text);
  return Uint8Array.from(binary, c => c.charCodeAt(0));
}
async function parallel(count, task, progress) {
  let next = 0, completed = 0;
  await Promise.all(Array.from({ length: Math.min(3, count) }, async () => {
    while (next < count) {
      const index = next++;
      await task(index);
      progress(++completed, count);
    }
  }));
}
async function publish(film, progress) {
  const mime = film.blob.type.startsWith('video/mp4') ? 'video/mp4' : 'video/webm';
  if (film.blob.size > 32 * 1024 * 1024)
    throw new Error('This video exceeds the 32 MB share limit. Download it locally instead.');
  const session = await api('/api/films/session', { title: film.title, mime, size: film.blob.size });
  if (session.partSize !== partSize) throw new Error('The upload format could not be confirmed.');
  await parallel(session.count, async index => {
    const bytes = new Uint8Array(await film.blob.slice(index * partSize, (index + 1) * partSize).arrayBuffer());
    await api('/api/films/' + session.id + '/parts/' + index, { token: session.token, data: encode(bytes) });
  }, (n, total) => progress(n, total));
  await api('/api/films/' + session.id + '/publish', { token: session.token });
  film.link = shareUrl(session.id);
  film.revokeToken = session.token;
  if (film.id === 'latest') {
    try { await databaseAction('readwrite', store => store.put(film)); } catch {}
  }
  return film.link;
}
async function copy(text) {
  if (navigator.clipboard?.writeText) {
    try { await navigator.clipboard.writeText(text); return true; } catch {}
  }
  try {
    const field = document.createElement('textarea');
    field.value = text;
    field.setAttribute('readonly', '');
    field.style.position = 'fixed';
    field.style.opacity = '0';
    document.body.append(field);
    field.select();
    const copied = document.execCommand('copy');
    field.remove();
    return copied;
  } catch {
    return false;
  }
}
function download(film) {
  const url = URL.createObjectURL(film.blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = (film.title.replace(/[^a-zA-Z0-9\u0900-\u097f_-]+/g, '-').slice(0, 70) || 'kathaverse-film') +
    (film.blob.type.startsWith('video/mp4') ? '.mp4' : '.webm');
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
function socialLinks(link, title) {
  return [
    ['WhatsApp', 'https://wa.me/?text=' + encodeURIComponent(title + ' ' + link)],
    ['LinkedIn', 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(link)],
    ['Email', 'mailto:?subject=' + encodeURIComponent(title) + '&body=' + encodeURIComponent(link)],
  ].map(([label, url]) => '<a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + label + '</a>').join('');
}
export function releasePlayer(container) {
  const url = container && playerUrls.get(container);
  if (url) { URL.revokeObjectURL(url); playerUrls.delete(container); }
}
export function mountPlayer(container, film) {
  if (!container || !film?.blob) return;
  releasePlayer(container);
  const playerUrl = URL.createObjectURL(film.blob);
  playerUrls.set(container, playerUrl);
  container.innerHTML =
    '<div class="film-player"><div class="mini-label">Film player</div><h3>' + esc(film.title) + '</h3>' +
    '<video controls playsinline preload="metadata" aria-label="Generated film"></video>' +
    '<p class="field-hint">' + esc(film.source) + (film.sessionOnly ? ' · Saved for this session only' : ' · Saved on this device') + '</p>' +
    '<div class="film-actions"><button class="primary" data-film="download">Download</button>' +
    '<button class="secondary" data-film="share">Share</button>' +
    '<button class="secondary" data-film="copy">Copy link</button></div>' +
    '<div class="publish-confirm" hidden><p>Publish this video to the studio? Anyone with the link can watch and download it.</p>' +
    '<div class="film-actions"><button class="primary" data-film="publish">Create share link</button>' +
    '<button class="secondary" data-film="cancel">Cancel</button></div></div>' +
    (film.revokeToken ? '<button class="subtle render-button" data-film="revoke">Revoke share link</button>' +
      '<div class="publish-confirm revoke-confirm" hidden><p>Disable this public link?</p><div class="film-actions">' +
      '<button class="secondary" data-film="confirm-revoke">Confirm revoke</button>' +
      '<button class="subtle" data-film="cancel-revoke">Cancel</button></div></div>' : '') +
    '<div class="share-url" hidden><label class="field-label" for="film-share-url">Share link</label>' +
    '<div class="share-url-row"><input id="film-share-url" type="url" readonly><button class="secondary" data-film="copy">Copy link</button></div>' +
    '<p class="field-hint">If copy is blocked, tap the link and choose Copy.</p></div>' +
    '<div class="share-links" hidden></div><p class="field-hint film-message" role="status"></p></div>';
  const root = container.querySelector('.film-player');
  root.querySelector('video').src = playerUrl;
  const notice = root.querySelector('.film-message');
  const confirm = root.querySelector('.publish-confirm');
  const links = root.querySelector('.share-links');
  const shareUrlBox = root.querySelector('.share-url');
  const shareUrlField = root.querySelector('#film-share-url');
  const showLinks = () => {
    if (!film.link) return;
    links.innerHTML = socialLinks(film.link, film.title);
    links.hidden = false;
    shareUrlField.value = film.link;
    shareUrlBox.hidden = false;
  };
  const refreshPlayer = message => {
    const target = container.isConnected ? container : document.querySelector('#film-output');
    if (!target) return;
    mountPlayer(target, film);
    target.querySelector('.film-message').textContent = message;
    localize(target);
    return target.querySelector('.film-player');
  };
  showLinks();
  let intent = 'share';
  root.addEventListener('click', async event => {
    const button = event.target.closest('[data-film]');
    if (!button) return;
    const action = button.dataset.film;
    try {
      if (action === 'download') return download(film);
      if (action === 'cancel') { confirm.hidden = true; return; }
      if (action === 'revoke') { root.querySelector('.revoke-confirm').hidden = false; return; }
      if (action === 'cancel-revoke') { root.querySelector('.revoke-confirm').hidden = true; return; }
      if (action === 'confirm-revoke') {
        button.disabled = true;
        const id = new URL(film.link).searchParams.get('film');
        await api('/api/films/' + encodeURIComponent(id) + '/revoke', { token: film.revokeToken });
        film.link = '';
        delete film.revokeToken;
        if (film.id === 'latest') {
          try { await databaseAction('readwrite', store => store.put(film)); } catch {}
        }
        refreshPlayer('Share link revoked.');
        return;
      }
      if (action === 'share' || action === 'copy') {
        intent = action;
        if (!film.link) {
          confirm.querySelector('p').textContent = uiText(
            'To make a share link, the video will be uploaded. Anyone with the link can watch and download it.',
            'शेयर लिंक बनाने के लिए वीडियो अपलोड होगा। लिंक वाला कोई भी व्यक्ति इसे देख और डाउनलोड कर सकेगा।'
          );
          confirm.querySelector('[data-film="publish"]').textContent = uiText(
            action === 'copy' ? 'Create link & copy' : 'Create link, then share',
            action === 'copy' ? 'लिंक बनाकर कॉपी करें' : 'लिंक बनाकर शेयर करें'
          );
          confirm.hidden = false;
          localize(confirm);
          return;
        }
        if (action === 'share' && navigator.share) {
          try {
            await navigator.share({ title: film.title, url: film.link });
            notice.textContent = uiText('Share sheet opened.', 'शेयर विकल्प खुल गए।');
          } catch (e) {
            if (e.name === 'AbortError') {
              notice.textContent = uiText('Share cancelled.', 'शेयर रद्द किया।');
            } else {
              const copied = await copy(film.link);
              notice.textContent = uiText(copied ? 'Share link copied.' : 'Tap the link, then copy it.', copied ? 'शेयर लिंक कॉपी हो गया।' : 'लिंक पर टैप करके कॉपी करें।');
              if (!copied) { shareUrlBox.hidden = false; shareUrlField.focus(); shareUrlField.select(); }
            }
          }
        } else {
          const copied = await copy(film.link);
          notice.textContent = uiText(copied ? 'Share link copied.' : 'Tap the link, then copy it.', copied ? 'शेयर लिंक कॉपी हो गया।' : 'लिंक पर टैप करके कॉपी करें।');
          if (!copied) { shareUrlBox.hidden = false; shareUrlField.focus(); shareUrlField.select(); }
        }
        return;
      }
      if (action === 'publish') {
        button.disabled = true;
        confirm.hidden = true;
        await publish(film, (uploaded, total) => {
          notice.textContent = uiText('Uploading ' + uploaded + ' / ' + total, 'अपलोड हो रहा है ' + uploaded + ' / ' + total);
        });
        showLinks();
        if (intent === 'copy') {
          const copied = await copy(film.link);
          const player = refreshPlayer(uiText(copied ? 'Share link copied.' : 'Link ready. Tap the field to copy it.', copied ? 'शेयर लिंक कॉपी हो गया।' : 'लिंक तैयार है। कॉपी करने के लिए फ़ील्ड पर टैप करें।'));
          if (!copied && player) {
            const field = player.querySelector('#film-share-url');
            field?.focus();
            field?.select();
          }
        } else {
          let message;
          if (navigator.share) {
            try {
              await navigator.share({ title: film.title, url: film.link });
              message = uiText('Share sheet opened.', 'शेयर विकल्प खुल गए।');
            } catch (shareError) {
              if (shareError?.name === 'AbortError') {
                message = uiText('Share cancelled. The link is ready below.', 'शेयर रद्द हुआ। लिंक नीचे तैयार है।');
              } else {
                const copied = await copy(film.link);
                message = uiText(copied ? 'Share link copied.' : 'Link ready. Tap the field to copy it.', copied ? 'शेयर लिंक कॉपी हो गया।' : 'लिंक तैयार है। कॉपी करने के लिए फ़ील्ड पर टैप करें।');
              }
            }
          } else {
            const copied = await copy(film.link);
            message = uiText(copied ? 'Share link copied.' : 'Link ready. Tap the field to copy it.', copied ? 'शेयर लिंक कॉपी हो गया।' : 'लिंक तैयार है। कॉपी करने के लिए फ़ील्ड पर टैप करें।');
          }
          const player = refreshPlayer(message);
          if (message.includes('Tap the field') || message.includes('फ़ील्ड पर टैप')) {
            const field = player?.querySelector('#film-share-url');
            field?.focus();
            field?.select();
          }
        }
      }
    } catch (error) {
      notice.textContent = error.message || 'Could not share this film.';
      if (action === 'publish') confirm.hidden = false;
    } finally { button.disabled = false; }
  });
  localize(root);
}
export async function openSharedFilm() {
  const id = new URL(location.href).searchParams.get('film');
  if (!id) return false;
  document.body.classList.add('shared-film-view');
  const root = document.createElement('main');
  root.className = 'shared-film-page';
  root.innerHTML = '<div class="mini-label">Kathaverse Studio</div><h1>Shared film</h1>' +
    '<p class="field-hint" role="status">Loading video…</p><div id="shared-player"></div>';
  document.body.append(root);
  const status = root.querySelector('[role="status"]');
  try {
    const meta = await api('/api/films/' + encodeURIComponent(id));
    const parts = new Array(meta.count);
    await parallel(meta.count, async i => {
      const part = await api('/api/films/' + encodeURIComponent(id) + '/parts/' + i);
      parts[i] = decode(part.data);
    }, (n, total) => { status.textContent = 'Loading video ' + n + ' / ' + total; });
    const film = {
      title: meta.title, source: 'Shared film',
      blob: new Blob(parts, { type: meta.mime }), link: shareUrl(id),
    };
    if (film.blob.size !== meta.size) throw new Error('The shared video is incomplete.');
    root.querySelector('h1').textContent = film.title;
    status.textContent = '';
    mountPlayer(root.querySelector('#shared-player'), film);
  } catch (error) {
    status.textContent = error.message || 'This shared film could not be opened.';
  }
  const back = document.createElement('a');
  const url = new URL(location.href);
  url.searchParams.delete('film');
  back.href = url.href;
  back.textContent = 'Open studio';
  root.append(back);
  localize(root);
  return true;
}
