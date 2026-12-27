// Sitenin arayüz kodu. Kaynak burada; tarayıcıya giden dosya assets/js/main.js.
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
  config: null,
  repos: null,
  scene: null,
  lenis: null,
  step: -1,
};

/* ---------- yardımcılar ---------- */
function t(key, vars) {
  let s = I18N[state.lang]?.[key] ?? I18N.tr[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
}
const tv = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? (v[state.lang] ?? v.tr ?? '') : (v ?? ''));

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
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.7 4.7l1.6 1.6M17.7 17.7l1.6 1.6M2.5 12h2.2M19.3 12h2.2"/>',
  lang: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/>',
  star: '<path d="M12 4l2.4 5 5.4.6-4 3.7 1.1 5.3L12 16l-4.9 2.6 1.1-5.3-4-3.7 5.4-.6z"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
};

function safeUrl(u) {
  try {
    const x = new URL(u, location.href);
    return x.protocol === 'https:' || x.origin === location.origin ? x.href : null;
  } catch { return null; }
}

/* ---------- dil ve tema ---------- */
function applyStatic() {
  root.lang = state.lang;
  document.title = t('meta.title');
  $('meta[name="description"]')?.setAttribute('content', t('meta.desc'));
  $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  $$('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
  $$('[data-i18n-ph]').forEach((el) => el.setAttribute('placeholder', t(el.dataset.i18nPh)));
  $$('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === state.lang)));
  updateThemeButton();
}

function setLang(lang) {
  if (lang === state.lang) return;
  state.lang = lang;
  try { localStorage.setItem('lang', lang); } catch {}
  applyStatic();
  renderCases();
  renderRepos();
  renderFeed(false);
  state.scene?.setLabels(sceneLabels());
  ScrollTrigger.refresh();
}

function updateThemeButton() {
  const btn = $('#theme-btn');
  btn?.setAttribute('aria-label', t(state.theme === 'dark' ? 'theme.toLight' : 'theme.toDark'));
  $('meta[name="theme-color"]')?.setAttribute('content', state.theme === 'dark' ? '#070d18' : '#eef3f8');
}

function setTheme(theme) {
  state.theme = theme;
  root.dataset.theme = theme;
  try { localStorage.setItem('theme', theme); } catch {}
  updateThemeButton();
  state.scene?.setTheme(theme);
}
const toggleTheme = () => setTheme(state.theme === 'dark' ? 'light' : 'dark');
const toggleLang = () => setLang(state.lang === 'tr' ? 'en' : 'tr');

/* ---------- yumuşak kaydırma ---------- */
function setupScroll() {
  if (motionOK) {
    const lenis = new Lenis({ lerp: 0.11, wheelMultiplier: 0.95 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    state.lenis = lenis;
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href');
    const target = id === '#top' ? document.body : $(id);
    if (!target) return;
    e.preventDefault();
    go(id);
  });
}

function go(id) {
  const target = id === '#top' ? null : $(id);
  if (state.lenis) state.lenis.scrollTo(target || 0, { offset: id === '#olay' ? 0 : -24, duration: 1.4 });
  else if (target) target.scrollIntoView({ behavior: motionOK ? 'smooth' : 'auto' });
  else window.scrollTo(0, 0);
  if (history.replaceState) history.replaceState(null, '', id === '#top' ? location.pathname : id);
}

/* ---------- üst menü ---------- */
function setupNav() {
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('is-scrolled', window.scrollY > 40);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
  const links = $$('.nav-main a');
  const sections = ['#olay', '#projeler', '#yetkinlik', '#hakkimda'];
  sections.forEach((id) => {
    const el = $(id);
    if (!el) return;
    ScrollTrigger.create({
      trigger: el,
      start: 'top 50%',
      end: 'bottom 50%',
      onToggle: (self) => {
        links.forEach((a) => {
          if (a.getAttribute('href') === id) {
            if (self.isActive) a.setAttribute('aria-current', 'true');
            else a.removeAttribute('aria-current');
          }
        });
      },
    });
  });
}

/* ---------- açılış ---------- */
function intro() {
  const items = $$('[data-intro]');
  if (!motionOK) { root.classList.remove('intro'); return; }
  gsap.set(items, { autoAlpha: 0, y: 18 });
  root.classList.remove('intro');
  const lines = $$('.hn-line');
  const finals = lines.map((l) => l.textContent);
  lines.forEach((l) => { l.textContent = l.textContent.replace(/\S/g, ' '); });
  const tl = gsap.timeline({ defaults: { ease: 'power3.out', duration: 0.9 } });
  tl.to('#nav', { autoAlpha: 1, y: 0 }, 0)
    .to('.hero-kicker', { autoAlpha: 1, y: 0 }, 0.15)
    .to('#hero-name', { autoAlpha: 1, y: 0, duration: 0.6 }, 0.2);
  lines.forEach((l, i) => {
    tl.to(l, { duration: 1.25, scrambleText: { text: finals[i], chars: '01<>/#$%&*+=?', revealDelay: 0.35, speed: 0.7 } }, 0.25 + i * 0.18);
  });
  tl.to(['.hero-role', '.hero-lede', '.hero-cta', '.hero-links'], { autoAlpha: 1, y: 0, stagger: 0.08 }, 0.6)
    .to('.feed', { autoAlpha: 1, y: 0, duration: 1.1 }, 1.0)
    .to('.scroll-cue', { autoAlpha: 1, y: 0 }, 1.4);
}

/* ---------- olay akışı kartı ---------- */
const SRC = { attempt: 'kali', block: 'pfsense', syslog: 'pfsense', alert: 'wazuh' };
const feedLines = [];
const fmtTime = (d) => d.toLocaleTimeString('en-GB', { hour12: false });
let blockedBase = 1;

function pushFeed(key) {
  feedLines.unshift({ key, time: new Date() });
  if (feedLines.length > 4) feedLines.length = 4;
  renderFeed(true);
}
function renderFeed(animateFirst) {
  const ol = $('#feed');
  if (!ol) return;
  ol.replaceChildren(...feedLines.map((l, i) => h('li', { class: `feed-line is-${l.key}${i === 0 && animateFirst ? ' is-new' : ''}` },
    h('time', { datetime: l.time.toISOString() }, fmtTime(l.time)),
    h('span', { class: 'src' }, SRC[l.key]),
    h('span', { class: 'msg' }, t(`feed.${l.key}`)))));
}
function prefillFeed() {
  const now = Date.now();
  ['attempt', 'block', 'syslog', 'alert'].forEach((k, i) => feedLines.unshift({ key: k, time: new Date(now - (4 - i) * 1300 - 6000) }));
  renderFeed(false);
}
function onSceneEvent(type, data) {
  pushFeed(type);
  if (type === 'block' && data) {
    const el = $('#blocked');
    el.textContent = String(blockedBase + data.blocked);
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  }
}

/* ---------- 3D sahne ---------- */
function sceneLabels() {
  return {
    kali: { name: 'Kali Linux', role: t('scene.kali') },
    pfsense: { name: 'pfSense', role: t('scene.pfsense') },
    target: { name: t('scene.target.name'), role: t('scene.target') },
    wazuh: { name: 'Wazuh', role: t('scene.wazuh') },
  };
}

function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch { return false; }
}

async function setupScene() {
  if (!hasWebGL()) { root.classList.add('no-webgl'); return; }
  try {
    const { createScene } = await import('./scene.js');
    const scene = createScene($('#scene'), $('#scene-labels'), {
      theme: state.theme,
      motion: motionOK,
      labels: sceneLabels(),
      zones: ['OPT1', 'LAN'],
      onEvent: onSceneEvent,
    });
    state.scene = scene;
    if (location.hostname === 'localhost') window.__scene = scene;
    root.classList.add('scene-ready');
    if (state.step > 0) scene.setView(`s${state.step}`, true);

    let visible = false;
    const sync = () => scene.setActive(visible && !document.hidden);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); }, { rootMargin: '80px' }).observe($('#stage'));
    document.addEventListener('visibilitychange', sync);
    new ResizeObserver(() => scene.resize()).observe($('.stage-sticky'));
    if (motionOK && matchMedia('(pointer: fine)').matches) {
      window.addEventListener('pointermove', (e) => {
        scene.setPointer(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1);
      }, { passive: true });
    }
  } catch (err) {
    console.error(err);
    root.classList.add('no-webgl');
  }
}

/* ---------- adım adım anlatım ---------- */
function setStep(n) {
  if (n === state.step) return;
  state.step = n;
  root.dataset.step = String(n);
  state.scene?.setView(n > 0 ? `s${n}` : 'hero');
  $$('.step').forEach((el) => el.classList.toggle('is-active', Number(el.dataset.step) === n));
  $$('#rail li').forEach((li, i) => li.classList.toggle('is-active', i + 1 === n));
}

function setupStory() {
  const steps = $$('.step');
  steps.forEach((el) => {
    const n = Number(el.dataset.step);
    ScrollTrigger.create({
      trigger: el,
      start: 'top 58%',
      end: 'bottom 58%',
      onToggle: (self) => { if (self.isActive) setStep(n); },
    });
  });
  ScrollTrigger.create({
    trigger: steps[0],
    start: 'top 58%',
    onLeaveBack: () => setStep(0),
  });
  const rail = $('#rail');
  ScrollTrigger.create({
    trigger: '.story',
    start: () => `top+=${$('.story-head').offsetHeight} 58%`,
    end: 'bottom 58%',
    onUpdate: (self) => rail.style.setProperty('--p', self.progress.toFixed(3)),
  });
  setStep(0);
}

/* ---------- projeler ---------- */
const STATUS = { done: 'done', 'tamamlandı': 'done', completed: 'done', wip: 'wip', 'devam ediyor': 'wip', 'in progress': 'wip' };

function statusChip(p) {
  const s = STATUS[String(p.status || '').toLowerCase()];
  if (!s) return null;
  return h('span', { class: `status status-${s}` }, h('i', { 'aria-hidden': 'true' }), t(`status.${s}`));
}

function renderMedia(p) {
  const imgs = (p.images || []).map((im) => (typeof im === 'string' ? { src: im } : im)).filter((im) => safeUrl(im.src));
  if (imgs.length) {
    const title = tv(p.title);
    const [first, ...rest] = imgs;
    const cover = h('button', { class: 'shot', type: 'button', 'aria-label': `${t('case.openImage')}: ${tv(first.alt) || title}`, onclick: () => openLightbox(imgs, 0, title) },
      h('img', { src: safeUrl(first.src), alt: tv(first.alt) || '', loading: 'lazy', decoding: 'async' }),
      h('span', { class: 'shot-zoom' }, svg(ICON.expand)));
    const thumbs = rest.length ? h('div', { class: 'thumbs' }, rest.slice(0, 4).map((im, i) => h('button', {
      class: 'thumb', type: 'button', 'aria-label': `${t('case.openImage')}: ${tv(im.alt) || title}`, onclick: () => openLightbox(imgs, i + 1, title),
    }, h('img', { src: safeUrl(im.src), alt: '', loading: 'lazy', decoding: 'async' })))) : null;
    return h('div', { class: 'case-media case-media--shots' }, cover, thumbs);
  }
  if (p.flow && p.flow.length) {
    const items = [];
    p.flow.forEach((n, i) => {
      const tone = ['threat', 'alert'].includes(n.tone) ? ` is-${n.tone}` : '';
      items.push(h('li', { class: `arch-node${tone}` }, h('b', {}, tv(n.name)), n.role ? h('span', {}, tv(n.role)) : null));
      if (i < p.flow.length - 1) {
        const label = tv(p.flowLabels?.[i]);
        items.push(h('li', { class: `arch-edge${n.tone === 'threat' ? ' is-block' : ''}`, 'aria-hidden': label ? null : 'true' }, label ? h('span', {}, label) : null));
      }
    });
    return h('div', { class: 'case-media case-media--arch' },
      h('p', { class: 'media-label' }, tv(p.flowTitle) || t('case.arch')),
      h('ol', { class: 'arch' }, items));
  }
  return null;
}

function renderCase(p, i) {
  const lead = i === 0;
  const links = [];
  for (const l of p.links || []) {
    const url = safeUrl(l.url);
    if (url) links.push(h('a', { class: lead ? 'btn btn-primary' : 'btn btn-ghost', href: url, target: '_blank', rel: 'noopener' }, tv(l.label), svg(ICON.ext)));
  }
  if (p.repo && safeUrl(p.repo)) links.push(h('a', { class: 'btn btn-ghost', href: safeUrl(p.repo), target: '_blank', rel: 'noopener' }, t('case.source'), svg(ICON.ext)));
  if (p.id) links.push(h('a', { class: 'btn btn-ghost', href: `projeler/?p=${encodeURIComponent(p.id)}` }, t('pj.open'), svg(ICON.arrow)));

  const hl = tv(p.highlights);
  const body = h('div', { class: 'case-body' },
    h('div', { class: 'case-meta' }, statusChip(p)),
    h('h3', { class: 'case-title' }, tv(p.title)),
    h('p', { class: 'case-summary' }, tv(p.summary)),
    Array.isArray(hl) && hl.length ? h('div', { class: 'case-did' },
      h('p', { class: 'media-label' }, t('case.did')),
      h('ul', { class: 'did' }, hl.map((x) => h('li', {}, svg(ICON.check), h('span', {}, x))))) : null,
    p.tags?.length ? h('ul', { class: 'chips' }, p.tags.map((x) => h('li', {}, tv(x)))) : null,
    links.length ? h('div', { class: 'case-links' }, links) : null);

  const media = renderMedia(p);
  return h('article', { class: `case spot ${lead ? 'case--lead' : 'case--minor'}${media ? '' : ' no-media'}` }, body, media);
}

function renderCases() {
  const host = $('#cases');
  if (!host) return;
  if (!state.config) {
    if (state.configError) host.replaceChildren(h('p', { class: 'notice' }, t('projects.error')));
    return;
  }
  host.replaceChildren(...(state.config.featured || []).map(renderCase),
    h('p', { class: 'cases-more' }, h('a', { class: 'btn btn-ghost', href: 'projeler/' }, t('projects.all'), svg(ICON.arrow))));
}

function renderRepos() {
  const block = $('#repos-block');
  const list = $('#repos');
  if (!block || !list || !state.repos) return;
  if (state.repos === 'error') {
    block.hidden = false;
    list.replaceChildren(h('li', { class: 'notice' }, t('repos.error'), ' ', h('a', { href: LINKS.github, target: '_blank', rel: 'noopener' }, 'github.com/oxint')));
    return;
  }
  if (!state.repos.length) { block.hidden = true; return; }
  block.hidden = false;
  const fmt = new Intl.DateTimeFormat(state.lang === 'en' ? 'en-GB' : 'tr-TR', { month: 'long', year: 'numeric' });
  list.replaceChildren(...state.repos.map((r) => h('li', { class: 'repo spot' },
    h('a', { class: 'repo-name', href: r.html_url, target: '_blank', rel: 'noopener' }, r.name, svg(ICON.arrow)),
    r.description ? h('p', { class: 'repo-desc' }, r.description) : null,
    h('p', { class: 'repo-meta' },
      r.language ? h('span', { class: 'lang-dot' }, r.language) : null,
      r.stargazers_count ? h('span', { class: 'stars' }, svg(ICON.star), String(r.stargazers_count)) : null,
      h('span', {}, t('repos.updated', { date: fmt.format(new Date(r.pushed_at || r.updated_at)) })),
      r.homepage && safeUrl(r.homepage) ? h('a', { href: safeUrl(r.homepage), target: '_blank', rel: 'noopener' }, t('repos.site')) : null))));
}

async function loadConfig() {
  try {
    const res = await fetch('projects.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    state.config = await res.json();
  } catch {
    state.configError = true;
  }
  renderCases();
  ScrollTrigger.refresh();
}

async function loadRepos() {
  const user = state.config?.githubUser || 'oxint';
  const hide = new Set((state.config?.hideRepos || []).map((x) => x.toLowerCase()));
  const key = `repos:${user}`;
  try {
    const cached = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (cached && Date.now() - cached.at < 10 * 60 * 1000) { state.repos = cached.data; }
  } catch {}
  if (!state.repos) {
    try {
      const res = await fetch(`https://api.github.com/users/${encodeURIComponent(user)}/repos?per_page=100&sort=pushed`);
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      state.repos = data.filter((r) => !r.fork && !r.archived && !hide.has(r.name.toLowerCase()))
        .map(({ name, html_url, description, language, stargazers_count, pushed_at, updated_at, homepage }) => ({ name, html_url, description, language, stargazers_count, pushed_at, updated_at, homepage }));
      try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), data: state.repos })); } catch {}
    } catch {
      state.repos = 'error';
    }
  }
  renderRepos();
  ScrollTrigger.refresh();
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
  img.src = safeUrl(im.src);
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
  const report = state.config?.featured?.[0]?.links?.[0]?.url;
  return [
    { g: 'gNav', label: t('cmd.story'), run: () => go('#olay') },
    { g: 'gNav', label: t('cmd.projects'), run: () => go('#projeler') },
    { g: 'gNav', label: t('cmd.allProjects'), run: () => { location.href = 'projeler/'; } },
    { g: 'gNav', label: t('cmd.skills'), run: () => go('#yetkinlik') },
    { g: 'gNav', label: t('cmd.about'), run: () => go('#hakkimda') },
    { g: 'gNav', label: t('cmd.contact'), run: () => go('#iletisim') },
    { g: 'gAct', label: t('cmd.theme'), icon: ICON.sun, run: toggleTheme },
    { g: 'gAct', label: t('cmd.lang'), icon: ICON.lang, run: toggleLang },
    { g: 'gLinks', label: t('cmd.linkedin'), icon: ICON.ext, run: () => window.open(LINKS.linkedin, '_blank', 'noopener') },
    { g: 'gLinks', label: t('cmd.github'), icon: ICON.ext, run: () => window.open(LINKS.github, '_blank', 'noopener') },
    report && safeUrl(report) ? { g: 'gLinks', label: t('cmd.report'), icon: ICON.ext, run: () => window.open(safeUrl(report), '_blank', 'noopener') } : null,
  ].filter(Boolean);
}
const norm = (s) => s.toLocaleLowerCase(state.lang === 'tr' ? 'tr' : 'en').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');

function renderCmd() {
  const q = norm($('#cmd-input').value.trim());
  cmd.items = commands().filter((c) => !q || norm(c.label).includes(q));
  cmd.active = Math.min(cmd.active, Math.max(cmd.items.length - 1, 0));
  const list = $('#cmd-list');
  if (!cmd.items.length) { list.replaceChildren(h('p', { class: 'cmd-empty' }, t('cmd.empty'))); return; }
  const groups = [];
  let lastG = null;
  cmd.items.forEach((c, i) => {
    if (c.g !== lastG) { groups.push(h('p', { class: 'cmd-group', 'aria-hidden': 'true' }, t(`cmd.${c.g}`))); lastG = c.g; }
    groups.push(h('div', {
      class: `cmd-item${i === cmd.active ? ' is-active' : ''}`, role: 'option', id: `cmd-opt-${i}`, 'aria-selected': String(i === cmd.active),
      onclick: () => runCmd(i), onpointermove: () => { if (cmd.active !== i) { cmd.active = i; paintCmdActive(); } },
    }, svg(c.icon || ICON.arrow), h('span', {}, c.label), c.kbd ? h('kbd', {}, c.kbd) : null));
  });
  list.replaceChildren(...groups);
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

/* ---------- imleç ışığı ---------- */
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

/* ---------- başlat ---------- */
function main() {
  applyStatic();
  $('#yil').textContent = String(new Date().getFullYear());
  $$('[data-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
  $('#theme-btn').addEventListener('click', toggleTheme);
  prefillFeed();
  setupScroll();
  setupNav();
  setupStory();
  setupLightbox();
  setupCmd();
  setupSpotlight();
  intro();
  setupScene();
  loadConfig().then(loadRepos);
  window.addEventListener('load', () => ScrollTrigger.refresh());
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

main();
