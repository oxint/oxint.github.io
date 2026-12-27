// /projeler/ sayfasının arayüz kodu: proje arşivi ve her projenin ayrıntı sayfası.
// Adres ?p=<proje-id> ise ayrıntı, değilse arşiv gösterilir. Veriler projects.json'dan gelir.
// Değiştirdikten sonra `npm run build` çalıştır.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ScrambleTextPlugin } from 'gsap/ScrambleTextPlugin';
import Lenis from 'lenis';
import { I18N } from './i18n.js';

gsap.registerPlugin(ScrollTrigger, ScrambleTextPlugin);

const LINKS = {
  linkedin: 'https://www.linkedin.com/in/serkan-colak-sec',
  github: 'https://github.com/oxint',
};

const root = document.documentElement;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const motionOK = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const state = {
  lang: root.lang === 'en' ? 'en' : 'tr',
  theme: root.dataset.theme === 'light' ? 'light' : 'dark',
  projects: [],
  configError: false,
  scene: null,
  topo: null,
  lenis: null,
  current: null,
  triggers: [],
  step: -1,
  rowActive: -1,
  dossierShown: 0,
  rendered: false,
};

/* ---------- yardımcılar ---------- */
function t(key, vars) {
  let s = I18N[state.lang]?.[key] ?? I18N.tr[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
}
const tv = (v, lang = state.lang) => (v && typeof v === 'object' && !Array.isArray(v) ? (v[lang] ?? v.tr ?? '') : (v ?? ''));

function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

function svg(markup, cls = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24');
  s.setAttribute('aria-hidden', 'true');
  if (cls) s.setAttribute('class', cls);
  s.innerHTML = markup;
  return s;
}
const ICON = {
  ext: '<path d="M14 5h5v5M19 5l-8 8M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  down: '<path d="M12 5v14M6 13l6 6 6-6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.7 4.7l1.6 1.6M17.7 17.7l1.6 1.6M2.5 12h2.2M19.3 12h2.2"/>',
  lang: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>',
  home: '<path d="M4 11l8-6.5 8 6.5M6.5 9.5V19h11V9.5"/>',
  layers: '<path d="M12 4l8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
};

// Site kökündeki dosyalar (images/..., projects.json) bu sayfa /projeler/ altında olduğu için kökten çözülür.
function assetUrl(u) {
  if (!u) return null;
  try {
    const x = /^https?:\/\//i.test(u) ? new URL(u) : new URL(String(u).replace(/^\.?\//, ''), `${location.origin}/`);
    return x.protocol === 'https:' || x.origin === location.origin ? x.href : null;
  } catch { return null; }
}
const safeUrl = (u) => {
  try { const x = new URL(u); return x.protocol === 'https:' ? x.href : null; } catch { return null; }
};

const slugify = (s) => String(s || '').toLocaleLowerCase('tr')
  .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

// Bilgi güvenliği renk çarkının takımları. projects.json'da "team" yazılmazsa akıştan tahmin edilir.
const TEAMS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'white'];
const TEAM_ALIAS = { kirmizi: 'red', turuncu: 'orange', sari: 'yellow', yesil: 'green', mavi: 'blue', mor: 'purple', beyaz: 'white' };
function teamOf(raw, flow) {
  const k = slugify(raw.team || '');
  if (TEAMS.includes(k)) return k;
  if (TEAM_ALIAS[k]) return TEAM_ALIAS[k];
  const tones = flow.map((n) => n.tone);
  return tones.includes('threat') && tones.includes('alert') ? 'purple' : 'blue';
}

const STATUS = { done: 'done', 'tamamlandı': 'done', completed: 'done', wip: 'wip', 'devam ediyor': 'wip', 'in progress': 'wip' };

function normalize(raw, i) {
  const p = { ...raw };
  p.id = raw.id ? slugify(raw.id) : (slugify(tv(raw.title, 'tr')) || `proje-${i + 1}`);
  p.statusKey = STATUS[String(raw.status || '').toLowerCase()] || '';
  p.flow = Array.isArray(raw.flow) ? raw.flow.filter((n) => n && n.name) : [];
  p.team = teamOf(raw, p.flow);
  p.aliases = (Array.isArray(raw.aliases) ? raw.aliases : []).map(slugify).filter(Boolean);
  // Bir proje aşamalara ayrılabilir (ör. kurulum tamamlandı, alarm sistemi devam ediyor). Adımlar "phase" ile bağlanır.
  p.phases = (Array.isArray(raw.phases) ? raw.phases : [])
    .filter((x) => x && x.title)
    .map((x, k) => ({ ...x, id: slugify(x.id || '') || `asama-${k + 1}`, statusKey: STATUS[String(x.status || '').toLowerCase()] || '' }));
  return p;
}

// Projenin aşamaları: işaret, ad ve durum. Arşiv kartında ve proje sayfasının girişinde gösterilir.
function phaseList(p) {
  if (!p.phases?.length) return null;
  return h('ol', { class: 'pj-phases', 'aria-label': t('pj.phases') },
    p.phases.map((ph) => h('li', { class: `is-${ph.statusKey || 'done'}` },
      h('i', { 'aria-hidden': 'true' }),
      h('span', {}, tv(ph.title)),
      ph.statusKey ? h('em', {}, t(`status.${ph.statusKey}`)) : null)));
}

function stepsOf(p) {
  if (Array.isArray(p.steps) && p.steps.length) return p.steps;
  return p.flow.map((n, i) => ({ title: n.name, text: n.role, focus: [i], tone: n.tone }));
}

const urlFor = (p) => `./?p=${encodeURIComponent(p.id)}`;

function statusChip(p) {
  if (!p.statusKey) return null;
  return h('span', { class: `status status-${p.statusKey}` }, h('i', { 'aria-hidden': 'true' }), t(`status.${p.statusKey}`));
}

// Kod bloklarında {hl:8080} gibi işaretler renklendirilir: hl, err, key, tag, dim, str, alert, prompt.
const TOKEN = /\{(hl|err|key|tag|dim|str|alert|prompt):([^{}]*)\}/g;
function codeNodes(body) {
  const out = [];
  let last = 0;
  String(body).replace(TOKEN, (m, cls, text, at) => {
    if (at > last) out.push(document.createTextNode(body.slice(last, at)));
    out.push(h('span', { class: `tk-${cls}` }, text));
    last = at + m.length;
    return m;
  });
  if (last < body.length) out.push(document.createTextNode(body.slice(last)));
  return out;
}
function renderCode(c) {
  const body = c && String(tv(c.body) || '');
  if (!body) return null;
  return h('figure', { class: 'code' },
    h('figcaption', {}, h('span', { class: 'cap-icon', 'aria-hidden': 'true' }, c.icon || '>_'), tv(c.title)),
    h('pre', {}, h('code', {}, codeNodes(body))));
}

function archFlow(p) {
  if (!p.flow.length) return null;
  const items = [];
  p.flow.forEach((n, i) => {
    const tone = ['threat', 'alert'].includes(n.tone) ? ` is-${n.tone}` : '';
    items.push(h('li', { class: `arch-node${tone}` }, h('b', {}, tv(n.name)), n.role ? h('span', {}, tv(n.role)) : null));
    if (i < p.flow.length - 1) {
      const label = tv(p.flowLabels?.[i]);
      items.push(h('li', { class: `arch-edge${n.tone === 'threat' ? ' is-block' : ''}`, 'aria-hidden': label ? null : 'true' }, label ? h('span', {}, label) : null));
    }
  });
  return h('ol', { class: 'arch' }, items);
}

function linkButtons(p, primaryFirst = false) {
  const out = [];
  (p.links || []).forEach((l, i) => {
    const url = safeUrl(l.url);
    if (url) out.push(h('a', { class: `btn ${primaryFirst && i === 0 ? 'btn-primary' : 'btn-ghost'}`, href: url, target: '_blank', rel: 'noopener' }, tv(l.label), svg(ICON.ext)));
  });
  if (p.repo && safeUrl(p.repo)) out.push(h('a', { class: 'btn btn-ghost', href: safeUrl(p.repo), target: '_blank', rel: 'noopener' }, t('case.source'), svg(ICON.ext)));
  return out;
}

/* ---------- dil ve tema ---------- */
function applyStatic() {
  root.lang = state.lang;
  $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  $$('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  $$('[data-i18n-ph]').forEach((el) => el.setAttribute('placeholder', t(el.dataset.i18nPh)));
  $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang)));
  $('#theme-btn')?.setAttribute('aria-label', t(state.theme === 'dark' ? 'theme.toLight' : 'theme.toDark'));
  $('meta[name="theme-color"]')?.setAttribute('content', state.theme === 'dark' ? '#070d18' : '#eef3f8');
}

function setLang(lang) {
  if (lang === state.lang) return;
  state.lang = lang;
  try { localStorage.setItem('lang', lang); } catch {}
  applyStatic();
  const y = window.scrollY;
  render({ keepScene: true });
  window.scrollTo(0, y);
  state.lenis?.scrollTo(y, { immediate: true, force: true });
  ScrollTrigger.refresh();
}

function setTheme(theme) {
  state.theme = theme;
  root.dataset.theme = theme;
  try { localStorage.setItem('theme', theme); } catch {}
  applyStatic();
  state.scene?.setTheme(theme);
}
const toggleTheme = () => setTheme(state.theme === 'dark' ? 'light' : 'dark');
const toggleLang = () => setLang(state.lang === 'tr' ? 'en' : 'tr');

/* ---------- kaydırma ve yönlendirme ---------- */
function setupScroll() {
  if (motionOK) {
    const lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 0.95 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    state.lenis = lenis;
  }
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a');
    if (!a) return;
    const href = a.getAttribute('href') || '';
    if (href.startsWith('#')) {
      const target = $(href);
      if (!target) return;
      e.preventDefault();
      scrollToEl(target);
      return;
    }
    if (a.hasAttribute('data-route')) {
      e.preventDefault();
      navigate(href);
    }
  });
  window.addEventListener('popstate', () => route(true));
}

function scrollToEl(el) {
  if (state.lenis) state.lenis.scrollTo(el, { offset: 0, duration: 1.3 });
  else el.scrollIntoView({ behavior: motionOK ? 'smooth' : 'auto' });
}

function navigate(href) {
  const url = new URL(href, location.href);
  if (url.pathname !== location.pathname) { location.href = url.href; return; }
  if (url.search === location.search) { window.scrollTo(0, 0); return; }
  history.pushState(null, '', url.pathname + url.search);
  route(true);
}

function currentProject() {
  const id = new URLSearchParams(location.search).get('p');
  if (!id) return { kind: 'archive' };
  const key = slugify(id);
  // eski adresler (birleştirilen projeler) yeni projeye gider
  const p = state.projects.find((x) => x.id === key) || state.projects.find((x) => x.aliases.includes(key));
  if (p && p.id !== key) history.replaceState(null, '', `${location.pathname}?p=${encodeURIComponent(p.id)}${location.hash}`);
  return p ? { kind: 'detail', project: p } : { kind: 'missing' };
}

function killTriggers() {
  state.triggers.forEach((tr) => tr.kill());
  state.triggers = [];
}

function route(animate) {
  const go = () => {
    killTriggers();
    state.current = currentProject();
    render({ fresh: true });
    if (state.lenis) state.lenis.scrollTo(0, { immediate: true, force: true });
    window.scrollTo(0, 0);
    ScrollTrigger.refresh();
  };
  if (!animate || !motionOK || !state.rendered) { go(); return; }
  const parts = ['#view', '#icerik'];
  gsap.to(parts, {
    autoAlpha: 0, y: -10, duration: 0.28, ease: 'power2.in',
    onComplete: () => {
      go();
      gsap.fromTo(parts, { autoAlpha: 0, y: 18 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: 'power3.out', clearProps: 'transform,opacity,visibility' });
    },
  });
}

/* ---------- arşiv: sistem dolabı ---------- */
const teamName = (k) => t(`team.${k}.name`);
const pad2 = (n) => String(n).padStart(2, '0');
const opId = (i) => `OP-${pad2(i + 1)}`;
// Dolaptaki yuvalar topo.js'teki dizilimle aynıdır: üstte 3U ağ donanımı, sonra 2U'luk proje cihazları,
// ardından 2U boş yuva, 1U havalandırma ve 2U UPS.
const rackSize = () => 8 + state.projects.length * 2;
const slotLabel = (top) => `U${pad2(top - 1)}–${pad2(top)}`;
const slotOf = (i) => slotLabel(rackSize() - 3 - i * 2);

function setTeamVar(k) {
  root.style.setProperty('--team', `var(--t-${k || 'blue'})`);
  root.dataset.team = k || '';
}

function chainOf(p) {
  if (!p.flow.length) return null;
  return h('ol', { class: 'pj-chain', 'aria-label': tv(p.flowTitle) || t('case.arch') },
    p.flow.map((n) => h('li', { class: ['threat', 'alert'].includes(n.tone) ? `is-${n.tone}` : null }, tv(n.name))));
}

const cmdLine = (cmd) => h('p', { class: 'pj-cmd', 'aria-hidden': 'true' }, h('span', {}, 'root@oxint:~#'), ` ${cmd}`);

function dossierFor(p, i) {
  return h('article', { class: `pj-doss${i === 0 ? ' is-on' : ''}`, 'data-i': i, style: i === 0 ? null : '--dy: 34px' },
    h('div', { class: 'pj-doss-bar' },
      h('span', { class: 'pj-doss-id' }, opId(i)),
      h('span', {}, slotOf(i)),
      h('span', { class: 'pj-doss-n' }, t('pj.of', { i: i + 1, n: state.projects.length }))),
    h('div', { class: 'pj-doss-body' },
      cmdLine(`show ${opId(i).toLowerCase()}`),
      h('h2', { class: 'pj-doss-title' }, tv(p.title)),
      h('p', { class: 'pj-doss-sum' }, tv(p.summary)),
      chainOf(p),
      phaseList(p),
      h('div', { class: 'pj-doss-foot' },
        h('a', { class: 'btn btn-primary pj-doss-go', href: urlFor(p), 'data-route': true }, h('span', {}, t('pj.dossier.open')), svg(ICON.arrow)),
        h('span', { class: 'pj-doss-meta' },
          p.phases.length ? null : statusChip(p),
          h('span', { class: 'pj-teamchip', style: `--c: var(--t-${p.team})` }, h('i', { 'aria-hidden': 'true' }), h('b', {}, teamName(p.team)))))));
}

function renderArchive() {
  document.title = t('pj.meta.title');
  $('meta[name="description"]')?.setAttribute('content', t('pj.meta.desc'));
  root.dataset.view = 'archive';
  setTeamVar(null);
  const n = state.projects.length;

  const inventory = h('div', { class: 'pj-inv', 'data-intro': true },
    cmdLine('rack status'),
    h('ol', { class: 'pj-inv-list', 'aria-label': t('pj.inv.label') },
      state.projects.map((p, i) => h('li', {},
        h('button', {
          type: 'button', class: 'pj-inv-row', 'data-i': i,
          onpointerenter: () => hoverInv(i), onpointerleave: () => hoverInv(-1),
          onfocus: () => hoverInv(i), onblur: () => hoverInv(-1),
          onclick: () => pickProject(i),
        },
        h('span', { class: 'pj-inv-u' }, slotOf(i)),
        h('span', { class: 'pj-inv-id' }, opId(i)),
        h('span', { class: 'pj-inv-name' }, tv(p.short) || tv(p.title)),
        h('span', { class: `pj-inv-st is-${p.statusKey === 'wip' ? 'wip' : 'done'}` }, p.statusKey ? t(`status.${p.statusKey}`) : '')))),
      h('li', { class: 'pj-inv-empty' },
        h('span', { class: 'pj-inv-u' }, slotLabel(rackSize() - 3 - n * 2)),
        h('span', { class: 'pj-inv-id' }, '--'),
        h('span', { class: 'pj-inv-name' }, t('pj.slot')))));

  const hero = h('section', { class: 'pj-hero pj-rhero', 'aria-labelledby': 'pj-title' },
    h('div', { class: 'pj-hero-copy' },
      h('h1', { class: 'pj-title', id: 'pj-title', 'data-intro': true }, h('span', { class: 'hn-line' }, t('pj.title'))),
      h('p', { class: 'pj-lede', 'data-intro': true }, t('pj.lede')),
      inventory),
    n ? h('a', { class: 'scroll-cue', href: '#pj-dial', 'data-intro': true }, h('span', {}, t('hero.scroll')), h('i', { 'aria-hidden': 'true' })) : null);

  let dial;
  if (state.configError) {
    dial = h('section', { class: 'pj-dial-error' }, h('p', { class: 'notice' }, t('projects.error')));
  } else if (n) {
    dial = h('section', { class: 'pj-dial', id: 'pj-dial', 'aria-label': t('pj.dial.label'), style: `--n: ${n}` },
      h('div', { class: 'pj-dial-sticky' },
        h('div', { class: 'pj-dossier', id: 'pj-dossier' }, state.projects.map((p, i) => dossierFor(p, i))),
        h('ol', { class: 'pj-ticks', 'aria-hidden': 'true' },
          state.projects.map((p, i) => h('li', {}, h('span', {}, opId(i)), h('b', {}, tv(p.short) || tv(p.title))))),
        h('p', { class: 'pj-pickhint' }, t('pj.pickHint'))));
  }
  $('#view').replaceChildren(hero, dial || '');

  // sahnenin altında: bütün projelerin listesi (WebGL olmasa da her şey buradan açılır)
  const after = [];
  if (n) {
    after.push(h('section', { class: 'section pj-index', 'aria-labelledby': 'idx-title' },
      h('h2', { class: 'pj-h2', id: 'idx-title' }, t('pj.index.title')),
      h('ol', { class: 'pj-idx' }, state.projects.map((p, i) => h('li', {},
        h('a', { class: 'pj-idx-row', href: urlFor(p), 'data-route': true },
          h('span', { class: 'pj-idx-n' }, opId(i)),
          h('span', { class: 'pj-idx-main' },
            h('span', { class: 'pj-idx-title' }, tv(p.title)),
            h('span', { class: 'pj-idx-sum' }, tv(p.summary))),
          h('span', { class: 'pj-idx-team', style: `--c: var(--t-${p.team})` }, h('i', { 'aria-hidden': 'true' }), teamName(p.team)),
          h('span', { class: 'pj-idx-status' }, statusChip(p)),
          h('span', { class: 'pj-idx-go', 'aria-hidden': 'true' }, svg(ICON.arrow))))))));
  }
  $('#icerik').replaceChildren(...after);
  $('#icerik').hidden = !after.length;
  $('#rail').replaceChildren();
  root.classList.remove('has-rail');
}

function archiveItems() {
  return state.projects.map((p) => ({
    name: tv(p.short) || tv(p.title),
    sub: p.statusKey ? t(`status.${p.statusKey}`) : '',
    status: p.statusKey,
    team: p.team,
  }));
}
const rackInfo = () => ({ slot: t('pj.slot') });

// Envanterde bir satıra gelince o cihaz kızaktan biraz dışarı çıkar.
function hoverInv(i) {
  if (state.current?.kind !== 'archive') return;
  $$('.pj-inv-row').forEach((b, k) => b.classList.toggle('is-on', k === i));
  state.scene?.hover(i);
}

// Satıra tıklayınca sayfa o projenin durağına kayar.
function pickProject(i) {
  const tr = state.triggers.find((x) => x.vars?.id === 'dial');
  if (!tr) { navigate(urlFor(state.projects[i])); return; }
  const n = state.projects.length;
  const y = tr.start + ((i + 0.5) / n) * (tr.end - tr.start);
  if (state.lenis) state.lenis.scrollTo(y, { duration: 1.4 });
  else window.scrollTo({ top: y, behavior: motionOK ? 'smooth' : 'auto' });
}

// Kartlar aynı yerde üst üste durur (kutu en uzun kart kadar yer tutar), geçişi CSS yapar.
// DOM'a eleman eklenip çıkarılmadığı için kutu boyu oynamaz, hızlı ileri geri kaydırmada da yarım kart kalmaz.
function swapDossier(i) {
  const cards = $$('#pj-dossier > .pj-doss');
  cards.forEach((c, k) => {
    c.classList.toggle('is-on', k === i);
    c.style.setProperty('--dy', k === i ? '0px' : k < i ? '-28px' : '34px');
  });
  const title = cards[i]?.querySelector('.pj-doss-title');
  if (title && motionOK) {
    gsap.killTweensOf(title);
    const text = title.dataset.text || (title.dataset.text = title.textContent);
    title.textContent = text;
    title.style.height = '';
    // karışık harfler satırı uzatıp kartı oynatmasın: efekt boyunca başlığın yüksekliği sabit
    title.style.height = `${title.offsetHeight}px`;
    title.style.overflow = 'hidden';
    gsap.to(title, {
      duration: 0.9, delay: 0.1, scrambleText: { text, chars: '01<>/#$%&*+=?', revealDelay: 0.25, speed: 0.8 },
      onComplete: () => { title.style.height = ''; title.style.overflow = ''; },
    });
  }
}

function setArcActive(i) {
  if (state.rowActive === i) return;
  state.rowActive = i;
  root.dataset.arc = String(i);
  const p = state.projects[i];
  $$('.pj-ticks li').forEach((li, k) => li.classList.toggle('is-active', k === i));
  if (p && state.dossierShown !== i) {
    swapDossier(i);
    state.dossierShown = i;
  }
  state.scene?.focusItem(i);
}

function buildArchiveTriggers() {
  killTriggers();
  state.rowActive = -2;
  state.dossierShown = 0;
  const dial = $('#pj-dial');
  const n = state.projects.length;
  if (dial && n) {
    state.triggers.push(ScrollTrigger.create({
      id: 'dial', trigger: dial, start: 'top 60%', end: 'bottom bottom',
      onUpdate: (self) => setArcActive(Math.min(n - 1, Math.floor(self.progress * n * 0.9999))),
      onLeaveBack: () => setArcActive(-1),
    }));
  }
  setArcActive(-1);
}

// Fareyle dolaptaki bir cihaza gelince kızaktan çıkar, tıklayınca proje açılır.
function setupPick() {
  if (!matchMedia('(pointer: fine)').matches) return;
  let hov = -1;
  const canvas = $('#scene');
  const clear = () => {
    if (hov === -1) return;
    hov = -1;
    state.scene?.hover(-1);
    root.classList.remove('pj-picking');
  };
  window.addEventListener('pointermove', (e) => {
    const s = state.scene;
    if (!s || s.mode !== 'archive' || state.current?.kind !== 'archive') { clear(); return; }
    if (e.target.closest?.('.pj-inv')) return;
    const blocked = e.target.closest?.('a, button, input, dialog, .nav, .pj-doss, .pj-hero-copy, .pj-after, .footer');
    let i = -1;
    if (!blocked) {
      const r = canvas.getBoundingClientRect();
      if (e.clientY >= r.top && e.clientY <= r.bottom) i = s.pick(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1));
    }
    if (i === hov) return;
    hov = i;
    s.hover(i);
    root.classList.toggle('pj-picking', i >= 0);
  }, { passive: true });
  window.addEventListener('click', (e) => {
    if (hov < 0 || e.target.closest?.('a, button, dialog')) return;
    const p = state.projects[hov];
    clear();
    if (p) navigate(urlFor(p));
  });
}

/* ---------- proje ayrıntısı ---------- */
function renderDetail(p) {
  document.title = `${tv(p.title)} | Serkan Çolak`;
  $('meta[name="description"]')?.setAttribute('content', tv(p.summary));
  root.dataset.view = 'detail';
  setTeamVar(p.team);
  const steps = stepsOf(p);
  const hasCode = steps.some((s) => s.code);

  const hero = h('section', { class: 'hero pj-dhero', 'aria-labelledby': 'pj-title' },
    h('div', { class: 'hero-copy pj-dcopy' },
      h('a', { class: 'pj-back', href: './', 'data-route': true, 'data-intro': true }, svg(ICON.back), t('pj.back')),
      h('div', { class: 'pj-dmeta', 'data-intro': true },
        h('span', { class: 'pj-teamchip', style: `--c: var(--t-${p.team})` }, h('i', { 'aria-hidden': 'true' }), h('b', {}, teamName(p.team)), h('span', {}, t(`team.${p.team}.role`))),
        statusChip(p)),
      h('h1', { class: 'pj-dtitle', id: 'pj-title', 'data-intro': true }, tv(p.title)),
      h('p', { class: 'hero-lede', 'data-intro': true }, tv(p.summary)),
      h('div', { class: 'hero-cta', 'data-intro': true },
        steps.length ? h('a', { class: 'btn btn-primary', href: '#adimlar' }, h('span', {}, t('pj.watch')), svg(ICON.down)) : null,
        linkButtons(p)),
      p.tags?.length ? h('ul', { class: 'chips pj-tags', 'data-intro': true }, p.tags.map((x) => h('li', {}, tv(x)))) : null,
      p.phases.length ? h('div', { class: 'pj-dphases', 'data-intro': true }, phaseList(p))
        : p.statusKey === 'wip' ? h('p', { class: 'pj-note', 'data-intro': true }, t('pj.wipNote')) : null,
      p.flow.length ? h('div', { class: 'pj-flow2d glass' }, archFlow(p)) : null),
    steps.length ? h('a', { class: 'scroll-cue', href: '#adimlar', 'data-intro': true }, h('span', {}, t('hero.scroll')), h('i', { 'aria-hidden': 'true' })) : null);

  const story = steps.length ? h('section', { class: 'story pj-story', id: 'adimlar', 'aria-labelledby': 'steps-title' },
    h('header', { class: 'story-head' },
      h('h2', { id: 'steps-title' }, tv(p.stepsTitle) || t('pj.steps.title')),
      h('p', { class: 'story-lede' }, tv(p.stepsLede) || t('pj.steps.lede')),
      hasCode ? h('p', { class: 'story-note' }, tv(p.stepsNote) || t('pj.example')) : null),
    steps.flatMap((s, i) => {
      const tone = s.tone === 'threat' ? ' tag-threat' : s.tone === 'alert' ? ' tag-alert' : '';
      const pk = p.phases.findIndex((ph) => ph.id === slugify(s.phase || ''));
      const ph = p.phases[pk];
      const opens = ph && (i === 0 || slugify(steps[i - 1].phase || '') !== ph.id);
      const head = opens ? h('header', { class: `pj-phase is-${ph.statusKey || 'done'}`, id: ph.id },
        h('div', { class: 'pj-phase-card glass' },
          h('p', { class: 'pj-phase-k' }, h('span', {}, t('pj.phase', { i: pk + 1, n: p.phases.length })), ph.statusKey ? h('span', { class: `status status-${ph.statusKey}` }, h('i', { 'aria-hidden': 'true' }), t(`status.${ph.statusKey}`)) : null),
          h('h3', {}, tv(ph.title)),
          ph.text ? h('p', {}, tv(ph.text)) : null)) : null;
      const card = h('article', { class: `step${ph?.statusKey === 'wip' ? ' is-wip' : ''}`, 'data-step': String(i + 1), 'data-side': i % 2 === 0 ? 'right' : 'left' },
        h('div', { class: 'step-card glass' },
          h('p', { class: 'step-num' }, h('span', { class: 'n' }, String(i + 1).padStart(2, '0')), s.tag ? h('span', { class: `tag${tone}` }, tv(s.tag)) : null),
          h('h3', {}, tv(s.title)),
          s.text ? h('p', {}, tv(s.text)) : null,
          renderCode(s.code)));
      return head ? [head, card] : [card];
    })) : null;

  $('#view').replaceChildren(hero, story || '');
  const wipPhase = (s) => p.phases.find((ph) => ph.id === slugify(s.phase || ''))?.statusKey === 'wip';
  $('#rail').replaceChildren(...steps.map((s, i) => h('li', { class: wipPhase(s) ? 'is-wip' : null }, h('span', {}, String(i + 1).padStart(2, '0')), h('b', {}, tv(s.tag) || tv(s.title)))));

  // sahne bittikten sonraki içerik
  const after = [];
  const hl = tv(p.highlights);
  const flow = archFlow(p);
  if ((Array.isArray(hl) && hl.length) || flow) {
    after.push(h('section', { class: 'section pj-sec', 'aria-labelledby': 'did-title' },
      h('div', { class: `pj-did-grid${flow ? '' : ' no-arch'}` },
        h('div', { class: 'pj-did' },
          h('h2', { class: 'pj-h2', id: 'did-title' }, t('case.did')),
          Array.isArray(hl) && hl.length ? h('ul', { class: 'did' }, hl.map((x) => h('li', {}, svg(ICON.check), h('span', {}, x)))) : null,
          (p.links?.length || p.repo) ? h('div', { class: 'pj-links' }, linkButtons(p, true)) : null),
        flow ? h('aside', { class: 'pj-arch glass spot' }, h('p', { class: 'media-label' }, tv(p.flowTitle) || t('case.arch')), flow) : null)));
  }
  const imgs = (p.images || []).map((im) => (typeof im === 'string' ? { src: im } : im)).filter((im) => assetUrl(im.src));
  if (imgs.length) {
    const title = tv(p.title);
    after.push(h('section', { class: 'section pj-sec', 'aria-labelledby': 'gal-title' },
      h('h2', { class: 'pj-h2', id: 'gal-title' }, t('pj.gallery')),
      h('div', { class: 'pj-gallery' }, imgs.map((im, i) => h('figure', { class: 'pj-shot' },
        h('button', { class: 'shot', type: 'button', 'aria-label': `${t('case.openImage')}: ${tv(im.alt) || title}`, onclick: () => openLightbox(imgs, i, title) },
          h('img', { src: assetUrl(im.src), alt: tv(im.alt) || '', loading: 'lazy', decoding: 'async' }),
          h('span', { class: 'shot-zoom' }, svg(ICON.expand))),
        im.caption ? h('figcaption', {}, tv(im.caption)) : null)))));
  }
  const idx = state.projects.indexOf(p);
  const next = state.projects.length > 1 ? state.projects[(idx + 1) % state.projects.length] : null;
  after.push(h('nav', { class: 'section pj-nextwrap', 'aria-label': t('pj.nextLabel') },
    next ? h('a', { class: 'pj-next spot', href: urlFor(next), 'data-route': true },
      h('span', { class: 'pj-next-k' }, t('pj.next')),
      h('span', { class: 'pj-next-title' }, tv(next.title)),
      h('span', { class: 'pj-next-meta' }, statusChip(next)),
      h('span', { class: 'pj-next-go', 'aria-hidden': 'true' }, svg(ICON.arrow))) : null,
    h('a', { class: 'btn btn-ghost', href: './', 'data-route': true }, svg(ICON.layers), t('pj.back'))));
  $('#icerik').replaceChildren(...after);
  $('#icerik').hidden = false;
  buildStoryTriggers(steps.length);
}

function sceneDef(p) {
  const steps = stepsOf(p);
  const inferKind = state.topo?.inferKind || (() => 'server');
  const isKind = state.topo?.isKind || (() => false);
  let nodes = p.flow.map((n) => ({
    name: tv(n.name), role: tv(n.role), tone: n.tone,
    kind: isKind(n.kind) ? n.kind : inferKind(tv(n.name, 'tr'), tv(n.name, 'en'), tv(n.role, 'tr'), tv(n.role, 'en')),
  }));
  if (!nodes.length) nodes = [{ name: tv(p.short) || tv(p.title), role: '', kind: 'server' }];
  return {
    nodes,
    team: p.team,
    edges: (p.flowLabels || []).map((x) => tv(x)),
    steps: steps.map((s, i) => ({ focus: Array.isArray(s.focus) ? s.focus : [], side: i % 2 === 0 ? 'right' : 'left' })),
  };
}

function setStep(n) {
  if (n === state.step) return;
  state.step = n;
  root.dataset.pjstep = String(n);
  const el = n > 0 ? $(`.step[data-step="${n}"]`) : null;
  root.dataset.side = el ? el.dataset.side : '';
  root.classList.toggle('has-rail', n > 0);
  state.scene?.setStep(n);
  $$('.step').forEach((s) => s.classList.toggle('is-active', Number(s.dataset.step) === n));
  $$('#rail li').forEach((li, i) => li.classList.toggle('is-active', i + 1 === n));
}

function buildStoryTriggers(count) {
  killTriggers();
  state.step = -1;
  const steps = $$('.step');
  if (!count || !steps.length) { setStep(0); return; }
  steps.forEach((el) => {
    const n = Number(el.dataset.step);
    state.triggers.push(ScrollTrigger.create({
      trigger: el, start: 'top 58%', end: 'bottom 58%',
      onToggle: (self) => { if (self.isActive) setStep(n); },
    }));
  });
  state.triggers.push(ScrollTrigger.create({ trigger: steps[0], start: 'top 58%', onLeaveBack: () => setStep(0) }));
  const rail = $('#rail');
  state.triggers.push(ScrollTrigger.create({
    trigger: '.pj-story',
    start: () => `top+=${$('.pj-story .story-head')?.offsetHeight || 0} 58%`,
    end: 'bottom 58%',
    onUpdate: (self) => rail.style.setProperty('--p', self.progress.toFixed(3)),
  }));
  setStep(0);
}

function renderMissing() {
  document.title = `${t('pj.nf.title')} | Serkan Çolak`;
  root.dataset.view = 'missing';
  setTeamVar(null);
  $('#view').replaceChildren(h('section', { class: 'pj-hero', 'aria-labelledby': 'pj-title' },
    h('div', { class: 'pj-hero-copy' },
      h('h1', { class: 'pj-dtitle', id: 'pj-title' }, t('pj.nf.title')),
      h('p', { class: 'pj-lede' }, t('pj.nf.text')),
      h('div', { class: 'hero-cta' }, h('a', { class: 'btn btn-primary', href: './', 'data-route': true }, svg(ICON.layers), t('pj.back'))))));
  $('#icerik').replaceChildren();
  $('#icerik').hidden = true;
  $('#rail').replaceChildren();
  root.classList.remove('has-rail');
}

/* ---------- çizim ---------- */
function render({ keepScene = false } = {}) {
  const c = state.current || (state.current = currentProject());
  if (c.kind === 'detail') renderDetail(c.project);
  else if (c.kind === 'missing') renderMissing();
  else { renderArchive(); buildArchiveTriggers(); }
  syncScene(keepScene);
  state.rendered = true;
}

function syncScene(keepScene) {
  const s = state.scene;
  if (!s || !state.current) return;
  const c = state.current;
  if (c.kind === 'detail') {
    const d = sceneDef(c.project);
    if (keepScene && s.mode === 'project') s.relabel(d.nodes.map((n) => ({ name: n.name, role: n.role })), d.edges);
    else s.showProject(d);
    s.setStep(Math.max(state.step, 0));
  } else {
    const items = archiveItems();
    if (keepScene && s.mode === 'archive') s.relabel(items, null, rackInfo());
    else s.showArchive(items, rackInfo());
    if (c.kind === 'archive') s.focusItem(state.rowActive >= 0 ? state.rowActive : -1);
  }
}

/* ---------- 3D sahne ---------- */
function hasWebGL() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

async function setupScene() {
  if (!hasWebGL()) { root.classList.add('no-webgl'); return; }
  try {
    const mod = await import('./topo.js');
    state.topo = mod;
    const scene = mod.createTopo($('#scene'), $('#scene-labels'), { theme: state.theme, motion: motionOK });
    state.scene = scene;
    if (location.hostname === 'localhost') window.__topo = scene;
    root.classList.add('scene-ready');
    syncScene(false);
    let visible = false;
    const sync = () => scene.setActive(visible && !document.hidden);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }, { rootMargin: '80px' }).observe($('#stage'));
    document.addEventListener('visibilitychange', sync);
    new ResizeObserver(() => scene.resize()).observe($('.stage-sticky'));
    if (motionOK && matchMedia('(pointer: fine)').matches) {
      window.addEventListener('pointermove', (e) => scene.setPointer(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1), { passive: true });
    }
  } catch (err) {
    console.error(err);
    root.classList.add('no-webgl');
  }
}

/* ---------- açılış ---------- */
function intro() {
  const items = $$('[data-intro]');
  if (!motionOK) { root.classList.remove('intro'); return; }
  gsap.set(items, { autoAlpha: 0, y: 18 });
  root.classList.remove('intro');
  const tl = gsap.timeline({ defaults: { ease: 'power3.out', duration: 0.9 } });
  tl.to('#nav', { autoAlpha: 1, y: 0 }, 0);
  const lines = $$('#view .hn-line');
  lines.forEach((l) => {
    const final = l.textContent;
    l.textContent = final.replace(/\S/g, ' ');
    tl.to(l.closest('[data-intro]') || l, { autoAlpha: 1, y: 0, duration: 0.5 }, 0.15);
    tl.to(l, { duration: 1.2, scrambleText: { text: final, chars: '01<>/#$%&*+=?', revealDelay: 0.3, speed: 0.7 } }, 0.2);
  });
  const rest = items.filter((el) => el.id !== 'nav' && !el.querySelector('.hn-line'));
  tl.to(rest, { autoAlpha: 1, y: 0, stagger: 0.07 }, 0.35);
}

/* ---------- görsel görüntüleyici ---------- */
const lb = { items: [], index: 0, title: '' };
function openLightbox(items, index, title) {
  Object.assign(lb, { items, index, title });
  showLightboxImage();
  const d = $('#lightbox');
  d.classList.toggle('single', items.length < 2);
  state.lenis?.stop();
  d.showModal();
}
function showLightboxImage() {
  const im = lb.items[lb.index];
  const img = $('#lb-img');
  img.src = assetUrl(im.src);
  img.alt = tv(im.alt) || lb.title;
  $('#lb-cap').textContent = tv(im.caption) || tv(im.alt) || lb.title;
  $('#lb-count').textContent = lb.items.length > 1 ? `${lb.index + 1} / ${lb.items.length}` : '';
}
function stepLightbox(d) {
  if (lb.items.length < 2) return;
  lb.index = (lb.index + d + lb.items.length) % lb.items.length;
  showLightboxImage();
}
function setupLightbox() {
  const d = $('#lightbox');
  $('#lb-close').addEventListener('click', () => d.close());
  $('#lb-prev').addEventListener('click', () => stepLightbox(-1));
  $('#lb-next').addEventListener('click', () => stepLightbox(1));
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') stepLightbox(1);
    if (e.key === 'ArrowLeft') stepLightbox(-1);
  });
  d.addEventListener('close', () => state.lenis?.start());
}

/* ---------- komut paleti ---------- */
const cmd = { items: [], active: 0 };
function commands() {
  return [
    { g: 'gNav', label: t('cmd.home'), icon: ICON.home, run: () => { location.href = '/'; } },
    { g: 'gNav', label: t('cmd.allProjects'), icon: ICON.layers, run: () => navigate('./') },
    ...state.projects.map((p) => ({ g: 'gProjects', label: tv(p.title), run: () => navigate(urlFor(p)) })),
    { g: 'gAct', label: t('cmd.theme'), icon: ICON.sun, run: toggleTheme },
    { g: 'gAct', label: t('cmd.lang'), icon: ICON.lang, run: toggleLang },
    { g: 'gLinks', label: t('cmd.linkedin'), icon: ICON.ext, run: () => window.open(LINKS.linkedin, '_blank', 'noopener') },
    { g: 'gLinks', label: t('cmd.github'), icon: ICON.ext, run: () => window.open(LINKS.github, '_blank', 'noopener') },
  ];
}
const norm = (s) => s.toLocaleLowerCase(state.lang === 'tr' ? 'tr' : 'en').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');

function renderCmd() {
  const q = norm($('#cmd-input').value.trim());
  cmd.items = commands().filter((c) => !q || norm(c.label).includes(q));
  cmd.active = Math.min(cmd.active, Math.max(cmd.items.length - 1, 0));
  const list = $('#cmd-list');
  if (!cmd.items.length) { list.replaceChildren(h('p', { class: 'cmd-empty' }, t('cmd.empty'))); return; }
  const out = [];
  let lastG = null;
  cmd.items.forEach((c, i) => {
    if (c.g !== lastG) { out.push(h('p', { class: 'cmd-group', 'aria-hidden': 'true' }, t(`cmd.${c.g}`))); lastG = c.g; }
    out.push(h('div', {
      class: `cmd-item${i === cmd.active ? ' is-active' : ''}`, role: 'option', id: `cmd-opt-${i}`, 'aria-selected': String(i === cmd.active),
      onclick: () => runCmd(i), onpointermove: () => { if (cmd.active !== i) { cmd.active = i; paintCmdActive(); } },
    }, svg(c.icon || ICON.arrow), h('span', {}, c.label)));
  });
  list.replaceChildren(...out);
  $('#cmd-input').setAttribute('aria-activedescendant', `cmd-opt-${cmd.active}`);
}
function paintCmdActive() {
  $$('.cmd-item').forEach((el, i) => {
    el.classList.toggle('is-active', i === cmd.active);
    el.setAttribute('aria-selected', String(i === cmd.active));
  });
  $('#cmd-input').setAttribute('aria-activedescendant', `cmd-opt-${cmd.active}`);
  $(`#cmd-opt-${cmd.active}`)?.scrollIntoView({ block: 'nearest' });
}
function runCmd(i) {
  const c = cmd.items[i];
  if (!c) return;
  $('#cmd').close();
  setTimeout(c.run, 60);
}
function openCmd() {
  const d = $('#cmd');
  if (d.open) return;
  $('#cmd-input').value = '';
  cmd.active = 0;
  renderCmd();
  state.lenis?.stop();
  d.showModal();
  $('#cmd-input').focus();
}
function setupCmd() {
  const d = $('#cmd');
  $('#cmd-btn').addEventListener('click', openCmd);
  $('#cmd-input').addEventListener('input', () => { cmd.active = 0; renderCmd(); });
  $('#cmd-input').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); cmd.active = (cmd.active + 1) % Math.max(cmd.items.length, 1); paintCmdActive(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); cmd.active = (cmd.active - 1 + cmd.items.length) % Math.max(cmd.items.length, 1); paintCmdActive(); }
    else if (e.key === 'Enter') { e.preventDefault(); runCmd(cmd.active); }
  });
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
  d.addEventListener('close', () => state.lenis?.start());
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '');
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openCmd(); }
    else if (e.key === '/' && !typing && !$('dialog[open]')) { e.preventDefault(); openCmd(); }
  });
  const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const k = $('#cmd-btn kbd');
  if (k && mac) k.textContent = '⌘K';
}

/* ---------- küçük işler ---------- */
function setupNav() {
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 40);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}
function setupSpotlight() {
  if (!matchMedia('(pointer: fine)').matches) return;
  document.addEventListener('pointermove', (e) => {
    const el = e.target.closest?.('.spot');
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  }, { passive: true });
}

async function loadConfig() {
  try {
    const res = await fetch('/projects.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    const data = await res.json();
    const seen = new Set();
    state.projects = (data.featured || []).map(normalize).map((p) => {
      let id = p.id, k = 2;
      while (seen.has(id)) id = `${p.id}-${k++}`;
      seen.add(id);
      return { ...p, id };
    });
  } catch {
    state.configError = true;
  }
}

/* ---------- başlat ---------- */
async function main() {
  applyStatic();
  $('#yil').textContent = String(new Date().getFullYear());
  $$('[data-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
  $('#theme-btn').addEventListener('click', toggleTheme);
  setupScroll();
  setupNav();
  setupLightbox();
  setupCmd();
  setupSpotlight();
  setupPick();
  const scenePromise = setupScene();
  await loadConfig();
  route(false);
  const target = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  if (target && target.closest('#view')) setTimeout(() => { ScrollTrigger.refresh(); scrollToEl(target); }, 450);
  intro();
  await scenePromise;
  window.addEventListener('load', () => ScrollTrigger.refresh());
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

main();
