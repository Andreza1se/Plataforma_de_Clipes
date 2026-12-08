const STORE_KEY = 'fanclips-community-v1';
let communities = [
  { id: 'neymar', name: 'Brasileirão Insane Moments', members: '24,8 mil', icon: '⚽', color: 'fandom-green', category: 'Futebol' },
  { id: 'army', name: 'ARMY Forever Jungkook Postagem', members: '18,2 mil', icon: '💜', color: 'fandom-violet', category: 'K-pop' },
  { id: 'doramas', name: 'Dorameiros', members: '12,6 mil', icon: '🎞️', color: 'fandom-coral', category: 'Doramas' },
  { id: 'anime', name: 'Anime edits', members: '9,4 mil', icon: '🌸', color: 'fandom-pink', category: 'Anime' },
  { id: 'cinema', name: 'Cena & série', members: '7,1 mil', icon: '🎬', color: 'fandom-blue', category: 'Séries' },
  { id: 'memes', name: 'Laje dos Memes', members: '5,2 mil', icon: '😂', color: 'fandom-yellow', category: 'Memes' }
];

const starter = {
  user: null,
  users: [
    { id: 'u1', name: 'Ana Costa', email: 'ana@fanclips.app', role: 'Usuário', joined: '04 nov 2026' },
    { id: 'u2', name: 'Rafael Lima', email: 'rafael@fanclips.app', role: 'Usuário', joined: '02 nov 2026' },
    { id: 'u3', name: 'Marina Alves', email: 'marina@fanclips.app', role: 'Usuário', joined: '31 out 2026' },
    { id: 'admin', name: 'Caio Admin', email: 'admin@fanclips.app', role: 'Admin', joined: '01 out 2026' }
  ],
  clips: [],
  watched: [], likes: [], comments: {}
};

let db = loadData();
let view = 'feed';
let query = '';
let category = '';
let community = '';
let communityMode = 'swipe';
let serverPage = 1;
let serverMeta = null;
let page = 1;
let adminTab = 'clips';
let profileTab = 'clips';
let toastTimer;
let previewObjectUrl = '';
let audioPreviewUrl = '';
let activeReelId = '';
let reelObserver;
let backendSearchTimer;
let desktopAudioUnlocked = false;

function safeUser(user) {
  if (!user) return null;
  const { password: _password, ...withoutPassword } = user;
  return withoutPassword;
}

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY));
    if (!saved) return structuredClone(starter);
    const normalized = {
      ...structuredClone(starter),
      ...saved,
      user: null,
      users: Array.isArray(saved.users) ? saved.users.map(safeUser) : structuredClone(starter.users)
    };
    // Remove credentials left by versions that authenticated entirely in localStorage.
    if (saved.user || (Array.isArray(saved.users) && saved.users.some(user => user?.password))) {
      localStorage.setItem(STORE_KEY, JSON.stringify(normalized));
    }
    return normalized;
  } catch { return structuredClone(starter); }
}

function saveData() {
  const snapshot = structuredClone(db);
  snapshot.user = null;
  snapshot.users = snapshot.users.map(safeUser);
  snapshot.clips.forEach(clip => { if (clip.url?.startsWith('blob:')) { clip.url = ''; clip.temporaryVideo = true; } });
  localStorage.setItem(STORE_KEY, JSON.stringify(snapshot));
}

function escapeHTML(value = '') { return String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char])); }
function csrfToken() { return document.cookie.split('; ').find(cookie => cookie.startsWith('XSRF-TOKEN='))?.slice('XSRF-TOKEN='.length) || ''; }
async function apiRequest(url, options = {}) {
  const headers = { Accept: 'application/json', ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }), ...(options.headers || {}) };
  if (!['GET', 'HEAD'].includes((options.method || 'GET').toUpperCase())) headers['X-XSRF-TOKEN'] = csrfToken();
  const response = await fetch(url, { credentials: 'same-origin', ...options, headers });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.message || data?.errors?.[0]?.message || `Erro ${response.status}`);
  return data;
}
function initials(name = 'CA') { return name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase(); }
function currentUser() { return db.user; }

function unlockDesktopAudio() {
  desktopAudioUnlocked = true;
  const item = document.querySelector(`[data-reel-id="${CSS.escape(activeReelId)}"]`);
  const video = item?.querySelector('.reel-video');
  if (!video) return;
  video.muted = false;
  video.play().catch(() => {});
  const audio = item.querySelector('.reel-audio');
  if (audio) { audio.muted = false; audio.play().catch(() => {}); }
}

function notify(message) {
  const toast = document.querySelector('#toast'); toast.textContent = message; toast.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2400);
}

function setView(next) { view = next; page = 1; render(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
function clipById(id) { return db.clips.find(clip => clip.id === id); }

function stopDetailMedia() {
  const dialog = document.querySelector('#detail-dialog');
  dialog?.querySelectorAll('video, audio').forEach(media => {
    media.pause();
    media.removeAttribute('src');
    media.load();
  });
}

function clipCard(clip, compact = false) {
  return `<article class="${compact ? 'compact-card' : 'clip-card'}" data-open="${escapeHTML(clip.id)}" tabindex="0" role="button" aria-label="Abrir ${escapeHTML(clip.title)}">
    <div class="clip-thumb ${escapeHTML(clip.theme)}"><span class="thumb-art">${escapeHTML(clip.art)}</span><span class="duration">${escapeHTML(clip.duration)}</span></div>
    <div class="clip-copy"><div class="clip-meta"><span class="creator-dot">${initials(clip.creator)}</span><span>${escapeHTML(clip.creator)}</span><span>·</span><span>${escapeHTML(clip.date)}</span></div>
      <h3>${escapeHTML(clip.title)}</h3><p>${escapeHTML(clip.description)}</p><div class="clip-footer"><span>◉ ${clip.views.toLocaleString('pt-BR')}</span><span>♥ ${clip.likes.toLocaleString('pt-BR')}</span>${compact ? '' : `<span class="chip">${escapeHTML(clip.category)}</span>`}${clip.music ? `<span class="music-credit">♫ ${escapeHTML(clip.music)}</span>` : ''}</div></div></article>`;
}

function layoutHeading(kicker, title, subtitle, actions = '') {
  return `<div class="page-heading"><div><div class="eyebrow">${kicker}</div><h1>${title}</h1><p>${subtitle}</p></div>${actions ? `<div class="heading-actions">${actions}</div>` : ''}</div>`;
}

function visibleClips() {
  let clips = db.clips.filter(clip => clip.status === 'Publicado');
  if (view === 'watched') clips = clips.filter(clip => db.watched.includes(clip.id));
  if (community) clips = clips.filter(clip => clip.community === community);
  if (category) clips = clips.filter(clip => clip.category === category);
  if (query.trim()) {
    const q = query.toLocaleLowerCase('pt-BR');
    clips = clips.filter(clip => `${clip.title} ${clip.description} ${clip.creator} ${clip.category}`.toLocaleLowerCase('pt-BR').includes(q));
  }
  return clips;
}

function setupReelMedia(item, clip) {
  const video = item.querySelector('.reel-video');
  if (!video) return;
  const audio = clip.audioUrl ? document.createElement('audio') : null;
  const progress = item.querySelector('.reel-progress span');
  const start = Math.max(0, Number(clip.videoStart) || 0);
  const end = Math.max(start, Number(clip.videoEnd) || 0);
  const audioStart = Math.max(0, Number(clip.audioStart) || 0);
  if (audio) {
    audio.src = clip.audioUrl;
    audio.className = 'reel-audio';
    audio.preload = 'metadata';
    audio.muted = !desktopAudioUnlocked;
    item.append(audio);
  }
  const syncAudio = () => {
    if (!audio || !Number.isFinite(audio.duration) || !audio.duration) return;
    const position = (audioStart + Math.max(0, video.currentTime - start)) % audio.duration;
    if (Math.abs(audio.currentTime - position) > .2) audio.currentTime = position;
    if (video.paused || audio.muted) audio.pause();
    else audio.play().catch(() => {});
  };
  video.addEventListener('loadedmetadata', () => {
    if (start > 0 && video.currentTime < start) video.currentTime = start;
  });
  video.addEventListener('play', syncAudio);
  video.addEventListener('pause', () => audio?.pause());
  video.addEventListener('seeked', syncAudio);
  video.addEventListener('timeupdate', () => {
    const limit = end > start ? end : video.duration;
    if (limit && video.currentTime >= limit - .05) {
      video.currentTime = start;
      syncAudio();
    }
    if (progress && Number.isFinite(limit) && limit > start) {
      progress.style.width = Math.max(0, Math.min(100, (video.currentTime - start) / (limit - start) * 100)) + '%';
    }
  });
}

function renderFeed() {
  const clips = visibleClips();
  const title = view === 'watched' ? 'Assistidos' : community ? `#${communities.find(item => item.id === community)?.category || 'Comunidade'}` : category ? `#${category}` : query ? 'Resultados da busca' : 'Para você';
  const subtitle = community ? `Clipes da comunidade ${communities.find(item => item.id === community)?.name || ''}` : query ? `Busca por “${escapeHTML(query)}”` : view === 'watched' ? 'Momentos que você já assistiu.' : 'Os edits mais recentes dos fandoms que você ama.';
  const modeControls = community ? `<div class="community-mode" role="group" aria-label="Modo de visualização"><span>Visualizar</span><button class="${communityMode === 'swipe' ? 'active' : ''}" data-community-mode="swipe">Deslizar</button><button class="${communityMode === 'list' ? 'active' : ''}" data-community-mode="list">Lista</button></div>` : '';
  const totalClips = serverMeta?.total ?? clips.length;
  const info = clips.length ? `<div class="feed-context"><div><span class="feed-eyebrow">${view === 'watched' ? 'SEU HISTÓRICO' : category || community ? 'EXPLORE SEU FANDOM' : 'FANCLIPS · FEED DE EDITS'}</span><h1>${title}</h1></div><div class="feed-context-side">${modeControls}<span class="feed-total">${totalClips} ${totalClips === 1 ? 'edit' : 'edits'}</span></div></div>` : '';
  const reels = clips.length ? clips.map((clip, index) => {
    const liked = db.likes.includes(clip.id);
    const media = clip.tiktokUrl
      ? `<iframe class="reel-tiktok" src="https://www.tiktok.com/player/v1/${escapeHTML(clip.tiktokUrl.match(/\/video\/(\d+)/)?.[1] || '')}?autoplay=0" title="${escapeHTML(clip.title)}" allow="encrypted-media; fullscreen; picture-in-picture" allowfullscreen loading="lazy"></iframe>`
      : clip.url
        ? `<video class="reel-video" src="${escapeHTML(clip.url)}" playsinline loop muted preload="metadata" aria-label="${escapeHTML(clip.title)}"></video>`
        : `<div class="reel-art ${escapeHTML(clip.theme)}"><span>${escapeHTML(clip.art)}</span><i aria-hidden="true"></i></div>`;
    return `<article class="reel-item" data-reel-id="${escapeHTML(clip.id)}" data-reel-index="${index}">
      <div class="reel-stage ${clip.url || clip.tiktokUrl ? 'has-video' : ''}" data-open="${escapeHTML(clip.id)}">
        ${media}
        <div class="reel-vignette" aria-hidden="true"></div>
        <span class="reel-category">#${escapeHTML(clip.category || 'Edit')}</span>
        <div class="reel-details"><span class="reel-creator"><span class="reel-avatar">${initials(clip.creator)}</span><b>@${escapeHTML(clip.creator)}</b><span class="edit-badge">EDIT</span></span><h2>${escapeHTML(clip.title)}</h2><p>${escapeHTML(clip.description)}</p><span class="reel-music"><span aria-hidden="true">♫</span> ${escapeHTML(clip.music || 'Som original')}</span></div>
        <div class="reel-actions" aria-label="Ações do edit">
          <button class="reel-action like-action ${liked ? 'is-liked' : ''}" data-like="${escapeHTML(clip.id)}" aria-label="${liked ? 'Descurtir' : 'Curtir'} · ${clip.likes}" title="Curtir"><span aria-hidden="true">${liked ? '♥' : '♡'}</span><small>${clip.likes.toLocaleString('pt-BR')}</small></button>
          <button class="reel-action" data-open-comments="${escapeHTML(clip.id)}" aria-label="Comentários · ${(db.comments[clip.id] || []).length + (clip.comments || []).length}" title="Ver comentários"><span aria-hidden="true">▱</span><small>${((db.comments[clip.id] || []).length + (clip.comments || []).length).toLocaleString('pt-BR')}</small></button>
          <button class="reel-action sound-action" data-sound="${escapeHTML(clip.id)}" aria-label="${clip.url || clip.tiktokUrl ? 'Ativar som' : 'Editar com som'}" title="Som"><span aria-hidden="true">${clip.url || clip.tiktokUrl ? (desktopAudioUnlocked ? '♪' : '♬') : '♫'}</span><small>Som</small></button>
          <button class="reel-action" data-share="${escapeHTML(clip.id)}" aria-label="Compartilhar clipe" title="Compartilhar"><span aria-hidden="true">↗</span><small>Enviar</small></button>
        </div>
        <div class="reel-progress" aria-hidden="true"><span></span></div>
        <button class="reel-open" data-open="${escapeHTML(clip.id)}" aria-label="Assistir ${escapeHTML(clip.title)}"></button>
      </div>
    </article>`;
  }).join('') : `<div class="feed-empty"><div class="empty-icon" aria-hidden="true">▶</div><span class="feed-eyebrow">SEU PRÓXIMO FAVORITO COMEÇA AQUI</span><h1>${view === 'watched' ? 'Seu histórico está vazio' : 'Nenhum edit por aqui ainda'}</h1><p>${view === 'watched' ? 'Os edits que você assistir vão aparecer aqui.' : 'Escolha um fandom, pesquise ou compartilhe o primeiro edit.'}</p>${view === 'watched' ? '<button class="button button-primary" data-view="feed">Explorar edits</button>' : '<button class="button button-primary" data-action="upload">＋ Criar primeiro edit</button>'}</div>`;

  document.querySelectorAll('.side-nav-links [data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === (view === 'watched' ? 'watched' : view === 'feed' ? 'feed' : '')));
  document.querySelectorAll('.side-nav-links [data-action="profile"], .bottom-nav [data-action="profile"]').forEach(button => button.classList.toggle('active', view === 'profile'));
  document.querySelectorAll('.tag-filter').forEach(button => button.classList.toggle('active', button.dataset.category === category));
  document.querySelectorAll('.bottom-nav [data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === (view === 'watched' ? 'watched' : view === 'communities' ? 'communities' : 'feed')));
  document.querySelector('#app').classList.toggle('app-feed', true);
  const list = clips.length ? `<div class="community-list">${clips.map(clip => clipCard(clip)).join('')}</div>` : '';
  const isList = community && communityMode === 'list';
  const pagination = serverMeta && serverMeta.lastPage > 1 ? `<nav class="pagination" aria-label="Paginação"><button class="button button-quiet" data-server-page="${Math.max(1, serverMeta.currentPage - 1)}" ${serverMeta.currentPage <= 1 ? 'disabled' : ''}>Anterior</button><span>Página ${serverMeta.currentPage} de ${serverMeta.lastPage}</span><button class="button button-quiet" data-server-page="${Math.min(serverMeta.lastPage, serverMeta.currentPage + 1)}" ${serverMeta.currentPage >= serverMeta.lastPage ? 'disabled' : ''}>Próxima</button></nav>` : '';
  document.querySelector('#app').innerHTML = `${info}${isList ? list : `<div class="reel-feed" id="reel-feed" aria-label="Feed vertical de edits">${reels}</div>${clips.length ? '<div class="reel-navigation"><button data-reel-nav="-1" aria-label="Edit anterior" title="Edit anterior">↑</button><button data-reel-nav="1" aria-label="Próximo edit" title="Próximo edit">↓</button></div>' : ''}`}${pagination}`;

  reelObserver?.disconnect();
  const feed = document.querySelector('#reel-feed');
  if (feed) {
    activeReelId = clips[0]?.id || '';
    reelObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        const item = entry.target;
        const video = item.querySelector('.reel-video');
        if (entry.isIntersecting) {
          activeReelId = item.dataset.reelId;
          if (video) {
            video.muted = !desktopAudioUnlocked;
            video.play().then(() => {
              const audio = item.querySelector('.reel-audio');
              if (audio && desktopAudioUnlocked) { audio.muted = false; audio.play().catch(() => {}); }
            }).catch(() => {});
          }
        } else if (video) video.pause();
      });
    }, { root: feed, threshold: 0.68 });
    feed.querySelectorAll('.reel-item').forEach(item => {
      const clip = clipById(item.dataset.reelId);
      if (clip) setupReelMedia(item, clip);
      reelObserver.observe(item);
    });
  }
}

function renderCommunities() {
  const user = currentUser();
  const cards = communities.map(item => `
    <article class="community-card ${item.color}">
      <div class="community-art" aria-hidden="true">${escapeHTML(item.icon || '🎞️')}</div>
      <div class="community-card-copy">
        <div class="community-card-header">
          <div class="eyebrow">${escapeHTML(item.category)}</div>
          <h2>${escapeHTML(item.name)}</h2>
          <p>${escapeHTML(item.description || 'Entre na conversa e compartilhe seus clipes favoritos.')} · ${item.members || 0} membros</p>
        </div>

        <div class="community-actions">
          <button class="button button-subtle" data-community="${escapeHTML(item.id)}">Abrir comunidade</button>
          ${user ? `
            <button class="button button-quiet" data-community-join="${escapeHTML(item.id)}">${item.joined ? 'Sair' : 'Entrar'}</button>
            ${item.canDelete ? `<button class="button button-danger" data-community-delete="${escapeHTML(item.id)}">Excluir</button>` : ''}
          ` : ''}
        </div>

        ${user && item.canDelete ? `
          <form class="community-invite" data-community-invite="${escapeHTML(item.id)}">
            <input name="email" type="email" placeholder="Adicionar membro por e-mail..." aria-label="E-mail para adicionar à comunidade" required>
            <button type="submit" class="button button-subtle">Adicionar</button>
          </form>
        ` : ''}
      </div>
    </article>
  `).join('');

  document.querySelector('#app').classList.remove('app-feed');
  document.querySelector('#app').innerHTML = `${layoutHeading('Encontre sua galera', 'Comunidades', 'Cada fandom tem seu espaço. Entre na conversa e compartilhe seus clipes favoritos.')}
  ${user ? `<form class="community-create form-panel" id="community-create-form"><h2>Criar comunidade</h2><div class="form-grid"><div class="field"><label>Nome</label><input name="name" required maxlength="100"></div><div class="field"><label>Categoria</label><input name="category" required maxlength="80"></div><div class="field full"><label>Descrição</label><textarea name="description" required minlength="10" maxlength="300"></textarea></div></div><button class="button button-primary">Criar comunidade</button></form>` : '<button class="button button-primary" data-auth-mode="login">Entre para criar uma comunidade</button>'}
  <div class="community-grid">${cards}</div>`;
}

function renderProfile() {
  const user = currentUser();
  if (!user) { renderFeed(); openAuth(); return; }
  document.querySelector('#app').classList.remove('app-feed');
  const own = db.clips.filter(clip => clip.userId === user.id);
  const clips = profileTab === 'watched' ? db.clips.filter(c => db.watched.includes(c.id)) : profileTab === 'liked' ? db.clips.filter(c => db.likes.includes(c.id)) : own;

  document.querySelector('#app').innerHTML = `${layoutHeading('Sua conta', 'Meu perfil', 'Gerencie seus clipes e os dados da sua conta.')}
    <section class="profile-head"><div class="profile-avatar">${initials(user.name)}</div><div><h2>${escapeHTML(user.name)}</h2><p>${escapeHTML(user.email)} · desde ${escapeHTML(user.joined || 'hoje')}</p><div class="profile-numbers"><span><b>${own.length}</b> clipes</span><span><b>${own.reduce((total, c) => total + c.views, 0).toLocaleString('pt-BR')}</b> visualizações</span></div></div><button class="button button-subtle" data-action="edit-profile">Editar perfil</button>${user.role === 'Admin' ? '<button class="button button-quiet" data-action="admin">Gestão</button>' : ''}</section>
    <div class="profile-tabs"><button class="${profileTab === 'clips' ? 'active' : ''}" data-profile-tab="clips">Meus clipes</button><button class="${profileTab === 'watched' ? 'active' : ''}" data-profile-tab="watched">Assistidos</button><button class="${profileTab === 'liked' ? 'active' : ''}" data-profile-tab="liked">Curtidos</button></div>
    ${clips.length ? `<div class="compact-grid">${clips.map(clip => clipCard(clip, true)).join('')}</div>` : `<div class="empty-state"><h2>Nada por aqui ainda</h2><p>Compartilhe um momento com a comunidade.</p><button class="button button-primary" data-action="upload">Enviar primeiro clipe</button></div>`}`;
}

function renderEditProfile() {
  const user = currentUser(); if (!user) { openAuth(); setView('feed'); return; }
  document.querySelector('#app').classList.remove('app-feed');
  document.querySelector('#app').innerHTML = `${layoutHeading('Sua conta', 'Editar perfil', 'Atualize as informações da sua conta.')}
  <form class="form-panel" id="profile-form"><h2>Dados pessoais</h2><p>Seu nome aparece junto dos clipes que você publicar.</p><div class="form-grid"><div class="field full"><label for="profile-name">Nome</label><input id="profile-name" name="name" required minlength="2" maxlength="60" value="${escapeHTML(user.name)}"></div><div class="field full"><label for="profile-email">E-mail</label><input id="profile-email" name="email" type="email" required maxlength="120" value="${escapeHTML(user.email)}"></div></div><div class="form-actions"><button type="button" class="button button-quiet" data-action="profile">Cancelar</button><button class="button button-primary">Salvar alterações</button></div></form>`;
}

function renderAdmin() {
  const user = currentUser(); if (!user || user.role !== 'Admin') { notify('Acesso restrito ao administrador.'); setView('feed'); return; }
  document.querySelector('#app').classList.remove('app-feed');
  const totalClips = serverMeta?.total ?? db.clips.length;
  const pagination = adminTab === 'clips' && serverMeta?.lastPage > 1 ? `<nav class="pagination" aria-label="Paginação"><button class="button button-quiet" data-server-page="${Math.max(1, serverMeta.currentPage - 1)}" ${serverMeta.currentPage <= 1 ? 'disabled' : ''}>Anterior</button><span>Página ${serverMeta.currentPage} de ${serverMeta.lastPage}</span><button class="button button-quiet" data-server-page="${Math.min(serverMeta.lastPage, serverMeta.currentPage + 1)}" ${serverMeta.currentPage >= serverMeta.lastPage ? 'disabled' : ''}>Próxima</button></nav>` : '';
  let content = '';
  if (adminTab === 'users') content = `<div class="table-wrap"><table class="data-table"><thead><tr><th>Usuário</th><th>E-mail</th><th>Perfil</th><th>Cadastro</th></tr></thead><tbody>${db.users.map(u => `<tr><td>${escapeHTML(u.name)}</td><td>${escapeHTML(u.email)}</td><td>${escapeHTML(u.role)}</td><td>${escapeHTML(u.joined || 'hoje')}</td></tr>`).join('')}</tbody></table></div>`;
  else content = `<div class="table-wrap"><table class="data-table"><thead><tr><th>Clipe</th><th>Criador</th><th>Categoria</th><th>Status</th><th>Ações</th></tr></thead><tbody>${db.clips.map(c => `<tr><td>${escapeHTML(c.title)}</td><td>${escapeHTML(c.creator)}</td><td>${escapeHTML(c.category)}</td><td><span class="status ${c.status === 'Pendente' ? 'pending' : ''}">${escapeHTML(c.status)}</span></td><td>${c.status === 'Pendente' ? `<button class="table-action" data-approve="${c.id}">Aprovar</button> ` : ''}<button class="table-action danger" data-delete="${c.id}">Remover</button></td></tr>`).join('')}</tbody></table></div>`;

  document.querySelector('#app').innerHTML = `${layoutHeading('Administração', 'Painel de gestão', 'Acompanhe os cadastros e modere os clipes enviados.')}
    <div class="stats-row" style="max-width:420px;margin-bottom:20px"><div class="stat"><b>${db.users.length}</b><span>usuários cadastrados</span></div><div class="stat"><b>${db.clips.filter(c => c.status === 'Pendente').length}</b><span>clipes pendentes nesta página</span></div></div>
    <div class="admin-tabs"><button data-admin-tab="clips" class="${adminTab === 'clips' ? 'active' : ''}">Clipes (${totalClips})</button><button data-admin-tab="users" class="${adminTab === 'users' ? 'active' : ''}">Usuários (${db.users.length})</button></div>${content}${pagination}`;
}

function render() {
  document.querySelectorAll('.nav-link[data-view], .bottom-nav [data-view]').forEach(button => button.classList.toggle('active', button.dataset.view === view));
  document.querySelectorAll('.nav-link[data-action="profile"], .bottom-nav [data-action="profile"]').forEach(button => button.classList.toggle('active', view === 'profile' || view === 'edit-profile'));
  document.querySelectorAll('.tag-filter').forEach(button => button.classList.toggle('active', button.dataset.category === category));
  reelObserver?.disconnect();
  
  const accountBtn = document.querySelector('#account-button');
if (accountBtn) {
  const user = currentUser();
  if (user) {
    accountBtn.textContent = initials(user.name);
    accountBtn.title = user.name;
    accountBtn.className = 'avatar-button';
    accountBtn.setAttribute('aria-label', `Conta de ${user.name}`);
  } else {
    accountBtn.textContent = 'Fazer login';
    accountBtn.title = 'Entrar ou criar conta';
    accountBtn.className = 'button button-primary login-button';
    accountBtn.setAttribute('aria-label', 'Fazer login');
  }
}
  
  if (view === 'profile') return renderProfile();
  if (view === 'edit-profile') return renderEditProfile();
  if (view === 'admin') return renderAdmin();
  if (view === 'communities') return renderCommunities();
  renderFeed();
}

function updateClipTimeline(changedInput = '') {
  const video = document.querySelector('#video-preview video');
  const audio = document.querySelector('#audio-preview audio');
  const videoDuration = Number.isFinite(video?.duration) ? video.duration : 0;
  const audioDuration = Number.isFinite(audio?.duration) ? audio.duration : 0;
  const videoStart = document.querySelector('#clip-video-start');
  const videoEnd = document.querySelector('#clip-video-end');
  const audioStart = document.querySelector('#clip-audio-start');
  const audioEnd = document.querySelector('#clip-audio-end');
  const offset = document.querySelector('#audio-offset');
  const audioEditor = document.querySelector('#audio-editor');
  const message = document.querySelector('#clip-timing-message');
  const submit = document.querySelector('#upload-form button[type="submit"]');
  if (!videoStart || !videoEnd) return;

  videoStart.max = videoDuration ? videoDuration.toFixed(1) : '';
  videoEnd.max = videoDuration ? videoDuration.toFixed(1) : '';
  let start = Math.max(0, Number(videoStart.value) || 0);
  let end = Math.max(0, Number(videoEnd.value) || videoDuration || 0);
  if (videoDuration) {
    start = Math.min(start, videoDuration);
    end = Math.min(end, videoDuration);
    if (end <= start) {
      if (changedInput === 'clip-video-start') start = Math.max(0, end - 0.1);
      else end = Math.min(videoDuration, start + 0.1);
    }
    videoStart.value = start.toFixed(1);
    videoEnd.value = end.toFixed(1);
  }
  const clipDuration = Math.max(0, end - start);
  document.querySelector('#video-duration-label').textContent = videoDuration
    ? `${formatClipTime(start)} – ${formatClipTime(end)} / ${formatClipTime(videoDuration)} · seleção ${formatClipTime(clipDuration)}`
    : 'Selecione um vídeo';

  const videoBar = document.querySelector('#video-selection-bar');
  videoBar.style.left = `${videoDuration ? (start / videoDuration) * 100 : 0}%`;
  videoBar.style.width = `${videoDuration ? (clipDuration / videoDuration) * 100 : 0}%`;

  if (audioEditor && audioStart && audioEnd && offset) {
    audioEditor.hidden = !audio;
    let audioOffset = Math.max(0, Number(audioStart.value) || 0);
    const maxOffset = Math.max(0, audioDuration - clipDuration);
    offset.max = maxOffset.toFixed(1);
    audioStart.max = audioDuration.toFixed(1);
    audioEnd.max = audioDuration.toFixed(1);

    if (changedInput === 'clip-audio-end') {
      audioOffset = Math.max(0, (Number(audioEnd.value) || clipDuration) - clipDuration);
    }
    audioOffset = Math.min(audioOffset, maxOffset);
    offset.value = audioOffset.toFixed(1);
    audioStart.value = audioOffset.toFixed(1);
    audioEnd.value = Math.min(audioDuration, audioOffset + clipDuration).toFixed(1);

    const audioBar = document.querySelector('#audio-selection-bar');
    audioBar.style.left = `${audioDuration ? (audioOffset / audioDuration) * 100 : 0}%`;
    audioBar.style.width = `${audioDuration ? (clipDuration / audioDuration) * 100 : 0}%`;
    document.querySelector('#audio-duration-label').textContent = audioDuration
      ? `Janela ${formatClipTime(audioOffset)} – ${formatClipTime(audioOffset + clipDuration)} / ${formatClipTime(audioDuration)}`
      : 'Lendo duração da trilha';

    const tooShort = Boolean(audio && audioDuration && audioDuration + 0.05 < clipDuration);
    if (message) {
      message.classList.toggle('timing-error', tooShort);
      message.textContent = tooShort
        ? `A trilha (${formatClipTime(audioDuration)}) é menor que o vídeo selecionado (${formatClipTime(clipDuration)}). Escolha uma trilha mais longa ou reduza o trecho do vídeo.`
        : 'A janela selecionada terá a mesma duração do trecho de vídeo.';
    }
    if (submit) submit.disabled = tooShort || Boolean(audio && !audioDuration);
  }
}

function formatClipTime(seconds) {
  const value = Math.max(0, Number(seconds) || 0);
  const minutes = Math.floor(value / 60);
  const remainder = (value % 60).toFixed(1).replace(/\.0$/, '');
  return `${minutes}:${String(remainder).padStart(2, '0')}`;
}

function openAuth(mode = 'login') {
  const dialog = document.querySelector('#auth-dialog');
  if (dialog.open) dialog.close();
  const title = mode === 'register' ? 'Criar conta' : 'Entrar na FanClips';

  dialog.innerHTML = `<div class="dialog-inner"><div class="dialog-head"><div><h2>${title}</h2><p>${mode === 'register' ? 'Junte-se à comunidade de criadores.' : 'Acesse seu perfil e seus clipes.'}</p></div><button class="icon-close" data-close="auth-dialog" aria-label="Fechar">×</button></div>
    <form id="auth-form">${mode === 'register' ? '<div class="field"><label for="auth-name">Nome</label><input id="auth-name" name="name" required minlength="2" maxlength="60" autocomplete="name"></div>' : ''}<div class="field"><label for="auth-email">E-mail</label><input id="auth-email" name="email" type="email" required maxlength="120" autocomplete="email"></div><div class="field"><label for="auth-password">Senha</label><input id="auth-password" name="password" type="password" required minlength="6" autocomplete="${mode === 'register' ? 'new-password' : 'current-password'}"></div>
    <button class="button button-primary">${mode === 'register' ? 'Criar conta' : 'Entrar'}</button></form><p class="dialog-note">${mode === 'register' ? 'Já tem conta?' : 'Ainda não tem conta?'} <button data-auth-mode="${mode === 'register' ? 'login' : 'register'}">${mode === 'register' ? 'Entrar' : 'Criar uma conta'}</button></p><div class="notice">Conta de demonstração: <b>admin@fanclips.app</b> · senha: <b>admin1234</b></div></div>`;
  dialog.showModal();
}

function closeAccountMenu() {
  const menu = document.querySelector('#account-menu');
  const button = document.querySelector('#account-button');
  if (!menu) return;
  menu.hidden = true;
  button?.setAttribute('aria-expanded', 'false');
}

function toggleAccountMenu() {
  const menu = document.querySelector('#account-menu');
  const button = document.querySelector('#account-button');
  if (!menu || !button) return;
  if (!menu.hidden) { closeAccountMenu(); return; }
  const user = currentUser();
  menu.innerHTML = user
    ? `<div class="account-menu-user"><strong>${escapeHTML(user.name)}</strong><span>${escapeHTML(user.email)}</span></div><button role="menuitem" data-action="profile">Meu perfil</button>${user.role === 'Admin' ? '<button role="menuitem" data-action="admin">Painel de gestão</button>' : ''}<button role="menuitem" data-action="logout">Sair da conta</button>`
    : `<div class="account-menu-user"><strong>Bem-vindo à FanClips</strong><span>Entre para curtir e publicar edits.</span></div><button role="menuitem" data-auth-mode="login">Entrar</button><button role="menuitem" data-auth-mode="register">Criar uma conta</button>`;
  menu.hidden = false;
  button.setAttribute('aria-expanded', 'true');
}

function openUpload() {
  if (!currentUser()) { openAuth(); return; }
  const dialog = document.querySelector('#upload-dialog');

  dialog.innerHTML = `<div class="dialog-inner"><div class="dialog-head"><div><h2>Criar Clip</h2><p>Escolha um vídeo, sua comunidade e a trilha que combina.</p></div><button class="icon-close" data-close="upload-dialog" aria-label="Fechar">×</button></div>
    <form id="upload-form">
  <div class="field"><label for="clip-file">Enviar arquivo de vídeo</label><input id="clip-file" name="file" type="file" accept="video/mp4,video/webm,video/quicktime"></div>
  <div id="video-preview" class="upload-preview" hidden></div>
  <div class="field"><label for="clip-tiktok">Ou link de vídeo do TikTok</label><input id="clip-tiktok" name="tiktokUrl" type="url" placeholder="https://www.tiktok.com/@criador/video/..."></div>
  
  <section class="clip-editor" aria-label="Corte do vídeo e seleção da trilha">
    <div class="clip-editor-heading"><strong>Trecho do vídeo</strong><span id="video-duration-label">Selecione um vídeo</span></div>
    <div class="clip-time-fields">
      <label>Início <input id="clip-video-start" name="videoStart" type="number" min="0" step="0.1" value="0" inputmode="decimal"></label>
      <label>Fim <input id="clip-video-end" name="videoEnd" type="number" min="0.1" step="0.1" value="30" inputmode="decimal"></label>
    </div>
    <div class="timeline-track video-timeline" aria-label="Trecho selecionado do vídeo"><span id="video-selection-bar"></span></div>
  </section>
  <section class="clip-editor audio-editor" id="audio-editor" hidden aria-label="Seleção do trecho da trilha">
    <div class="clip-editor-heading"><strong>Trecho da trilha</strong><span id="audio-duration-label">Selecione um áudio</span></div>
    <div class="clip-time-fields">
      <label>Início <input id="clip-audio-start" name="audioStart" type="number" min="0" step="0.1" value="0" inputmode="decimal"></label>
      <label>Fim <input id="clip-audio-end" name="audioEnd" type="number" min="0" step="0.1" value="0" inputmode="decimal"></label>
    </div>
    <div class="timeline-track audio-timeline" aria-label="Janela de áudio selecionada dentro da trilha"><span id="audio-selection-bar"></span></div>
    <input id="audio-offset" class="audio-offset" type="range" min="0" max="0" step="0.1" value="0" aria-label="Deslocar trecho selecionado na trilha">
    <p id="clip-timing-message" class="field-hint" aria-live="polite">A janela selecionada terá a mesma duração do trecho de vídeo.</p>
  </section>

  <div class="field"><label for="clip-title">Título do clip</label><input id="clip-title" name="title" required minlength="4" maxlength="80"></div>
  <div class="field"><label for="clip-description">Descrição</label><textarea id="clip-description" name="description" required minlength="10" maxlength="300"></textarea></div>
  <div class="field"><label for="clip-community">Comunidade</label><select id="clip-community" name="community" required><option value="">Escolha o fandom</option>${communities.map(item => `<option value="${item.id}">${item.name} · ${item.category}</option>`).join('')}<option value="other">Outro fandom</option></select></div>
  
  <div class="field">
    <label for="clip-audio">Enviar trilha sonora (opcional)</label>
    <input id="clip-audio" name="audio" type="file" accept=".mp3,.webm,audio/mpeg,audio/webm">
  </div>
  <div id="audio-preview" class="upload-preview" hidden></div>
  
  <button type="submit" class="button button-primary">Publicar clip</button>
</form></div>`;
  dialog.showModal();
}

function openDetail(id) {
  const clip = clipById(id); if (!clip) return;
  const dialog = document.querySelector('#detail-dialog'); if (dialog.open) dialog.close(); const comments = [...(clip.comments || []), ...(db.comments[id] || [])];

  dialog.innerHTML = `<div class="dialog-inner"><div class="dialog-head"><div><div class="eyebrow">${escapeHTML(clip.category)} · ${escapeHTML(clip.date)}</div></div><button class="icon-close" data-close="detail-dialog" aria-label="Fechar">×</button></div>
    <div class="detail-layout"><div><div class="detail-preview ${escapeHTML(clip.theme)}">${clip.tiktokUrl ? `<iframe src="https://www.tiktok.com/player/v1/${escapeHTML(clip.tiktokUrl.match(/\/video\/(\d+)/)?.[1] || '')}?autoplay=0" title="${escapeHTML(clip.title)}" allow="encrypted-media; fullscreen; picture-in-picture" allowfullscreen loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe>` : clip.url ? `<video id="clip-player" src="${escapeHTML(clip.url)}" controls playsinline preload="metadata" aria-label="${escapeHTML(clip.title)}"></video>${clip.audioUrl ? `<audio id="clip-overlay-audio" src="${escapeHTML(clip.audioUrl)}" preload="auto"></audio>` : ''}` : `<span class="thumb-art">${escapeHTML(clip.art)}</span>`}<span class="duration">${escapeHTML(clip.duration)}</span></div><div class="detail-copy"><h2>${escapeHTML(clip.title)}</h2><div class="clip-meta"><span class="creator-dot">${initials(clip.creator)}</span><span>${escapeHTML(clip.creator)}</span><span>· ${clip.views.toLocaleString('pt-BR')} visualizações</span></div><p>${escapeHTML(clip.description)}</p><div class="detail-actions"><button class="button button-subtle" data-like="${clip.id}">${db.likes.includes(clip.id) ? '♥ Curtido' : '♡ Curtir'} · ${clip.likes.toLocaleString('pt-BR')}</button><button class="button button-quiet" data-watch="${clip.id}">${db.watched.includes(clip.id) ? '✓ Assistido' : '◷ Marcar assistido'}</button></div></div></div>
      <section class="comments"><h3>Comentários (${comments.length})</h3>${comments.length ? comments.map(c => `<p class="comment"><b>${escapeHTML(c.name)}</b>${escapeHTML(c.text)}</p>`).join('') : '<p class="comment">Seja a primeira pessoa a comentar.</p>'}<form class="comment-form" data-comment="${clip.id}"><input name="comment" maxlength="240" required placeholder="Escreva um comentário"><button class="button button-primary">Enviar</button></form></section></div></div>`;

  dialog.showModal();
  const video = dialog.querySelector('#clip-player');
  const overlayAudio = dialog.querySelector('#clip-overlay-audio');

  if (video && overlayAudio) {
    const vStart = Math.max(0, Number(clip.videoStart) || 0);
    const aStart = Math.max(0, Number(clip.audioStart) || 0);
    let vEnd = Number(clip.videoEnd) || Infinity;
    
    let isSeeking = false;

    const forceSync = () => {
      if (overlayAudio.readyState < 1 || !Number.isFinite(overlayAudio.duration)) return;
      const elapsed = Math.max(0, video.currentTime - vStart);
      
      const position = (aStart + elapsed) % overlayAudio.duration;
      
      if (Math.abs(overlayAudio.currentTime - position) > 0.2) {
        overlayAudio.currentTime = position;
      }
    };

    video.muted = true;
    overlayAudio.muted = false;
    overlayAudio.volume = 0.8;

    const initVideoBounds = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : Infinity;
      if (vEnd === Infinity || vEnd > duration) vEnd = duration;
      if (video.currentTime < vStart || video.currentTime > vEnd) {
        video.currentTime = vStart;
      }
    };
    
    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) initVideoBounds();
    else video.addEventListener('loadedmetadata', initVideoBounds, { once: true });

    if (overlayAudio.readyState >= HTMLMediaElement.HAVE_METADATA) forceSync();
    else overlayAudio.addEventListener('loadedmetadata', forceSync, { once: true });

    video.addEventListener('play', () => {
      forceSync();
      overlayAudio.playbackRate = video.playbackRate;
      overlayAudio.play().catch(() => notify('Permita a reprodução de áudio.'));
    });
    
    video.addEventListener('pause', () => overlayAudio.pause());

    video.addEventListener('seeking', () => {
      isSeeking = true;
    });

    video.addEventListener('seeked', () => {
      isSeeking = false;
      if (video.currentTime < vStart) {
        video.currentTime = vStart;
        return; 
      }
      if (video.currentTime > vEnd) {
        video.currentTime = vEnd - 0.1; 
        return;
      }
      forceSync();
    });

    video.addEventListener('timeupdate', () => {
      if (isSeeking) return; 
      
      if (video.currentTime >= vEnd - 0.05) {
        video.currentTime = vStart;
        overlayAudio.currentTime = aStart % overlayAudio.duration;
        if (!video.paused) overlayAudio.play().catch(() => {});
      }
    });

    video.addEventListener('ratechange', () => { overlayAudio.playbackRate = video.playbackRate; });
  }

  if (!db.watched.includes(id)) { clip.views++; saveData(); }
}

function openComments(id) {
  const clip = clipById(id);
  if (!clip) return;
  const dialog = document.querySelector('#comments-dialog');
  if (dialog.open) dialog.close();
  const comments = [...(clip.comments || []), ...(db.comments[id] || [])];
  const list = comments.length
    ? comments.map(comment => '<p class="comment"><b>' + escapeHTML(comment.name) + '</b>' + escapeHTML(comment.text) + '</p>').join('')
    : '<p class="comment">Seja a primeira pessoa a comentar neste edit.</p>';
  dialog.innerHTML = '<div class="dialog-inner"><div class="dialog-head"><div><h2>Comentários <span class="drawer-count">(' + comments.length + ')</span></h2><p>' + escapeHTML(clip.title) + ' · @' + escapeHTML(clip.creator) + '</p></div><button class="icon-close" data-close="comments-dialog" aria-label="Fechar">×</button></div><div class="drawer-comments">' + list + '</div><form class="comment-form" data-comment="' + escapeHTML(id) + '"><input name="comment" maxlength="240" required placeholder="Escreva um comentário" aria-label="Escreva um comentário"><button class="button button-primary">Enviar</button></form></div>';
  dialog.showModal();
}

function act(action) {
  if (action === 'upload') return openUpload();
  if (action === 'profile') return setView('profile');
  if (action === 'admin') return setView('admin');
  if (action === 'edit-profile') return setView('edit-profile');
  if (action === 'account') {
    toggleAccountMenu();
  }
}

document.addEventListener('click', async event => {
  if (event.isTrusted && !desktopAudioUnlocked) desktopAudioUnlocked = true;
  if (!event.target.closest('.account-wrap')) closeAccountMenu();
  const target = event.target.closest('button,[data-open]'); if (!target) return;
  if (target.closest('.account-menu')) closeAccountMenu();
  if (target.dataset.reelNav) {
    const feed = document.querySelector('#reel-feed');
    const current = feed?.querySelector(`[data-reel-id="${CSS.escape(activeReelId)}"]`);
    const all = [...(feed?.querySelectorAll('.reel-item') || [])];
    const next = all[Math.max(0, Math.min(all.length - 1, all.indexOf(current) + Number(target.dataset.reelNav)))];
    next?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (target.dataset.view) { community = ''; if (target.dataset.view === 'feed') { category = ''; query = ''; document.querySelector('#search').value = ''; } setView(target.dataset.view); initializeBackend(1).then(() => render()); return; }
  if (target.dataset.communityMode) { communityMode = target.dataset.communityMode; render(); return; }
  if (target.dataset.action) {
    if (target.dataset.action === 'logout') {
      try {
        await apiRequest('/api/auth/logout', { method: 'POST' });
        db.user = null; saveData(); closeAccountMenu();
        const authDialog = document.querySelector('#auth-dialog'); if (authDialog.open) authDialog.close();
        setView('feed'); notify('Você saiu da conta.');
      } catch (error) { notify(error.message || 'Não foi possível sair da conta.'); }
    } else act(target.dataset.action);
    return;
  }
  if (target.dataset.close) {
    if (target.dataset.close === 'detail-dialog') stopDetailMedia();
    document.querySelector(`#${target.dataset.close}`).close();
    return;
  }
  if (target.dataset.authMode) { closeAccountMenu(); openAuth(target.dataset.authMode); return; }
  if (target.dataset.serverPage) {
    initializeBackend(Number(target.dataset.serverPage)).then(() => render()).catch(() => notify('Não foi possível carregar essa página.'));
    return;
  }
  if (target.dataset.openComments) { openComments(target.dataset.openComments); return; }
  if (target.dataset.share) {
    const url = new URL(`/?clip=${encodeURIComponent(target.dataset.share)}`, window.location.origin).href;
    try { await navigator.clipboard.writeText(url); notify('Link do edit copiado!'); }
    catch { notify(url); }
    return;
  }
  if (target.dataset.sound) {
    const item = target.closest('.reel-item');
    const video = item?.querySelector('.reel-video');
    const audio = item?.querySelector('.reel-audio');
    if (video) {
      const output = audio || video;
      output.muted = !output.muted;
      if (audio) {
        if (audio.muted) audio.pause();
        else {
          const clip = clipById(target.dataset.sound);
          if (Number.isFinite(audio.duration) && audio.duration) audio.currentTime = ((Number(clip?.audioStart) || 0) + Math.max(0, video.currentTime - (Number(clip?.videoStart) || 0))) % audio.duration;
          if (!video.paused) audio.play().catch(() => {});
        }
      }
      target.setAttribute('aria-label', output.muted ? 'Ativar som' : 'Desativar som');
      target.querySelector('span').textContent = output.muted ? '♬' : '♪';
    } else openDetail(target.dataset.sound);
    return;
  }
  if (target.dataset.like) {
    if (!currentUser()) { openAuth(); return; }
    const clip = clipById(target.dataset.like); if (!clip) return;
    if (db.likes.includes(clip.id)) { db.likes = db.likes.filter(id => id !== clip.id); clip.likes = Math.max(0, clip.likes - 1); }
    else { db.likes.push(clip.id); clip.likes++; }
    saveData();
    if (target.closest('#detail-dialog')) openDetail(clip.id);
    else {
      const liked = db.likes.includes(clip.id);
      target.classList.toggle('is-liked', liked);
      target.setAttribute('aria-label', (liked ? 'Descurtir' : 'Curtir') + ' · ' + clip.likes);
      target.querySelector('span').textContent = liked ? '♥' : '♡';
      target.querySelector('small').textContent = clip.likes.toLocaleString('pt-BR');
    }
    return;
  }
  if (target.dataset.open) { openDetail(target.dataset.open); return; }
  if (target.dataset.community) { community = target.dataset.community; category = ''; query = ''; document.querySelector('#search').value = ''; setView('feed'); initializeBackend(1).then(() => render()); return; }
  if (target.dataset.communityJoin) {
    if (!currentUser()) { openAuth(); return; }
    const joined = communities.find(item => item.id === target.dataset.communityJoin)?.joined;
    try {
      await apiRequest(`/api/communities/${encodeURIComponent(target.dataset.communityJoin)}${joined ? '/members/me' : '/join'}`, { method: joined ? 'DELETE' : 'POST' });
      await loadCommunities(); renderCommunities(); notify(joined ? 'Você saiu da comunidade.' : 'Você entrou na comunidade.');
    } catch (error) { notify(error.message); }
    return;
  }
  if (target.dataset.communityDelete) {
    const item = communities.find(value => value.id === target.dataset.communityDelete);
    if (item && confirm(`Excluir a comunidade “${item.name}”?`)) {
      try { await apiRequest(`/api/communities/${encodeURIComponent(item.id)}`, { method: 'DELETE' }); await loadCommunities(); renderCommunities(); notify('Comunidade excluída.'); }
      catch (error) { notify(error.message); }
    }
    return;
  }
  if (target.dataset.category !== undefined) { category = target.dataset.category; community = ''; query = ''; document.querySelector('#search').value = ''; page = 1; setView('feed'); initializeBackend(1).then(() => render()); return; }
  if (target.dataset.page) { page = Number(target.dataset.page); render(); return; }
  if (target.dataset.adminTab) { adminTab = target.dataset.adminTab; render(); return; }
  if (target.dataset.profileTab) { profileTab = target.dataset.profileTab; render(); return; }
  if (target.dataset.creator) { document.querySelector('#search').value = target.dataset.creator; query = target.dataset.creator; setView('feed'); return; }
  if (target.dataset.approve) { const clip = clipById(target.dataset.approve); if (clip) { const serverId = clip.id.match(/^server-(\d+)$/)?.[1]; if (serverId) { try { await apiRequest(`/api/clips/${serverId}`, { method: 'PATCH', body: JSON.stringify({ status: 'Publicado' }) }); } catch (error) { notify(error.message); return; } } clip.status = 'Publicado'; clip.date = 'agora'; saveData(); render(); notify('Clipe aprovado e publicado.'); } return; }
  if (target.dataset.delete) { const clip = clipById(target.dataset.delete); if (clip && confirm(`Remover “${clip.title}” da plataforma?`)) { const serverId = String(clip.id).match(/^server-(\d+)$/)?.[1]; try { if (serverId) { await apiRequest(`/api/clips/${serverId}`, { method: 'DELETE' }); db.clips = db.clips.filter(item => item.id !== clip.id); await initializeBackend(serverPage); } else db.clips = db.clips.filter(item => item.id !== clip.id); saveData(); render(); notify('Clipe removido.'); } catch (error) { notify(error.message || 'Não foi possível remover o clipe.'); } } return; }
  if (target.dataset.watch) { const id = target.dataset.watch; db.watched.includes(id) ? db.watched = db.watched.filter(item => item !== id) : db.watched.push(id); saveData(); openDetail(id); return; }
});

document.querySelector('#account-button').addEventListener('click', () => act('account'));
document.addEventListener('pointerdown', event => {
  if (!event.target.closest('button, input, textarea, select, dialog')) unlockDesktopAudio();
}, { passive: true });
document.addEventListener('keydown', event => { if (event.key === 'Escape') closeAccountMenu(); });
document.querySelector('#search').addEventListener('input', event => {
  query = event.target.value; category = ''; community = ''; page = 1; if (view !== 'feed') view = 'feed'; render();
  clearTimeout(backendSearchTimer);
  backendSearchTimer = setTimeout(() => initializeBackend(1).then(() => render()), 250);
});

document.addEventListener('change', event => {
  if (event.target.id === 'clip-file') {
    const file = event.target.files?.[0], preview = document.querySelector('#video-preview');
    if (!preview) return;
    if (!file) { preview.hidden = true; updateClipTimeline(); return; }
    if (!file.type.startsWith('video/') && !/\.(mp4|webm|mov)$/i.test(file.name)) { event.target.value = ''; notify('Escolha um arquivo MP4, WebM ou MOV.'); return; }
    if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = URL.createObjectURL(file); preview.hidden = false;
    preview.innerHTML = `<video src="${previewObjectUrl}" controls muted playsinline></video><span>${escapeHTML(file.name)}</span>`;
    
    const video = preview.querySelector('video');
    video.addEventListener('loadedmetadata', () => {
      if (video.duration > 180) {
        event.target.value = ''; preview.hidden = true; URL.revokeObjectURL(previewObjectUrl); previewObjectUrl = ''; notify('O clip precisa ter no máximo 3 minutos.');
      } else {
        const endInput = document.querySelector('#clip-video-end');
        if (endInput) {
          endInput.value = Math.min(Number(endInput.value) || video.duration, video.duration).toFixed(1);
          endInput.max = video.duration.toFixed(1);
        }
        updateClipTimeline();
      }
    });

    video.addEventListener('timeupdate', () => {
      const vStart = Number(document.querySelector('#clip-video-start')?.value) || 0;
      const vEnd = Number(document.querySelector('#clip-video-end')?.value) || video.duration;
      if (video.currentTime >= vEnd - 0.05) {
        video.currentTime = vStart;
        if (!video.paused) video.play().catch(()=>{});
      }
    });
    video.addEventListener('play', () => {
      const vStart = Number(document.querySelector('#clip-video-start')?.value) || 0;
      const vEnd = Number(document.querySelector('#clip-video-end')?.value) || video.duration;
      if (video.currentTime < vStart || video.currentTime >= vEnd) {
        video.currentTime = vStart;
      }
    });
  }

  if (event.target.id === 'clip-audio') {
    const file = event.target.files?.[0], preview = document.querySelector('#audio-preview');
    if (!preview) return;
    if (!file) { preview.hidden = true; preview.replaceChildren(); updateClipTimeline(); return; }
    if (!file.type.startsWith('audio/') && !/\.(mp3|webm)$/i.test(file.name)) { event.target.value = ''; notify('Escolha um arquivo MP3 ou WebM.'); return; }

    preview.hidden = false;
    preview.innerHTML = `<audio src="${URL.createObjectURL(file)}" controls></audio><span>${escapeHTML(file.name)}</span>`;
    const audioEl = preview.querySelector('audio');
    
    audioEl.addEventListener('loadedmetadata', () => updateClipTimeline());
    audioEl.addEventListener('error', () => {
      const message = document.querySelector('#clip-timing-message');
      if (message) { message.classList.add('timing-error'); message.textContent = 'Não foi possível ler a duração deste arquivo de áudio.'; }
      const submit = document.querySelector('#upload-form button[type="submit"]');
      if (submit) submit.disabled = true;
    });

    audioEl.addEventListener('timeupdate', () => {
      const aStart = Number(document.querySelector('#clip-audio-start')?.value) || 0;
      const aEnd = Number(document.querySelector('#clip-audio-end')?.value) || audioEl.duration;
      if (audioEl.currentTime >= aEnd - 0.05) {
        audioEl.currentTime = aStart;
        if (!audioEl.paused) audioEl.play().catch(()=>{});
      }
    });
    audioEl.addEventListener('play', () => {
      const aStart = Number(document.querySelector('#clip-audio-start')?.value) || 0;
      const aEnd = Number(document.querySelector('#clip-audio-end')?.value) || audioEl.duration;
      if (audioEl.currentTime < aStart || audioEl.currentTime >= aEnd) {
        audioEl.currentTime = aStart;
      }
    });

    updateClipTimeline();
  }
});

document.addEventListener('input', event => {
  if (['clip-video-start', 'clip-video-end', 'clip-audio-start', 'clip-audio-end'].includes(event.target.id)) {
    updateClipTimeline(event.target.id);
    
    if (event.target.id.includes('video')) {
      const video = document.querySelector('#video-preview video');
      if (video) video.currentTime = Number(document.querySelector('#clip-video-start').value) || 0;
    } else if (event.target.id.includes('audio')) {
      const audio = document.querySelector('#audio-preview audio');
      if (audio) audio.currentTime = Number(document.querySelector('#clip-audio-start').value) || 0;
    }
  }
  
  if (event.target.id === 'audio-offset') {
    const audioStart = document.querySelector('#clip-audio-start');
    if (audioStart) audioStart.value = event.target.value;
    updateClipTimeline('clip-audio-start');
    
    const audio = document.querySelector('#audio-preview audio');
    if (audio) audio.currentTime = Number(event.target.value) || 0;
  }
});

document.addEventListener('keydown', event => {
  if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) { event.preventDefault(); document.querySelector('#search').focus(); }
  if (event.key === 'Enter' && event.target.matches('[data-open]')) openDetail(event.target.dataset.open);
  if (view === 'feed' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName) && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault();
    const direction = event.key === 'ArrowDown' ? 1 : -1;
    const feed = document.querySelector('#reel-feed');
    const items = [...(feed?.querySelectorAll('.reel-item') || [])];
    const current = items.findIndex(item => item.dataset.reelId === activeReelId);
    items[Math.max(0, Math.min(items.length - 1, current + direction))]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
});

document.addEventListener('submit', async event => {
  if (event.target.id === 'community-create-form') {
    event.preventDefault();
    const form = new FormData(event.target);
    try {
      await apiRequest('/api/communities', { method: 'POST', body: JSON.stringify({ name: String(form.get('name')).trim(), category: String(form.get('category')).trim(), description: String(form.get('description')).trim() }) });
      await loadCommunities(); renderCommunities(); notify('Comunidade criada.');
    } catch (error) { notify(error.message); }
    return;
  }
  if (event.target.matches('[data-community-invite]')) {
    event.preventDefault();
    const slug = event.target.dataset.communityInvite;
    const email = String(new FormData(event.target).get('email')).trim();
    try { await apiRequest(`/api/communities/${encodeURIComponent(slug)}/members`, { method: 'POST', body: JSON.stringify({ email }) }); await loadCommunities(); renderCommunities(); notify('Pessoa adicionada à comunidade.'); }
    catch (error) { notify(error.message); }
    return;
  }
  if (event.target.id === 'auth-form') {
    event.preventDefault(); const form = new FormData(event.target), email = String(form.get('email')).trim().toLowerCase(), password = String(form.get('password'));
    try {
      const register = Boolean(event.target.querySelector('#auth-name'));
      const payload = register ? { fullName: String(form.get('name')).trim(), email, password, passwordConfirmation: password } : { email, password };
      const user = await apiRequest(register ? '/api/auth/register' : '/api/auth/login', { method: 'POST', body: JSON.stringify(payload) });
      db.user = user;
      if (!db.users.some(item => String(item.id) === String(user.id))) db.users.push(user);
      saveData(); document.querySelector('#auth-dialog').close(); render(); notify(register ? 'Conta criada. Boas-vindas à FanClips!' : `Bem-vindo, ${user.name.split(' ')[0]}!`);
    } catch (error) { notify(error.message || 'Não foi possível autenticar.'); }
    return;
  }

  if (event.target.id === 'upload-form') {
    event.preventDefault(); const form = new FormData(event.target), user = currentUser();
    const file = event.target.querySelector('#clip-file').files?.[0];
    const audioFile = event.target.querySelector('#clip-audio')?.files?.[0];
    const tiktokUrl = String(form.get('tiktokUrl') || '').trim();

    if (!file && !tiktokUrl) { notify('Envie um vídeo ou informe um link do TikTok.'); return; }
    if (file && tiktokUrl) { notify('Escolha um arquivo ou um link do TikTok, não os dois.'); return; }
    if (tiktokUrl && audioFile) { notify('A trilha MP3 pode ser combinada apenas com um vídeo enviado.'); return; }
    if (tiktokUrl && !/^https:\/\/(www\.)?tiktok\.com\/@[^/]+\/video\/\d+/i.test(tiktokUrl)) { notify('Informe o link de um vídeo público do TikTok.'); return; }

    const selectedCommunity = communities.find(item => item.id === String(form.get('community')));
    const selectedVideo = event.target.querySelector('#video-preview video');
    const vStart = Number(form.get('videoStart')) || 0;
    const vEnd = Number(form.get('videoEnd')) || 30;
    const aStart = Number(form.get('audioStart')) || 0;
    const clipDuration = vEnd - vStart;
    const audioDuration = event.target.querySelector('#audio-preview audio')?.duration || 0;
    if (!Number.isFinite(clipDuration) || clipDuration <= 0) { notify('O fim do vídeo precisa ser maior que o início.'); return; }
    if (audioFile && (!audioDuration || audioDuration + 0.05 < clipDuration)) {
      notify('A trilha de áudio precisa ter pelo menos a duração do trecho de vídeo.');
      return;
    }
    const duration = `${Math.floor(clipDuration / 60)}:${String(Math.floor(clipDuration % 60)).padStart(2, '0')}`;
    const musicTitle = audioFile ? `Trilha personalizada · ${audioFile.name}` : 'Som original do vídeo';
    const musicId = audioFile ? 'custom-audio' : 'original-audio';

    const payload = new FormData();
    for (const key of ['title', 'description', 'community']) payload.append(key, String(form.get(key) || ''));

    payload.append('category', selectedCommunity?.category || 'Outros');
    payload.append('creator', user.name);
    payload.append('userId', String(user.id));
    payload.append('music', musicTitle);
    payload.append('musicId', musicId);
    payload.append('duration', duration);
    payload.append('videoStart', vStart);
    payload.append('videoEnd', vEnd);
    payload.append('audioStart', aStart);
    payload.append('audioEnd', Number(form.get('audioEnd')) || aStart + clipDuration);
    payload.append('art', selectedCommunity?.icon || '🎞️');
    payload.append('theme', ['thumb-field', 'thumb-ball', 'thumb-stage', 'thumb-road'][db.clips.length % 4]);

    if (file) payload.append('video', file);
    if (audioFile) payload.append('audio', audioFile);
    if (tiktokUrl) payload.append('tiktokUrl', tiktokUrl);

    try {
      const result = await apiRequest('/api/clips', { method: 'POST', body: payload });
      db.clips.unshift(result); saveData(); document.querySelector('#upload-dialog').close(); setView('profile'); notify('Clip enviado para revisão.');
    } catch (error) { notify(error.message || 'Não foi possível conectar ao servidor.'); }
    return;
  }

  if (event.target.id === 'profile-form') {
    event.preventDefault(); const form = new FormData(event.target), user = currentUser(), email = String(form.get('email')).trim().toLowerCase();
    try {
      const updated = await apiRequest('/api/me', { method: 'PATCH', body: JSON.stringify({ fullName: String(form.get('name')).trim(), email }) });
      db.user = updated; db.users = db.users.map(item => String(item.id) === String(updated.id) ? updated : item); db.clips.filter(c => String(c.userId) === String(updated.id)).forEach(c => c.creator = updated.name); saveData(); setView('profile'); notify('Perfil atualizado.');
    } catch (error) { notify(error.message || 'Não foi possível atualizar o perfil.'); }
    return;
  }

  if (event.target.matches('[data-comment]')) {
    event.preventDefault(); if (!currentUser()) { openAuth(); return; } const id = event.target.dataset.comment, textValue = String(new FormData(event.target).get('comment')).trim(); if (!textValue) return;
    (db.comments[id] ||= []).push({ name: currentUser().name, text: textValue }); saveData();
    if (document.querySelector('#comments-dialog').open) {
      openComments(id);
      const badge = [...document.querySelectorAll('[data-open-comments]')].find(button => button.dataset.openComments === id)?.querySelector('small');
      if (badge) badge.textContent = String((db.comments[id] || []).length + (clipById(id).comments || []).length);
    } else openDetail(id);
    return;
  }
});

async function loadCommunities() {
  try { communities = await apiRequest('/api/communities'); } catch { /* Mantém a lista local até o backend estar disponível. */ }
}

async function initializeBackend(pageNumber = 1) {
  try {
    const params = new URLSearchParams({ page: String(pageNumber), perPage: '12' });
    if (community) params.set('community', community);
    if (category) params.set('category', category);
    if (query.trim()) params.set('q', query.trim());
  const me = await apiRequest('/api/me').catch(() => null);
  await loadCommunities();
  const clipPayload = await apiRequest(`/api/clips?${params}`);
    const serverClips = Array.isArray(clipPayload) ? clipPayload : (clipPayload?.data || []);
    serverMeta = clipPayload?.meta || null; serverPage = pageNumber;
    db.user = me || null;
    if (me) {
      const known = db.users.findIndex(item => String(item.id) === String(me.id));
      if (known >= 0) db.users[known] = safeUser(me);
      else db.users.push(safeUser(me));
    if (me.role === 'Admin') db.users = await apiRequest('/api/admin/users');
    }
    const localClips = db.clips.filter(clip => !String(clip.id).startsWith('server-'));
    db.clips = [...localClips, ...serverClips];
  } catch { }
}
initializeBackend().finally(() => {
  render();
  const sharedId = new URLSearchParams(window.location.search).get('clip');
  if (sharedId && clipById(sharedId)) openDetail(sharedId);
});
