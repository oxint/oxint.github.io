(() => {
  'use strict';

  const DICT = window.I18N || { tr: {}, en: {} };
  const root = document.documentElement;
  const langListeners = [];

  // ---- Küçük yardımcılar ----
  // Metinler her zaman textContent ile eklenir; dışarıdan gelen HTML çalışmaz.
  function h(tag, props = {}, children = []) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props)) {
      if (value === undefined || value === null || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else node.setAttribute(key, value);
    }
    for (const child of [].concat(children)) {
      if (child !== undefined && child !== null && child !== false) node.append(child);
    }
    return node;
  }

  function safeUrl(url) {
    if (!url) return null;
    try {
      const parsed = new URL(url, window.location.href);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
    } catch {
      return null;
    }
  }

  const Site = (window.Site = {
    lang: root.getAttribute('lang') === 'en' ? 'en' : 'tr',
    motionOK: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    h,
    safeUrl,
    t(key, vars) {
      let text = (DICT[Site.lang] && DICT[Site.lang][key]) ?? DICT.tr[key] ?? key;
      if (vars) text = text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
      return text;
    },
    // projects.json içindeki { "tr": "...", "en": "..." } değerlerini seçili dile çevirir.
    tv(value) {
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        return value[Site.lang] ?? value.tr ?? value.en ?? '';
      }
      return value ?? '';
    },
    onLang(fn) { langListeners.push(fn); },
  });

  // ---- Dil ----
  function applyStatic() {
    root.setAttribute('lang', Site.lang);
    document.title = Site.t('meta.title');
    const desc = document.querySelector('meta[name="description"]');
    if (desc) desc.setAttribute('content', Site.t('meta.desc'));
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = Site.t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', Site.t(el.dataset.i18nAria)); });
    document.querySelectorAll('[data-lang]').forEach((btn) => {
      btn.setAttribute('aria-pressed', String(btn.dataset.lang === Site.lang));
    });
    updateThemeButton();
  }

  function setLang(lang) {
    if (lang === Site.lang || !DICT[lang]) return;
    Site.lang = lang;
    try { localStorage.setItem('lang', lang); } catch { /* depolama kapalı */ }
    applyStatic();
    renderCards();
    renderRepos();
    langListeners.forEach((fn) => fn(lang));
  }

  document.querySelectorAll('[data-lang]').forEach((btn) => {
    btn.addEventListener('click', () => setLang(btn.dataset.lang));
  });

  // ---- Tema ----
  const themeBtn = document.getElementById('theme-btn');
  const themeColor = document.querySelector('meta[name="theme-color"]');
  const currentTheme = () => (root.getAttribute('data-theme') === 'light' ? 'light' : 'dark');

  function updateThemeButton() {
    if (!themeBtn) return;
    const label = Site.t(currentTheme() === 'dark' ? 'theme.toLight' : 'theme.toDark');
    themeBtn.setAttribute('aria-label', label);
    themeBtn.title = label;
    if (themeColor) themeColor.setAttribute('content', currentTheme() === 'dark' ? '#0A1524' : '#EEF3F8');
  }

  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch { /* depolama kapalı */ }
      updateThemeButton();
    });
  }

  // ---- Görsel görüntüleyici ----
  const lb = document.getElementById('lightbox');
  const lbImg = document.getElementById('lb-img');
  const lbCap = document.getElementById('lb-cap');
  const lbCount = document.getElementById('lb-count');
  const lbPrev = document.getElementById('lb-prev');
  const lbNext = document.getElementById('lb-next');
  let lbImages = [];
  let lbIndex = 0;

  function showLightboxImage() {
    const img = lbImages[lbIndex];
    lbImg.src = img.src;
    lbImg.alt = img.alt;
    lbCap.textContent = img.caption || '';
    lbCount.textContent = `${lbIndex + 1} / ${lbImages.length}`;
    lbPrev.hidden = lbNext.hidden = lbImages.length < 2;
  }

  function openLightbox(images, index) {
    if (!lb || typeof lb.showModal !== 'function') {
      window.open(images[index].src, '_blank', 'noopener');
      return;
    }
    lbImages = images;
    lbIndex = index;
    showLightboxImage();
    lb.showModal();
  }

  function stepLightbox(delta) {
    if (lbImages.length < 2) return;
    lbIndex = (lbIndex + delta + lbImages.length) % lbImages.length;
    showLightboxImage();
  }

  if (lb) {
    lbPrev.addEventListener('click', () => stepLightbox(-1));
    lbNext.addEventListener('click', () => stepLightbox(1));
    document.getElementById('lb-close').addEventListener('click', () => lb.close());
    lb.addEventListener('click', (e) => { if (e.target === lb) lb.close(); });
    lb.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') stepLightbox(-1);
      if (e.key === 'ArrowRight') stepLightbox(1);
    });
  }

  // ---- Projeler ----
  const STATUS = {
    done: 'done', 'tamamlandı': 'done', completed: 'done',
    wip: 'wip', 'devam ediyor': 'wip', 'in progress': 'wip',
  };

  let config = null;
  let configFailed = false;

  function renderMedia(p) {
    const images = (Array.isArray(p.images) ? p.images : [])
      .map((img) => ({
        src: safeUrl(img && img.src),
        alt: Site.tv(img && img.alt) || Site.tv(p.title),
        caption: Site.tv(img && img.caption),
      }))
      .filter((img) => img.src);

    if (images.length) {
      const cover = h('button', { type: 'button', class: 'cover', 'aria-label': Site.t('card.openImage') }, [
        h('img', { src: images[0].src, alt: images[0].alt, loading: 'lazy' }),
      ]);
      cover.addEventListener('click', () => openLightbox(images, 0));

      let thumbs = null;
      if (images.length > 1) {
        thumbs = h('ul', { class: 'thumbs' }, images.map((img, i) => {
          const btn = h('button', { type: 'button', 'aria-label': `${Site.t('card.openImage')} ${i + 1}` }, [
            h('img', { src: img.src, alt: '', loading: 'lazy' }),
          ]);
          btn.addEventListener('click', () => openLightbox(images, i));
          return h('li', {}, [btn]);
        }));
      }
      return h('div', { class: 'card-media' }, [cover, thumbs]);
    }

    if (Array.isArray(p.flow) && p.flow.length > 1) {
      const labels = Array.isArray(p.flowLabels) ? p.flowLabels : [];
      const items = [];
      p.flow.forEach((step, i) => {
        items.push(h('li', { class: 'f-node' }, [
          h('strong', { text: Site.tv(step.name) }),
          step.role ? h('span', { text: Site.tv(step.role) }) : null,
        ]));
        if (i < p.flow.length - 1) items.push(h('li', { class: 'f-edge', text: Site.tv(labels[i]) }));
      });
      return h('div', { class: 'card-media' }, [h('ol', { class: 'flow', 'aria-label': Site.t('card.flow') }, items)]);
    }

    return null;
  }

  function renderCard(p, featured) {
    const rawStatus = Site.tv(p.status);
    const status = STATUS[String(rawStatus).toLowerCase()] || null;

    let statusEl = null;
    if (status) statusEl = h('span', { class: `status ${status}`, text: Site.t(`status.${status}`) });
    else if (rawStatus) statusEl = h('span', { class: 'status neutral', text: rawStatus });

    const highlights = Site.tv(p.highlights);
    const tags = Array.isArray(p.tags) ? p.tags.map((t) => Site.tv(t)).filter(Boolean) : [];

    const links = [];
    for (const link of Array.isArray(p.links) ? p.links : []) {
      const href = safeUrl(link.url);
      if (href) links.push(h('a', { href, text: Site.tv(link.label) || href }));
    }
    if (p.repo) {
      const href = safeUrl(p.repo.startsWith('http') ? p.repo : `https://github.com/${p.repo}`);
      if (href) links.push(h('a', { href, text: Site.t('card.source') }));
    }

    const body = h('div', { class: 'card-body' }, [
      statusEl ? h('div', { class: 'card-top' }, [statusEl]) : null,
      h('h3', { text: Site.tv(p.title) || '—' }),
      p.summary ? h('p', { class: 'card-summary', text: Site.tv(p.summary) }) : null,
      Array.isArray(highlights) && highlights.length
        ? h('ul', { class: 'highlights' }, highlights.map((t) => h('li', { text: t })))
        : null,
      tags.length ? h('ul', { class: 'tags' }, tags.map((t) => h('li', { text: t }))) : null,
      links.length ? h('div', { class: 'card-links' }, links) : null,
    ]);

    const media = renderMedia(p);
    return h('article', { class: featured ? 'card card--featured' : 'card' }, media ? [body, media] : [body]);
  }

  function renderCards() {
    const box = document.getElementById('cards');
    box.textContent = '';
    if (configFailed) {
      box.append(h('p', { class: 'notice', text: Site.t('projects.error') }));
      return;
    }
    if (!config) return;
    (config.featured || []).forEach((p, i) => box.append(renderCard(p, i === 0)));
  }

  // ---- GitHub repoları ----
  let repos = [];
  let reposFailed = false;

  function githubUser() { return (config && config.githubUser) || 'oxint'; }

  function renderRepos() {
    const block = document.getElementById('repos-block');
    const list = document.getElementById('repos');
    list.textContent = '';

    if (reposFailed) {
      list.append(h('li', {}, [h('p', { class: 'notice' }, [
        `${Site.t('repos.error')} `,
        h('a', { href: `https://github.com/${githubUser()}`, text: `github.com/${githubUser()}` }),
      ])]));
      block.hidden = false;
      return;
    }

    block.hidden = repos.length === 0;
    const locale = Site.lang === 'en' ? 'en-GB' : 'tr-TR';
    for (const repo of repos) {
      const meta = [];
      if (repo.language) meta.push(h('span', { text: repo.language }));
      if (repo.pushed_at) {
        const date = new Date(repo.pushed_at).toLocaleDateString(locale, { month: 'long', year: 'numeric' });
        meta.push(h('span', { text: Site.t('repos.updated', { date }) }));
      }
      const homepage = safeUrl(repo.homepage);
      if (homepage) meta.push(h('a', { href: homepage, text: Site.t('repos.site') }));

      list.append(h('li', {}, [
        h('a', { class: 'repo-name', href: safeUrl(repo.html_url) || '#', text: repo.name }),
        repo.description ? h('p', { class: 'repo-desc', text: repo.description }) : null,
        h('div', { class: 'repo-meta' }, meta),
      ]));
    }
  }

  function updateSummary() {
    const el = document.getElementById('sum-projects');
    if (el) el.textContent = String(((config && config.featured) || []).length + repos.length);
  }

  async function loadConfig() {
    try {
      const res = await fetch('projects.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      console.error('projects.json okunamadı:', err);
      return null;
    }
  }

  async function loadRepos(user) {
    const key = `gh-repos:${user}`;
    try {
      const cached = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (cached && Date.now() - cached.t < 10 * 60 * 1000) return cached.d;
    } catch { /* önbellek bozuksa yok say */ }

    const res = await fetch(`https://api.github.com/users/${encodeURIComponent(user)}/repos?per_page=100&sort=pushed`, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) throw new Error(`GitHub API HTTP ${res.status}`);
    const data = await res.json();
    try { sessionStorage.setItem(key, JSON.stringify({ t: Date.now(), d: data })); } catch { /* yer yoksa geç */ }
    return data;
  }

  async function main() {
    applyStatic();
    const year = document.getElementById('yil');
    if (year) year.textContent = String(new Date().getFullYear());

    config = await loadConfig();
    configFailed = !config;
    renderCards();
    updateSummary();

    const hidden = new Set(((config && config.hideRepos) || []).map((n) => String(n).toLowerCase()));
    for (const p of (config && config.featured) || []) {
      if (p.repo) hidden.add(String(p.repo).replace(/\/+$/, '').split('/').pop().toLowerCase());
    }

    try {
      repos = (await loadRepos(githubUser()))
        .filter((r) => !r.fork && !r.archived && !hidden.has(String(r.name).toLowerCase()))
        .sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at));
    } catch (err) {
      console.error('GitHub repoları alınamadı:', err);
      reposFailed = true;
    }
    renderRepos();
    updateSummary();
  }

  main();
})();
