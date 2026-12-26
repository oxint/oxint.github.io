(() => {
  'use strict';

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Üstteki olay tablosunu bir kez, satır satır göster.
  const rows = document.querySelectorAll('.events tbody tr');
  rows.forEach((row, i) => {
    if (reduceMotion) row.classList.add('on');
    else setTimeout(() => row.classList.add('on'), 350 + i * 700);
  });

  const year = document.getElementById('yil');
  if (year) year.textContent = String(new Date().getFullYear());

  // Küçük DOM yardımcısı: metinler her zaman textContent ile eklenir.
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
    try {
      const parsed = new URL(url, window.location.href);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.href : null;
    } catch {
      return null;
    }
  }

  function repoName(value) {
    if (!value) return '';
    return String(value).replace(/\/+$/, '').split('/').pop().toLowerCase();
  }

  const STATUS_CLASS = { 'Tamamlandı': 'done', 'Devam ediyor': 'wip' };

  function renderProject(p) {
    const parts = [];

    if (p.status) {
      parts.push(h('span', { class: `status ${STATUS_CLASS[p.status] || 'neutral'}`, text: p.status }));
    }
    parts.push(h('h3', { text: p.title || 'Adsız proje' }));
    if (p.summary) parts.push(h('p', { class: 'summary', text: p.summary }));

    if (Array.isArray(p.flow) && p.flow.length > 1) {
      const labels = Array.isArray(p.flowLabels) ? p.flowLabels : [];
      const items = [];
      p.flow.forEach((step, i) => {
        items.push(h('li', { class: 'node' }, [
          h('strong', { text: step.name || '' }),
          step.role ? h('span', { text: step.role }) : null,
        ]));
        if (i < p.flow.length - 1) items.push(h('li', { class: 'edge', text: labels[i] || '' }));
      });
      parts.push(h('ol', { class: 'flow', 'aria-label': 'Akış şeması' }, items));
    }

    if (Array.isArray(p.highlights) && p.highlights.length) {
      parts.push(h('ul', { class: 'highlights' }, p.highlights.map((t) => h('li', { text: t }))));
    }

    if (Array.isArray(p.tags) && p.tags.length) {
      parts.push(h('ul', { class: 'tags', 'aria-label': 'Kullanılan araçlar' }, p.tags.map((t) => h('li', { text: t }))));
    }

    const links = [];
    for (const link of Array.isArray(p.links) ? p.links : []) {
      const href = safeUrl(link.url);
      if (href) links.push(h('a', { href, text: link.label || href }));
    }
    if (p.repo) {
      const href = safeUrl(p.repo.startsWith('http') ? p.repo : `https://github.com/${p.repo}`);
      if (href) links.push(h('a', { href, text: 'Kaynak kodu GitHub\'da' }));
    }
    if (links.length) parts.push(h('div', { class: 'links' }, links));

    return h('article', { class: 'project' }, parts);
  }

  function renderRepo(repo) {
    const meta = [];
    if (repo.language) meta.push(h('span', { text: repo.language }));
    if (repo.pushed_at) {
      const date = new Date(repo.pushed_at).toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
      meta.push(h('span', { text: `Güncelleme: ${date}` }));
    }
    const homepage = repo.homepage ? safeUrl(repo.homepage) : null;
    if (homepage) meta.push(h('a', { href: homepage, text: 'Siteyi aç' }));

    return h('li', {}, [
      h('a', { class: 'name', href: safeUrl(repo.html_url) || '#', text: repo.name }),
      repo.description ? h('p', { class: 'desc', text: repo.description }) : null,
      h('div', { class: 'meta' }, meta),
    ]);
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
    const featuredBox = document.getElementById('featured');
    const reposBlock = document.getElementById('repos-block');
    const reposList = document.getElementById('repos');

    const config = await loadConfig();
    if (config && Array.isArray(config.featured)) {
      config.featured.forEach((p) => featuredBox.append(renderProject(p)));
    } else {
      featuredBox.append(h('p', { class: 'notice', text: 'Proje listesi şu an yüklenemedi. Sayfayı yenilemeyi dene.' }));
    }

    const user = (config && config.githubUser) || 'oxint';
    const hidden = new Set(((config && config.hideRepos) || []).map((n) => String(n).toLowerCase()));
    for (const p of (config && config.featured) || []) if (p.repo) hidden.add(repoName(p.repo));

    try {
      const repos = (await loadRepos(user))
        .filter((r) => !r.fork && !r.archived && !hidden.has(r.name.toLowerCase()))
        .sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at));

      if (repos.length) {
        repos.forEach((r) => reposList.append(renderRepo(r)));
        reposBlock.hidden = false;
      }
    } catch (err) {
      console.error('GitHub repoları alınamadı:', err);
      reposList.replaceWith(h('p', { class: 'notice' }, [
        'Tüm repolarımı ',
        h('a', { href: `https://github.com/${user}`, text: `github.com/${user}` }),
        ' adresinde görebilirsin.',
      ]));
      reposBlock.hidden = false;
    }
  }

  main();
})();
