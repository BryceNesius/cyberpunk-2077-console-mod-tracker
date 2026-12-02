const $ = id => document.getElementById(id);
let data, days = [], catalogDays = [], activityDays = [], index = 0;
let view = 'catalog', tab = 'new', preferredTab = 'new';
try { preferredTab = localStorage.getItem('nc-tab') === 'updated' ? 'updated' : 'new'; } catch {}
const formatDate = date => !date ? 'Publication date unknown' : new Intl.DateTimeFormat('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
function relative(date) {
  const today = new Date().toISOString().slice(0,10);
  const difference = Math.round((Date.parse(today) - Date.parse(date))/86400000);
  return difference === 0 ? 'TODAY' : difference === 1 ? 'YESTERDAY' : difference > 1 ? `${difference} DAYS AGO` : 'UPCOMING';
}
function buildCatalogDays(mods) {
  const groups = new Map();
  for (const mod of mods) {
    if (mod.available === false) continue;
    const date = mod.publishedAt || '';
    if (!groups.has(date)) groups.set(date, {date, new: [], updated: []});
    groups.get(date).new.push(mod.id);
  }
  return [...groups.values()].sort((a, b) => b.date.localeCompare(a.date));
}

function selectView(nextView) {
  view = nextView;
  days = view === 'activity' ? activityDays : catalogDays;
  $('date-view').value = view;
  $('updated-tab').hidden = view === 'catalog';
  $('date-kind').textContent = view === 'activity' ? 'FIRST OBSERVED / UTC' : 'CATALOG PUBLICATION DATES';
  $('source-note').textContent = data.mode === 'catalog-preview'
    ? data.sourceNote
    : view === 'catalog'
      ? 'Currently available console mods grouped by mod.io publication date. Console approval dates are unavailable.'
      : 'Dates show when the tracker first observed changes to console mods.';
  selectDay(0);
}

function selectDay(value) {
  if (!days[value]) return;
  index = value;
  tab = view === 'catalog' ? 'new' : preferredTab;
  const day = days[index];
  if (!day[tab].length && day[tab === 'new' ? 'updated' : 'new'].length) tab = tab === 'new' ? 'updated' : 'new';
  render();
}
function render() {
  if (!days.length) return;
  const day = days[index];
  $('archive').innerHTML = days.map((d,i) => `<button class="archive-day ${i === index ? 'active' : ''}" data-index="${i}" ${i === index ? 'aria-current="date"' : ''}>${escapeHTML(formatDate(d.date))}<small>${view === 'catalog' ? `${d.new.length} listed` : `${d.new.length} new / ${d.updated.length} updated`}</small></button>`).join('');
  $('archive').querySelectorAll('button').forEach(button => button.addEventListener('click', () => {
    $('archive-drawer').close();
    selectDay(Number(button.dataset.index));
  }));
  $('current-date').textContent = formatDate(day.date);
  $('day-label').textContent = view === 'catalog' ? 'MOD.IO PUBLICATION' : `${index === 0 ? 'LATEST ENTRY / ' : ''}${relative(day.date)}`;
  $('older').disabled = index === days.length - 1;
  $('newer').disabled = index === 0;
  $('new-tab-label').textContent = view === 'catalog' ? 'LISTED MODS' : 'NEW MODS';
  $('new-count').textContent = day.new.length;
  $('updated-count').textContent = day.updated.length;
  for (const type of ['new','updated']) { $(type+'-tab').setAttribute('aria-selected',String(type === tab)); $(type+'-tab').tabIndex = type === tab ? 0 : -1; }
  $('mod-list').setAttribute('aria-labelledby',tab+'-tab');
  const map = new Map(data.mods.map(mod => [mod.id,mod]));
  const entries = day[tab].map(id => map.get(id)).filter(Boolean);
  $('mod-list').innerHTML = entries.length ? entries.map(mod => {
    const url = new URL(mod.url);
    if (url.protocol !== 'https:' || url.hostname !== 'mod.io') return '';
    const art = (mod.thumbnail || mod.image) && /^https:\/\//.test(mod.thumbnail || mod.image) ? `<img src="${escapeHTML(mod.thumbnail || mod.image)}" alt="" loading="lazy">` : `<span>${escapeHTML(mod.title.split(' ').map(x => x[0]).slice(0,2).join(''))}</span>`;
    return `<a class="mod-card" href="${escapeHTML(url.href)}" target="_blank" rel="noopener noreferrer" aria-label="Read about ${escapeHTML(mod.title)} on mod.io (opens in a new tab)"><div class="mod-art" aria-hidden="true">${art}</div><div><div class="card-meta"><span class="tag">${escapeHTML(mod.category)}</span>BY ${escapeHTML(mod.author)}</div><h4>${escapeHTML(mod.title)}</h4><p>${escapeHTML(mod.summary)}</p><div class="card-platforms">${escapeHTML(mod.platforms.length ? mod.platforms.join(' / ') : 'Console-tagged • check platform files')}${mod.available === false ? ' / No longer in current catalog' : ''}</div></div><span class="mod-out">MOD.IO</span></a>`;
  }).join('') : `<div class="empty"><b>${tab === 'new' ? 'No new mods on this date.' : 'No updates recorded.'}</b><p>${data.mode === 'catalog-preview' ? 'This preview includes verified catalog publications.<br>Update history will begin when live tracking is connected.' : 'Switch tabs or choose another day in the archive.'}</p></div>`;
  $('result-count').textContent = `${entries.length} ${entries.length === 1 ? 'ENTRY' : 'ENTRIES'} / ${view === 'catalog' ? 'CATALOG PUBLICATION' : 'DAILY TRANSMISSION'}`;
}
$('older').addEventListener('click',()=>selectDay(index+1));
$('newer').addEventListener('click',()=>selectDay(index-1));
$('date-view').addEventListener('change', event => selectView(event.target.value));
for (const type of ['new','updated']) {
  $(type+'-tab').addEventListener('click',()=> {
    if (view === 'catalog') return;
    tab = preferredTab = type;
    try { localStorage.setItem('nc-tab', tab); } catch {}
    render();
  });
  $(type+'-tab').addEventListener('keydown',event=> { if (view === 'activity' && ['ArrowLeft','ArrowRight','Home','End'].includes(event.key)) {event.preventDefault();const next=event.key==='Home'?'new':event.key==='End'?'updated':type==='new'?'updated':'new';$(next+'-tab').click();$(next+'-tab').focus();} });
}
$('archive-button').addEventListener('click', () => $('archive-drawer').showModal());
$('close-archive').addEventListener('click', () => $('archive-drawer').close());
$('archive-drawer').addEventListener('click', event => {
  const drawer = $('archive-drawer');
  if (event.target === drawer && event.clientX > drawer.getBoundingClientRect().right) drawer.close();
});
$('about-button').addEventListener('click',()=>$('about').showModal());
$('close-about').addEventListener('click',()=>$('about').close());
$('about').addEventListener('click',event=>{ if(event.target === $('about')) {const r=$('about').getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)$('about').close();} });
try {
 const response = await fetch('./data.json', {cache:'no-store'});
 if (!response.ok) throw new Error('Catalog request failed');
 data = await response.json();
 if (!data.days?.length || !Array.isArray(data.mods)) throw new Error('Invalid catalog');
 catalogDays = buildCatalogDays(data.mods);
 activityDays = data.mode === 'tracked'
   ? data.days.filter(day => !day.baseline && (day.new.length || day.updated.length)).sort((a,b) => b.date.localeCompare(a.date))
   : [];
 $('catalog-count').textContent = data.mods.filter(mod=>mod.available !== false).length;
 $('count-caption').textContent = data.mode === 'catalog-preview' ? 'Mods in this preview' : 'Active console mods';
 const checked = data.mode === 'catalog-preview' ? formatDate(data.checkedAt.slice(0,10)) : new Date(data.checkedAt).toLocaleString('en-US', {timeZone:'UTC',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'}) + ' UTC';
 $('checked-label').textContent = (data.mode === 'catalog-preview' ? 'Preview checked ' : 'Last successful sync ') + checked;
 $('about-data').textContent = data.sourceNote;
 $('date-view').hidden = !activityDays.length || !catalogDays.length;
 if (activityDays.length || catalogDays.length) selectView(activityDays.length ? 'activity' : 'catalog');
 else {
   $('source-note').textContent = 'The latest snapshot has no active console mods or recorded changes.';
   $('current-date').textContent = 'Catalog empty';
   $('older').disabled = $('newer').disabled = true;
 }
} catch(error) {
 $('source-note').textContent = 'Unable to load the catalog. Reload to retry; you can also browse mod.io from the Archive.';
 $('checked-label').textContent = 'Catalog unavailable';
 $('current-date').textContent = 'Signal unavailable';
 $('mod-list').innerHTML = '<div class="empty"><b>Connection interrupted.</b><p>Please reload to try again.</p></div>';
 $('older').disabled = $('newer').disabled = true;
}
