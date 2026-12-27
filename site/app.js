(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const app = $('#app'), S = { user: null, games: [], news: [] };
  const GENRES = ['액션', '어드벤처', 'RPG', '격투', '슈팅', '플랫포머', '퍼즐', '전략', '시뮬레이션', '레이싱', '스포츠', '리듬', '호러', '생존', '로그라이크', '디펜스', '샌드박스', '카드', '보드', '아케이드', '캐주얼', '방치형', '스토리', '두뇌', '교육'];
  const kindOf = g => !g.genre ? '' : GENRES.includes(g.genre) ? g.genre : '기타';
  const ENV = { pc: 'PC', mobile: '휴대폰', cam: '웹캠 사용', online: '온라인 대전', pad: '게임패드' };
  const date = t => { const d = new Date(t); return `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.`; };
  const isHttps = u => { try { return new URL(u).protocol === 'https:'; } catch { return false; } };
  const isDev = () => S.user?.role === 'dev';   // 'join'이면 초대는 받았지만 아직 가입 전
  const ADMIN = 'smartbotsurpport@gmail.com';
  const isAdmin = () => isDev() && S.user.email === ADMIN;
  const mine = x => isAdmin() || x.ownerUid === S.user?.uid;
  const open = () => S.games.filter(g => g.status === 'public').sort((a, b) => b.createdAt - a.createdAt);
  const news = () => [...S.news].sort((a, b) => b.createdAt - a.createdAt);
  const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); };
  const why = e => e?.code === 'permission-denied' ? '권한이 없어요. 가입한 개발자 계정인지 확인해 주세요.'
    : e?.code === 'unavailable' ? '인터넷 연결을 확인하고 다시 시도해 주세요.' : `처리하지 못했어요. 다시 시도해 주세요. (${e?.code || e?.message || e})`;


  /* ===== 기기에서 불러온 사진 =====
     무료 요금제에는 파일 저장소가 없어서, 브라우저에서 줄인 뒤 데이터베이스에 글자로 저장한다 */
  const isPic = v => typeof v === 'string' && /^data:image\/(webp|jpeg|png);base64,[\w+/=]+$/.test(v);
  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('image')); i.src = src; });
  // w, h에 맞춰 줄이고(crop이면 가운데를 잘라 꽉 채움) max 글자 이하가 될 때까지 압축
  function shrink(img, w, h, max, crop) {
    const iw = img.naturalWidth || w, ih = img.naturalHeight || h;
    for (let k = 1; k > .3; k *= .82) {
      const s = Math.min(1, (crop ? Math.max : Math.min)(w / iw, h / ih)) * k, c = document.createElement('canvas'), x = c.getContext('2d');
      let sx = 0, sy = 0, sw = iw, sh = ih;
      if (crop) { const r = w / h; if (iw / ih > r) { sw = ih * r; sx = (iw - sw) / 2; } else { sh = iw / r; sy = (ih - sh) / 2; } }
      c.width = Math.max(1, Math.round(sw * s)); c.height = Math.max(1, Math.round(sh * s));
      x.imageSmoothingQuality = 'high'; x.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
      const webp = c.toDataURL('image/webp', .5).startsWith('data:image/webp');
      if (!webp) { x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#0b0f1a'; x.fillRect(0, 0, c.width, c.height); }
      for (const q of [.86, .76, .64]) { const u = c.toDataURL(webp ? 'image/webp' : 'image/jpeg', q); if (u.length <= max) return u; }
    }
    throw new Error('big');
  }
  async function readPic(file) {
    if (file.size > 40e6) throw new Error('size');
    const u = URL.createObjectURL(file);
    try { return await loadImg(u); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
  }

  /* ===== 표지가 없는 게임에 자동으로 그려 주는 그림 ===== */
  let artN = 0;
  function art(g) {
    let h = 2166136261; for (const c of g.id + g.title) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
    const R = (a, b) => { h = Math.imul(h ^ h >>> 15, 2246822507) >>> 0; h = (h + 0x9e3779b9) >>> 0; return a + h / 4294967296 * (b - a); };
    const kind = g.art || ['arcs', 'rings', 'orbit', 'beams'][h % 4], n = 'a' + ++artN, f = x => x.toFixed(1);
    const G = `url(#${n})`, B = `url(#${n}b)`;
    const glow = (k, c) => `<radialGradient id="${n}${k}">${[[0, 1], [.4, .62], [.72, .18], [1, 0]].map(([o, a]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
    let s = '';
    if (kind === 'arcs') {
      s = `<circle cx="470" cy="290" r="220" fill="${B}" opacity=".8" transform="translate(-235 -145) scale(1.5)"/>`;
      for (let i = 0; i < 9; i++) { const r = 130 + i * 27; s += `<path d="M${f(470 - r * .95)} ${f(300 + r * .55)}A${r} ${r} 0 0 1 ${f(470 + r * .8)} ${f(285 - r * .6)}" fill="none" stroke="${G}" stroke-width="${f(24 - i * 2.3)}" stroke-linecap="round" opacity="${f(1 - i * .1)}"/>`; }
      for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283 + R(-.08, .08), p = R(38, 74), q = p + R(40, 190); s += `<path d="M${f(470 + p * Math.cos(a))} ${f(290 + p * Math.sin(a))}L${f(470 + q * Math.cos(a))} ${f(290 + q * Math.sin(a))}" stroke="#fff" stroke-width="${f(R(1, 4))}" opacity="${f(R(.3, .95))}"/>`; }
      s += `<circle cx="470" cy="290" r="110" fill="url(#${n}c)"/><circle cx="470" cy="290" r="21" fill="#fff"/>`;
    } else if (kind === 'rings') {
      const t = R(-90, 90);
      [66, 120, 176, 236, 302, 374].forEach((r, i) => { const c = 6.283 * r; s += `<circle cx="400" cy="300" r="${r}" fill="none" stroke="#1a3570" stroke-width="3"/><circle cx="400" cy="300" r="${r}" fill="none" stroke="${G}" stroke-width="${13 - i}" stroke-linecap="round" stroke-dasharray="${f(c * R(.25, .75))} ${f(c)}" transform="rotate(${f(R(0, 360))} 400 300)"/>`; });
      s += `<path d="M400 300L${f(400 + 220 * Math.cos(t / 57.3 - 1))} ${f(300 + 220 * Math.sin(t / 57.3 - 1))}" stroke="#fff" stroke-width="8" stroke-linecap="round"/><circle cx="400" cy="300" r="17" fill="#fff"/>`;
    } else if (kind === 'orbit') {
      const t = f(R(-32, 32));
      s = `<circle cx="400" cy="300" r="270" fill="${B}" opacity=".85"/>`;
      for (let i = 0; i < 7; i++) s += `<ellipse cx="400" cy="300" rx="${140 + i * 44}" ry="${46 + i * 17}" fill="none" stroke="${G}" stroke-width="${f(4.6 - i * .45)}" opacity="${f(1 - i * .12)}" transform="rotate(${t} 400 300)"/>`;
      s += `<circle cx="400" cy="300" r="82" fill="#000" stroke="#dff7ff" stroke-width="4"/>`;
      for (let i = 0; i < 26; i++) { const a = R(0, 6.283), r = R(1, 2.7), x = f(400 + 136 * r * Math.cos(a)), y = f(300 + 74 * r * Math.sin(a)), q = f(R(6, 20)); s += `<rect x="${x}" y="${y}" width="${q}" height="${q}" fill="${['#fff', '#57d8ff', '#a97bff'][i % 3]}" transform="rotate(${f(R(0, 80))} ${x} ${y})"/>`; }
    } else if (kind === 'snow') {
      s = `<circle cx="630" cy="140" r="170" fill="${B}" opacity=".6"/><circle cx="630" cy="140" r="60" fill="#e9f4ff"/><path d="M0 470L120 380 220 450 360 320 500 440 620 360 800 470V600H0Z" fill="#1b2a75"/><path d="M0 540L160 460 300 520 470 440 640 520 800 460V600H0Z" fill="#dfeaff"/>`;
      for (let i = 0; i < 50; i++) { const x = R(-60, 800), y = R(20, 520), l = R(20, 160); s += `<path d="M${f(x)} ${f(y)}l${f(l)} ${f(-l * .32)}" stroke="#fff" stroke-width="${f(R(1, 3.2))}" opacity="${f(R(.15, .7))}"/>`; }
      s += `<path d="M-20 440Q220 400 430 236" fill="none" stroke="#ff3b5c" stroke-width="18" stroke-linecap="round"/><path d="M-20 466Q230 420 440 254" fill="none" stroke="#ffd36b" stroke-width="7" stroke-linecap="round"/><g transform="translate(450 224) rotate(-30) scale(1.25)"><rect x="-34" y="-28" width="62" height="50" rx="5" fill="#ff3b5c"/><path d="M-9-28h12v50h-12z" fill="#fff"/><path d="M-3-28q-24-26-26-6 4 8 26 6q24-26 26-6-4 8-26 6" fill="#fff"/></g>`;
    } else if (kind === 'origin') {
      // 태초의 빛: 지평선 위로 처음 떠오르는 별과 로고의 사선
      for (let i = 0; i < 90; i++) s += `<circle cx="${f(R(0, 800))}" cy="${f(R(0, 420))}" r="${f(R(.4, 1.5))}" fill="#fff" opacity="${f(R(.15, .8))}"/>`;
      s += `<g class="dawn"><ellipse cx="400" cy="410" rx="520" ry="230" fill="${B}" opacity=".9"/><ellipse cx="400" cy="408" rx="250" ry="120" fill="url(#${n}c)" opacity=".75"/><circle cx="400" cy="408" r="95" fill="url(#${n}w)"/></g>`;
      s += '<circle cx="400" cy="1310" r="900"/>';
      [[26, .1], [14, .2], [6, .5], [2.4, 1]].forEach(([w, o]) => s += `<circle cx="400" cy="1310" r="900" fill="none" stroke="url(#${n}h)" stroke-width="${w}" stroke-opacity="${o}"/>`);
      s += `<g class="spark"><circle cx="400" cy="410" r="26" fill="url(#${n}w)"/>${g.id === 'k' ? '' : '<path d="M338 484Q398 407.500 462 336 402 412.500 338 484" fill="#fff"/>'}<path d="M170 410Q400 406.500 630 410 400 413.500 170 410" fill="#dff8ff"/></g>`;
    } else {
      s = `<circle cx="${f(R(250, 550))}" cy="300" r="320" fill="${B}" opacity=".7"/>`;
      for (let i = 0; i < 15; i++) { const x = R(-80, 760), w = R(6, 54); s += `<path d="M${f(x)} 640l330-700h${f(w)}l-330 700z" fill="${i % 5 ? G : '#fff'}" opacity="${f(R(.25, .95))}"/>`; }
    }
    return `<svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="${n}" gradientUnits="userSpaceOnUse" x1="100" y1="560" x2="700" y2="60"><stop stop-color="#7a07ff"/><stop offset=".5" stop-color="#2a6bff"/><stop offset="1" stop-color="#3ff0ff"/></linearGradient>${glow('b', { arcs: '#5a14d8', orbit: '#6a0df0', snow: '#7fb4ff', origin: '#4a12e8', beams: '#1b46ff' }[kind] || '#2a6bff')}${glow('c', '#7fe9ff')}${kind === 'origin' ? glow('w', '#fff') + `<linearGradient id="${n}h" gradientUnits="userSpaceOnUse" x1="0" x2="800"><stop stop-color="#7a07ff" stop-opacity="0"/><stop offset=".22" stop-color="#7a07ff"/><stop offset=".5" stop-color="#fff"/><stop offset=".78" stop-color="#1fb6ff"/><stop offset="1" stop-color="#1fb6ff" stop-opacity="0"/></linearGradient>` : ''}</defs><path fill="#05060f" d="M0 0h800v600H0z"/>${s}</svg>`;
  }
  const icon = (g, c = '') => isPic(g.icon) ? `<img class="ico ${c}" src="${g.icon}" alt="">` : '';
  const cover = g => isPic(g.cover) ? `<img src="${g.cover}" alt="">` : isHttps(g.coverUrl) ? `<img src="${esc(g.coverUrl)}" alt="" loading="lazy" data-art="${esc(g.id)}">` : art(g);
  // 표지 이미지가 안 열리면 자동 그림으로 바꾼다
  document.addEventListener('error', e => {
    const i = e.target; if (i.tagName !== 'IMG' || !('art' in i.dataset)) return;
    const g = S.games.find(x => x.id === i.dataset.art) || S.draft || { id: 'x', title: 'KOZIX' };
    i.outerHTML = art(g);
  }, true);

  /* ===== 공용 조각 ===== */
  const label = g => `<div class="lb">${icon(g)}<div><h3>${esc(g.title)}</h3><p>${esc(g.tagline)}</p></div></div>`;
  let stats = {};
  const RT = window.KOZIX_FIREBASE.databaseURL;
  const loadStats = () => fetch(`${RT}/stats.json`, { signal: AbortSignal.timeout(3000) }).then(r => r.ok ? r.json() : null).then(x => { stats = x || {}; }).catch(() => {});
  const count = (id, k) => stats[id]?.[k] || 0;
  const bump = (id, k) => { (stats[id] ||= {})[k] = count(id, k) + 1; fetch(`${RT}/stats/${id}/${k}.json`, { method: 'PUT', body: '{".sv":{"increment":1}}' }).catch(() => {}); };
  const card = g => `<a class="card" href="#game-${esc(g.id)}"><div class="im">${cover(g)}</div>${label(g)}<small class="stat">플레이 ${count(g.id, 'plays')}, 좋아요 ${count(g.id, 'likes')}</small></a>`;
  const newsRow = n => `<li><a href="#post-${esc(n.id)}"><i>${esc(n.kind)}</i><b>${esc(n.title)}</b><i>${date(n.createdAt)}</i></a></li>`;
  const page = html => { app.innerHTML = `<div class="page">${html}</div>`; };
  const hangul = t => /[ㄱ-힣]/.test(t);
  const none = () => `<div class="empty"><p>아직 공개된 게임이 없어요. 첫 게임이 올라오면 여기에서 바로 플레이할 수 있습니다.</p>${isDev() ? '<a class="btn sm" href="#dev-new">첫 게임 올리기</a>' : ''}</div>`;

  /* 직책 그림 */
  const ICON = {
    story: '<path d="M60 34C48 24 30 22 14 25v66c16-3 34-1 46 9 12-10 30-12 46-9V25c-16-3-34-1-46 9zM60 34v66"/><path d="M28 43c7-.6 13 .4 19 3M28 59c7-.6 13 .4 19 3M92 43c-7-.6-13 .4-19 3"/>',
    art: '<path d="M104 14C82 24 58 46 46 66l10 10c20-12 42-36 52-58z"/><path d="M46 66c-13-1-20 7-21 17-1 8-5 13-13 15 16 9 41 5 44-22z"/>',
    audio: '<path d="M12 52v16M26 38v44M40 22v76M54 44v32M68 12v96M82 34v52M96 46v28M110 54v12"/>',
    code: '<path d="M36 30L10 60l26 30M84 30l26 30-26 30M71 18L49 102"/>',
    play: '<circle cx="60" cy="60" r="38"/><circle cx="60" cy="60" r="15"/><path d="M60 8v26M60 86v26M8 60h26M86 60h26"/>',
    player: '<path d="M6 60c14-24 33-36 54-36s40 12 54 36c-14 24-33 36-54 36S20 84 6 60z"/><path d="M34 61h13l7-17 12 33 8-16h12"/>',
    server: '<path d="M18 16h84v26H18zM18 49h84v26H18zM18 82h84v26H18z"/><path d="M32 29h2M32 62h2M32 95h2M52 29h36M52 62h36M52 95h36"/>',
  };

  /* ===== 방문자 화면 ===== */
  function home() {
    const all = open(), top = all.find(g => g.title === STUDIO.featured) || all[0], list = all.slice(0, 9);
    app.innerHTML = `
      <section class="hero">
        <div class="art">${top ? cover(top) : art({ id: 'k', title: 'KOZIX', art: 'origin' })}</div>
        <svg class="cut" viewBox="0 0 54 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="cg" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#2754dd"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#1fc8ff"/></linearGradient><filter id="cb" x="-1" y="-.2" width="3" height="1.4"><feGaussianBlur stdDeviation="1.5"/></filter></defs><path d="M-4 107.4Q24 48 58-7.4 30 52-4 107.4" fill="#1f8bff" filter="url(#cb)"/><path d="M-4 107.4Q25.6 49 58-7.4 28.4 51-4 107.4" fill="url(#cg)" stroke="url(#cg)" stroke-width=".35"/></svg>
        <svg class="cut m" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="cm"><stop stop-color="#2754dd"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#1fc8ff"/></linearGradient></defs><path d="M0 24.6L0 23.6Q50 10.4 100-.6L100 .4Q50 13.6 0 24.6" fill="url(#cm)"/></svg>
        <div class="t">${top ? `${icon(top, 'xl')}<h1 class="${hangul(top.title) ? 'ko' : ''}">${esc(top.title)}</h1><p>${esc(top.tagline)}</p><a class="btn" href="#game-${esc(top.id)}" data-play>바로 플레이</a>`
          : `<h1 class="ko">${esc(STUDIO.project)}</h1><p>${esc(STUDIO.name)}의 첫 번째 공식 프로젝트</p><a class="btn" href="#studio">스튜디오 소개</a>`}</div>
      </section>
      <section class="sec"><div class="head"><h2>게임</h2>${all.length > list.length ? `<a class="txt end" href="#games">${all.length}개 모두 보기</a>` : ''}</div>
        ${list.length ? `<div class="grid ${list.length >= 4 ? 'lead' + (list.length === 4 ? ' four' : '') : ''}">${list.map(card).join('')}</div>` : none()}</section>
      ${S.news.length ? `<section class="sec"><div class="head"><h2>소식</h2><a class="txt end" href="#news">모두 보기</a></div><ul class="news">${news().slice(0, 4).map(newsRow).join('')}</ul></section>` : ''}`;
    const pic = $('.hero .art>*');
    if (top && isPic(top.cover)) store.shots(top.id).then(l => { const i = $('.hero .art>img'); if (i && isPic(l[0]) && i.getAttribute('src') === top.cover) i.src = l[0]; }).catch(() => {});
    if (matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)').matches)
      $('.hero').onpointermove = e => { const p = $('.hero .art>*') || pic; p.style.transform = `translate(${(.5 - e.clientX / innerWidth) * 24}px,${(.5 - e.clientY / innerHeight) * 20}px)`; };
  }

  function games() {
    const all = open(), kinds = [...GENRES, '기타'].filter(k => all.some(g => kindOf(g) === k));
    let f = '', q = '', pop = false;
    page(`<div class="head"><h1>게임</h1>${all.length > 8 ? '<input class="search" id="q" type="search" placeholder="게임 이름 찾기" aria-label="게임 이름 찾기">' : ''}</div>
      ${all.length ? `<div class="head"><div class="filters" role="group" aria-label="종류">${[['', '전체'], ...kinds.map(k => [k, k]), ...(all.some(g => g.env?.includes('mobile')) ? [['@m', '휴대폰 가능']] : [])].map(([v, t]) => `<button data-f="${esc(v)}" aria-pressed="${!v}">${esc(t)}</button>`).join('')}</div><div><button class="txt" id="pop" aria-pressed="false">인기순</button> <button class="txt" id="rnd">아무 게임</button></div></div><div class="grid" id="list"></div>` : none()}`);
    const draw = () => { if (!$('#list')) return;
      const r = all.filter(g => (!f || (f === '@m' ? g.env?.includes('mobile') : kindOf(g) === f)) && (g.title + g.tagline).toLowerCase().includes(q));
      if (pop) r.sort((a, b) => count(b.id, 'plays') - count(a.id, 'plays'));
      $('#list').innerHTML = r.map(card).join('') || '<p class="hint">찾는 게임이 없어요.</p>'; };
    $$('[data-f]').forEach(b => b.onclick = () => { f = b.dataset.f; $$('[data-f]').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
    if ($('#q')) $('#q').oninput = e => { q = e.target.value.trim().toLowerCase(); draw(); };
    if ($('#pop')) { $('#pop').onclick = e => { pop = !pop; e.target.setAttribute('aria-pressed', pop); draw(); };
      $('#rnd').onclick = () => location.hash = 'game-' + all[Math.random() * all.length | 0].id; }
    draw();
  }

  let autoplay = false;
  document.addEventListener('click', e => { if (e.target.closest('[data-play]')) autoplay = true; });

  function game(id) {
    const g = S.games.find(x => x.id === id), auto = autoplay; autoplay = false;
    if (!g) return page('<h1>게임을 찾을 수 없어요</h1><p class="hint">숨겨졌거나 삭제된 게임입니다.</p><p style="margin-top:24px"><a class="btn sm" href="#games">다른 게임 보기</a></p>');
    const env = g.env || [], phone = matchMedia('(pointer:coarse)').matches, ok = isHttps(g.playUrl) && new URL(g.playUrl).origin !== location.origin;
    const credits = Array.isArray(g.credits) ? g.credits.filter(c => c && c.name) : [];
    const posts = news().filter(n => n.gameId === g.id), others = open().filter(x => x.id !== g.id).slice(0, 4);
    page(`<div class="stage" id="stage"><div class="cv">${cover(g)}</div><div class="go"><button class="btn" id="play">플레이</button>
        ${!ok ? '<p>아직 연결된 게임 링크가 없어요.</p>' : phone && env.length && !env.includes('mobile') ? '<p>PC에서 하는 게임이에요. 휴대폰에서는 조작이 안 될 수 있어요.</p>' : env.includes('cam') ? '<p>시작하면 웹캠 사용을 물어봅니다. 허용을 눌러 주세요.</p>' : ''}</div></div>
      <div class="bar"><button class="txt" id="fs">전체 화면</button>${ok ? `<a class="txt" href="${esc(g.playUrl)}" target="_blank" rel="noopener">새 창에서 열기</a>` : ''}<button class="txt" id="like">좋아요 ${count(g.id, 'likes')}</button><button class="txt r" id="share">링크 복사</button></div>
      <div class="info"><div><div class="name">${icon(g, 'xl')}<div><h1>${esc(g.title)}</h1><p class="tag">${esc(g.tagline)}</p></div></div>${g.desc ? `<p class="pre">${esc(g.desc)}</p>` : ''}</div>
        <div>${g.controls ? `<h3>조작법</h3><p class="pre" style="margin:0 0 28px">${esc(g.controls)}</p>` : ''}
          <dl class="facts">${credits.length ? '' : `<dt>만든 사람</dt><dd>${esc(g.ownerName)}</dd>`}${g.genre ? `<dt>장르</dt><dd>${esc(g.genre)}</dd>` : ''}${env.length ? `<dt>환경</dt><dd>${env.map(e => esc(ENV[e] || e)).join(', ')}</dd>` : ''}<dt>공개일</dt><dd>${date(g.createdAt)}</dd></dl></div></div>
      <section id="shots" class="shots" hidden></section>
      ${credits.length ? `<section style="padding-top:56px"><div class="head"><h2>만든 사람들</h2></div><ul class="makers">${credits.map(c => `<li><b>${esc(c.name)}</b><span>${esc(c.role)}</span></li>`).join('')}</ul></section>` : ''}
      ${posts.length ? `<section style="padding-top:44px"><div class="head"><h2>업데이트</h2></div><ul class="news">${posts.slice(0, 6).map(newsRow).join('')}</ul></section>` : ''}
      ${others.length ? `<section style="padding-top:64px"><div class="head"><h2>다른 게임</h2></div><div class="grid">${others.map(card).join('')}</div></section>` : ''}`);
    document.title = `${g.title} | KOZIX STUDIOS`;
    const stage = $('#stage'), box = $('#shots');
    store.shots(g.id).then(l => {
      l = l.filter(isPic); if (!l.length || !box.isConnected) return;
      const cv = $('.cv>img', stage); if (cv && isPic(g.cover)) cv.src = l[0];
      box.innerHTML = `<div class="head"><h2>플레이 화면</h2>${l.length > 1 ? '<div><button class="txt" data-go="-1">이전</button><button class="txt end" data-go="1">다음</button></div>' : ''}</div><div class="reel" tabindex="0" aria-label="플레이 화면 ${l.length}장">${l.map((u, i) => `<button data-i="${i}" aria-label="${i + 1}번째 화면 크게 보기"><img src="${u}" alt="${esc(g.title)} 플레이 화면 ${i + 1}"></button>`).join('')}</div><dialog><img alt=""><button class="txt">닫기</button></dialog>`;
      box.hidden = false;
      const reel = $('.reel', box), big = $('dialog', box);
      $$('[data-go]', box).forEach(b => b.onclick = () => reel.scrollBy({ left: b.dataset.go * reel.clientWidth * .8, behavior: 'smooth' }));
      $$('[data-i]', box).forEach(b => b.onclick = () => { $('img', big).src = l[b.dataset.i]; big.showModal(); });
      big.onclick = () => big.close();
    }).catch(e => console.error(e));
    const exit = () => { stage.classList.remove('full'); document.body.classList.remove('playing'); };
    const start = () => {
      if (!ok) return toast('아직 연결된 게임 링크가 없어요');
      if ($('iframe', stage)) return;
      // 게임은 다른 주소에서 열리므로 홈페이지의 로그인 정보에 접근할 수 없다
      stage.innerHTML = `<iframe title="${esc(g.title)}" src="${esc(g.playUrl)}" allow="fullscreen; autoplay; gamepad; accelerometer; gyroscope${env.includes('cam') ? '; camera; microphone' : ''}" sandbox="allow-scripts allow-same-origin allow-pointer-lock allow-forms allow-modals allow-popups allow-downloads allow-orientation-lock"></iframe><button class="exit">나가기</button>`;
      $('.exit', stage).onclick = exit; bump(g.id, 'plays');
      const fr = $('iframe', stage); fr.onload = () => fr.focus(); fr.focus();
      if (phone) { stage.classList.add('full'); document.body.classList.add('playing'); }
    };
    $('#play').onclick = start;
    $('#like').onclick = e => { if (localStorage.getItem('like-' + g.id)) return toast('이미 눌렀어요');
      localStorage.setItem('like-' + g.id, 1); bump(g.id, 'likes'); e.target.textContent = `좋아요 ${count(g.id, 'likes')}`; };
    $('#fs').onclick = async () => {
      start(); if (!ok) return;
      try { await stage.requestFullscreen(); } catch { stage.classList.add('full'); document.body.classList.add('playing'); }
      $('iframe', stage)?.focus();
    };
    $('#share').onclick = async () => { try { await navigator.clipboard.writeText(location.href); toast('링크를 복사했어요'); } catch { toast('주소창의 주소를 복사해 주세요'); } };
    if (auto && ok) start();
  }

  function newsPage() {
    page(`<div class="head"><h1>소식</h1></div>${S.news.length ? `<ul class="news">${news().map(newsRow).join('')}</ul>` : '<div class="empty">아직 올라온 소식이 없어요.</div>'}`);
  }
  function post(id) {
    const n = S.news.find(x => x.id === id);
    if (!n) return page('<h1>소식을 찾을 수 없어요</h1><p style="margin-top:24px"><a class="btn sm" href="#news">소식 모두 보기</a></p>');
    const g = open().find(x => x.id === n.gameId);
    page(`<article class="post"><h1>${esc(n.title)}</h1><p class="meta">${esc(n.kind)}, ${date(n.createdAt)}, ${esc(n.ownerName)}</p><p class="body">${esc(n.body)}</p>${g ? `<a class="btn sm" href="#game-${esc(g.id)}">${esc(g.title)} 플레이</a>` : ''}</article>`);
    document.title = `${n.title} | KOZIX STUDIOS`;
  }
  function studio() {
    const T = window.STUDIO, g = open().find(x => x.title.replace(/\s/g, '') === T.project.replace(/\s/g, '')), n = T.members.length;
    app.innerHTML = `
      <section class="origin"><div class="sky">${art({ id: 'o', title: T.name, art: 'origin' })}</div>
        <div class="t"><h1>${esc(T.slogan)}</h1><p><b>${esc(T.name)}</b><span>${esc(T.est)}</span></p></div></section>
      <section class="sec tell"><p class="about">${esc(T.intro)}</p></section>
      <section class="sec"><div class="first"><div class="sky">${art({ id: 'first', title: T.project, art: 'beams' })}</div><div><p>첫 번째 공식 프로젝트</p><h2>${esc(T.project)}</h2>${g ? `<a class="btn sm" href="#game-${esc(g.id)}">플레이하러 가기</a>` : ''}</div></div></section>
      <section class="sec"><div class="head crew-h"><h2>초대 창립 멤버</h2><p>${esc(T.name)}를 시작한 ${n}명입니다.</p></div>
        <ul class="crew">${T.members.map((m, i) => `<li style="--p:${n > 1 ? Math.round(i / (n - 1) * 100) : 0}%"><div class="box"><svg viewBox="0 0 120 120" aria-hidden="true">${ICON[m.icon] || ICON.play}</svg><div class="who"><b>${esc(m.name)}</b><i lang="en">${esc(m.role)}</i><span>${esc(m.ko)}</span></div></div></li>`).join('')}</ul></section>
      ${STUDIO.contact ? `<section class="sec"><div class="head"><h2>문의</h2></div><a class="tag" href="mailto:${esc(STUDIO.contact)}">${esc(STUDIO.contact)}</a></section>` : ''}`;
  }

  /* ===== GitHub 링크 해석 ===== */
  function readLink(raw) {
    let u; try { u = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : 'https://' + raw); } catch { return { error: '링크 형식이 아니에요. 주소창의 주소를 그대로 붙여넣어 주세요.' }; }
    u.protocol = 'https:';
    const p = u.pathname.split('/').filter(Boolean).map(x => { try { return decodeURIComponent(x); } catch { return x; } });
    const host = u.hostname.toLowerCase().replace(/^www\./, ''), enc = a => a.map(encodeURIComponent).join('/');
    const pages = (o, r, path = []) => `https://${o.toLowerCase()}.github.io/` + (r.toLowerCase() === `${o}.github.io`.toLowerCase() ? '' : encodeURIComponent(r) + '/') + enc(path);
    const slash = s => /\.html?$/i.test(s) || s.endsWith('/') ? s : s + '/';
    if (host === 'github.com' || host === 'raw.githubusercontent.com') {
      if (p.length < 2) return { error: '게임 저장소 링크를 붙여넣어 주세요. 예: https://github.com/아이디/게임이름' };
      const [o, r0] = p, r = r0.replace(/\.git$/, '');
      let path = host === 'github.com' ? (['blob', 'tree', 'raw'].includes(p[2]) ? p.slice(4) : []) : p[2] === 'refs' ? p.slice(5) : p.slice(3);
      return { gh: { o, r }, path, repoUrl: `https://github.com/${o}/${r}`, playUrl: slash(pages(o, r, path)) };
    }
    if (host.endsWith('.github.io')) {
      const o = host.slice(0, -10), r = p.length && !/\.html?$/i.test(p[0]) ? p[0] : host, path = r === host ? p : p.slice(1);
      return { gh: { o, r }, path, repoUrl: `https://github.com/${o}/${r}`, playUrl: slash(u.origin + '/' + enc(p)) + u.search };
    }
    if (u.origin === location.origin) return { error: '이 홈페이지 주소 말고 게임 주소를 붙여넣어 주세요.' };
    if (!host.includes('.')) return { error: '인터넷에 올라간 주소여야 해요.' };
    return { repoUrl: '', playUrl: u.href, other: host };
  }
  // 저장소 안을 살펴 게임 파일과 표지를 찾고, 실제로 열리는지 확인
  async function inspect(L) {
    const out = { html: [], cover: '', name: '', about: '' };
    if (!L.gh) return out;
    const api = `https://api.github.com/repos/${encodeURIComponent(L.gh.o)}/${encodeURIComponent(L.gh.r)}`;
    const get = async u => { const r = await fetch(u); if (!r.ok) throw Object.assign(new Error(r.status), { status: r.status }); return r.json(); };
    const file = L.path.length && /\.html?$/i.test(L.path.at(-1)), dir = file ? L.path.slice(0, -1) : L.path;
    try {
      const [repo, list] = await Promise.all([get(api), get(`${api}/contents/${dir.map(encodeURIComponent).join('/')}`)]);
      out.name = repo.name; out.about = repo.description || '';
      const names = Array.isArray(list) ? list.filter(f => f.type === 'file').map(f => f.name) : [];
      out.html = names.filter(n => /\.html?$/i.test(n)).sort((a, b) => b.localeCompare(a, 'ko', { numeric: true }));
      out.index = names.includes('index.html');
      const base = file ? L.playUrl.replace(/[^/]*$/, '') : L.playUrl;
      const c = names.find(n => /^(cover|thumbnail|thumb)\.(png|jpe?g|webp|gif)$/i.test(n)) ;
      if (c) out.cover = base + encodeURIComponent(c);
      if (!file && !out.index && out.html.length) { L.playUrl = base + encodeURIComponent(out.html[0]); out.pick = base; }
    } catch (e) { out.fail = e.status === 404 ? 'private' : e.status === 403 || e.status === 429 ? 'limit' : 'net'; }
    try { out.live = (await fetch(L.playUrl, { cache: 'no-store' })).ok; } catch { out.live = false; }
    return out;
  }
  const nice = n => n.replace(/\.github\.io$/, '').replace(/[-_]+/g, ' ').replace(/\b[a-z]/g, c => c.toUpperCase());

  /* ===== 개발자 화면 ===== */
  const devPage = (on, html) => {
    page(`<div class="tabs">${[['dev', '내 게임'], ['dev-new', '게임 올리기'], ['dev-news', '소식 쓰기'], ['dev-team', '팀원 초대'], ...(isAdmin() ? [['dev-admin', '관리자']] : [])].map(([h, t]) => `<a href="#${h}" ${h === on ? 'aria-current="page"' : ''}>${t}</a>`).join('')}<span class="who">${esc(S.user.name)}</span><button id="out">로그아웃</button></div>${html}`);
    $('#out').onclick = async () => { await store.logout(); location.hash = 'home'; };
  };
  const busy = async (b, fn, er) => {
    if (er) er.textContent = ''; b.setAttribute('aria-busy', 'true');
    try { await fn(); } catch (e) { console.error(e); er ? er.textContent = why(e) : toast(why(e)); } finally { b.removeAttribute('aria-busy'); }
  };
  // 두 번 눌러야 지워지는 버튼
  const sure = (b, fn) => b.onclick = () => {
    if (b.classList.contains('sure')) return busy(b, fn);
    const t = b.textContent; b.classList.add('sure'); b.textContent = '한 번 더 누르면 삭제';
    setTimeout(() => { b.classList.remove('sure'); b.textContent = t; }, 3000);
  };

  function login() {
    const u = S.user, out = '<button type="button" class="btn dark" id="out">다른 계정으로 로그인</button>';
    page(`<div class="login">${!u
      ? `<h1>개발자 로그인</h1><p>초대받은 Google 계정으로 로그인하거나 가입합니다. 게임은 로그인 없이 바로 플레이할 수 있어요.</p><button class="btn" id="in">Google로 계속하기</button><form id="ef" novalidate><div class="fld"><input id="em" type="email" placeholder="이메일" autocomplete="username"></div><div class="fld"><input id="pw" type="password" placeholder="비밀번호 (6자 이상)" autocomplete="current-password"></div><div class="do"><button class="btn sm" name="in">이메일 로그인</button><button class="btn sm dark" name="up">계정 만들기</button></div><button type="button" class="txt" id="rs">비밀번호 재설정</button></form>`
      : u.role === 'join'
        ? `<h1>개발자로 가입하기</h1><p>${esc(u.email)} 계정이 초대된 것을 확인했어요. 사이트에 보일 이름을 정하면 가입이 끝납니다.</p><form id="jf" novalidate><div class="fld"><label for="jn">이름</label><input id="jn" maxlength="40" autocomplete="off" value="${esc(u.name)}"></div><div class="do"><button class="btn" id="jb">가입하기</button>${out}</div></form>`
        : `<h1>초대가 필요해요</h1><p>${esc(u.email)} 계정은 아직 초대받지 않았어요. 팀원에게 이 이메일을 그대로 알려 주고 초대해 달라고 하세요. 초대받은 뒤 다시 로그인하면 가입할 수 있어요.</p>${out}`}<p class="err" id="er" role="alert" style="margin-top:20px"></p></div>`);
    if ($('#jf')) $('#jf').onsubmit = e => { e.preventDefault(); const n = $('#jn').value.trim(); if (!n) return $('#er').textContent = '이름을 적어 주세요.'; busy($('#jb'), async () => { await store.join(n); toast('개발자로 가입했어요'); }, $('#er')); };
    const er = $('#er');
    const au = e => ({ 'auth/invalid-credential': '이메일이나 비밀번호가 달라요.', 'auth/email-already-in-use': '이미 있는 계정이에요. 로그인해 주세요.', 'auth/weak-password': '비밀번호는 6자 이상이어야 해요.', 'auth/invalid-email': '이메일 주소를 확인해 주세요.' })[e.code] || why(e);
    if ($('#ef')) {
      $('#ef').onsubmit = async e => { e.preventDefault(); er.textContent = '';
        try { if (!await store.emailLogin($('#em').value.trim(), $('#pw').value, e.submitter?.name === 'up')) alert('인증 메일을 보냈어요. 메일의 링크를 누른 뒤 로그인해 주세요. 스팸함도 확인하세요.'); } catch (x) { er.textContent = au(x); } };
      $('#rs').onclick = async () => { try { await store.resetPw($('#em').value.trim()); er.textContent = '재설정 메일을 보냈어요.'; } catch (x) { er.textContent = au(x); } };
    }
    if ($('#out')) $('#out').onclick = () => store.logout();
    if ($('#in')) $('#in').onclick = async () => {
      er.textContent = '';
      try { await store.login(); } catch (e) {
        er.textContent = { 'auth/popup-closed-by-user': '', 'auth/cancelled-popup-request': '', 'auth/popup-blocked': '팝업이 막혔어요. 브라우저에서 팝업을 허용해 주세요.',
          'auth/unauthorized-domain': `Firebase에 이 주소가 등록되지 않았어요. 콘솔의 Authentication > 설정 > 승인된 도메인에 ${location.hostname}을 추가해 주세요.`,
          'auth/operation-not-allowed': 'Firebase 콘솔의 Authentication에서 Google 로그인을 켜 주세요.', 'auth/configuration-not-found': 'Firebase 콘솔에서 Authentication을 시작해 주세요.' }[e.code] ?? why(e);
      }
    };
  }

  function gameRows(l, again) {
    const html = `<ul class="rows">${l.map(g => `<li><div class="im">${cover(g)}</div><div>${icon(g, 'sm')}<b>${esc(g.title)}</b><p><span class="${g.status === 'public' ? 'on' : ''}">${g.status === 'public' ? '공개 중' : '숨김'}</span>, ${esc(g.ownerName)}, ${date(g.updatedAt)} 수정</p></div>
        <div class="act"><a class="txt" href="#game-${esc(g.id)}">보기</a><a class="txt" href="#dev-edit-${esc(g.id)}">수정</a><button class="txt" data-t="${esc(g.id)}">${g.status === 'public' ? '숨기기' : '공개하기'}</button><button class="txt bad" data-x="${esc(g.id)}">삭제</button></div></li>`).join('')}</ul>`;
    return [html, () => {
      $$('[data-t]').forEach(b => b.onclick = () => busy(b, async () => { const g = S.games.find(x => x.id === b.dataset.t), status = g.status === 'public' ? 'hidden' : 'public'; await store.saveGame(g.id, { status }); g.status = status; again(); toast(status === 'public' ? '공개했어요' : '숨겼어요'); }));
      $$('[data-x]').forEach(b => sure(b, async () => { await store.deleteGame(b.dataset.x); S.games = S.games.filter(g => g.id !== b.dataset.x); again(); toast('삭제했어요'); }));
    }];
  }
  const recent = l => [...l].sort((a, b) => b.updatedAt - a.updatedAt);
  function myGames() {
    const l = recent(S.games.filter(g => g.ownerUid === S.user.uid)), [html, bind] = gameRows(l, myGames);
    devPage('dev', `<div class="head"><h1>내 게임</h1><a class="btn sm" href="#dev-new">게임 올리기</a></div>${l.length ? html : '<div class="empty"><p>아직 올린 게임이 없어요. GitHub 링크만 있으면 바로 올릴 수 있어요.</p></div>'}`);
    bind();
  }

  function edit(id) {
    const g = id ? S.games.find(x => x.id === id && mine(x)) : null;
    if (id && !g) return devPage('', '<h1>수정할 수 없는 게임이에요</h1>');
    const v = g || { title: '', tagline: '', desc: '', controls: '', genre: '', env: ['pc'], repoUrl: '', playUrl: '', coverUrl: '' };
    const D = S.draft = { icon: v.icon || '', cover: v.cover || '', id: g?.id || 'new', title: v.title, coverUrl: v.coverUrl, art: g?.art, playUrl: v.playUrl, repoUrl: v.repoUrl };
    const etc = v.genre && !GENRES.includes(v.genre), MAX = 5;
    devPage(g ? '' : 'dev-new', `<div class="head"><h1>${g ? '게임 수정' : '게임 올리기'}</h1></div>
      <form class="form" id="f" novalidate><div>
        <div class="fld"><label for="link">GitHub 링크</label><input id="link" inputmode="url" autocomplete="off" placeholder="https://github.com/아이디/게임이름" value="${esc(v.repoUrl || v.playUrl)}"><div class="stat" id="st" aria-live="polite">${g ? '' : '<span class="hint">저장소 주소를 붙여넣으면 플레이 주소와 표지를 알아서 찾습니다. 다른 주소에 올린 게임도 됩니다.</span>'}</div></div>
        <div class="fld" id="pu" ${v.playUrl ? '' : 'hidden'}><label for="play-url">플레이 주소</label><input id="play-url" inputmode="url" autocomplete="off" value="${esc(v.playUrl)}"></div>
        <div class="two"><div class="fld"><label for="title">게임 이름</label><input id="title" maxlength="40" value="${esc(v.title)}"></div>
        <div class="fld"><label for="genre">장르</label><select id="genre"><option value="">고르기</option>${GENRES.map(x => `<option ${x === v.genre ? 'selected' : ''}>${x}</option>`).join('')}<option ${etc ? 'selected' : ''}>기타</option></select><input id="genre2" maxlength="20" autocomplete="off" aria-label="기타 장르 이름" placeholder="장르 이름 직접 적기 (선택)" value="${etc && v.genre !== '기타' ? esc(v.genre) : ''}" ${etc ? '' : 'hidden'}></div></div>
        <div class="fld"><label for="tagline">한 줄 소개</label><input id="tagline" maxlength="80" value="${esc(v.tagline)}"></div>
        <div class="fld"><span class="lab">아이콘 로고</span><div class="pick" id="ipick"><div class="ibox" id="ibox"></div><div><label class="up"><input type="file" id="ifile" accept="image/*">기기에서 불러오기</label><button type="button" class="txt bad" id="idel" hidden>빼기</button><small>정사각형으로 가운데가 잘립니다.</small></div></div></div>
        <div class="fld"><span class="lab">게임 플레이 화면 <span class="cnt" id="cnt"></span></span><div class="tiles" id="tiles"></div><small>PC에서는 사진을 이 칸에 끌어다 놓아도 됩니다. "대표" 사진이 게임 목록과 첫 화면에 나옵니다.</small></div><p class="err" id="per" role="alert"></p>
        <div class="fld"><span class="lab">플레이 환경</span><div class="chips">${Object.entries(ENV).map(([k, t]) => `<label><input type="checkbox" name="env" value="${k}" ${v.env.includes(k) ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div><small>웹캠을 쓰는 게임은 "웹캠 사용"을 꼭 켜야 카메라가 작동합니다.</small></div>
        <div class="fld"><label for="controls">조작법</label><textarea id="controls" maxlength="1000" placeholder="W A S D: 이동">${esc(v.controls)}</textarea></div>
        <div class="fld"><label for="desc">자세한 설명 (선택)</label><textarea id="desc" maxlength="3000">${esc(v.desc)}</textarea></div>
        <input type="hidden" id="cover" value="${esc(v.coverUrl)}">
        <div class="fld" id="crew"><span class="lab">만든 사람들 <span class="cnt" id="ccnt"></span></span><div class="quick" id="quick"></div><div class="crows" id="crows"></div><button type="button" class="up" id="cadd">직접 추가</button><small>이름을 누르면 직책과 함께 들어갑니다. 이 게임에서 맡은 역할로 고쳐 적어도 됩니다.</small></div>
        ${g ? '' : '<label class="check"><input type="checkbox" id="tell" checked>소식에 출시 글도 함께 올리기</label>'}
        <p class="err" id="er" role="alert"></p>
        <div class="do"><button class="btn" id="pub">${g?.status === 'public' ? '저장하기' : '공개하기'}</button><button type="button" class="btn dark" id="hid">${g?.status === 'public' ? '숨기고 저장' : '숨긴 채 저장'}</button></div>
      </div>
      <aside class="pv"><p class="lab">홈페이지에 이렇게 보입니다</p><div class="card" id="pc"></div><div class="try" id="try" hidden></div><p class="hint" id="tryt" hidden>위에 게임이 보이면 제대로 연결된 거예요.</p></aside></form>`);
    const el = i => $('#' + i), st = el('st');
    const preview = () => {
      D.title = el('title').value.trim() || '게임 이름'; D.coverUrl = el('cover').value.trim();
      el('pc').innerHTML = `<div class="im">${cover(D)}</div>${label({ ...D, tagline: el('tagline').value || '한 줄 소개' })}`;
    };
    el('genre').onchange = e => { const on = e.target.value === '기타'; el('genre2').hidden = !on; if (on) el('genre2').focus(); };

    /* 만든 사람들 */
    const crew = (Array.isArray(v.credits) ? v.credits : []).map(c => ({ name: String(c.name || ''), role: String(c.role || '') })), CMAX = 20;
    const drawCrew = focus => {
      el('ccnt').textContent = crew.length ? `${crew.length}명` : '';
      const left = STUDIO.members.filter(m => !crew.some(c => c.name.trim() === m.name));
      el('quick').innerHTML = left.map(m => `<button type="button" data-m="${esc(m.name)}">${esc(m.name)}</button>`).join('') + (left.length > 1 ? '<button type="button" class="all" data-m="*">모두 넣기</button>' : '');
      el('crows').innerHTML = crew.map((c, i) => `<div class="crow"><input id="cn${i}" maxlength="30" autocomplete="off" aria-label="${i + 1}번째 사람 이름" placeholder="이름" value="${esc(c.name)}"><input id="cr${i}" maxlength="60" autocomplete="off" aria-label="${i + 1}번째 사람 역할" placeholder="역할 (예: 맵 디자인)" value="${esc(c.role)}"><button type="button" class="txt bad" data-cx="${i}" aria-label="${esc(c.name || i + 1 + '번째 사람')} 빼기">빼기</button></div>`).join('');
      crew.forEach((c, i) => { el('cn' + i).oninput = e => { c.name = e.target.value; }; el('cr' + i).oninput = e => { c.role = e.target.value; }; });
      $$('[data-cx]').forEach(b => b.onclick = () => { crew.splice(+b.dataset.cx, 1); drawCrew(); });
      $$('[data-m]').forEach(b => b.onclick = () => { left.filter(m => b.dataset.m === '*' || m.name === b.dataset.m).forEach(m => crew.length < CMAX && crew.push({ name: m.name, role: m.ko })); drawCrew(); });
      el('cadd').hidden = crew.length >= CMAX;
      if (focus) el('cn' + (crew.length - 1)).focus();
    };
    el('cadd').onclick = () => { crew.push({ name: '', role: '' }); drawCrew(true); };
    drawCrew();

    /* 아이콘과 플레이 화면 */
    let pics = g ? null : [], dirty = false, working = 0; // null: 저장된 사진을 불러오는 중
    const why2 = e => e.message === 'size' ? '파일이 너무 커요. 40MB보다 작은 사진을 골라 주세요.' : '이 파일은 열 수 없어요. PNG나 JPG 사진을 골라 주세요.';
    const drawIcon = () => { el('ibox').innerHTML = icon(D) || '<span>아이콘</span>'; el('idel').hidden = !D.icon; };
    const drawPics = () => {
      el('cnt').textContent = pics ? `${pics.length}/${MAX}` : '';
      el('tiles').innerHTML = !pics ? '<p class="hint">저장된 화면을 불러오고 있어요</p>' : pics.map((u, i) => `<div class="tile"><img src="${u}" alt="플레이 화면 ${i + 1}">${i ? `<button type="button" data-first="${i}">대표로</button>` : '<em>대표</em>'}<button type="button" class="x" data-del="${i}" aria-label="${i + 1}번째 화면 빼기">빼기</button></div>`).join('')
        + (pics.length < MAX ? `<label class="tile add"><input type="file" id="sfile" accept="image/*" multiple><span>${working ? '사진을 줄이는 중' : '기기에서 불러오기'}</span></label>` : '');
      if (el('sfile')) el('sfile').onchange = e => addPics([...e.target.files]);
      $$('[data-del]').forEach(b => b.onclick = () => { el('per').textContent = ''; pics.splice(+b.dataset.del, 1); changed(); });
      $$('[data-first]').forEach(b => b.onclick = () => { pics.unshift(pics.splice(+b.dataset.first, 1)[0]); changed(); });
    };
    // 대표 사진이 바뀌면 목록에 쓸 작은 표지를 다시 만든다
    async function changed() {
      dirty = true; const first = pics[0];
      const c = first ? shrink(await loadImg(first), 640, 480, 12e4, true) : '';
      if (pics[0] === first) D.cover = c;
      if (el('tiles')) { drawPics(); preview(); }
    }
    async function addPics(files) {
      const er = el('per'); er.textContent = ''; files = files.filter(f => f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp)$/i.test(f.name));
      if (!files.length || !pics) return;
      if (files.length > MAX - pics.length) er.textContent = `플레이 화면은 ${MAX}장까지 올릴 수 있어요. 앞의 ${MAX - pics.length}장만 넣었어요.`;
      working++; drawPics();
      for (const f of files.slice(0, MAX - pics.length)) try { pics.push(shrink(await readPic(f), 1280, 1280, 18e4)); } catch (e) { er.textContent = why2(e); }
      working--; if (el('tiles')) await changed();
    }
    async function setIcon(f) {
      if (!f) return; el('per').textContent = '';
      try { D.icon = shrink(await readPic(f), 192, 192, 5e4, true); drawIcon(); preview(); } catch (e) { el('per').textContent = why2(e); }
    }
    el('ifile').onchange = e => { setIcon(e.target.files[0]); e.target.value = ''; };
    el('idel').onclick = () => { D.icon = ''; drawIcon(); preview(); };
    [[el('ipick'), l => setIcon(l[0])], [el('tiles'), addPics]].forEach(([z, fn]) => {
      z.ondragover = e => { e.preventDefault(); z.classList.add('over'); }; z.ondragleave = () => z.classList.remove('over');
      z.ondrop = e => { e.preventDefault(); z.classList.remove('over'); fn([...e.dataTransfer.files]); };
    });
    drawIcon(); drawPics();
    if (g) store.shots(g.id).then(l => l.filter(isPic)).catch(() => []).then(l => { pics = l; if (el('tiles')) drawPics(); });
    let tried = '';
    const tryIt = on => {
      const u = el('play-url').value.trim(), show = on && isHttps(u) && new URL(u).origin !== location.origin;
      el('try').hidden = el('tryt').hidden = !show;
      if (show && tried !== u) { tried = u; el('try').innerHTML = `<iframe title="게임 미리보기" src="${esc(u)}" sandbox="allow-scripts allow-same-origin allow-pointer-lock"></iframe>`; }
    };
    let run = 0;
    async function check() {
      const raw = el('link').value.trim(), me = ++run;
      if (!raw) return;
      const L = readLink(raw);
      if (L.error) { st.innerHTML = `<span class="no">${esc(L.error)}</span>`; el('pu').hidden = true; el('play-url').value = ''; return; }
      st.innerHTML = '<span class="hint">링크를 확인하고 있어요</span>';
      const r = await inspect(L);
      if (me !== run || !el('link')) return;
      D.repoUrl = L.repoUrl; el('play-url').value = L.playUrl; el('pu').hidden = false;
      if (r.name && !el('title').value) el('title').value = nice(r.name).slice(0, 40);
      if (r.about && !el('tagline').value) el('tagline').value = r.about.slice(0, 80);
      if (r.cover && !el('cover').value) el('cover').value = r.cover;
      const again = '<button type="button" class="txt" id="again" style="padding-left:0">다시 확인</button>', repo = esc(L.repoUrl);
      let m;
      if (L.other) m = `<span class="ok">${esc(L.other)} 주소로 연결합니다.</span> 미리보기에 게임이 보이는지 확인해 주세요.`;
      else if (r.live) m = `<span class="ok">게임이 열리는 것을 확인했어요.</span>${r.cover ? ' 저장소의 표지(cover.png)도 찾았어요.' : ''}`;
      else if (r.fail === 'private') m = `<span class="no">저장소를 찾을 수 없어요.</span> 주소가 틀렸거나 비공개 저장소예요. 무료 GitHub 계정은 저장소를 공개(Public)로 바꿔야 게임이 열립니다. ${again}`;
      else if (!r.fail && !r.html.length) m = `<span class="no">이 폴더에 HTML 파일이 없어요.</span> 게임 HTML 파일이 있는 폴더나 파일의 링크를 붙여넣어 주세요. ${again}`;
      else m = `<span class="no">GitHub Pages가 아직 꺼져 있어요.</span><ol><li><a href="${repo}/settings/pages" target="_blank" rel="noopener">저장소의 Pages 설정</a>을 엽니다.</li><li>Branch를 main으로 고르고 Save를 누릅니다.</li><li>1~2분 뒤 아래 버튼을 누릅니다.</li></ol>${again}`;
      if (r.pick) m += `<label for="pick" class="hint">index.html이 없어서 이 파일로 연결했어요. 파일 이름을 index.html로 고정하면 업데이트할 때 링크를 바꾸지 않아도 됩니다.</label>${r.html.length > 1 ? `<select id="pick">${r.html.map(h => `<option>${esc(h)}</option>`).join('')}</select>` : ''}`;
      st.innerHTML = m;
      if (el('again')) el('again').onclick = check;
      if (el('pick')) el('pick').onchange = e => { el('play-url').value = r.pick + encodeURIComponent(e.target.value); tryIt(true); };
      preview(); tryIt(!!(L.other || r.live));
    }
    let tm; el('link').oninput = () => { clearTimeout(tm); tm = setTimeout(check, 500); };
    ['title', 'tagline'].forEach(i => el(i).addEventListener('input', preview));
    el('play-url').onchange = () => tryIt(true);
    const save = (status, b) => busy(b, async () => {
      const er = el('er'), get = i => el(i).value.trim(), bad = (i, m) => { er.textContent = m; el(i).focus(); };
      if (!get('link')) return bad('link', 'GitHub 링크를 붙여넣어 주세요.');
      if (!get('play-url') && !readLink(get('link')).error) { clearTimeout(tm); await check(); }
      let play = get('play-url');
      if (!isHttps(play)) return bad('link', '링크를 다시 확인해 주세요.');
      if (new URL(play).origin === location.origin) return bad('play-url', '홈페이지와 다른 주소에 올린 게임만 연결할 수 있어요.');
      if (!get('title')) return bad('title', '게임 이름을 적어 주세요.');
      const lost = crew.findIndex(c => !c.name.trim() && c.role.trim());
      if (lost >= 0) return bad('cn' + lost, '만든 사람들에 이름이 빠진 칸이 있어요.');
      if (working) { er.textContent = '사진을 줄이는 중이에요. 잠시 뒤에 다시 눌러 주세요.'; return; }
      const d = { title: get('title'), tagline: get('tagline'), desc: get('desc'), controls: get('controls'), genre: get('genre') === '기타' ? get('genre2') || '기타' : get('genre'), icon: D.icon, cover: D.cover, credits: crew.map(c => ({ name: c.name.trim(), role: c.role.trim() })).filter(c => c.name), env: $$('[name=env]:checked').map(x => x.value),
        repoUrl: D.repoUrl || '', playUrl: new URL(play).href, coverUrl: get('cover') ? new URL(get('cover')).href : '', status,
        ownerUid: g ? g.ownerUid : S.user.uid, ownerName: g ? g.ownerName : S.user.name };
      const nid = await store.saveGame(g?.id, d, dirty ? pics : undefined);
      if (!g && status === 'public' && el('tell')?.checked) await store.addNews({ kind: '출시', title: `${d.title} 출시`, body: [d.tagline, d.desc].filter(Boolean).join('\n\n'), gameId: nid, ownerUid: S.user.uid, ownerName: S.user.name }).catch(console.error);
      await load(); S.draft = null;
      toast(status === 'public' ? (g ? '저장했어요' : '공개했어요') : '숨긴 채 저장했어요');
      location.hash = status === 'public' ? 'game-' + nid : 'dev';
    }, el('er'));
    el('f').oninput = () => { el('er').textContent = ''; };
    el('f').onsubmit = e => { e.preventDefault(); save('public', el('pub')); };
    el('hid').onclick = () => save('hidden', el('hid'));
    preview();
  }

  function writeNews() {
    const gs = S.games.filter(g => g.status === 'public'), l = news().filter(mine);
    devPage('dev-news', `<div class="head"><h1>소식 쓰기</h1></div><form class="form one" id="f" novalidate>
      <div class="two"><div class="fld"><label for="kind">종류</label><select id="kind"><option>업데이트</option><option>출시</option><option>이벤트</option><option>공지</option></select></div>
      <div class="fld"><label for="gid">관련 게임 (선택)</label><select id="gid"><option value="">없음</option>${gs.map(g => `<option value="${esc(g.id)}">${esc(g.title)}</option>`).join('')}</select></div></div>
      <div class="fld"><label for="nt">제목</label><input id="nt" maxlength="80"></div><div class="fld"><label for="nb">내용</label><textarea id="nb" maxlength="5000" style="min-height:200px"></textarea></div>
      <p class="err" id="er" role="alert"></p><button class="btn" id="go">올리기</button></form>
      ${l.length ? `<section style="padding-top:64px"><div class="head"><h2>올린 소식</h2></div><ul class="rows plain">${l.map(n => `<li><div><b>${esc(n.title)}</b><p>${esc(n.kind)}, ${date(n.createdAt)}</p></div><div class="act"><a class="txt" href="#post-${esc(n.id)}">보기</a><button class="txt bad" data-x="${esc(n.id)}">삭제</button></div></li>`).join('')}</ul></section>` : ''}`);
    $('#f').onsubmit = e => { e.preventDefault(); const title = $('#nt').value.trim(), er = $('#er');
      if (!title) { er.textContent = '제목을 적어 주세요.'; return $('#nt').focus(); }
      busy($('#go'), async () => { const id = await store.addNews({ kind: $('#kind').value, title, body: $('#nb').value.trim(), gameId: $('#gid').value, ownerUid: S.user.uid, ownerName: S.user.name }); await load(); toast('올렸어요'); location.hash = 'post-' + id; }, er); };
    $$('[data-x]').forEach(b => sure(b, async () => { await store.deleteNews(b.dataset.x); S.news = S.news.filter(n => n.id !== b.dataset.x); writeNews(); toast('삭제했어요'); }));
  }

  async function team() {
    const head = '<div class="head"><h1>팀원 초대</h1></div>';
    devPage('dev-team', head + '<p class="hint">불러오는 중</p>');
    let t; try { t = await store.team(); } catch (e) { return devPage('dev-team', `${head}<p class="err">${esc(why(e))}</p>`); }
    if (location.hash !== '#dev-team') return;
    devPage('dev-team', `${head}<div class="form"><form id="tf" novalidate><div class="fld"><label for="te">초대할 사람의 Google 이메일</label><input id="te" type="email" inputmode="email" autocomplete="off" placeholder="name@gmail.com"><small>그 사람이 이 Google 계정으로 로그인하면 바로 개발자로 가입할 수 있어요. 초대는 한 번 쓰면 사라집니다.</small></div><p class="err" id="ter" role="alert"></p><button class="btn" id="tb">초대하기</button></form>
      <div>${t.invites.length ? `<h2 class="sub">가입 기다리는 중</h2><ul class="rows plain">${t.invites.map(i => `<li><div><b>${esc(i.email)}</b><p>${esc(i.byName)}님이 초대</p></div><div class="act"><button class="txt bad" data-c="${esc(i.email)}">초대 취소</button></div></li>`).join('')}</ul>` : ''}
        <h2 class="sub">개발자 ${t.devs.length}명</h2><ul class="rows plain">${t.devs.map(d => `<li><div><b>${esc(d.name)}</b><p>${esc(d.email)}${d.invitedBy ? `, ${esc(d.invitedBy)}님이 초대` : ''}</p></div></li>`).join('')}</ul></div></div>`);
    $('#tf').onsubmit = e => { e.preventDefault(); const em = $('#te').value.trim().toLowerCase(), er = $('#ter');
      if (!/^[^@\s/]+@[^@\s/]+\.[^@\s/]+$/.test(em)) return er.textContent = '이메일 주소를 확인해 주세요.';
      if (t.devs.some(d => d.email === em)) return er.textContent = '이미 가입한 개발자예요.';
      if (t.invites.some(d => d.email === em)) return er.textContent = '이미 초대한 이메일이에요.';
      busy($('#tb'), async () => { await store.invite(em, S.user.name); toast('초대했어요'); await team(); }, er); };
    $$('[data-c]').forEach(b => b.onclick = () => busy(b, async () => { await store.uninvite(b.dataset.c); toast('초대를 취소했어요'); await team(); }));
  }

  /* ===== 관리자 ===== */
  let q = '';
  async function admin() {
    let t; try { t = await store.team(); } catch (e) { return devPage('dev-admin', `<p class="err">${esc(why(e))}</p>`); }
    if (location.hash !== '#dev-admin') return;
    const [rows, bind] = gameRows(recent(S.games.filter(g => (g.title + g.ownerName).toLowerCase().includes(q.toLowerCase()))), admin);
    const item = (title, sub, act) => `<li><div><b>${esc(title)}</b><p>${esc(sub)}</p></div><div class="act">${act}</div></li>`;
    const btn = (k, v, label, bad) => `<button class="txt${bad ? ' bad' : ''}" data-${k}="${esc(v)}">${label}</button>`;
    devPage('dev-admin', `<div class="head"><h1>관리자</h1></div>
      <p class="hint">게임 ${S.games.length}개 (공개 ${open().length}), 소식 ${S.news.length}개, 개발자 ${t.devs.length}명</p>
      <p><button class="btn sm" id="imp">이전 DB에서 가져오기</button> <button class="btn sm" id="bk">목록 백업</button> <button class="btn sm dark" id="hide">모든 게임 숨기기</button></p>
      <h2 class="sub">개발자 추가</h2><form id="af"><div class="fld"><input id="ae" type="email" required placeholder="Google 이메일"></div><div class="fld"><input id="an" required maxlength="40" placeholder="이름"></div><button class="btn sm" id="ab">바로 추가</button></form>
      <h2 class="sub">개발자</h2><ul class="rows plain">${t.devs.map(d => item(d.name, d.email, btn('rn', d.email, '이름 변경') + (d.email === ADMIN ? '' : btn('rm', d.email, '삭제', 1)))).join('')}</ul>
      <h2 class="sub">전체 게임</h2><div class="fld"><input id="gq" placeholder="제목이나 올린 사람 검색 후 Enter" value="${esc(q)}"></div>${rows}
      <h2 class="sub">전체 소식</h2><ul class="rows plain">${news().map(n => item(n.title, `${n.ownerName}, ${date(n.createdAt)}`, btn('nd', n.id, '삭제', 1))).join('')}</ul>`);
    bind();
    const done = async m => { toast(m); await admin(); };
    $('#gq').onchange = e => { q = e.target.value; admin(); };
    $('#af').onsubmit = e => { e.preventDefault(); const em = $('#ae').value.trim().toLowerCase(), n = $('#an').value.trim();
      if (!n || em.includes('/')) return toast('이메일과 이름을 확인해 주세요');
      if (t.devs.some(d => d.email === em)) return toast('이미 있는 개발자예요');
      busy($('#ab'), async () => { await store.addDev(em, n, S.user.name); await done('추가했어요'); }); };
    $$('[data-rn]').forEach(b => b.onclick = () => { const n = prompt('새 이름')?.trim().slice(0, 40); if (n) busy(b, async () => { await store.renameDev(b.dataset.rn, n); await done('바꿨어요'); }); });
    $$('[data-rm]').forEach(b => sure(b, async () => { await store.removeDev(b.dataset.rm); await done('삭제했어요'); }));
    $$('[data-nd]').forEach(b => sure(b, async () => { await store.deleteNews(b.dataset.nd); S.news = S.news.filter(n => n.id !== b.dataset.nd); await done('삭제했어요'); }));
    $('#imp').onclick = e => busy(e.target, async () => { const [g, n] = await store.importOld(); await load(); await done(`게임 ${g}개, 소식 ${n}개를 가져왔어요`); });
    $('#hide').onclick = e => { if (confirm('공개 중인 게임을 모두 숨길까요?')) busy(e.target, async () => { for (const g of open()) { await store.saveGame(g.id, { status: 'hidden' }); g.status = 'hidden'; } await done('모두 숨겼어요'); }); };
    $('#bk').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ games: S.games, news: S.news, ...t }, null, 2)], { type: 'application/json' })); a.download = 'kozix-backup.json'; a.click(); };
  }

  /* ===== 주소와 화면 연결 ===== */
  function route() {
    const h = decodeURIComponent(location.hash.slice(1)) || 'home', [k] = h.split('-'), rest = h.slice(k.length + 1);
    document.title = ({ games: '게임 | ', news: '소식 | ', studio: '스튜디오 | ', dev: '개발자 | ' }[k] || '') + 'KOZIX STUDIOS';
    document.body.classList.remove('playing');
    $$('[data-nav]').forEach(a => a.dataset.nav === k ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
    if (k === 'dev') {
      if (!isDev()) login();
      else if (rest === 'new') edit(); else if (rest.startsWith('edit-')) edit(rest.slice(5));
      else if (rest === 'news') writeNews(); else if (rest === 'team') team(); else if (rest === 'admin' && isAdmin()) admin(); else myGames();
    } else (({ games, news: newsPage, studio, game: () => game(rest), post: () => post(rest) })[k] || home)();
    scrollTo(0, 0);
  }
  const foot = () => { $('#foot-contact').innerHTML = STUDIO.contact ? `<a href="mailto:${esc(STUDIO.contact)}">${esc(STUDIO.contact)}</a>` : '';
    $$('.todev').forEach(a => a.textContent = isDev() ? '개발자 페이지' : '개발자 로그인'); };
  async function load() { [S.games, S.news] = await Promise.all([store.games(isDev()), store.news(), loadStats()]); foot(); }

  let ready = false, seq = 0;
  async function refresh() {
    const me = ++seq;
    try { await load(); if (me === seq) { ready = true; route(); } }
    catch (e) {
      console.error(e);
      page(`<h1>게임을 불러오지 못했어요</h1><p class="hint">${esc(e?.code === 'permission-denied' ? 'Firestore 규칙이 아직 올라가지 않았어요. firebase deploy를 다시 실행해 주세요.' : why(e))}</p><p style="margin-top:24px"><button class="btn sm" onclick="location.reload()">다시 시도</button></p>`);
    }
  }
  addEventListener('hashchange', () => ready && route());
  if (!store) page('<h1>Firebase 설정값이 비어 있어요</h1><p class="hint">site 폴더의 firebase-config.js에 콘솔에서 복사한 firebaseConfig를 붙여넣고 다시 올려 주세요.</p>');
  else store.start((u, err) => { S.user = u; if (err) toast(why(err)); refresh(); })
    .catch(e => { console.error(e); page('<h1>Firebase에 연결하지 못했어요</h1><p class="hint">인터넷 연결과 firebase-config.js 값을 확인해 주세요.</p>'); });
})();
