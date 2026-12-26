// Laboratuvar haritası: Kali → pfSense (engellendi) → Wazuh akışının canlandırması.
(() => {
  'use strict';

  const Site = window.Site;
  const host = document.getElementById('netmap');
  if (!Site || !host) return;

  const detailEl = document.getElementById('node-detail');
  const feedEl = document.getElementById('feed');
  const countEl = document.getElementById('blocked-count');
  const NS = 'http://www.w3.org/2000/svg';

  const NODES = {
    kali: {
      name: 'Kali Linux',
      short: { tr: 'Saldırgan', en: 'Attacker' },
      role: { tr: 'Saldırgan makine', en: 'Attacker machine' },
      addr: 'OPT1   10.0.10.5',
      desc: {
        tr: "Saldırı denemelerini başlatan makine. Testte LAN'daki sunucunun 8080/TCP portuna bağlanmaya çalıştı.",
        en: 'Starts the attack attempts. In this test it tried to reach port 8080/TCP on the server in the LAN.',
      },
    },
    pfsense: {
      name: 'pfSense',
      short: { tr: 'Güvenlik duvarı', en: 'Firewall' },
      role: { tr: 'Güvenlik duvarı ve ağ geçidi', en: 'Firewall and gateway' },
      addr: 'LAN ↔ OPT1',
      desc: {
        tr: "LAN ve OPT1 segmentleri arasında yönlendirme yapar. OPT1'den gelen 8080/TCP isteğini kuralla engelledi ve olayı Syslog üzerinden Wazuh'a iletti.",
        en: 'Routes between the LAN and OPT1 segments. A firewall rule blocked the 8080/TCP request from OPT1 and the event went to Wazuh over Syslog.',
      },
    },
    target: {
      name: { tr: 'LAN sunucusu', en: 'LAN server' },
      short: { tr: 'Hedef', en: 'Target' },
      role: { tr: 'Korunan servis', en: 'Protected service' },
      addr: 'LAN   192.168.1.10:8080',
      desc: {
        tr: "Korunan servis. Engelleme kuralı sayesinde Kali'den gelen istek bu sunucuya hiç ulaşmadı.",
        en: 'The protected service. Thanks to the block rule, the request from Kali never reached it.',
      },
    },
    wazuh: {
      name: 'Wazuh SIEM',
      short: { tr: 'SIEM', en: 'SIEM' },
      role: { tr: 'Merkezi log toplama ve uyarı', en: 'Central log collection and alerting' },
      addr: 'Ubuntu Server   UDP 514',
      desc: {
        tr: "pfSense günlüklerini Syslog (UDP 514) ile toplar. Engelleme kaydı Wazuh Dashboard'da doğrulandı. Sıradaki adım: özel decoder ve alarm kuralları.",
        en: 'Collects pfSense logs over Syslog (UDP 514). The block event was verified in the Wazuh Dashboard. Next step: custom decoders and alert rules.',
      },
    },
  };
  const ORDER = ['kali', 'pfsense', 'target', 'wazuh'];

  // İki yerleşim: geniş ekranda yatay, dar ekranda dikey.
  const LAYOUTS = {
    wide: {
      type: 'wide', w: 600, h: 300, nodeW: 140, nodeH: 56, packetR: 5,
      pos: { kali: [90, 80], pfsense: [300, 160], target: [515, 80], wazuh: [515, 236] },
      zones: [
        { id: 'OPT1', x: 8, y: 18, w: 164, h: 116 },
        { id: 'LAN', x: 428, y: 18, w: 168, h: 264 },
      ],
      markAt: 0.42, markLabel: [-16, -8, 'end'],
    },
    tall: {
      type: 'tall', w: 360, h: 560, nodeW: 140, nodeH: 56, packetR: 5,
      pos: { kali: [180, 78], pfsense: [180, 272], target: [95, 470], wazuh: [265, 470] },
      zones: [
        { id: 'OPT1', x: 20, y: 20, w: 320, h: 116 },
        { id: 'LAN', x: 10, y: 402, w: 340, h: 145 },
      ],
      markAt: 0.38, markLabel: [-17, 4, 'end'],
    },
  };

  let layout = null;
  let svg = null;
  let packetsLayer = null;
  let marker = null;
  let selected = 'pfsense';
  let blocked = 0;

  function s(tag, attrs = {}, children = []) {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    for (const c of [].concat(children)) if (c !== null && c !== undefined) n.append(c);
    return n;
  }

  const lerp = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const pickLayout = () => (host.clientWidth < 480 ? LAYOUTS.tall : LAYOUTS.wide);

  function draw() {
    const L = pickLayout();
    layout = L;
    const P = L.pos;

    svg = s('svg', { viewBox: `0 0 ${L.w} ${L.h}`, role: 'group', 'aria-label': Site.t('map.aria') });

    for (const z of L.zones) {
      svg.append(s('rect', { class: 'zone', x: z.x, y: z.y, width: z.w, height: z.h, rx: 10 }));
      svg.append(s('text', { class: 'zone-label', x: z.x + 10, y: z.y + 18 }, [z.id]));
    }

    const line = (a, b, cls) => s('line', { class: cls, x1: P[a][0], y1: P[a][1], x2: P[b][0], y2: P[b][1] });
    svg.append(line('kali', 'pfsense', 'link'), line('pfsense', 'wazuh', 'link'), line('pfsense', 'target', 'link link-blocked'));

    packetsLayer = s('g');
    svg.append(packetsLayer);

    const [mx, my] = lerp(P.pfsense, P.target, L.markAt);
    marker = s('g', { class: 'block-mark', 'aria-hidden': 'true' }, [
      s('circle', { cx: mx, cy: my, r: 11 }),
      s('path', { d: `M${mx - 4.5} ${my - 4.5} L${mx + 4.5} ${my + 4.5} M${mx + 4.5} ${my - 4.5} L${mx - 4.5} ${my + 4.5}` }),
      s('text', { x: mx + L.markLabel[0], y: my + L.markLabel[1], 'text-anchor': L.markLabel[2] }, [Site.t('map.blocked')]),
    ]);
    svg.append(marker);

    for (const id of ORDER) {
      const n = NODES[id];
      const [cx, cy] = P[id];
      const g = s('g', {
        class: id === selected ? 'node selected' : 'node',
        tabindex: 0,
        role: 'button',
        'data-id': id,
        'aria-pressed': String(id === selected),
        'aria-label': `${Site.tv(n.name)}, ${Site.tv(n.role)}`,
      }, [
        s('rect', { x: cx - L.nodeW / 2, y: cy - L.nodeH / 2, width: L.nodeW, height: L.nodeH, rx: 8 }),
        s('text', { class: 'n-name', x: cx, y: cy - 2, 'text-anchor': 'middle' }, [Site.tv(n.name)]),
        s('text', { class: 'n-role', x: cx, y: cy + 16, 'text-anchor': 'middle' }, [Site.tv(n.short)]),
      ]);
      g.addEventListener('click', () => select(id));
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(id); }
      });
      svg.append(g);
    }

    host.replaceChildren(svg);
  }

  function select(id) {
    selected = id;
    svg.querySelectorAll('.node').forEach((g) => {
      const on = g.getAttribute('data-id') === id;
      g.classList.toggle('selected', on);
      g.setAttribute('aria-pressed', String(on));
    });
    renderDetail();
  }

  function renderDetail() {
    const n = NODES[selected];
    detailEl.replaceChildren(
      Site.h('h3', {}, [Site.tv(n.name), Site.h('span', { class: 'nd-role', text: Site.tv(n.role) })]),
      Site.h('p', { class: 'nd-addr', text: n.addr }),
      Site.h('p', { class: 'nd-desc', text: Site.tv(n.desc) }),
    );
  }

  // ---- Olay akışı ----
  const MAX_LINES = 6;
  const clock = () => new Date().toLocaleTimeString('en-GB', { hour12: false });

  function addFeed(src, key, kind, animate) {
    const cls = [kind ? `is-${kind}` : '', animate ? 'new' : ''].join(' ').trim();
    const li = Site.h('li', { class: cls || null, 'data-key': key }, [
      Site.h('time', { text: clock() }),
      Site.h('span', { class: 'f-src', text: src }),
      Site.h('span', { class: 'f-msg', text: Site.t(key) }),
    ]);
    feedEl.prepend(li);
    while (feedEl.children.length > MAX_LINES) feedEl.lastElementChild.remove();
  }

  function setCount(n) {
    blocked = n;
    if (countEl) countEl.textContent = String(n);
  }

  // ---- Canlandırma ----
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  function packet(from, to, cls, duration) {
    return new Promise((resolve) => {
      const L = layout;
      const a = L.pos[from];
      const b = L.pos[to];
      const dot = s('circle', { class: `packet ${cls}`, r: L.packetR, cx: a[0], cy: a[1] });
      packetsLayer.append(dot);
      const start = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - start) / duration);
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        dot.setAttribute('cx', a[0] + (b[0] - a[0]) * e);
        dot.setAttribute('cy', a[1] + (b[1] - a[1]) * e);
        if (k < 1) requestAnimationFrame(step);
        else { dot.remove(); resolve(); }
      };
      requestAnimationFrame(step);
    });
  }

  function flashNode(id, cls, ms) {
    const g = svg && svg.querySelector(`.node[data-id="${id}"]`);
    if (!g) return;
    g.classList.add(cls);
    setTimeout(() => g.classList.remove(cls), ms);
  }

  function hitMarker() {
    const c = marker.querySelector('circle');
    const ring = s('circle', { class: 'ripple', cx: c.getAttribute('cx'), cy: c.getAttribute('cy'), r: 11 });
    marker.prepend(ring);
    ring.addEventListener('animationend', () => ring.remove());
    marker.classList.add('hit');
    setTimeout(() => marker && marker.classList.remove('hit'), 900);
    flashNode('pfsense', 'hit', 900);
  }

  async function cycle() {
    addFeed('kali', 'feed.attempt', null, true);
    await Promise.all([0, 1, 2].map((i) => wait(i * 200).then(() => packet('kali', 'pfsense', 'attack', 1100))));
    hitMarker();
    addFeed('pfsense', 'feed.block', 'block', true);
    setCount(blocked + 1);
    await wait(320);
    await packet('pfsense', 'wazuh', 'log', 1000);
    addFeed('syslog', 'feed.syslog', null, true);
    await wait(160);
    flashNode('wazuh', 'alert', 1600);
    addFeed('wazuh', 'feed.alert', 'alert', true);
  }

  let active = false;
  let looping = false;
  let inView = true;

  async function loop() {
    if (looping) return;
    looping = true;
    await wait(700);
    while (active) {
      await cycle();
      await wait(3600);
    }
    looping = false;
  }

  function updateActive() {
    active = Site.motionOK && inView && !document.hidden;
    if (active) loop();
  }

  // ---- Başlat ----
  draw();
  renderDetail();

  // Sayfa açıldığında akış boş görünmesin: önceki bir testin kayıtları.
  addFeed('kali', 'feed.attempt', null, false);
  addFeed('pfsense', 'feed.block', 'block', false);
  addFeed('syslog', 'feed.syslog', null, false);
  addFeed('wazuh', 'feed.alert', 'alert', false);
  setCount(1);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      inView = entries.some((e) => e.isIntersecting);
      updateActive();
    }).observe(host);
  }
  document.addEventListener('visibilitychange', updateActive);
  updateActive();

  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      if (pickLayout() !== layout) draw();
    }).observe(host);
  }

  Site.onLang(() => {
    draw();
    renderDetail();
    feedEl.querySelectorAll('li').forEach((li) => {
      const msg = li.querySelector('.f-msg');
      if (msg) msg.textContent = Site.t(li.getAttribute('data-key'));
    });
  });
})();
