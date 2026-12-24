const list = document.querySelector('#videos');
const copyButton = document.querySelector('#copy');
const selectAll = document.querySelector('#select-all');
const count = document.querySelector('#count');
let videos = [];

function shellQuote(value) { return `'${String(value).replaceAll("'", "'\\''")}'`; }
function safeFilename(value) {
  const cleaned = value.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').trim().replace(/\.+$/g, '');
  return (cleaned || 'video').slice(0, 120) + '.mp4';
}
function metadataArgs(video) {
  const entries = video.info || [];
  const get = name => entries.find(([key]) => key === name)?.[1] || '';
  const title = get('data-display_title') || get('data-video_title');
  const tags = [];
  if (title) tags.push(['title', title]);
  entries.forEach(([name, value]) => {
    const key = name.replace(/^data-/, '').replace(/[^a-zA-Z0-9_-]/g, '_').toLowerCase();
    if (key && key !== 'display_title' && key !== 'video_title') tags.push([key, value]);
  });
  return tags.map(([key, value]) => `-metadata ${shellQuote(`${key}=${value}`)}`).join(' ');
}
function selected() { return [...list.querySelectorAll('input[type=checkbox]:checked')].map(input => videos[Number(input.dataset.index)]); }
function updateSelection() {
  const chosen = selected();
  document.querySelector('#status').textContent = '';
  copyButton.disabled = chosen.length === 0;
  selectAll.checked = videos.length > 0 && chosen.length === videos.length;
  selectAll.indeterminate = chosen.length > 0 && chosen.length < videos.length;
  copyButton.textContent = chosen.length > 1 ? `Copy ${chosen.length} FFmpeg commands` : 'Copy FFmpeg command';
}
function render() {
  list.replaceChildren();
  count.textContent = `${videos.length} found`;
  if (!videos.length) {
    const empty = document.createElement('p'); empty.className = 'empty';
    empty.textContent = 'No M3U8 streams found in player configuration.';
    list.append(empty); updateSelection(); return;
  }
  videos.forEach((video, index) => {
    const card = document.createElement('label'); card.className = 'card';
    const check = document.createElement('input'); check.type = 'checkbox'; check.dataset.index = index; check.addEventListener('change', updateSelection);
    const thumbnail = typeof video.thumbnail === 'string' ? video.thumbnail.trim() : '';
    if (thumbnail) {
      card.classList.add('has-thumbnail');
      const image = document.createElement('img'); image.className = 'thumb'; image.alt = ''; image.src = thumbnail;
      image.onerror = () => { image.remove(); card.classList.remove('has-thumbnail'); };
      card.append(check, image);
    } else {
      card.append(check);
    }
    const details = document.createElement('div'); details.className = 'details';
    const title = document.createElement('div'); title.className = 'title'; title.textContent = video.title;
    const meta = document.createElement('div'); meta.className = 'meta-table';
    (video.info || []).forEach(([name, value]) => {
      const row = document.createElement('div'); row.className = 'info-row';
      const key = document.createElement('span'); key.className = 'info-key'; key.textContent = name;
      const val = document.createElement('span'); val.className = 'info-value'; val.textContent = value;
      row.append(key, val); meta.append(row);
    });
    const url = document.createElement('div'); url.className = 'url'; url.title = video.url; url.textContent = video.url;
    details.append(title, meta, url); card.append(details); list.append(card);
  });
  updateSelection();
}
async function scan() {
  list.innerHTML = '<p class="empty">Looking for video streams…</p>';
  document.querySelector('#status').textContent = '';
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    const result = await chrome.tabs.sendMessage(tab.id, { type: 'SCAN_M3U8' });
    videos = result?.videos || [];
  } catch (_) {
    videos = [];
    list.innerHTML = '<p class="empty">This page could not be scanned. Try reloading it and opening the extension again.</p>';
  }
  render();
}
selectAll.addEventListener('change', () => { list.querySelectorAll('input[type=checkbox]').forEach(input => { input.checked = selectAll.checked; }); updateSelection(); });
document.querySelector('#refresh').addEventListener('click', scan);
copyButton.addEventListener('click', async () => {
  const chosen = selected();
  const filenameBases = chosen.map(video => safeFilename(video.title).replace(/\.mp4$/i, ''));
  const baseCounts = new Map();
  filenameBases.forEach(name => baseCounts.set(name, (baseCounts.get(name) || 0) + 1));
  const seen = new Map();
  const commands = chosen.map((video, index) => {
    const metadata = metadataArgs(video);
    const base = filenameBases[index];
    const duplicateIndex = (seen.get(base) || 0) + 1;
    seen.set(base, duplicateIndex);
    const filename = `${base}${baseCounts.get(base) > 1 ? `(${duplicateIndex})` : ''}.mp4`;
    return `ffmpeg -i ${shellQuote(video.url)} -c copy${metadata ? ` ${metadata}` : ''} ${shellQuote(filename)}`;
  });
  try { await navigator.clipboard.writeText(commands.join('\n')); document.querySelector('#status').textContent = `${commands.length} command${commands.length === 1 ? '' : 's'} copied to clipboard.`; }
  catch (_) { document.querySelector('#status').textContent = 'Could not access the clipboard.'; }
});
scan();
