/**
 * Painel Administrativo — Calendário & Agenda Ministerial IBJP (White-Label CBB)
 */
(function () {
  'use strict';

  const $ = id => document.getElementById(id);

  const st = {
    data: null,
    lookup: null,
    analysis: null,
    page: 'dashboard',
    // Estado do Calendário no Admin
    calView: 'mes', // hoje | mes | planilha | lista | ano
    year: 2027,
    month: 0, // Janeiro 2027 inicial para ver a agenda completa (ou hoje na aba Hoje)
    layer: 'TODOS',
    ministryId: '',
    spaceId: '',
    statusFilter: 'TODOS',
    query: '',
    listGroup: 'mes',
    planMode: 'ministerio', // ministerio | origem | espaco
    planOnlyActive: true,
    // Estado da Importação IA
    aiFileBase64: '',
    aiFileMime: '',
    aiFileName: '',
    aiText: '',
    aiPreview: [],
    aiWarning: '',
    aiEngine: '',
    dupGroups: [],
    // Estado de Mensagens
    msgTab: 'whatsapp', // whatsapp | telao | email | telegram | agenda
    emailProfile: 'admin',
    emailMinId: '',
    tgKind: 'semana',
    telaoSlide: 'combinado',
    telaoStyle: 'vinho',
    telaoDate: IBJP.todayISO(),
    telaoDays: 7,
    telaoExt: true,
    telaoExtra: '',
    // Estado de Configurações
    cfgTab: 'identidade', // identidade | ministerios | espacos | camadas | usuarios | integracoes
    // Estado do Log de Auditoria
    auditCat: 'TODOS',
    auditQuery: '',
    modalLocked: false
  };

  function userPerms() {
    return (st.data && st.data.user && st.data.user.perms) || {};
  }
  function can(perm) {
    const p = userPerms();
    if (p && perm in p) return Boolean(p[perm]);
    return st.data && st.data.user && st.data.user.role === 'admin';
  }
  function isAdmin() { return can('approveEvents'); }
  function canManageSettings() { return can('manageSettings'); }
  function canManageUsers() { return can('manageUsers'); }

  function isSuperAdmin() { return Boolean(st.data && st.data.user && st.data.user.isSuperAdmin); }

  async function switchToOrg(targetSlug, opts) {
    const clean = String(targetSlug || '').trim().toLowerCase();
    const activeSlug = (st.data && st.data.orgSlug) || IBJP.getOrgSlug();
    if (!clean) return;
    if (clean === activeSlug) {
      if (opts && opts.cfgTab) st.cfgTab = opts.cfgTab;
      if (opts && opts.page) goPage(opts.page);
      return;
    }
    try {
      const res = await IBJP.apiPost('switch_org', { targetOrg: clean });
      const wasRemembered = Boolean(localStorage.getItem(`ibjp-session-token:${activeSlug.toLowerCase()}`));
      IBJP.setSessionToken(res.token, wasRemembered, clean);
      try {
        const nextUrl = IBJP.withOrg(window.location.pathname, clean);
        window.history.replaceState(null, '', nextUrl);
      } catch (_) {}
      st.layer = 'TODOS';
      st.ministryId = '';
      st.spaceId = '';
      st.statusFilter = 'TODOS';
      st.query = '';
      if (opts && opts.cfgTab) st.cfgTab = opts.cfgTab;
      const destPage = (opts && opts.page) || 'dashboard';
      st.page = destPage;
      document.querySelectorAll('.m-item[data-page]').forEach(el => el.classList.toggle('ativo', el.dataset.page === destPage));
      $('pageTitle').textContent = PAGE_TITLES[destPage] || 'Painel';
      applyAppData(res);
      IBJP.toast(res.message || `Você entrou em ${(res.settings && res.settings.shortName) || clean}!`, 'ok');
    } catch (err) {
      IBJP.toast(err.message || 'Não foi possível alternar de organização.', 'bad');
      if ($('sbOrgSelect')) $('sbOrgSelect').value = activeSlug;
    }
  }

  function allowedMinistries() {
    if (!st.data) return [];
    const all = st.data.ministries || [];
    if (can('approveEvents')) return all;
    const ids = (st.data.user && st.data.user.ministryIds) || [];
    return ids.length ? all.filter(m => ids.includes(m.id)) : all;
  }

  function logoSrc(rel) {
    if (!rel) return '';
    if (/^(https?:|data:|\/)/i.test(rel)) return rel;
    return '../' + rel;
  }

  function setBrandVisual(imgId, monoId, settings) {
    const img = $(imgId);
    const mono = $(monoId);
    const short = (settings && settings.shortName) || IBJP.getOrgSlug().toUpperCase();
    const src = logoSrc(settings && settings.logoLight);
    if (img && mono) {
      if (src) {
        img.src = src;
        img.alt = short;
        img.style.display = 'block';
        mono.style.display = 'none';
      } else {
        img.style.display = 'none';
        const isSmall = monoId === 'sbMono';
        const words = short.split(/\s+/).filter(Boolean);
        const badgeTxt = isSmall
          ? (short.length <= 4 ? short : (words.length > 1 ? words.map(w => w[0]).join('').slice(0, 4) : short.slice(0, 3))).toUpperCase()
          : (short.length <= 10 ? short : short.slice(0, 10));
        mono.textContent = badgeTxt;
        mono.style.fontSize = isSmall ? (badgeTxt.length >= 4 ? '9.5px' : '11px') : (badgeTxt.length > 6 ? '16px' : '22px');
        mono.style.color = (settings && settings.primaryColor) || 'var(--brand)';
        mono.style.display = 'inline-block';
      }
    }
  }

  function syncOrgNavLinks(slug) {
    const target = slug || IBJP.getOrgSlug();
    if ($('loginLinkPub')) $('loginLinkPub').href = IBJP.withOrg('../', target);
    if ($('loginLinkCartaz')) $('loginLinkCartaz').href = IBJP.withOrg('../cartaz/', target);
    if ($('menuAppPub')) $('menuAppPub').href = IBJP.withOrg('../', target);
    if ($('menuTelao')) $('menuTelao').href = IBJP.withOrg('../telao/', target);
    if ($('menuCartaz')) $('menuCartaz').href = IBJP.withOrg('../cartaz/', target);
  }

  // ── TEMA DO PAINEL (3 TEMAS: CLARO / INSTITUCIONAL / ESCURO) ──
  function setTheme(tema) {
    document.documentElement.setAttribute('data-tema', tema);
    localStorage.setItem('ibjp-admin-tema', tema);
    document.querySelectorAll('[data-set-tema]').forEach(b => {
      b.classList.toggle('on', b.dataset.setTema === tema);
    });
  }

  function applyAppData(data) {
    st.data = data;
    st.lookup = IBJP.buildLookup(data);
    st.analysis = IBJP.analyzeConflicts(data.events, data.spaces, data.layers, data.settings);
    st.dupGroups = IBJP.findDuplicateGroups(data.events);

    const s = data.settings || {};
    const activeSlug = data.orgSlug || IBJP.getOrgSlug();
    IBJP.applyBranding(s);
    IBJP.applyDynamicPWA(s, activeSlug, { subpath: 'admin/', namePrefix: 'Admin ' });
    syncOrgNavLinks(activeSlug);

    document.title = `Painel Admin — ${s.shortName || activeSlug.toUpperCase()}`;
    $('sbShort').textContent = s.shortName || activeSlug.toUpperCase();
    setBrandVisual('sbLogo', 'sbMono', s);
    $('pageSub').textContent = `${s.churchName || activeSlug} · ${s.cityState || ''} · Atualizado ${data.updatedAt ? new Date(data.updatedAt).toLocaleString('pt-BR') : ''}`;

    const u = data.user || {};
    $('uName').textContent = u.name || u.login || 'Usuário';
    $('uRole').textContent = u.roleName || (u.role === 'admin' ? 'Administrador Geral' : 'Líder de Departamento');
    $('uAvatar').textContent = (u.name || 'US').split(/\s+/).map(p => p[0]).slice(0, 2).join('').toUpperCase();

    // Menu lateral limpo e dinâmico: exibe apenas o que o perfil realmente usa!
    const showImport = can('importAI');
    const showMsgs = can('manageMessages');
    const showBoletim = can('manageMessages') || can('approveEvents') || can('manageSettings');
    const showTelao = can('manageMessages') || can('approveEvents');
    const showOrgs = isSuperAdmin();
    const showAudit = can('viewAudit');
    const showCfg = can('manageSettings') || can('manageUsers');
    const showCreate = can('createEvents') || can('approveEvents');

    if ($('menuBoletim')) $('menuBoletim').style.display = showBoletim ? 'flex' : 'none';
    if ($('menuImportar')) $('menuImportar').style.display = showImport ? 'flex' : 'none';
    if ($('menuMensagens')) $('menuMensagens').style.display = showMsgs ? 'flex' : 'none';
    if ($('menuTelao')) $('menuTelao').style.display = showTelao ? 'flex' : 'none';
    if ($('menuOrgs')) $('menuOrgs').style.display = showOrgs ? 'flex' : 'none';
    if ($('sbOrgSwitchBox') && $('sbOrgSelect')) {
      const orgList = (data.orgs && data.orgs.length ? data.orgs : (data.hubOrgs || [])).filter(o => o.active !== false);
      if (showOrgs && orgList.length > 1) {
        const iconOf = t => t === 'associacao' ? '🏛️' : (t === 'ordem' ? '🤝' : (t === 'convencao' ? '📜' : '⛪'));
        $('sbOrgSelect').innerHTML = orgList.map(o =>
          `<option value="${IBJP.escH(o.slug)}" ${o.slug === activeSlug ? 'selected' : ''}>${iconOf(o.type)} ${IBJP.escH(o.shortName || o.slug)}${o.slug === (data.defaultOrg || 'abrejund') ? ' (Hub)' : ''}</option>`
        ).join('');
        $('sbOrgSelect').onchange = e => switchToOrg(e.target.value);
        $('sbOrgSwitchBox').style.display = 'block';
      } else {
        $('sbOrgSwitchBox').style.display = 'none';
      }
    }
    if ($('menuAuditoria')) $('menuAuditoria').style.display = showAudit ? 'flex' : 'none';
    if ($('menuConfig')) $('menuConfig').style.display = showCfg ? 'flex' : 'none';
    if ($('secAdminLbl')) $('secAdminLbl').style.display = (showOrgs || showAudit || showCfg) ? 'block' : 'none';
    if ($('btnNewEvent')) $('btnNewEvent').style.display = showCreate ? 'inline-flex' : 'none';

    const pageBlocked = (st.page === 'config' && !showCfg)
      || (st.page === 'orgs' && !showOrgs)
      || (st.page === 'auditoria' && !showAudit)
      || (st.page === 'importar' && !showImport)
      || (st.page === 'boletim' && !showBoletim)
      || (st.page === 'mensagens' && !showMsgs);
    if (pageBlocked) {
      st.page = 'dashboard';
      document.querySelectorAll('.m-item[data-page]').forEach(el => el.classList.toggle('ativo', el.dataset.page === 'dashboard'));
      $('pageTitle').textContent = PAGE_TITLES.dashboard;
    }

    // Badges no menu
    const pendN = st.analysis.pending.length;
    const confN = st.analysis.conflicts.length;
    const cp = $('cntPendMenu');
    cp.textContent = pendN;
    cp.style.display = pendN ? 'inline-block' : 'none';
    const cc = $('cntConfMenu');
    cc.textContent = confN;
    cc.style.display = confN ? 'inline-block' : 'none';

    renderPage();

    // Se entrou com senha temporária gerada pelo Admin, obriga a definir senha pessoal antes de operar
    if (data.mustChangePassword || (data.user && data.user.mustChangePassword)) {
      openChangePasswordModal(true);
    }
  }

  // ── NAVEGAÇÃO ENTRE PÁGINAS ──
  const PAGE_TITLES = {
    dashboard: 'Painel Inicial',
    calendario: 'Calendário & Agenda Ministerial',
    boletim: 'Boletim Mensal da Igreja',
    importar: 'Importação Inteligente com IA',
    mensagens: 'Mensagens, E-mail & Envios Automáticos',
    orgs: 'Organizações do Hub (Super-Admin)',
    auditoria: 'Log de Auditoria & Segurança',
    config: 'Configurações White-Label',
    ajuda: 'Ajuda & Manual de Uso'
  };

  function goPage(page) {
    if (page === 'orgs' && !isSuperAdmin()) return IBJP.toast('Acesso exclusivo ao Super-Admin do Hub.', 'warn');
    if (page === 'config' && !canManageSettings() && !canManageUsers()) return IBJP.toast('Seu perfil não tem acesso às Configurações.', 'warn');
    if (page === 'auditoria' && !can('viewAudit')) return IBJP.toast('Seu perfil não tem acesso ao Log de Auditoria.', 'warn');
    if (page === 'importar' && !can('importAI')) return IBJP.toast('Seu perfil não tem acesso à Importação com IA.', 'warn');
    if (page === 'boletim' && !can('manageMessages') && !can('approveEvents') && !can('manageSettings')) return IBJP.toast('Seu perfil não tem acesso ao Boletim Mensal.', 'warn');
    if (page === 'mensagens' && !can('manageMessages')) return IBJP.toast('Seu perfil não tem acesso a Avisos & Envios.', 'warn');
    if (page === 'config' && !canManageSettings() && canManageUsers()) st.cfgTab = 'usuarios';
    st.page = page;
    document.querySelectorAll('.m-item[data-page]').forEach(el => el.classList.toggle('ativo', el.dataset.page === page));
    $('pageTitle').textContent = PAGE_TITLES[page] || 'Painel';
    renderPage();
  }

  function renderPage() {
    if (!st.data) return;
    const root = $('pageRoot');
    if (st.page === 'dashboard') root.innerHTML = renderDashboard();
    else if (st.page === 'calendario') root.innerHTML = renderCalendario();
    else if (st.page === 'boletim' && window.IBJPBoletimAdmin) {
      const bolCtx = { data: st.data, applyAppData, renderPage, openModal, closeModal, extractDocxTextFromFile };
      root.innerHTML = IBJPBoletimAdmin.renderPage(bolCtx);
      IBJPBoletimAdmin.bindEvents(bolCtx);
    }
    else if (st.page === 'importar') root.innerHTML = renderImportar();
    else if (st.page === 'mensagens') { root.innerHTML = renderMensagens(); bindMensagensEvents(); }
    else if (st.page === 'orgs') { root.innerHTML = renderOrgs(); bindOrgsEvents(); }
    else if (st.page === 'auditoria') { root.innerHTML = renderAuditoria(); bindAuditoriaEvents(); }
    else if (st.page === 'config') { root.innerHTML = renderConfig(); bindConfigEvents(); }
    else if (st.page === 'ajuda') { root.innerHTML = renderAjuda(); bindAjudaEvents(); }
    bindPageEvents();
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 1. PAINEL INICIAL (DASHBOARD)
  // ═══════════════════════════════════════════════════════════════════════════
  function renderDashboard() {
    const evs = (st.data.events || []).filter(e => e.status !== 'Cancelado');
    const today = IBJP.todayISO();
    const end30 = IBJP.addDays(today, 30);
    const prox30 = evs.filter(e => e.startDate >= today && e.startDate <= end30).sort((a, b) => a.startDate.localeCompare(b.startDate));
    const pends = st.analysis.pending;
    const confs = st.analysis.conflicts;
    const atts = st.analysis.attentions;
    const lk = st.lookup;

    const layersSummary = (st.data.layers || []).map(l => {
      const n = evs.filter(e => e.layer === l.id).length;
      return `<div class="list-row" style="cursor:pointer" data-dash-layer="${IBJP.escH(l.id)}">
        <span style="width:12px;height:12px;border-radius:50%;background:${l.color};flex:none"></span>
        <div class="info"><b>${IBJP.escH(l.name)}</b><small>${IBJP.escH(l.description || '')}</small></div>
        <span class="badge brand">${n} evento(s)</span>
      </div>`;
    }).join('');

    const pendRows = pends.length ? pends.map(e => `
      <div class="list-row">
        <div class="info">
          <b>${IBJP.escH(e.title)}</b>
          <small>${IBJP.fmtDateRange(e)} · ${IBJP.fmtTimeRange(e)} · ${IBJP.escH(lk.ministry(e.ministryId).name)} · ${IBJP.escH(lk.eventLocation(e))}</small>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${isAdmin() ? `<button class="btn ok sm" data-approve="${IBJP.escH(e.id)}"><i class="bi bi-check2"></i> Aprovar</button>` : ''}
          <button class="btn sm" data-edit-ev="${IBJP.escH(e.id)}"><i class="bi bi-pencil"></i> Editar</button>
        </div>
      </div>
    `).join('') : '<div style="padding:18px;text-align:center;color:var(--mut);font-size:12.5px"><i class="bi bi-check-circle" style="color:var(--ok);font-size:20px;display:block;margin-bottom:4px"></i>Nenhum pré-agendamento aguardando aprovação.</div>';

    const alertsHtml = (confs.length || atts.length) ? [
      ...confs.map(c => `<div class="list-row" style="border-left:4px solid #DC2626">
        <div class="info"><b style="color:var(--bad)"><i class="bi bi-exclamation-octagon"></i> Conflito de Espaço</b><small>${IBJP.escH(c.message)}</small></div>
        <button class="btn sm" data-edit-ev="${IBJP.escH(c.b.id)}">Resolver</button>
      </div>`),
      ...atts.slice(0, 8).map(a => `<div class="list-row" style="border-left:4px solid #F59E0B">
        <div class="info"><b style="color:var(--warn)"><i class="bi bi-exclamation-triangle"></i> Atenção de Agenda</b><small>${IBJP.escH(a.message)}</small></div>
        <button class="btn sm" data-edit-ev="${IBJP.escH(a.event.id)}">Ver</button>
      </div>`)
    ].join('') : '<div style="padding:18px;text-align:center;color:var(--mut);font-size:12.5px"><i class="bi bi-shield-check" style="color:var(--ok);font-size:20px;display:block;margin-bottom:4px"></i>Nenhum conflito ou alerta encontrado!</div>';

    const dupCount = (st.dupGroups || []).reduce((acc, g) => acc + g.duplicates.length, 0);
    const dupBanner = (isAdmin() && dupCount > 0) ? `
      <div class="live-check bad" style="margin-bottom:14px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
        <div>
          <strong><i class="bi bi-layers-half"></i> ${dupCount} evento(s) duplicado(s) detectado(s) no calendário (${st.dupGroups.length} grupo(s))!</strong><br>
          <span style="font-size:11.5px;opacity:.9">Provavelmente causados por uma reimportação de arquivo. Você pode revisar e limpar tudo em 1 clique sem perder os eventos confirmados.</span>
        </div>
        <button class="btn danger sm" id="btnDashCleanDups"><i class="bi bi-stars"></i> Revisar &amp; Limpar Duplicidades</button>
      </div>
    ` : '';

    return `
      ${dupBanner}
      <div class="kpis">
        <div class="kpi" data-kpi="todos"><div class="ic"><i class="bi bi-calendar2-check"></i></div><div><div class="v">${evs.length}</div><div class="l">Eventos Ativos</div></div></div>
        <div class="kpi warn" data-kpi="pendentes"><div class="ic"><i class="bi bi-hourglass-split"></i></div><div><div class="v">${pends.length}</div><div class="l">Pré-agendados</div></div></div>
        <div class="kpi bad" data-kpi="conflitos"><div class="ic"><i class="bi bi-exclamation-octagon"></i></div><div><div class="v">${confs.length}</div><div class="l">Conflitos de Espaço</div></div></div>
        <div class="kpi info" data-kpi="atencao"><div class="ic"><i class="bi bi-bell"></i></div><div><div class="v">${atts.length}</div><div class="l">Alertas de Atenção</div></div></div>
        <div class="kpi ok" data-kpi="prox30"><div class="ic"><i class="bi bi-calendar-event"></i></div><div><div class="v">${prox30.length}</div><div class="l">Próximos 30 Dias</div></div></div>
      </div>

      <div class="grid-2">
        <div class="panel">
          <div class="panel-head">
            <h2><i class="bi bi-hourglass-split" style="color:#D97706"></i> Pré-agendamentos Aguardando Aprovação (${pends.length})</h2>
            ${(can('createEvents') || can('approveEvents')) ? '<button class="btn sm" id="btnDashNew"><i class="bi bi-plus"></i> Pré-agendar</button>' : ''}
          </div>
          ${pendRows}
        </div>
        <div class="panel">
          <div class="panel-head">
            <h2><i class="bi bi-exclamation-triangle" style="color:#DC2626"></i> Conflitos &amp; Atenções de Agenda</h2>
            <span class="badge bad">${confs.length} vermelho(s)</span>
          </div>
          ${alertsHtml}
        </div>
      </div>

      <div class="grid-2">
        <div class="panel">
          <div class="panel-head">
            <h2><i class="bi bi-calendar-week"></i> Próximos Eventos (30 dias)</h2>
            <button class="btn sm" data-go="calendario">Abrir Calendário →</button>
          </div>
          ${prox30.length ? prox30.slice(0, 8).map(e => `
            <div class="list-row" style="cursor:pointer" data-edit-ev="${IBJP.escH(e.id)}">
              <span style="width:10px;height:36px;border-radius:5px;background:${lk.eventColor(e)};flex:none"></span>
              <div class="info">
                <b>${IBJP.escH(e.title)} ${e.visibility === 'interno' ? '<span class="badge mut">Interno</span>' : ''}</b>
                <small>${IBJP.fmtDateRange(e)} · ${IBJP.fmtTimeRange(e)} · ${IBJP.escH(lk.eventLocation(e))}</small>
              </div>
              <span class="badge ${e.status === 'Pre-agendado' ? 'pending' : 'ok'}">${e.status === 'Pre-agendado' ? 'Pré-agendado' : 'Confirmado'}</span>
            </div>
          `).join('') : '<div style="padding:18px;text-align:center;color:var(--mut)">Sem eventos nos próximos 30 dias.</div>'}
        </div>

        <div class="panel">
          <div class="panel-head">
            <h2><i class="bi bi-layers"></i> Agenda por Camada Cooperativa</h2>
            ${can('importAI') ? '<button class="btn sm" data-go="importar"><i class="bi bi-stars"></i> Importar IA</button>' : ''}
          </div>
          ${layersSummary}
        </div>
      </div>
    `;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 2. CALENDÁRIO & EXPORTAÇÕES (4 VISÕES)
  // ═══════════════════════════════════════════════════════════════════════════
  function getFilteredEvents() {
    const q = IBJP.semAc(st.query);
    const lk = st.lookup;
    return (st.data.events || []).filter(ev => {
      if (st.layer !== 'TODOS' && ev.layer !== st.layer) return false;
      if (st.ministryId && ev.ministryId !== st.ministryId) return false;
      if (st.spaceId && ev.spaceId !== st.spaceId) return false;
      if (st.statusFilter === 'CONFLITO') {
        const lv = st.analysis.byId[ev.id] && st.analysis.byId[ev.id].level;
        if (lv !== 'conflict') return false;
      } else if (st.statusFilter === 'ATENCAO') {
        const lv = st.analysis.byId[ev.id] && st.analysis.byId[ev.id].level;
        if (lv !== 'attention') return false;
      } else if (st.statusFilter !== 'TODOS' && ev.status !== st.statusFilter) return false;

      if (q) {
        const hay = IBJP.semAc([ev.title, ev.description, ev.locationText, lk.ministry(ev.ministryId).name, lk.space(ev.spaceId).name, lk.layer(ev.layer).name].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    }).sort((a, b) => (a.startDate + (a.startTime || '')).localeCompare(b.startDate + (b.startTime || '')));
  }

  function getExportEvents() {
    const base = getFilteredEvents();
    if (st.calView === 'mes' || st.calView === 'planilha') {
      const ym = `${st.year}-${IBJP.pad(st.month + 1)}`;
      const mStart = `${ym}-01`;
      const mEnd = `${ym}-31`;
      return base.filter(e => e.startDate <= mEnd && (e.endDate || e.startDate) >= mStart);
    }
    if (st.calView === 'ano') {
      const yStart = `${st.year}-01-01`;
      const yEnd = `${st.year}-12-31`;
      return base.filter(e => e.startDate <= yEnd && (e.endDate || e.startDate) >= yStart);
    }
    if (st.calView === 'hoje') {
      const today = IBJP.todayISO();
      const end30 = IBJP.addDays(today, 30);
      return base.filter(e => (e.endDate || e.startDate) >= today && e.startDate <= end30);
    }
    return base;
  }

  function currentFilterLabel() {
    const parts = [];
    if (st.calView === 'mes' || st.calView === 'planilha') {
      parts.push(`Período: ${IBJP.MESES[st.month]} de ${st.year}`);
    } else if (st.calView === 'ano') {
      parts.push(`Período: Ano ${st.year}`);
    } else if (st.calView === 'hoje') {
      parts.push('Período: Próximos 30 dias');
    } else {
      parts.push('Período: Lista Completa');
    }
    if (st.layer !== 'TODOS') parts.push('Camada: ' + st.lookup.layer(st.layer).short);
    if (st.ministryId) parts.push('Ministério: ' + st.lookup.ministry(st.ministryId).name);
    if (st.spaceId) parts.push('Espaço: ' + st.lookup.space(st.spaceId).name);
    if (st.statusFilter !== 'TODOS') parts.push('Status: ' + st.statusFilter);
    if (st.query) parts.push('Busca: "' + st.query + '"');
    return parts.join(' · ');
  }

  function currentExportScopeShort() {
    if (st.calView === 'mes' || st.calView === 'planilha') return `${IBJP.MESES_CURTO[st.month]}/${st.year}`;
    if (st.calView === 'ano') return String(st.year);
    if (st.calView === 'hoje') return '30 dias';
    return 'Lista';
  }

  function renderCalendario() {
    const list = getFilteredEvents();
    const lk = st.lookup;
    const layers = [{ id: 'TODOS', short: 'Todos', color: 'var(--brand)' }].concat(st.data.layers || []);
    const s = st.data.settings || {};

    let body = '';
    if (st.calView === 'hoje') {
      const today = IBJP.todayISO();
      const end30 = IBJP.addDays(today, 30);
      const upcoming = list.filter(e => (e.endDate || e.startDate) >= today && e.startDate <= end30);
      body = `<div class="panel">
        <div class="panel-head"><h2>Próximos 30 dias (${upcoming.length})</h2><span class="badge brand">A partir de ${IBJP.fmtDateBR(today)}</span></div>
        ${upcoming.length ? upcoming.map(e => renderAdminEventRow(e)).join('') : '<div style="padding:26px;text-align:center;color:var(--mut)">Nenhum evento nos próximos 30 dias para o filtro ativo.</div>'}
      </div>`;
    } else if (st.calView === 'mes') {
      const y = st.year, m = st.month;
      const first = new Date(y, m, 1);
      const startDow = first.getDay();
      const daysInMonth = new Date(y, m + 1, 0).getDate();
      const prevDays = new Date(y, m, 0).getDate();
      const today = IBJP.todayISO();
      const theme = s.monthlyThemes && s.monthlyThemes[String(m + 1)];

      const byDay = new Map();
      list.forEach(ev => {
        IBJP.expandEventDays(ev).forEach(d => {
          if (!byDay.has(d)) byDay.set(d, []);
          byDay.get(d).push(ev);
        });
      });

      const cells = [];
      const total = Math.ceil((startDow + daysInMonth) / 7) * 7;
      for (let i = 0; i < total; i++) {
        let dt, out = false;
        if (i < startDow) { dt = new Date(y, m - 1, prevDays - startDow + 1 + i); out = true; }
        else if (i >= startDow + daysInMonth) { dt = new Date(y, m + 1, i - (startDow + daysInMonth) + 1); out = true; }
        else dt = new Date(y, m, i - startDow + 1);
        const iso = IBJP.toISO(dt);
        const evs = byDay.get(iso) || [];
        const pills = evs.slice(0, 4).map(ev => {
          const col = lk.eventColor(ev);
          const lv = (st.analysis.byId[ev.id] && st.analysis.byId[ev.id].level) || 'ok';
          const cls = ['ev-pill', ev.status === 'Pre-agendado' ? 'ev-pending' : '', ev.status === 'Cancelado' ? 'ev-cancelled' : '', lv === 'conflict' ? 'ev-conflict' : (lv === 'attention' ? 'ev-attention' : '')].filter(Boolean).join(' ');
          const canDrag = canEditEvent(ev);
          return `<div class="${cls}" style="--ev-c:${col}" data-edit-ev="${IBJP.escH(ev.id)}" data-ev-day="${iso}" ${canDrag ? 'draggable="true"' : ''} title="${IBJP.escH(ev.title)}${canDrag ? ' (arraste para mudar de dia)' : ''}">${ev.startTime ? `<span>${ev.startTime}</span>` : ''}${IBJP.escH(ev.title)}</div>`;
        }).join('');
        cells.push(`<div class="cal-cell ${out ? 'out' : ''} ${iso === today ? 'hj' : ''}" data-add-day="${iso}">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <span class="cal-num">${dt.getDate()}</span>
            <span style="font-size:10px;color:var(--mut)" title="Clique no dia para criar evento">+</span>
          </div>
          ${pills}
          ${evs.length > 4 ? `<div style="font-size:10px;font-weight:700;color:var(--brand)">+${evs.length - 4} mais</div>` : ''}
        </div>`);
      }

      body = `
        ${theme ? `<div class="panel" style="padding:10px 14px;margin-bottom:10px;border-left:4px solid var(--brand)"><strong>${IBJP.MESES[m]} ${y}</strong> · ${IBJP.escH(theme)}</div>` : ''}
        <div class="cal-grid-wrap">
          <div class="cal-dow">${IBJP.DIAS_CURTO.map(d => `<div>${d}</div>`).join('')}</div>
          <div class="cal-cells">${cells.join('')}</div>
        </div>
      `;
    } else if (st.calView === 'planilha') {
      const y = st.year, m = st.month;
      const theme = s.monthlyThemes && s.monthlyThemes[String(m + 1)];
      body = `
        ${theme ? `<div class="panel" style="padding:10px 14px;margin-bottom:10px;border-left:4px solid var(--brand)"><strong>${IBJP.MESES[m]} ${y}</strong> · ${IBJP.escH(theme)}</div>` : ''}
        ${IBJPPlanilha.renderPlanilhaMes({
          year: y, month: m, events: list,
          data: st.data, lookup: st.lookup, analysis: st.analysis,
          mode: st.planMode, onlyWithEvents: st.planOnlyActive, isAdmin: true
        })}
      `;
    } else if (st.calView === 'lista') {
      const groups = new Map();
      list.forEach(ev => {
        let key, label;
        if (st.listGroup === 'mes') {
          key = ev.startDate.slice(0, 7);
          const [y, m] = key.split('-').map(Number);
          label = `${IBJP.MESES[m - 1]} de ${y}`;
        } else if (st.listGroup === 'ministerio') { const m = lk.ministry(ev.ministryId); key = m.id; label = m.name; }
        else if (st.listGroup === 'espaco') { const sp = lk.space(ev.spaceId); key = sp.id; label = sp.name; }
        else { const l = lk.layer(ev.layer); key = l.id; label = l.name; }
        if (!groups.has(key)) groups.set(key, { label, items: [] });
        groups.get(key).items.push(ev);
      });
      body = `
        <div style="display:flex;gap:6px;align-items:center;margin-bottom:10px;flex-wrap:wrap">
          <span style="font-size:12px;color:var(--mut);font-weight:600">Agrupar:</span>
          <div class="tabs-bar">
            ${[['mes', 'Mês'], ['ministerio', 'Ministério'], ['espaco', 'Espaço'], ['origem', 'Instituição']].map(([k, l]) => `<button class="${st.listGroup === k ? 'on' : ''}" data-cal-grp="${k}">${l}</button>`).join('')}
          </div>
          <span class="badge brand" style="margin-left:auto">${list.length} evento(s)</span>
        </div>
        ${[...groups.values()].map(g => `<div class="panel" style="margin-bottom:12px">
          <div class="panel-head"><h2>${IBJP.escH(g.label)} (${g.items.length})</h2></div>
          ${g.items.map(e => renderAdminEventRow(e)).join('')}
        </div>`).join('') || '<div class="panel" style="text-align:center;color:var(--mut);padding:30px">Nenhum evento encontrado.</div>'}
      `;
    } else if (st.calView === 'ano') {
      const y = st.year;
      const inY = list.filter(e => e.startDate.startsWith(y + '-'));
      const cnt = new Array(12).fill(0);
      inY.forEach(e => cnt[Number(e.startDate.slice(5, 7)) - 1]++);
      const max = Math.max(1, ...cnt);

      const rows = (st.data.ministries || []).map(min => {
        const mc = new Array(12).fill(0);
        inY.filter(e => e.ministryId === min.id).forEach(e => mc[Number(e.startDate.slice(5, 7)) - 1]++);
        const tot = mc.reduce((a, b) => a + b, 0);
        if (!tot) return '';
        return `<tr>
          <td style="font-weight:600;white-space:nowrap"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${min.color};margin-right:6px"></span>${IBJP.escH(min.name)}</td>
          ${mc.map((c, i) => `<td style="text-align:center;cursor:pointer;border-radius:6px;font-weight:700;background:${c ? `color-mix(in srgb,${min.color} ${Math.min(82, 16 + c * 18)}%,var(--card))` : 'transparent'};color:${c >= 3 ? '#fff' : 'inherit'}" data-jump-m="${i}" data-jump-min="${IBJP.escH(min.id)}">${c || '·'}</td>`).join('')}
          <td style="text-align:center;font-weight:800;color:var(--brand)">${tot}</td>
        </tr>`;
      }).filter(Boolean).join('');

      body = `
        <div class="panel" style="margin-bottom:12px">
          <div class="panel-head"><h2>Volume Mensal em ${y} (${inY.length} eventos)</h2></div>
          <div class="barras-12">
            ${cnt.map((c, i) => `<div class="bcol" data-jump-m="${i}"><span class="val">${c}</span><div class="bar" style="height:${Math.max(4, Math.round((c / max) * 115))}px"></div><span class="mes">${IBJP.MESES_CURTO[i]}</span></div>`).join('')}
          </div>
        </div>
        <div class="panel">
          <div class="panel-head"><h2>Matriz Ministério × Mês (${y})</h2></div>
          <div class="tbl-wrap"><table class="tbl"><thead><tr><th>Ministério</th>${IBJP.MESES_CURTO.map(m => `<th style="text-align:center">${m}</th>`).join('')}<th style="text-align:center">Total</th></tr></thead><tbody>${rows}</tbody></table></div>
        </div>
      `;
    }

    return `
      <div class="filter-bar">
        <div class="f-row">
          <div class="tabs-bar">
            ${[['hoje', 'Hoje / 30d', 'sun'], ['mes', 'Mês', 'calendar3'], ['planilha', 'Planilha 1–31', 'grid-3x2-gap'], ['lista', 'Lista', 'card-list'], ['ano', 'Ano', 'bar-chart-line']].map(([k, l, ic]) =>
              `<button class="${st.calView === k ? 'on' : ''}" data-cal-view="${k}"><i class="bi bi-${ic}"></i> ${l}</button>`
            ).join('')}
          </div>

          ${st.calView === 'mes' || st.calView === 'planilha' || st.calView === 'ano' ? `
            <div style="display:inline-flex;align-items:center;gap:4px">
              <button class="btn sm" id="btnCalPrev"><i class="bi bi-chevron-left"></i></button>
              <strong style="min-width:130px;text-align:center;font-size:13px">${st.calView === 'ano' ? st.year : `${IBJP.MESES[st.month]} ${st.year}`}</strong>
              <button class="btn sm" id="btnCalNext"><i class="bi bi-chevron-right"></i></button>
            </div>
          ` : ''}

          <input id="inpCalBusca" type="search" value="${IBJP.escH(st.query)}" placeholder="Buscar sem acento...">
          <select id="selCalMin"><option value="">Todos os ministérios</option>${(st.data.ministries || []).map(m => `<option value="${IBJP.escH(m.id)}" ${st.ministryId === m.id ? 'selected' : ''}>${IBJP.escH(m.name)}</option>`).join('')}</select>
          <select id="selCalSp"><option value="">Todos os espaços</option>${(st.data.spaces || []).map(sp => `<option value="${IBJP.escH(sp.id)}" ${st.spaceId === sp.id ? 'selected' : ''}>${IBJP.escH(sp.name)}</option>`).join('')}</select>
          <select id="selCalSt">
            <option value="TODOS" ${st.statusFilter === 'TODOS' ? 'selected' : ''}>Todos os status</option>
            <option value="Confirmado" ${st.statusFilter === 'Confirmado' ? 'selected' : ''}>Confirmado</option>
            <option value="Pre-agendado" ${st.statusFilter === 'Pre-agendado' ? 'selected' : ''}>Pré-agendado</option>
            <option value="CONFLITO" ${st.statusFilter === 'CONFLITO' ? 'selected' : ''}>Somente Conflitos (Vermelho)</option>
            <option value="ATENCAO" ${st.statusFilter === 'ATENCAO' ? 'selected' : ''}>Somente Atenção (Amarelo)</option>
            <option value="Cancelado" ${st.statusFilter === 'Cancelado' ? 'selected' : ''}>Cancelados</option>
          </select>
        </div>

        <div class="f-row" style="justify-content:space-between">
          <div class="chips">
            ${layers.map(l => `<button class="chip ${st.layer === l.id ? 'on' : ''}" data-cal-layer="${IBJP.escH(l.id)}"><span class="pt" style="background:${l.color}"></span>${IBJP.escH(l.short || l.name)}</button>`).join('')}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            ${isAdmin() ? (() => {
              const dc = (st.dupGroups || []).reduce((a, g) => a + g.duplicates.length, 0);
              return `<button class="btn ${dc ? 'danger' : ''} sm" id="btnCalDups" title="Detectar e remover eventos duplicados ou pré-agendamentos em lote"><i class="bi bi-intersect"></i> ${dc ? `Duplicidades (${dc})` : 'Duplicidades / Lotes'}</button>`;
            })() : ''}
            <button class="btn xls sm" id="btnExpXls" title="Exporta para Excel respeitando o período e filtros ativos"><i class="bi bi-file-earmark-excel"></i> Excel (${currentExportScopeShort()})</button>
            <button class="btn pdf sm" id="btnExpPdfA4" title="Imprimir / Salvar PDF A4 Paisagem respeitando o período e filtros ativos"><i class="bi bi-printer"></i> Imprimir A4 (${currentExportScopeShort()})</button>
            <button class="btn sm" id="btnExpPdfBol" title="PDF estilo Boletim em 2 colunas (compacto para grupo do boletim e pastores)"><i class="bi bi-columns-gap"></i> PDF Boletim (${currentExportScopeShort()})</button>
            <button class="btn sm" id="btnExpPdfMob" title="Imprimir / Salvar PDF em Cartões para Celular / WhatsApp respeitando os filtros ativos"><i class="bi bi-phone"></i> PDF Celular (${currentExportScopeShort()})</button>
          </div>
        </div>
      </div>
      ${body}
    `;
  }

  function renderAdminEventRow(ev) {
    const lk = st.lookup;
    const min = lk.ministry(ev.ministryId);
    const lay = lk.layer(ev.layer);
    const info = (st.analysis.byId[ev.id]) || { level: 'ok', conflicts: [], attentions: [] };
    return `<div class="list-row" style="border-left:4px solid ${info.level === 'conflict' ? '#DC2626' : (info.level === 'attention' ? '#F59E0B' : lk.eventColor(ev))}">
      <div class="info">
        <b>${IBJP.escH(ev.title)}
          <span class="badge" style="background:${lay.color};color:#fff;margin-left:4px">${IBJP.escH(lay.short)}</span>
          ${ev.status === 'Pre-agendado' ? '<span class="badge pending">Pré-agendado</span>' : (ev.status === 'Cancelado' ? '<span class="badge mut">Cancelado</span>' : '')}
          ${ev.visibility === 'interno' ? '<span class="badge mut"><i class="bi bi-lock"></i> Interno</span>' : ''}
          ${info.level === 'conflict' ? '<span class="badge bad">Conflito</span>' : (info.level === 'attention' ? '<span class="badge warn">Atenção</span>' : '')}
        </b>
        <small>${IBJP.fmtDateRange(ev)} · ${IBJP.fmtTimeRange(ev)} · ${IBJP.escH(min.name)} · ${IBJP.escH(lk.eventLocation(ev))}</small>
      </div>
      <div style="display:flex;gap:5px;flex-wrap:wrap">
        ${isAdmin() && ev.status === 'Pre-agendado' ? `<button class="btn ok sm" data-approve="${IBJP.escH(ev.id)}"><i class="bi bi-check2"></i> Aprovar</button>` : ''}
        <button class="btn sm" data-ics-ev="${IBJP.escH(ev.id)}" title="Baixar .ics"><i class="bi bi-calendar-plus"></i></button>
        <button class="btn sm" data-zap-ev="${IBJP.escH(ev.id)}" title="Compartilhar no WhatsApp"><i class="bi bi-whatsapp"></i></button>
        <button class="btn sm" data-edit-ev="${IBJP.escH(ev.id)}"><i class="bi bi-pencil"></i> Editar</button>
      </div>
    </div>`;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 3. MODAL DE CADASTRO / EDIÇÃO COM CONFLITO EM TEMPO REAL + RECORRÊNCIA
  // ═══════════════════════════════════════════════════════════════════════════
  function openModal(title, sub, html, large, locked) {
    st.modalLocked = Boolean(locked);
    $('modalTitle').textContent = title;
    $('modalSub').textContent = sub || '';
    $('modalBody').innerHTML = html;
    $('modalBox').classList.toggle('lg', Boolean(large));
    $('btnCloseModal').style.display = st.modalLocked ? 'none' : 'grid';
    $('modalVeu').classList.add('on');
  }
  function closeModal(force) {
    if (st.modalLocked && !force) return;
    st.modalLocked = false;
    $('btnCloseModal').style.display = 'grid';
    $('modalVeu').classList.remove('on');
  }

  // ── MODAL DE CONTA, E-MAIL DE RECUPERAÇÃO E TROCA DE SENHA ──
  function openChangePasswordModal(forced) {
    const curEmail = (st.data && st.data.user && st.data.user.email) || '';
    const html = `
      <div class="live-check ${forced ? 'warn' : 'ok'}">
        <i class="bi bi-shield-lock"></i>
        ${forced
          ? '<strong>1º Acesso — Proteja sua conta:</strong> defina sua senha pessoal (criptografada na nuvem; ninguém consegue vê-la) e informe seu e-mail para poder recuperar o acesso sozinho em <em>"Esqueci minha senha"</em>.'
          : 'Cadastre ou atualize seu <strong>e-mail de recuperação</strong> abaixo. Se quiser alterar também a sua senha, basta preencher os campos de senha (opcional).'}
      </div>
      <form id="pwdForm">
        <div class="f-group">
          <label><i class="bi bi-envelope-at"></i> Seu E-mail (para recuperação de senha)</label>
          <input id="pwEmail" type="email" autocomplete="email" value="${IBJP.escH(curEmail)}" placeholder="seu-email@gmail.com">
          <div style="font-size:11px;color:var(--mut);margin-top:4px">
            ${forced
              ? 'Opcional, mas recomendado — permite receber código de 6 dígitos caso esqueça a senha no futuro.'
              : 'Para salvar apenas o e-mail, deixe os campos de senha abaixo em branco.'}
          </div>
        </div>
        ${forced ? '' : `
          <div style="margin:14px 0 10px;padding-top:12px;border-top:1px solid var(--linha);font-size:12px;font-weight:700;color:var(--txt2)">
            <i class="bi bi-key"></i> Alterar Senha Pessoal <span style="font-weight:500;color:var(--mut)">(opcional)</span>
          </div>
          <div class="f-group">
            <label>Senha Atual</label>
            <input id="pwCur" type="password" autocomplete="current-password" placeholder="Preencha só se for trocar a senha">
          </div>
        `}
        <div class="f-group">
          <label>Nova Senha Pessoal ${forced ? '* ' : ''}(mín. 6 caracteres)</label>
          <input id="pwNew1" type="password" autocomplete="new-password" minlength="6" ${forced ? 'required' : 'placeholder="Deixe em branco para manter a senha atual"'}>
        </div>
        <div class="f-group">
          <label>Confirmar Nova Senha ${forced ? '*' : ''}</label>
          <input id="pwNew2" type="password" autocomplete="new-password" minlength="6" ${forced ? 'required' : 'placeholder="Repita a nova senha"'}>
        </div>
        <div id="pwErr" class="login-err"></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px">
          ${forced ? '' : '<button type="button" class="btn" id="btnCancelPw">Cancelar</button>'}
          <button type="submit" class="btn pri"><i class="bi bi-shield-check"></i> ${forced ? 'Salvar Senha e Entrar' : 'Salvar Alterações'}</button>
        </div>
      </form>
    `;
    openModal(
      forced ? '1º Acesso — Defina sua Senha e E-mail' : 'Minha Conta & Senha',
      st.data && st.data.user ? `${st.data.user.name} (${st.data.user.login})` : '',
      html, false, forced
    );
    if ($('btnCancelPw')) $('btnCancelPw').onclick = () => closeModal(true);
    $('pwdForm').onsubmit = async e => {
      e.preventDefault();
      const errBox = $('pwErr');
      errBox.classList.remove('on');
      const email = ($('pwEmail') ? $('pwEmail').value : '').trim().toLowerCase();
      const p1 = $('pwNew1').value;
      const p2 = $('pwNew2').value;
      const curPwd = $('pwCur') ? $('pwCur').value : '';
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        errBox.textContent = 'Informe um endereço de e-mail válido (ex.: nome@gmail.com).';
        errBox.classList.add('on');
        return;
      }
      const wantsPasswordChange = forced || Boolean(p1 || p2);
      if (wantsPasswordChange) {
        if (!forced && !curPwd) { errBox.textContent = 'Informe sua senha atual para confirmar a troca de senha.'; errBox.classList.add('on'); return; }
        if (p1.length < 6) { errBox.textContent = 'A nova senha deve ter pelo menos 6 caracteres.'; errBox.classList.add('on'); return; }
        if (p1 !== p2) { errBox.textContent = 'As duas senhas digitadas não conferem.'; errBox.classList.add('on'); return; }
      }
      try {
        const res = await IBJP.apiPost('change_password', {
          currentPassword: wantsPasswordChange ? curPwd : '',
          newPassword: wantsPasswordChange ? p1 : '',
          email
        });
        closeModal(true);
        applyAppData(res);
        IBJP.toast(res.message || 'Dados da conta atualizados com segurança!');
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.add('on');
      }
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 5B. LOG DE AUDITORIA & SEGURANÇA (SOMENTE ADMIN)
  // ═══════════════════════════════════════════════════════════════════════════
  function renderAuditoria() {
    const all = (st.data.auditLogs || []);
    const q = IBJP.semAc(st.auditQuery);
    const list = all.filter(l => {
      if (st.auditCat !== 'TODOS' && l.category !== st.auditCat) return false;
      if (q) {
        const hay = IBJP.semAc([l.actor, l.role, l.category, l.action, l.target, l.detail].join(' '));
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const cats = [
      ['TODOS', 'Todos'],
      ['acesso', 'Acesso & Senhas'],
      ['eventos', 'Eventos'],
      ['config', 'Configurações'],
      ['envios', 'Envios']
    ];

    return `
      <div class="live-check ok" style="margin-bottom:12px">
        <i class="bi bi-shield-check"></i> <strong>Segurança &amp; Rastreabilidade:</strong> todas as senhas são armazenadas com <strong>hash criptográfico irreversível + salt único + pepper secreto</strong> (invisíveis na Planilha Google). Abaixo estão registrados acessos, falhas de login, trocas/resets de senha, alterações de eventos e configurações.
      </div>
      <div class="panel">
        <div class="panel-head">
          <h2><i class="bi bi-journal-text"></i> Log de Auditoria (${list.length} de ${all.length} registros)</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <div class="tabs-bar">
              ${cats.map(([k, lb]) => `<button class="${st.auditCat === k ? 'on' : ''}" data-aud-cat="${k}">${lb}</button>`).join('')}
            </div>
            <input id="inpAudBusca" type="search" value="${IBJP.escH(st.auditQuery)}" placeholder="Filtrar por usuário, ação ou evento..." style="padding:6px 10px;border:1.5px solid var(--borda);border-radius:9px;background:var(--input-bg);font-size:12px;min-width:210px">
            <button class="btn xls sm" id="btnExpAudCsv"><i class="bi bi-download"></i> Exportar CSV</button>
          </div>
        </div>
        <div class="tbl-wrap">
          <table class="tbl">
            <thead><tr><th>Data / Hora</th><th>Usuário</th><th>Perfil</th><th>Categoria</th><th>Ação</th><th>Alvo</th><th>Detalhes</th><th>Status</th></tr></thead>
            <tbody>
              ${list.map(l => `<tr>
                <td style="white-space:nowrap;font-size:11.5px">${l.at ? new Date(l.at).toLocaleString('pt-BR') : ''}</td>
                <td><b>${IBJP.escH(l.actor)}</b></td>
                <td><span class="badge mut">${IBJP.escH(l.role)}</span></td>
                <td><span class="badge ${l.category === 'acesso' ? 'brand' : (l.category === 'eventos' ? 'info' : 'mut')}">${IBJP.escH(l.category)}</span></td>
                <td><code>${IBJP.escH(l.action)}</code></td>
                <td>${IBJP.escH(l.target || '—')}</td>
                <td style="font-size:11.5px;color:var(--txt2)">${IBJP.escH(l.detail || '')}</td>
                <td><span class="badge ${l.status === 'ok' ? 'ok' : (l.status === 'warn' ? 'warn' : 'bad')}">${IBJP.escH(l.status)}</span></td>
              </tr>`).join('') || '<tr><td colspan="8" style="text-align:center;color:var(--mut);padding:24px">Nenhum registro encontrado.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function bindAuditoriaEvents() {
    document.querySelectorAll('[data-aud-cat]').forEach(b => b.onclick = () => { st.auditCat = b.dataset.audCat; renderPage(); });
    if ($('inpAudBusca')) $('inpAudBusca').oninput = e => { st.auditQuery = e.target.value; renderPage(); $('inpAudBusca').focus(); };
    if ($('btnExpAudCsv')) {
      $('btnExpAudCsv').onclick = () => {
        const rows = [['Data/Hora', 'Usuario', 'Perfil', 'Categoria', 'Acao', 'Alvo', 'Status', 'Detalhes']];
        (st.data.auditLogs || []).forEach(l => rows.push([l.at, l.actor, l.role, l.category, l.action, l.target, l.status, l.detail]));
        const csv = '\ufeff' + rows.map(r => r.map(c => '"' + String(c || '').replace(/"/g, '""') + '"').join(';')).join('\r\n');
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `Auditoria-IBJP-${IBJP.todayISO()}.csv`;
        document.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
      };
    }
  }

  function canEditEvent(ev) {
    if (!ev) return false;
    if (can('approveEvents')) return true;
    if (!can('createEvents')) return false;
    const ids = (st.data && st.data.user && st.data.user.ministryIds) || [];
    return (!ids.length || ids.includes(ev.ministryId)) && ev.status !== 'Confirmado';
  }

  // Move evento via Arrastar e Soltar (Mês ou Planilha 1–31) com botão Desfazer no Toast
  async function moveEventByDrop(evId, targetIso, targetRowId, originDayIso, rowMode) {
    const orig = (st.data.events || []).find(x => x.id === evId);
    if (!orig) return;
    if (!canEditEvent(orig)) {
      return IBJP.toast('Seu perfil não pode mover este evento.', 'warn');
    }
    const prevSnapshot = Object.assign({}, orig);
    const delta = IBJP.daysDiff(originDayIso || orig.startDate, targetIso);
    const updated = Object.assign({}, orig, {
      startDate: IBJP.addDays(orig.startDate, delta),
      endDate: IBJP.addDays(orig.endDate || orig.startDate, delta)
    });

    let extraNote = '';
    if (rowMode && targetRowId) {
      if (rowMode === 'espaco' && targetRowId !== orig.spaceId) {
        updated.spaceId = targetRowId;
        extraNote = ` · Espaço: ${st.lookup.space(targetRowId).name}`;
      } else if (rowMode === 'ministerio' && targetRowId !== orig.ministryId && can('approveEvents')) {
        updated.ministryId = targetRowId;
        extraNote = ` · Ministério: ${st.lookup.ministry(targetRowId).name}`;
      } else if (rowMode === 'origem' && targetRowId !== orig.layer && can('approveEvents')) {
        updated.layer = targetRowId;
        extraNote = ` · Origem: ${st.lookup.layer(targetRowId).short}`;
      }
    }

    if (updated.startDate === orig.startDate && updated.spaceId === orig.spaceId && updated.ministryId === orig.ministryId && updated.layer === orig.layer) {
      return;
    }

    try {
      const res = await IBJP.apiPost('save_events', { events: [updated] });
      applyAppData(res);
      const chk = (st.analysis && st.analysis.byId[evId]) || { level: 'ok' };
      const warnTxt = chk.level === 'conflict' ? ' ⚠️ Conflito de espaço!' : (chk.level === 'attention' ? ' 🔔 Atenção de agenda' : '');
      IBJP.toast(
        `"${orig.title}" movido para ${IBJP.fmtDateBR(updated.startDate)}${extraNote}${warnTxt}`,
        chk.level === 'conflict' ? 'warn' : 'ok',
        {
          actionLabel: 'Desfazer',
          onAction: async () => {
            try {
              const undoRes = await IBJP.apiPost('save_events', { events: [prevSnapshot] });
              applyAppData(undoRes);
              IBJP.toast(`"${orig.title}" voltou para ${IBJP.fmtDateBR(prevSnapshot.startDate)}!`);
            } catch (e) { IBJP.toast(e.message, 'bad'); }
          }
        }
      );
    } catch (err) {
      IBJP.toast(err.message, 'bad');
    }
  }

  function openEventModal(evOrDate, preset) {
    const isEdit = evOrDate && typeof evOrDate === 'object' && evOrDate.id;
    const activeOrgSlug = ((st.data && st.data.orgSlug) || IBJP.getOrgSlug()).toLowerCase();
    const isCbespOrg = activeOrgSlug === 'cbesp';
    const pre = preset || {};
    const ev = isEdit ? Object.assign({}, evOrDate) : {
      id: '',
      title: '',
      startDate: typeof evOrDate === 'string' ? evOrDate : IBJP.todayISO(),
      endDate: typeof evOrDate === 'string' ? evOrDate : IBJP.todayISO(),
      startTime: '19:30',
      endTime: '21:30',
      allDay: false,
      layer: pre.layer || IBJP.getPrimaryLayerId(st.data.layers),
      ministryId: pre.ministryId || (allowedMinistries()[0] ? allowedMinistries()[0].id : 'cultos'),
      spaceId: pre.spaceId || 'templo',
      locationText: '',
      status: isAdmin() ? 'Confirmado' : 'Pre-agendado',
      visibility: 'publico',
      description: '',
      internalNotes: '',
      requiresMedia: true,
      shareRegional: isCbespOrg
    };

    const mins = allowedMinistries();
    const sps = st.data.spaces || [];
    const lays = st.data.layers || [];
    const priLayerId = IBJP.getPrimaryLayerId(lays);
    const canShareLayer = layId => layId === priLayerId || (isCbespOrg && layId === 'CBB');
    const isShareableEv = canShareLayer(ev.layer);

    const html = `
      <div id="liveConflictBox" class="live-check ok">Verificando disponibilidade em tempo real...</div>
      <form id="evForm" class="form-grid">
        <div class="f-group full">
          <label>Título do Evento *</label>
          <input id="efTitle" type="text" required value="${IBJP.escH(ev.title)}" placeholder="Ex.: Culto de Jovens, Assembleia ABREJUND, Ceia do Senhor...">
        </div>
        <div class="f-group">
          <label>Data Início *</label>
          <input id="efStart" type="date" required value="${IBJP.escH(ev.startDate)}">
        </div>
        <div class="f-group">
          <label>Data Fim</label>
          <input id="efEnd" type="date" value="${IBJP.escH(ev.endDate || ev.startDate)}">
        </div>
        <div class="f-group">
          <label>Horário Início</label>
          <input id="efTimeStart" type="time" value="${IBJP.escH(ev.startTime || '')}" ${ev.allDay ? 'disabled' : ''}>
        </div>
        <div class="f-group">
          <label>Horário Fim</label>
          <input id="efTimeEnd" type="time" value="${IBJP.escH(ev.endTime || '')}" ${ev.allDay ? 'disabled' : ''}>
        </div>
        <div class="f-group full" style="flex-direction:row;align-items:center;gap:18px;flex-wrap:wrap">
          <label style="display:flex;align-items:center;gap:6px;cursor:pointer"><input id="efAllDay" type="checkbox" style="width:auto" ${ev.allDay ? 'checked' : ''}> Evento de dia inteiro</label>
          <label style="display:flex;align-items:center;gap:6px;cursor:pointer"><input id="efMedia" type="checkbox" style="width:auto" ${ev.requiresMedia ? 'checked' : ''}> Envolve equipe de Mídia / Louvor</label>
        </div>
        <div id="shareRegionalBox" class="f-group full" style="${isShareableEv ? '' : 'display:none;'}background:var(--bg-subtle);border:1px dashed var(--brand);border-radius:10px;padding:9px 12px">
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer;color:var(--txt)">
            <input id="efShareReg" type="checkbox" style="width:auto;margin:0" ${ev.shareRegional ? 'checked' : ''}>
            <span><strong>${isCbespOrg ? 'Distribuir nos feeds das Igrejas & ABREJUND (CBESP / CBB)' : 'Compartilhar no Mural Regional (ABREJUND / Coirmãs)'}</strong></span>
          </label>
          <span style="font-size:11px;color:var(--mut);margin-top:2px">${isCbespOrg
            ? 'Marque para marcos importantes e datas oficiais (CBESP ou CBB) aparecerem automaticamente na ABREJUND, OPBB e em todas as igrejas conectadas ao Hub.'
            : 'Marque para Aniversário da Igreja, conferências abertas ou eventos unificados (ex.: JUBAJ) aparecerem automaticamente na agenda da ABREJUND sem duplicar aqui.'}</span>
        </div>
        <div class="f-group">
          <label>Origem / Camada</label>
          <select id="efLayer">${lays.map(l => `<option value="${IBJP.escH(l.id)}" ${ev.layer === l.id ? 'selected' : ''}>${IBJP.escH(l.name)}</option>`).join('')}</select>
        </div>
        <div class="f-group">
          <label>Ministério / Departamento</label>
          <select id="efMin">${mins.map(m => `<option value="${IBJP.escH(m.id)}" ${ev.ministryId === m.id ? 'selected' : ''}>${IBJP.escH(m.name)}</option>`).join('')}</select>
        </div>
        <div class="f-group">
          <label>Espaço Físico (checa conflito)</label>
          <select id="efSpace">${sps.map(sp => `<option value="${IBJP.escH(sp.id)}" ${ev.spaceId === sp.id ? 'selected' : ''}>${IBJP.escH(sp.name)}${sp.exclusive ? '' : ' (não exclusivo)'}</option>`).join('')}</select>
        </div>
        <div class="f-group">
          <label>Local Complementar / Endereço (opcional)</label>
          <input id="efLoc" type="text" value="${IBJP.escH(ev.locationText || '')}" placeholder="Ex.: PIB Louveira, Sumaré/SP, Casa SOS...">
        </div>
        <div class="f-group">
          <label>Status</label>
          <select id="efStatus" ${!isAdmin() ? 'disabled' : ''}>
            <option value="Confirmado" ${ev.status === 'Confirmado' ? 'selected' : ''}>Confirmado (cheio)</option>
            <option value="Pre-agendado" ${ev.status === 'Pre-agendado' ? 'selected' : ''}>Pré-agendado (listrado · aguardando aprovação)</option>
            <option value="Cancelado" ${ev.status === 'Cancelado' ? 'selected' : ''}>Cancelado</option>
          </select>
        </div>
        <div class="f-group">
          <label>Visibilidade</label>
          <select id="efVis">
            <option value="publico" ${ev.visibility !== 'interno' ? 'selected' : ''}>Público (aparece no App da Membresia)</option>
            <option value="interno" ${ev.visibility === 'interno' ? 'selected' : ''}>Interno (apenas Painel da Liderança)</option>
          </select>
        </div>

        ${!isEdit ? `
          <div class="f-group">
            <label>Recorrência (opcional)</label>
            <select id="efRecType">
              <option value="nenhuma">Evento único</option>
              <option value="semanal">Semanal (ex.: cultos, ensaios)</option>
              <option value="quinzenal">Quinzenal</option>
              <option value="mensal-semana">Mensal pelo dia da semana (ex.: 1º Domingo Ceia)</option>
              <option value="mensal-dia">Mensal pelo número do dia</option>
            </select>
          </div>
          <div class="f-group">
            <label>Quantas ocorrências gerar?</label>
            <input id="efRecCount" type="number" min="1" max="52" value="6" disabled>
          </div>
        ` : ''}

        <div class="f-group full">
          <label>Descrição Pública (visível para a igreja)</label>
          <textarea id="efDesc" rows="2" placeholder="Informações úteis, preletor, público-alvo...">${IBJP.escH(ev.description || '')}</textarea>
        </div>
        <div class="f-group full">
          <label>Notas Internas (nunca aparecem no App Público)</label>
          <textarea id="efNotes" rows="2" placeholder="Contatos internos, escalas, observações da secretaria...">${IBJP.escH(ev.internalNotes || '')}</textarea>
        </div>

        <div class="full" style="display:flex;gap:8px;justify-content:space-between;align-items:center;flex-wrap:wrap;padding-top:6px;border-top:1px solid var(--linha)">
          <div>
            ${isEdit ? `<button type="button" class="btn danger sm" id="btnDelEv"><i class="bi bi-trash"></i> Excluir</button>` : ''}
          </div>
          <div style="display:flex;gap:8px">
            <button type="button" class="btn" id="btnCancelEv">Cancelar</button>
            <button type="submit" class="btn pri"><i class="bi bi-check-lg"></i> ${isEdit ? 'Salvar Alterações' : (isAdmin() ? 'Salvar Evento' : 'Enviar Pré-agendamento')}</button>
          </div>
        </div>
      </form>
    `;

    openModal(isEdit ? 'Editar Evento' : 'Novo Evento / Pré-agendamento', isEdit ? `ID: ${ev.id}` : 'Checagem automática de conflitos antes de salvar', html, false);

    function collectCandidate() {
      const allDay = $('efAllDay').checked;
      const startDate = $('efStart').value;
      const endDate = $('efEnd').value && $('efEnd').value >= startDate ? $('efEnd').value : startDate;
      return {
        id: ev.id,
        title: $('efTitle').value.trim() || 'Novo evento',
        startDate,
        endDate,
        startTime: allDay ? '' : $('efTimeStart').value,
        endTime: allDay ? '' : $('efTimeEnd').value,
        allDay,
        layer: $('efLayer').value,
        ministryId: $('efMin').value,
        spaceId: $('efSpace').value,
        locationText: $('efLoc').value.trim(),
        status: isAdmin() ? $('efStatus').value : 'Pre-agendado',
        visibility: $('efVis').value,
        description: $('efDesc').value.trim(),
        internalNotes: $('efNotes').value.trim(),
        requiresMedia: $('efMedia').checked,
        shareRegional: canShareLayer($('efLayer').value) && $('efShareReg') ? $('efShareReg').checked : false
      };
    }

    function runLiveCheck() {
      const cand = collectCandidate();
      const box = $('liveConflictBox');
      if (!cand.startDate) return;
      const res = IBJP.checkSingleEventConflict(cand, st.data.events, st.data.spaces, st.data.layers, st.data.settings);
      const dup = !isEdit ? IBJP.checkDuplicateEvent(cand, st.data.events) : null;
      const dupHtml = dup
        ? `<div style="margin-top:6px;padding-top:6px;border-top:1px dashed currentColor"><strong><i class="bi bi-intersect"></i> Possível duplicidade (${IBJP.escH(dup.reason)}):</strong> já existe "${IBJP.escH(dup.existing.title)}" (${IBJP.escH(st.lookup.layer(dup.existing.layer).short)} · ${dup.existing.status === 'Pre-agendado' ? 'Pré-agendado' : 'Confirmado'}) nesta data.</div>`
        : '';
      if (res.level === 'conflict') {
        box.className = 'live-check bad';
        box.innerHTML = `<strong><i class="bi bi-exclamation-octagon"></i> Conflito de Espaço Físico detectado:</strong><br>${res.conflicts.map(c => IBJP.escH(c.message)).join('<br>')}${dupHtml}`;
      } else if (res.level === 'attention' || dup) {
        box.className = 'live-check warn';
        box.innerHTML = res.level === 'attention'
          ? `<strong><i class="bi bi-exclamation-triangle"></i> Atenção de Agenda:</strong><br>${res.attentions.map(a => IBJP.escH(a.message)).join('<br>')}${dupHtml}`
          : `<strong><i class="bi bi-intersect"></i> Atenção — Evento parecido já cadastrado nesta data!</strong><br>Já existe <strong>"${IBJP.escH(dup.existing.title)}"</strong> (${IBJP.escH(st.lookup.layer(dup.existing.layer).short)} · ${dup.existing.status === 'Pre-agendado' ? 'Pré-agendado' : 'Confirmado'}). Confira antes de salvar para evitar duplicidade.`;
      } else {
        box.className = 'live-check ok';
        box.innerHTML = `<strong><i class="bi bi-check-circle"></i> Espaço e horário livres!</strong> Nenhum conflito encontrado com a agenda atual.`;
      }
    }

    $('efAllDay').onchange = () => {
      const dis = $('efAllDay').checked;
      $('efTimeStart').disabled = dis;
      $('efTimeEnd').disabled = dis;
      runLiveCheck();
    };
    if ($('efRecType')) {
      $('efRecType').onchange = () => { $('efRecCount').disabled = $('efRecType').value === 'nenhuma'; };
    }
    if ($('efLayer')) {
      $('efLayer').addEventListener('change', () => {
        if ($('shareRegionalBox')) $('shareRegionalBox').style.display = canShareLayer($('efLayer').value) ? '' : 'none';
      });
    }
    ['efTitle', 'efStart', 'efEnd', 'efTimeStart', 'efTimeEnd', 'efLayer', 'efMin', 'efSpace', 'efStatus', 'efMedia'].forEach(id => {
      if ($(id)) $(id).addEventListener(id === 'efTitle' ? 'input' : 'change', runLiveCheck);
    });
    runLiveCheck();

    $('btnCancelEv').onclick = closeModal;
    if ($('btnDelEv')) {
      $('btnDelEv').onclick = async () => {
        if (!confirm(`Excluir permanentemente "${ev.title}"?`)) return;
        try {
          const res = await IBJP.apiPost('delete_event', { id: ev.id });
          closeModal();
          applyAppData(res);
          IBJP.toast('Evento excluído.');
        } catch (err) { IBJP.toast(err.message, 'bad'); }
      };
    }

    $('evForm').onsubmit = async e => {
      e.preventDefault();
      const cand = collectCandidate();
      const rec = $('efRecType') ? { type: $('efRecType').value, count: Number($('efRecCount').value) || 1 } : null;
      const toSave = rec && rec.type !== 'nenhuma' ? IBJP.expandRecurrence(cand, rec) : [cand];
      try {
        const res = await IBJP.apiPost('save_events', { events: toSave });
        closeModal();
        applyAppData(res);
        const propNote = res.propagatedOrgs > 0 ? ` · Feed atualizado em ${res.propagatedOrgs} organização(ões) do Hub!` : '';
        IBJP.toast((toSave.length > 1 ? `${toSave.length} eventos recorrentes salvos!` : 'Evento salvo com sucesso!') + propNote);
      } catch (err) { IBJP.toast(err.message, 'bad'); }
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 3B. GERENCIADOR DE DUPLICIDADES & LIMPEZA EM LOTE (ANTI-REMONTE)
  // ═══════════════════════════════════════════════════════════════════════════
  function openDuplicatesManagerModal(initialTab) {
    if (!isAdmin()) return IBJP.toast('Apenas Administrador ou Secretaria pode limpar duplicidades.', 'warn');
    let activeTab = initialTab || (st.dupGroups.length ? 'dups' : 'pendentes');
    const lk = st.lookup;

    function getPendingList() {
      return (st.data.events || [])
        .filter(e => e.status === 'Pre-agendado')
        .sort((a, b) => (a.startDate || '').localeCompare(b.startDate || ''));
    }

    async function runBatchDelete(ids, btnEl) {
      if (!ids.length) return IBJP.toast('Nenhum evento selecionado para remover.', 'warn');
      if (!confirm(`Remover permanentemente ${ids.length} evento(s) selecionado(s)?\n\nOs eventos originais Confirmados e os Feeds Oficiais mantidos NÃO serão alterados.`)) return;
      const origHtml = btnEl ? btnEl.innerHTML : '';
      if (btnEl) { btnEl.disabled = true; btnEl.innerHTML = `<i class="bi bi-hourglass-split"></i> Removendo ${ids.length} evento(s)...`; }
      try {
        const res = await IBJP.apiPost('delete_events_batch', { ids });
        closeModal(true);
        applyAppData(res);
        IBJP.toast(res.message || `${res.removedCount || ids.length} evento(s) removido(s) com sucesso!`);
      } catch (err) {
        const msg = String((err && err.message) || '');
        if (/desconhecida|delete_events_batch/i.test(msg)) {
          // Fallback de compatibilidade se o gas/Codigo.gs ainda estiver na versão antiga
          const goCompat = confirm(
            `O servidor Google Apps Script ainda precisa receber a atualização do gas/Codigo.gs para excluir ${ids.length} eventos em 2 segundos.\n\n` +
            `Deseja excluir um por um agora em modo compatibilidade? (${ids.length <= 20 ? 'leva ~20 segundos' : 'para ' + ids.length + ' itens pode levar alguns minutos; recomendamos atualizar o gas/Codigo.gs primeiro'})`
          );
          if (!goCompat) {
            if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = origHtml; }
            return;
          }
          let done = 0;
          let lastRes = null;
          try {
            for (const id of ids) {
              done++;
              if (btnEl) btnEl.innerHTML = `<i class="bi bi-hourglass-split"></i> Removendo ${done}/${ids.length}...`;
              lastRes = await IBJP.apiPost('delete_event', { id });
            }
            closeModal(true);
            if (lastRes) applyAppData(lastRes);
            IBJP.toast(`${done} evento(s) removido(s) com sucesso!`);
          } catch (e2) {
            if (lastRes) applyAppData(lastRes);
            IBJP.toast(`Removidos ${done - 1}/${ids.length} antes do erro: ${e2.message}`, 'bad');
            if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = origHtml; }
          }
        } else {
          IBJP.toast(msg || 'Erro ao excluir eventos.', 'bad');
          if (btnEl) { btnEl.disabled = false; btnEl.innerHTML = origHtml; }
        }
      }
    }

    function renderDupModal() {
      const groups = st.dupGroups || [];
      const totalDups = groups.reduce((acc, g) => acc + g.duplicates.length, 0);
      const pends = getPendingList();
      const iaPends = pends.filter(e => /^ev-[0-9a-f]{8}$/.test(String(e.id || '')) && !e.sourceFeed);

      let inner = '';
      if (activeTab === 'dups') {
        if (!groups.length) {
          inner = `<div class="live-check ok" style="text-align:center;padding:24px">
            <i class="bi bi-shield-check" style="font-size:28px;display:block;margin-bottom:6px"></i>
            <strong>Nenhuma duplicidade encontrada!</strong><br>
            Seu calendário está limpo e sem eventos remontados.
          </div>`;
        } else {
          inner = `
            <div class="live-check warn" style="margin-bottom:12px">
              <strong><i class="bi bi-shield-exclamation"></i> Como funciona a limpeza segura:</strong> para cada grupo abaixo, o sistema mantém o evento <strong>mais confiável</strong> (verde — Confirmado ou Feed oficial) e pré-seleciona apenas a <strong>cópia duplicada</strong> (vermelho) para remoção. Revise e clique em <strong>Remover Selecionados</strong>.
            </div>
            <div style="display:flex;gap:8px;justify-content:space-between;align-items:center;flex-wrap:wrap;margin-bottom:10px">
              <div style="display:flex;gap:6px;flex-wrap:wrap">
                <button type="button" class="btn sm" id="btnDupAll">Marcar todas as cópias (${totalDups})</button>
                <button type="button" class="btn sm" id="btnDupNone">Desmarcar todas</button>
              </div>
              <button type="button" class="btn danger sm" id="btnDupDelete"><i class="bi bi-trash"></i> Remover Selecionados (<span id="dupSelCnt">${totalDups}</span>)</button>
            </div>
            <div style="max-height:420px;overflow:auto;display:flex;flex-direction:column;gap:8px;padding-right:4px">
              ${groups.map(g => {
                const k = g.keep;
                const kLay = lk.layer(k.layer);
                return `<div style="border:1px solid var(--borda);border-radius:12px;padding:10px 12px;background:var(--bg-subtle)">
                  <div style="font-size:11px;font-weight:700;color:var(--mut);margin-bottom:6px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
                    <span><i class="bi bi-calendar-event"></i> ${IBJP.fmtDateBR(k.startDate)}</span>
                    <span>${IBJP.escH(g.reason)}</span>
                  </div>
                  <div style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;background:var(--ok-bg);color:var(--ok-tx);font-size:12px;margin-bottom:5px">
                    <span class="badge ok">MANTER</span>
                    <div style="flex:1;min-width:0">
                      <b>${IBJP.escH(k.title)}</b>
                      <div style="font-size:11px;opacity:.85">${IBJP.fmtTimeRange(k)} · ${IBJP.escH(kLay.short)} · ${IBJP.escH(lk.ministry(k.ministryId).name)} · ${k.sourceFeed ? 'Feed Oficial' : k.status}</div>
                    </div>
                  </div>
                  ${g.duplicates.map(d => {
                    const dLay = lk.layer(d.layer);
                    return `<label style="display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;background:var(--bad-bg);color:var(--bad-tx);font-size:12px;cursor:pointer;margin-top:4px">
                      <input type="checkbox" class="dup-del-chk" value="${IBJP.escH(d.id)}" checked style="width:auto;margin:0">
                      <span class="badge bad">REMOVER</span>
                      <div style="flex:1;min-width:0">
                        <b>${IBJP.escH(d.title)}</b>
                        <div style="font-size:11px;opacity:.85">${IBJP.fmtTimeRange(d)} · ${IBJP.escH(dLay.short)} · ${IBJP.escH(lk.ministry(d.ministryId).name)} · ${d.status === 'Pre-agendado' ? 'Pré-agendado' : d.status} (${IBJP.escH(d.id)})</div>
                      </div>
                    </label>`;
                  }).join('')}
                </div>`;
              }).join('')}
            </div>
          `;
        }
      } else {
        inner = `
          <div class="live-check ${iaPends.length > 10 ? 'warn' : 'ok'}" style="margin-bottom:12px">
            <strong><i class="bi bi-lightning-charge"></i> Limpeza Rápida de Pré-agendamentos / Importações IA:</strong><br>
            Se um arquivo foi importado por engano (gerando vários eventos <em>Pré-agendados</em>), selecione abaixo o lote que deseja remover de uma só vez. Eventos <strong>Confirmados</strong> nunca aparecem nesta lista.
          </div>
          <div style="display:flex;gap:8px;justify-content:space-between;align-items:center;flex-wrap:wrap;margin-bottom:10px">
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              ${iaPends.length ? `<button type="button" class="btn sm" id="btnPendIaOnly">Marcar Importados IA (${iaPends.length})</button>` : ''}
              <button type="button" class="btn sm" id="btnPendAll">Marcar Todos (${pends.length})</button>
              <button type="button" class="btn sm" id="btnPendNone">Desmarcar Todos</button>
            </div>
            <button type="button" class="btn danger sm" id="btnPendDelete"><i class="bi bi-trash"></i> Excluir Selecionados (<span id="pendSelCnt">${iaPends.length}</span>)</button>
          </div>
          ${pends.length ? `<div class="tbl-wrap" style="max-height:400px;overflow:auto">
            <table class="tbl">
              <thead><tr><th style="width:32px"></th><th>Data</th><th>Evento</th><th>Origem</th><th>Ministério</th><th>ID</th></tr></thead>
              <tbody>
                ${pends.map(e => {
                  const isIa = /^ev-[0-9a-f]{8}$/.test(String(e.id || '')) && !e.sourceFeed;
                  const lay = lk.layer(e.layer);
                  return `<tr>
                    <td><input type="checkbox" class="pend-del-chk" data-is-ia="${isIa ? '1' : '0'}" value="${IBJP.escH(e.id)}" ${isIa ? 'checked' : ''}></td>
                    <td style="white-space:nowrap">${IBJP.fmtDateBR(e.startDate)}</td>
                    <td><b>${IBJP.escH(e.title)}</b>${e.startTime ? ` <small style="color:var(--mut)">(${IBJP.escH(e.startTime)})</small>` : ''}</td>
                    <td><span class="badge" style="background:${lay.color};color:#fff">${IBJP.escH(lay.short)}</span></td>
                    <td style="font-size:11.5px">${IBJP.escH(lk.ministry(e.ministryId).name)}</td>
                    <td style="font-size:11px;color:var(--mut)"><code>${IBJP.escH(e.id)}</code></td>
                  </tr>`;
                }).join('')}
              </tbody>
            </table>
          </div>` : '<div style="text-align:center;padding:24px;color:var(--mut)">Nenhum evento pré-agendado no momento.</div>'}
        `;
      }

      const html = `
        <div class="tabs-bar" style="margin-bottom:12px">
          <button type="button" class="${activeTab === 'dups' ? 'on' : ''}" data-dup-tab="dups"><i class="bi bi-intersect"></i> Duplicidades (${totalDups})</button>
          <button type="button" class="${activeTab === 'pendentes' ? 'on' : ''}" data-dup-tab="pendentes"><i class="bi bi-hourglass-split"></i> Pré-agendados / Lotes IA (${pends.length})</button>
        </div>
        ${inner}
      `;

      openModal('Gerenciar Duplicidades & Limpeza em Lote', 'Proteção anti-remonte para manter o calendário sempre limpo', html, true);

      document.querySelectorAll('[data-dup-tab]').forEach(b => b.onclick = () => {
        activeTab = b.dataset.dupTab;
        renderDupModal();
      });

      if (activeTab === 'dups') {
        const updateCnt = () => {
          const n = document.querySelectorAll('.dup-del-chk:checked').length;
          if ($('dupSelCnt')) $('dupSelCnt').textContent = String(n);
        };
        document.querySelectorAll('.dup-del-chk').forEach(c => c.onchange = updateCnt);
        if ($('btnDupAll')) $('btnDupAll').onclick = () => { document.querySelectorAll('.dup-del-chk').forEach(c => c.checked = true); updateCnt(); };
        if ($('btnDupNone')) $('btnDupNone').onclick = () => { document.querySelectorAll('.dup-del-chk').forEach(c => c.checked = false); updateCnt(); };
        if ($('btnDupDelete')) $('btnDupDelete').onclick = () => {
          const ids = Array.from(document.querySelectorAll('.dup-del-chk:checked')).map(c => c.value);
          runBatchDelete(ids, $('btnDupDelete'));
        };
      } else {
        const updateCnt = () => {
          const n = document.querySelectorAll('.pend-del-chk:checked').length;
          if ($('pendSelCnt')) $('pendSelCnt').textContent = String(n);
        };
        document.querySelectorAll('.pend-del-chk').forEach(c => c.onchange = updateCnt);
        if ($('btnPendIaOnly')) $('btnPendIaOnly').onclick = () => { document.querySelectorAll('.pend-del-chk').forEach(c => c.checked = (c.dataset.isIa === '1')); updateCnt(); };
        if ($('btnPendAll')) $('btnPendAll').onclick = () => { document.querySelectorAll('.pend-del-chk').forEach(c => c.checked = true); updateCnt(); };
        if ($('btnPendNone')) $('btnPendNone').onclick = () => { document.querySelectorAll('.pend-del-chk').forEach(c => c.checked = false); updateCnt(); };
        if ($('btnPendDelete')) $('btnPendDelete').onclick = () => {
          const ids = Array.from(document.querySelectorAll('.pend-del-chk:checked')).map(c => c.value);
          runBatchDelete(ids, $('btnPendDelete'));
        };
      }
    }

    renderDupModal();
  }

  // ── LEITOR NATIVO DE WORD (.docx) NO NAVEGADOR (ZERO DEPENDÊNCIAS EXTERNAS) ──
  async function extractDocxTextFromFile(file) {
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    const dv = new DataView(buf);

    // Localiza End of Central Directory (PK\x05\x06)
    let eocd = -1;
    const minPos = Math.max(0, bytes.length - 65557);
    for (let i = bytes.length - 22; i >= minPos; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('Arquivo .docx inválido ou corrompido (estrutura ZIP não encontrada).');

    const cdCount = dv.getUint16(eocd + 10, true);
    const cdOffset = dv.getUint32(eocd + 16, true);
    const decoder = new TextDecoder('utf-8');

    let pos = cdOffset;
    let targetEntry = null;
    for (let i = 0; i < cdCount && pos + 46 <= bytes.length; i++) {
      if (dv.getUint32(pos, true) !== 0x02014b50) break;
      const method = dv.getUint16(pos + 10, true);
      const compSize = dv.getUint32(pos + 20, true);
      const nameLen = dv.getUint16(pos + 28, true);
      const extraLen = dv.getUint16(pos + 30, true);
      const commentLen = dv.getUint16(pos + 32, true);
      const localOffset = dv.getUint32(pos + 42, true);
      const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
      if (name === 'word/document.xml') {
        targetEntry = { method, compSize, localOffset };
        break;
      }
      pos += 46 + nameLen + extraLen + commentLen;
    }
    if (!targetEntry) throw new Error('Conteúdo word/document.xml não encontrado dentro do arquivo .docx.');

    const lh = targetEntry.localOffset;
    if (dv.getUint32(lh, true) !== 0x04034b50) throw new Error('Cabeçalho ZIP inválido no .docx.');
    const lhNameLen = dv.getUint16(lh + 26, true);
    const lhExtraLen = dv.getUint16(lh + 28, true);
    const dataStart = lh + 30 + lhNameLen + lhExtraLen;
    const compressed = bytes.subarray(dataStart, dataStart + targetEntry.compSize);

    let xmlText = '';
    if (targetEntry.method === 0) {
      xmlText = decoder.decode(compressed);
    } else if (targetEntry.method === 8) {
      if (typeof DecompressionStream !== 'function') {
        throw new Error('Seu navegador é antigo para descompactar .docx automaticamente. Salve o arquivo como PDF ou copie e cole o texto.');
      }
      const ds = new DecompressionStream('deflate-raw');
      const stream = new Blob([compressed]).stream().pipeThrough(ds);
      xmlText = await new Response(stream).text();
    } else {
      throw new Error('Método de compressão ZIP não suportado (' + targetEntry.method + ').');
    }

    const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    const body = doc.getElementsByTagNameNS('*', 'body')[0] || doc.documentElement;
    const lines = [];

    function readParagraphText(pNode) {
      let out = '';
      const walk = node => {
        if (!node) return;
        const ln = node.localName;
        if (ln === 't') out += node.textContent || '';
        else if (ln === 'tab') out += ' ';
        else if (ln === 'br' || ln === 'cr') out += '\n';
        else {
          for (let c = node.firstChild; c; c = c.nextSibling) walk(c);
        }
      };
      walk(pNode);
      return out.replace(/[ \t]+/g, ' ').trim();
    }

    for (let child = body.firstChild; child; child = child.nextSibling) {
      if (child.localName === 'p') {
        const txt = readParagraphText(child);
        if (txt) lines.push(txt);
      } else if (child.localName === 'tbl') {
        const rows = child.getElementsByTagNameNS('*', 'tr');
        for (let r = 0; r < rows.length; r++) {
          const cells = rows[r].getElementsByTagNameNS('*', 'tc');
          const cellTexts = [];
          for (let c = 0; c < cells.length; c++) {
            const ps = cells[c].getElementsByTagNameNS('*', 'p');
            const parts = [];
            for (let k = 0; k < ps.length; k++) {
              const t = readParagraphText(ps[k]);
              if (t) parts.push(t);
            }
            if (parts.length) cellTexts.push(parts.join(' · '));
          }
          if (cellTexts.length) lines.push(cellTexts.join(' — '));
        }
      }
    }
    return lines.join('\n');
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 4. IMPORTAÇÃO INTELIGENTE COM IA
  // ═══════════════════════════════════════════════════════════════════════════
  function renderImportar() {
    const geminiOn = st.data.settings && st.data.settings.integrations && st.data.settings.integrations.geminiApiKeyConfigured;
    const lays = st.data.layers || [];
    const mins = st.data.ministries || [];
    const sps = st.data.spaces || [];

    const activeOrgSlug = ((st.data && st.data.orgSlug) || IBJP.getOrgSlug()).toLowerCase();
    const isCbespOrg = activeOrgSlug === 'cbesp';
    const dupInPrev = st.aiPreview.filter(x => Boolean(x._dupInfo)).length;
    const newInPrev = st.aiPreview.length - dupInPrev;
    const selInPrev = st.aiPreview.filter(x => x._selected !== false).length;

    const hasPendingInPrev = st.aiPreview.some(x => x.status !== 'Confirmado');
    const previewTable = st.aiPreview.length ? `
      <div class="panel" style="margin-top:14px">
        <div class="panel-head">
          <h2><i class="bi bi-table"></i> Prévia de Revisão (${st.aiPreview.length} extraído(s) · ${newInPrev} novo(s) · ${dupInPrev} já existente(s) · ${IBJP.escH(st.aiEngine)})</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            ${(isAdmin() && hasPendingInPrev) ? `<button class="btn sm" id="btnAiConfirmAll" title="Alterar o status na prévia de Pré-agendado para Confirmado"><i class="bi bi-check2-all"></i> Status → Confirmado</button>` : ''}
            ${dupInPrev > 0 ? `<button class="btn sm" id="btnAiSelectNewOnly"><i class="bi bi-funnel"></i> Só Novos (${newInPrev})</button>` : ''}
            <button class="btn sm" id="btnAiToggleAll">Marcar/Desmarcar Todos</button>
            <button class="btn pri sm" id="btnAiCommit"><i class="bi bi-cloud-arrow-up"></i> Salvar e Importar (${selInPrev})</button>
          </div>
        </div>
        ${isCbespOrg ? `<div class="live-check ok" style="margin-bottom:10px;display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <label style="display:flex;align-items:center;gap:7px;cursor:pointer;margin:0;font-weight:600">
            <input type="checkbox" id="chkAiShareHub" checked style="width:auto;margin:0">
            <span><i class="bi bi-broadcast"></i> Distribuir os eventos importados (CBESP / CBB) nos feeds de todas as igrejas e da ABREJUND automaticamente</span>
          </label>
        </div>` : ''}
        ${dupInPrev > 0 ? `<div class="live-check ${newInPrev === 0 ? 'warn' : 'ok'}" style="margin-bottom:10px">
          <i class="bi bi-shield-check"></i> <strong>Proteção Anti-Remonte ativa:</strong>
          ${newInPrev === 0
            ? `todos os <strong>${dupInPrev} evento(s)</strong> deste material já existem no calendário atual e foram <strong>desmarcados automaticamente</strong> para não duplicar.`
            : `<strong>${dupInPrev} evento(s)</strong> já existem no calendário e foram <strong>desmarcados automaticamente</strong>. Apenas os <strong>${newInPrev} evento(s) novo(s)</strong> ficaram marcados para importação.`}
        </div>` : ''}
        ${st.aiWarning ? `<div class="live-check warn" style="margin-bottom:10px">${IBJP.escH(st.aiWarning)}</div>` : ''}
        <div class="tbl-wrap">
          <table class="tbl">
            <thead><tr>
              <th style="width:32px"></th><th>Data Início</th><th>Data Fim</th><th>Horário</th><th>Evento</th><th>Origem</th><th>Ministério</th><th>Espaço</th><th>Status</th><th>Checagem</th>
            </tr></thead>
            <tbody>
              ${st.aiPreview.map((item, idx) => {
                const dup = item._dupInfo;
                const chk = IBJP.checkSingleEventConflict(item, st.data.events, sps, lays, st.data.settings);
                const badge = dup
                  ? `<span class="badge warn" title="${IBJP.escH(dup.reason + ' · Já cadastrado: ' + dup.title + ' (' + dup.layer + ' · ' + dup.status + ')')}"><i class="bi bi-intersect"></i> Já existe</span>`
                  : (chk.level === 'conflict'
                    ? `<span class="badge bad" title="${IBJP.escH(chk.conflicts.map(c => c.message).join(' | '))}">🔴 Conflito</span>`
                    : (chk.level === 'attention'
                      ? `<span class="badge warn" title="${IBJP.escH(chk.attentions.map(a => a.message).join(' | '))}">🟡 Atenção</span>`
                      : '<span class="badge ok">🟢 Novo / Livre</span>'));
                return `<tr style="${dup ? 'opacity:.65;background:color-mix(in srgb,#F59E0B 7%,transparent)' : ''}">
                  <td><input type="checkbox" data-ai-chk="${idx}" ${item._selected !== false ? 'checked' : ''}></td>
                  <td><input type="date" data-ai-f="${idx}:startDate" value="${IBJP.escH(item.startDate)}" style="width:128px"></td>
                  <td><input type="date" data-ai-f="${idx}:endDate" value="${IBJP.escH(item.endDate || item.startDate)}" style="width:128px"></td>
                  <td><input type="time" data-ai-f="${idx}:startTime" value="${IBJP.escH(item.startTime || '')}" style="width:94px"></td>
                  <td>
                    <input type="text" data-ai-f="${idx}:title" value="${IBJP.escH(item.title)}" style="min-width:210px;width:100%">
                    ${dup ? `<div style="font-size:10.5px;color:var(--warn-tx);margin-top:2px">↳ Já no calendário: <strong>${IBJP.escH(dup.title)}</strong> (${IBJP.escH(dup.layer)} · ${dup.status === 'Pre-agendado' ? 'Pré-agendado' : 'Confirmado'})</div>` : ''}
                  </td>
                  <td><select data-ai-f="${idx}:layer">${lays.map(l => `<option value="${IBJP.escH(l.id)}" ${item.layer === l.id ? 'selected' : ''}>${IBJP.escH(l.short)}</option>`).join('')}</select></td>
                  <td><select data-ai-f="${idx}:ministryId">${mins.map(m => `<option value="${IBJP.escH(m.id)}" ${item.ministryId === m.id ? 'selected' : ''}>${IBJP.escH(m.name)}</option>`).join('')}</select></td>
                  <td><select data-ai-f="${idx}:spaceId">${sps.map(sp => `<option value="${IBJP.escH(sp.id)}" ${item.spaceId === sp.id ? 'selected' : ''}>${IBJP.escH(sp.name)}</option>`).join('')}</select></td>
                  <td><select data-ai-f="${idx}:status" ${!isAdmin() ? 'disabled' : ''}>
                    <option value="Confirmado" ${item.status === 'Confirmado' ? 'selected' : ''}>Confirmado</option>
                    <option value="Pre-agendado" ${item.status === 'Pre-agendado' ? 'selected' : ''}>Pré-agendado</option>
                  </select></td>
                  <td>${badge}</td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    ` : (st.aiWarning ? `<div class="live-check warn" style="margin-top:14px">${IBJP.escH(st.aiWarning)}</div>` : '');

    return `
      <div class="panel">
        <div class="panel-head">
          <h2><i class="bi bi-stars" style="color:var(--brand)"></i> Importar Word (.docx), PDF, Cartaz (Foto), Planilha ou WhatsApp</h2>
          <span class="badge ${geminiOn ? 'ok' : 'warn'}">${geminiOn ? 'Gemini API ativa no servidor' : 'Modo Local (configure Gemini API em Configurações para PDF/Fotos)'}</span>
        </div>

        <div class="grid-2-eq">
          <div>
            <div class="dropzone" id="aiDrop">
              <i class="bi bi-cloud-upload"></i>
              <strong>Clique ou arraste um arquivo aqui</strong>
              <div style="font-size:11.5px;color:var(--mut);margin-top:3px">Word (<strong>.docx</strong>), PDF (ABREJUND/CBESP/OPBB), Foto de Cartaz (PNG/JPG) ou CSV/TXT</div>
              <input id="aiFile" type="file" accept=".docx,.pdf,.png,.jpg,.jpeg,.webp,.csv,.txt,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf,image/*" style="display:none">
              <div id="aiFileBadge" style="margin-top:8px;font-weight:600;color:var(--brand)">${st.aiFileName ? `📎 ${IBJP.escH(st.aiFileName)}` : ''}</div>
            </div>
            <div class="form-grid" style="margin-top:12px">
              <div class="f-group">
                <label>Origem / Camada Padrão</label>
                <select id="aiDefLayer">${lays.map(l => `<option value="${IBJP.escH(l.id)}">${IBJP.escH(l.name)}</option>`).join('')}</select>
              </div>
              <div class="f-group">
                <label>Ano de Referência</label>
                <input id="aiDefYear" type="number" value="2027" min="2024" max="2035">
              </div>
            </div>
          </div>

          <div class="f-group" style="margin-bottom:0">
            <label>Ou cole o texto do WhatsApp / lista de datas aqui</label>
            <textarea id="aiText" rows="8" placeholder="Exemplo:
Dia 15/03/2027 - Sábado - Congresso de Jovens ABREJUND às 19:00h na PIB Jundiaí
De 21 a 23/05/2027 - Acampamento de Missões Estaduais em Sumaré
Dia 29/05/2027 - Ensaio Geral de Louvor às 19:30h no Templo">${IBJP.escH(st.aiText || '')}</textarea>
          </div>
        </div>

        <div style="display:flex;gap:10px;align-items:center;justify-content:flex-end;margin-top:12px;flex-wrap:wrap">
          <button class="btn sm" id="btnAiSample"><i class="bi bi-magic"></i> Preencher Exemplo de Teste</button>
          <button class="btn pri" id="btnAiRun"><i class="bi bi-stars"></i> Analisar e Extrair Eventos</button>
        </div>
      </div>
      ${previewTable}
    `;
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 5. MENSAGENS, E-MAIL HTML, TELEGRAM E WHATSAPP EM 1 CLIQUE
  // ═══════════════════════════════════════════════════════════════════════════
  function isOrgEmailAutoEnabled() {
    const curSlug = (st.data && st.data.orgSlug) || IBJP.getOrgSlug();
    const inHub = ((st.data && st.data.orgs) || []).find(o => o.slug === curSlug);
    if (inHub) return Boolean(inHub.emailAutoEnabled);
    return Boolean(st.data && st.data.orgMeta && st.data.orgMeta.emailAutoEnabled);
  }

  function renderEmailControlBanner() {
    const enabled = isOrgEmailAutoEnabled();
    const short = (st.data && st.data.settings && st.data.settings.shortName) || IBJP.getOrgSlug().toUpperCase();
    const schs = (st.data && st.data.notificationSchedules) || [];
    const emailSch = schs.find(s => s.channel === 'email');
    const schOn = Boolean(emailSch && emailSch.active);
    const isSA = Boolean(st.user && st.user.isSuperAdmin);

    const statusBadge = enabled
      ? `<span class="badge ok" style="font-size:11.5px;padding:4px 9px"><i class="bi bi-envelope-check-fill"></i> E-mails Automáticos: ATIVADO (${IBJP.escH(short)})</span>`
      : `<span class="badge warn" style="font-size:11.5px;padding:4px 9px"><i class="bi bi-pause-circle-fill"></i> E-mails Automáticos: PAUSADO (${IBJP.escH(short)})</span>`;

    const subText = enabled
      ? (schOn
        ? 'Disparos de teste e resumo semanal agendado estão liberados para esta organização. Recuperação de senha (OTP) e envio manual de senha continuam sempre ativos.'
        : 'Disparos de teste estão liberados, mas o Resumo Semanal agendado está desligado (economiza cota). Recuperação de senha (OTP) e envio manual continuam sempre ativos.')
      : 'Somente recuperação de senha (código OTP) e envios manuais de senha pelo Admin estão ativos (ideal para economizar a cota gratuita de 100 e-mails/dia).';

    return `
      <div class="panel" style="margin-bottom:14px;border-left:4px solid ${enabled ? 'var(--ok)' : '#D97706'};padding:13px 16px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap">
          <div style="flex:1;min-width:240px">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">
              ${statusBadge}
              ${emailSch ? `<span class="badge ${schOn && enabled ? 'brand' : 'mut'}" style="font-size:11px"><i class="bi bi-calendar-week"></i> Resumo Semanal: ${schOn ? 'Ligado' : 'Desligado'}</span>` : ''}
            </div>
            <div style="font-size:12px;color:var(--mut);line-height:1.45">${subText}</div>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            ${isSA ? `
              <button class="btn ${enabled ? 'warn' : 'ok'} sm" id="btnToggleOrgEmail" title="Alterna em 1 clique os e-mails automáticos e de teste desta organização">
                <i class="bi bi-${enabled ? 'pause-circle' : 'play-circle-fill'}"></i> ${enabled ? 'Pausar E-mails Auto' : 'Ativar E-mails Auto'}
              </button>
            ` : ''}
            ${emailSch && can('manageMessages') ? `
              <button class="btn ${schOn ? '' : 'pri'} sm" id="btnToggleEmailSch" title="Liga ou desliga em 1 clique o resumo semanal automático por e-mail">
                <i class="bi bi-${schOn ? 'bell-slash' : 'bell-fill'}"></i> ${schOn ? 'Desligar Resumo Semanal' : 'Ligar Resumo Semanal'}
              </button>
            ` : ''}
          </div>
        </div>
      </div>
    `;
  }

  function renderMensagens() {
    const mins = st.data.ministries || [];
    const schs = st.data.notificationSchedules || [];
    const recs = st.data.recipients || [];
    const logs = st.data.notificationLogs || [];

    const tabs = [
      ['whatsapp', 'WhatsApp 1-Clique', 'whatsapp'],
      ['telao', 'Telão / Projetor (16:9)', 'easel2'],
      ['email', 'E-mail HTML', 'envelope-paper'],
      ['telegram', 'Telegram Automático', 'telegram'],
      ['agenda', 'Agendamentos & Histórico', 'clock-history']
    ];

    let inner = '';
    if (st.msgTab === 'whatsapp') {
      const zapTxt = IBJP.buildWhatsAppWeekText(st.data.events, st.data.settings, st.lookup, IBJP.todayISO());
      inner = `<div class="panel">
        <div class="panel-head">
          <h2><i class="bi bi-whatsapp" style="color:#16A34A"></i> Mensagem Pronta para o WhatsApp da Igreja</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <input id="inpZapDate" type="date" value="${IBJP.todayISO()}" style="padding:5px 9px;border:1px solid var(--borda);border-radius:8px;background:var(--input-bg)">
            <button class="btn sm" id="btnZapCopy"><i class="bi bi-clipboard"></i> Copiar Texto</button>
            <button class="btn zap sm" id="btnZapOpen"><i class="bi bi-whatsapp"></i> Abrir no WhatsApp</button>
          </div>
        </div>
        <textarea id="txtZapMsg" rows="13" style="width:100%;padding:12px;border:1.5px solid var(--borda);border-radius:12px;background:var(--input-bg);font-size:13px;line-height:1.55">${IBJP.escH(zapTxt)}</textarea>
      </div>`;
    } else if (st.msgTab === 'telao') {
      inner = `<div class="panel">
        <div class="panel-head">
          <h2><i class="bi bi-easel2" style="color:var(--brand)"></i> Slides para Projetor / Telão do Culto (Full HD 1920×1080)</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn pri sm" id="btnTelaoPng"><i class="bi bi-image"></i> Baixar PNG Full HD</button>
            <button class="btn sm" id="btnTelaoAll"><i class="bi bi-images"></i> Baixar 4 Slides (PNG)</button>
            <button class="btn ok sm" id="btnTelaoLive"><i class="bi bi-arrows-fullscreen"></i> Abrir Modo Telão</button>
          </div>
        </div>

        <div class="live-check ok" style="margin-bottom:12px">
          <i class="bi bi-display"></i> Gera imagens <strong>16:9 Full HD (1920×1080)</strong> prontas para colocar no <strong>Holyrics, EasyWorship, ProPresenter, PowerPoint ou OBS</strong>, ou projetar direto em tela cheia antes/depois do culto!
        </div>

        <div class="f-row" style="margin-bottom:12px">
          <div class="tabs-bar">
            ${[['combinado', '1. Semana + Mês + QR'], ['semana', '2. Avisos da Semana'], ['mes', '3. Destaques do Mês'], ['boasvindas', '4. Boas-Vindas & QR']].map(([k, lb]) =>
              `<button class="${st.telaoSlide === k ? 'on' : ''}" data-telao-slide="${k}">${lb}</button>`
            ).join('')}
          </div>
          <select id="selTelaoStyle" style="padding:6px 10px;border:1.5px solid var(--borda);border-radius:9px;background:var(--input-bg);font-size:12px">
            <option value="vinho" ${st.telaoStyle === 'vinho' ? 'selected' : ''}>Tema: Vinho IBJP (Projetor)</option>
            <option value="noite" ${st.telaoStyle === 'noite' ? 'selected' : ''}>Tema: Noite Escura</option>
            <option value="claro" ${st.telaoStyle === 'claro' ? 'selected' : ''}>Tema: Claro (Dia)</option>
          </select>
          <input id="inpTelaoDate" type="date" value="${IBJP.escH(st.telaoDate)}" style="padding:6px 9px;border:1.5px solid var(--borda);border-radius:9px;background:var(--input-bg);font-size:12px">
          <select id="selTelaoDays" style="padding:6px 10px;border:1.5px solid var(--borda);border-radius:9px;background:var(--input-bg);font-size:12px">
            <option value="7" ${st.telaoDays === 7 ? 'selected' : ''}>Semana (7 dias)</option>
            <option value="14" ${st.telaoDays === 14 ? 'selected' : ''}>Próximos 14 dias</option>
          </select>
          <label style="font-size:12px;display:inline-flex;align-items:center;gap:5px;cursor:pointer">
            <input id="chkTelaoExt" type="checkbox" ${st.telaoExt ? 'checked' : ''}> Agendas Externas
          </label>
        </div>

        <div class="f-group" style="margin-bottom:12px">
          <label>Aviso Extra de Última Hora no Rodapé / Destaque (opcional)</label>
          <input id="inpTelaoExtra" type="text" value="${IBJP.escH(st.telaoExtra)}" placeholder="Ex.: Hoje teremos almoço de comunhão após o culto! · Culto de Oração quarta às 20h">
        </div>

        <div style="background:#0B0D12;border-radius:14px;padding:12px;text-align:center;border:1px solid var(--borda)">
          <canvas id="adminTelaoCanvas" width="1920" height="1080" style="width:100%;max-width:980px;aspect-ratio:16/9;border-radius:10px;box-shadow:0 12px 36px rgba(0,0,0,.45)"></canvas>
        </div>
      </div>`;
    } else if (st.msgTab === 'email') {
      const emailAutoOn = isOrgEmailAutoEnabled();
      const defaultTestEmail = (st.user && st.user.email) || (recs[0] && recs[0].email) || '';
      inner = `${renderEmailControlBanner()}<div class="panel">
        <div class="panel-head">
          <h2><i class="bi bi-envelope-paper"></i> Prévia de E-mail HTML (Gmail &amp; Outlook)</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <select id="selEmProf" style="padding:6px 10px;border:1px solid var(--borda);border-radius:8px;background:var(--input-bg)">
              <option value="admin" ${st.emailProfile === 'admin' ? 'selected' : ''}>Perfil: Pastor / Secretaria (completo)</option>
              <option value="lider" ${st.emailProfile === 'lider' ? 'selected' : ''}>Perfil: Líder (por ministério)</option>
            </select>
            <select id="selEmMin" style="padding:6px 10px;border:1px solid var(--borda);border-radius:8px;background:var(--input-bg);display:${st.emailProfile === 'lider' ? 'inline-block' : 'none'}">
              ${mins.map(m => `<option value="${IBJP.escH(m.id)}" ${st.emailMinId === m.id ? 'selected' : ''}>${IBJP.escH(m.name)}</option>`).join('')}
            </select>
            <input id="inpEmTo" type="email" placeholder="E-mail para teste..." value="${IBJP.escH(defaultTestEmail)}" style="padding:6px 10px;border:1px solid var(--borda);border-radius:8px;background:var(--input-bg)">
            <button class="btn pri sm" id="btnSendEmTest" ${(!can('manageMessages') || !emailAutoOn) ? 'disabled' : ''} title="${!emailAutoOn ? 'Ative os E-mails Automáticos acima para enviar um teste' : 'Envia esta prévia para o e-mail informado'}"><i class="bi bi-send"></i> Enviar Teste</button>
          </div>
        </div>
        <iframe id="emFrame" class="preview-frame" title="Prévia do E-mail HTML"></iframe>
      </div>`;
    } else if (st.msgTab === 'telegram') {
      inner = `<div class="panel">
        <div class="panel-head">
          <h2><i class="bi bi-telegram" style="color:#0284C7"></i> Prévia &amp; Disparo do Telegram</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <select id="selTgKind" style="padding:6px 10px;border:1px solid var(--borda);border-radius:8px;background:var(--input-bg)">
              <option value="semana" ${st.tgKind === 'semana' ? 'selected' : ''}>Programação da Semana</option>
              <option value="dia" ${st.tgKind === 'dia' ? 'selected' : ''}>Lembrete do Dia</option>
              <option value="mes" ${st.tgKind === 'mes' ? 'selected' : ''}>Panorama do Mês</option>
              <option value="pendentes" ${st.tgKind === 'pendentes' ? 'selected' : ''}>Pré-agendamentos Pendentes</option>
            </select>
            <button class="btn pri sm" id="btnSendTgTest" ${!can('manageMessages') ? 'disabled' : ''}><i class="bi bi-send"></i> Enviar Teste no Telegram</button>
          </div>
        </div>
        <div id="tgPreviewBox" class="tg-preview">Carregando prévia...</div>
      </div>`;
    } else {
      inner = `
        ${renderEmailControlBanner()}
        <div class="panel" style="margin-bottom:14px">
          <div class="panel-head">
            <h2><i class="bi bi-clock-history"></i> Regras de Envio Automático Agendado</h2>
            ${can('manageMessages') ? '<button class="btn pri sm" id="btnSaveSch"><i class="bi bi-check2"></i> Salvar Agendamentos</button>' : ''}
          </div>
          <div class="tbl-wrap">
            <table class="tbl">
              <thead><tr><th>Ativo</th><th>Envio</th><th>Canal</th><th>Frequência</th><th>Dia</th><th>Hora</th><th>Público</th></tr></thead>
              <tbody>
                ${schs.map((sc, i) => `<tr>
                  <td><input type="checkbox" data-sch="${i}:active" ${sc.active ? 'checked' : ''} ${!can('manageMessages') ? 'disabled' : ''}></td>
                  <td><b>${IBJP.escH(sc.name)}</b><div style="font-size:11px;color:var(--mut)">${IBJP.escH(sc.description || '')}</div></td>
                  <td><span class="badge ${sc.channel === 'telegram' ? 'info' : 'brand'}">${IBJP.escH(sc.channel)}</span></td>
                  <td><select data-sch="${i}:frequency" ${!can('manageMessages') ? 'disabled' : ''}>${['Diária', 'Semanal', 'Mensal'].map(f => `<option ${sc.frequency === f ? 'selected' : ''}>${f}</option>`).join('')}</select></td>
                  <td><input type="text" data-sch="${i}:day" value="${IBJP.escH(sc.day)}" style="width:95px" ${!can('manageMessages') ? 'disabled' : ''}></td>
                  <td><input type="number" min="0" max="23" data-sch="${i}:hour" value="${sc.hour}" style="width:65px" ${!can('manageMessages') ? 'disabled' : ''}>h</td>
                  <td style="font-size:11.5px;color:var(--mut)">${IBJP.escH(sc.target || '')}</td>
                </tr>`).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="grid-2-eq">
          <div class="panel">
            <div class="panel-head">
              <h2><i class="bi bi-people"></i> Destinatários de E-mail</h2>
              ${can('manageMessages') ? '<button class="btn sm" id="btnAddRec"><i class="bi bi-plus"></i> Adicionar</button>' : ''}
            </div>
            ${recs.map((r, i) => `<div class="list-row">
              <div class="info"><b>${IBJP.escH(r.name)} <span class="badge mut">${IBJP.escH(r.role)}</span></b><small>${IBJP.escH(r.email)} ${r.ministryId ? '· ' + IBJP.escH(st.lookup.ministry(r.ministryId).name) : '· Visão Completa'}</small></div>
              ${can('manageMessages') ? `<button class="btn danger sm" data-del-rec="${i}"><i class="bi bi-trash"></i></button>` : ''}
            </div>`).join('') || '<div style="color:var(--mut);font-size:12px">Nenhum destinatário cadastrado.</div>'}
          </div>

          <div class="panel">
            <div class="panel-head"><h2><i class="bi bi-journal-check"></i> Histórico de Disparos</h2></div>
            ${logs.map(l => `<div class="list-row">
              <div class="info">
                <b>${IBJP.escH(l.title)} <span class="badge ${l.status === 'ok' ? 'ok' : 'warn'}">${IBJP.escH(l.status)}</span></b>
                <small>${new Date(l.at).toLocaleString('pt-BR')} · ${IBJP.escH(l.detail || '')}</small>
              </div>
            </div>`).join('') || '<div style="color:var(--mut);font-size:12px">Nenhum registro ainda.</div>'}
          </div>
        </div>
      `;
    }

    return `
      <div class="tabs-bar" style="margin-bottom:14px">
        ${tabs.map(([k, l, ic]) => `<button class="${st.msgTab === k ? 'on' : ''}" data-msg-tab="${k}"><i class="bi bi-${ic}"></i> ${l}</button>`).join('')}
      </div>
      ${inner}
    `;
  }

  async function bindMensagensEvents() {
    document.querySelectorAll('[data-msg-tab]').forEach(b => b.onclick = () => { st.msgTab = b.dataset.msgTab; renderPage(); });

    if ($('btnToggleOrgEmail')) {
      $('btnToggleOrgEmail').onclick = async () => {
        const curSlug = (st.data && st.data.orgSlug) || IBJP.getOrgSlug();
        const nextVal = !isOrgEmailAutoEnabled();
        try {
          const res = await IBJP.apiPost('update_org', { slug: curSlug, emailAutoEnabled: nextVal });
          if (res.orgMeta) res.orgMeta.emailAutoEnabled = nextVal;
          applyAppData(res);
          IBJP.toast(nextVal ? 'E-mails automáticos ATIVADOS para esta organização!' : 'E-mails automáticos PAUSADOS (OTP e senha manual continuam ativos).');
        } catch (err) { IBJP.toast(err.message, 'bad'); }
      };
    }

    if ($('btnToggleEmailSch')) {
      $('btnToggleEmailSch').onclick = async () => {
        const list = JSON.parse(JSON.stringify(st.data.notificationSchedules || []));
        const item = list.find(s => s.channel === 'email');
        if (!item) return;
        item.active = !item.active;
        try {
          const res = await IBJP.apiPost('save_settings', { notificationSchedules: list });
          applyAppData(res);
          IBJP.toast(item.active ? 'Resumo semanal por e-mail LIGADO.' : 'Resumo semanal por e-mail DESLIGADO.');
        } catch (err) { IBJP.toast(err.message, 'bad'); }
      };
    }

    if (st.msgTab === 'whatsapp') {
      $('inpZapDate').onchange = e => {
        $('txtZapMsg').value = IBJP.buildWhatsAppWeekText(st.data.events, st.data.settings, st.lookup, e.target.value);
      };
      $('btnZapCopy').onclick = () => {
        navigator.clipboard.writeText($('txtZapMsg').value).then(() => IBJP.toast('Mensagem copiada! Cole no grupo da igreja.'));
      };
      $('btnZapOpen').onclick = () => IBJP.openWhatsApp($('txtZapMsg').value);
    }

    if (st.msgTab === 'telao') {
      function telaoOpts(slideOverride) {
        return {
          slideType: slideOverride || st.telaoSlide,
          style: st.telaoStyle,
          refDate: st.telaoDate || IBJP.todayISO(),
          weekDays: st.telaoDays,
          includeExternal: st.telaoExt,
          extraNotice: st.telaoExtra,
          assetPrefix: '../'
        };
      }
      async function drawAdminTelao() {
        const cv = $('adminTelaoCanvas');
        if (!cv || !window.IBJPTelao) return;
        await document.fonts.ready;
        await IBJPTelao.renderSlide(cv, st.data, telaoOpts());
      }
      document.querySelectorAll('[data-telao-slide]').forEach(b => b.onclick = () => {
        st.telaoSlide = b.dataset.telaoSlide;
        document.querySelectorAll('[data-telao-slide]').forEach(x => x.classList.toggle('on', x.dataset.telaoSlide === st.telaoSlide));
        drawAdminTelao();
      });
      $('selTelaoStyle').onchange = e => { st.telaoStyle = e.target.value; drawAdminTelao(); };
      $('inpTelaoDate').onchange = e => { st.telaoDate = e.target.value; drawAdminTelao(); };
      $('selTelaoDays').onchange = e => { st.telaoDays = Number(e.target.value) || 7; drawAdminTelao(); };
      $('chkTelaoExt').onchange = e => { st.telaoExt = e.target.checked; drawAdminTelao(); };
      $('inpTelaoExtra').oninput = e => { st.telaoExtra = e.target.value; drawAdminTelao(); };

      $('btnTelaoPng').onclick = () => {
        const short = (st.data.settings && st.data.settings.shortName) || 'IBJP';
        IBJPTelao.downloadCanvasPNG($('adminTelaoCanvas'), `Telao-${short}-${st.telaoSlide}-${st.telaoDate}.png`);
        IBJP.toast('Imagem Full HD (1920×1080) baixada!');
      };
      $('btnTelaoAll').onclick = async () => {
        const short = (st.data.settings && st.data.settings.shortName) || 'IBJP';
        const slides = ['combinado', 'semana', 'mes', 'boasvindas'];
        const tmp = document.createElement('canvas');
        for (const sl of slides) {
          await IBJPTelao.renderSlide(tmp, st.data, telaoOpts(sl));
          IBJPTelao.downloadCanvasPNG(tmp, `Telao-${short}-${sl}-${st.telaoDate}.png`);
          await new Promise(r => setTimeout(r, 250));
        }
        IBJP.toast('4 slides Full HD (1920×1080) gerados!');
      };
      $('btnTelaoLive').onclick = () => {
        const qs = new URLSearchParams({
          slide: st.telaoSlide, style: st.telaoStyle, date: st.telaoDate,
          days: String(st.telaoDays), ext: st.telaoExt ? '1' : '0', extra: st.telaoExtra
        }).toString();
        window.open(IBJP.withOrg('../telao/?' + qs), '_blank', 'noopener');
      };
      drawAdminTelao();
    }

    if (st.msgTab === 'email') {
      async function loadEmailPrev() {
        try {
          const r = await IBJP.apiPost('preview_email', { profile: st.emailProfile, ministryId: st.emailMinId });
          $('emFrame').srcdoc = r.html;
        } catch (err) { IBJP.toast(err.message, 'bad'); }
      }
      $('selEmProf').onchange = e => { st.emailProfile = e.target.value; if (!st.emailMinId && st.data.ministries[0]) st.emailMinId = st.data.ministries[0].id; renderPage(); };
      if ($('selEmMin')) $('selEmMin').onchange = e => { st.emailMinId = e.target.value; loadEmailPrev(); };
      $('btnSendEmTest').onclick = async () => {
        try {
          const r = await IBJP.apiPost('send_test_email', { to: $('inpEmTo').value, profile: st.emailProfile, ministryId: st.emailMinId });
          if (r.notificationLogs) st.data.notificationLogs = r.notificationLogs;
          IBJP.toast(r.message || 'E-mail de teste enviado!');
        } catch (err) { IBJP.toast(err.message, 'bad'); }
      };
      loadEmailPrev();
    }

    if (st.msgTab === 'telegram') {
      async function loadTgPrev() {
        try {
          const r = await IBJP.apiPost('preview_telegram', { kind: st.tgKind });
          $('tgPreviewBox').textContent = r.text;
        } catch (err) { $('tgPreviewBox').textContent = 'Erro: ' + err.message; }
      }
      $('selTgKind').onchange = e => { st.tgKind = e.target.value; loadTgPrev(); };
      $('btnSendTgTest').onclick = async () => {
        try {
          const r = await IBJP.apiPost('send_test_telegram', { kind: st.tgKind });
          if (r.notificationLogs) st.data.notificationLogs = r.notificationLogs;
          IBJP.toast(r.message || 'Telegram de teste enviado!');
        } catch (err) { IBJP.toast(err.message, 'bad'); }
      };
      loadTgPrev();
    }

    if (st.msgTab === 'agenda' && can('manageMessages')) {
      $('btnSaveSch').onclick = async () => {
        const list = JSON.parse(JSON.stringify(st.data.notificationSchedules || []));
        document.querySelectorAll('[data-sch]').forEach(el => {
          const [idx, field] = el.dataset.sch.split(':');
          list[+idx][field] = el.type === 'checkbox' ? el.checked : (field === 'hour' ? Number(el.value) : el.value);
        });
        try {
          const res = await IBJP.apiPost('save_settings', { notificationSchedules: list });
          applyAppData(res);
          IBJP.toast('Agendamentos salvos!');
        } catch (err) { IBJP.toast(err.message, 'bad'); }
      };
      $('btnAddRec').onclick = async () => {
        const name = prompt('Nome do destinatário (ex.: Pastor Titular):');
        if (!name) return;
        const email = prompt('E-mail:');
        if (!email) return;
        const role = prompt('Papel (Pastor / Secretaria / Líder):', 'Líder') || 'Líder';
        const recs = (st.data.recipients || []).concat([{ id: 'rec-' + Date.now(), name, email, role, ministryId: '', active: true }]);
        const res = await IBJP.apiPost('save_settings', { recipients: recs });
        applyAppData(res);
        IBJP.toast('Destinatário adicionado!');
      };
      document.querySelectorAll('[data-del-rec]').forEach(b => b.onclick = async () => {
        const recs = (st.data.recipients || []).filter((_, i) => i !== Number(b.dataset.delRec));
        const res = await IBJP.apiPost('save_settings', { recipients: recs });
        applyAppData(res);
        IBJP.toast('Destinatário removido.');
      });
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 6. CONFIGURAÇÕES WHITE-LABEL (PERFIS DINÂMICOS & PERMISSÕES)
  // ═══════════════════════════════════════════════════════════════════════════
  const PERM_COLS = [
    ['viewInternal', 'Ver Internos'],
    ['createEvents', 'Pré-agendar'],
    ['approveEvents', 'Aprovar / Editar Todos'],
    ['importAI', 'Importar IA'],
    ['manageMessages', 'Avisos & Telão'],
    ['viewAudit', 'Auditoria'],
    ['manageSettings', 'Configurações'],
    ['manageUsers', 'Usuários / Perfis']
  ];

  function renderConfig() {
    const s = st.data.settings || {};
    const integ = s.integrations || {};
    const allTabs = [
      ['identidade', 'Identidade & Cores', 'building', canManageSettings()],
      ['ministerios', 'Ministérios', 'diagram-3', canManageSettings()],
      ['espacos', 'Espaços Físicos', 'door-open', canManageSettings()],
      ['camadas', 'Agendas Externas', 'layers', canManageSettings()],
      ['usuarios', 'Usuários & Perfis', 'people', canManageUsers()],
      ['integracoes', 'IA, Telegram & GAS', 'plug', canManageSettings()]
    ].filter(t => t[3]);
    if (!allTabs.some(t => t[0] === st.cfgTab) && allTabs.length) st.cfgTab = allTabs[0][0];
    const tabs = allTabs;

    let inner = '';
    if (st.cfgTab === 'identidade') {
      const mThemes = s.monthlyThemes || {};
      inner = `<div class="panel">
        <div class="panel-head">
          <h2>Identidade da Igreja (Padrão White-Label)</h2>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn sm" data-preset="#8B1E1A:#58100E:#DF5A2B">Vinho IBJP</button>
            <button type="button" class="btn sm" data-preset="#005A9C:#003560:#00A0DC">Azul Marinho</button>
            <button type="button" class="btn sm" data-preset="#166534:#0D4221:#16A34A">Verde Esperança</button>
            <button type="button" class="btn sm" data-preset="#374151:#1F2937:#64748B">Grafite</button>
            <button type="button" class="btn sm" data-preset="#18181B:#09090B:#D97706">Dark</button>
            <button type="button" class="btn pri sm" id="btnSaveId"><i class="bi bi-check2"></i> Salvar Identidade</button>
          </div>
        </div>
        <div class="form-grid">
          <div class="f-group"><label>Nome da Igreja</label><input id="cfgName" value="${IBJP.escH(s.churchName || '')}"></div>
          <div class="f-group"><label>Sigla</label><input id="cfgShort" value="${IBJP.escH(s.shortName || '')}"></div>
          <div class="f-group"><label>Cidade / UF</label><input id="cfgCity" value="${IBJP.escH(s.cityState || '')}" placeholder="Ex.: Várzea Paulista/SP"></div>
          <div class="f-group"><label>Subtítulo / Slogan</label><input id="cfgTag" value="${IBJP.escH(s.tagline || '')}"></div>
          <div class="f-group full"><label>Endereço Completo (exibido no App Público, Cartaz A4 e Telão)</label><input id="cfgAddr" value="${IBJP.escH(s.address || '')}" placeholder="Ex.: Rua ..., nº ..., Jardim Paulista — Várzea Paulista/SP · CEP ..."></div>
          <div class="f-group full"><label>Horários dos Cultos Fixos (opcional — exibido no App e no Telão)</label><input id="cfgRegSvc" value="${IBJP.escH(s.regularServices || '')}" placeholder="Ex.: Domingos: 09h (EBD) e 19h (Culto) · Quartas: 20h (Oração)"></div>
          <div class="f-group"><label>Telefone / WhatsApp Público (opcional)</label><input id="cfgPhone" value="${IBJP.escH(s.phone || '')}" placeholder="Ex.: (11) 99999-9999"></div>
          <div class="f-group"><label>E-mail Público da Igreja (opcional)</label><input id="cfgPubEmail" type="email" value="${IBJP.escH(s.publicEmail || '')}" placeholder="Ex.: contato@ibjp.org.br"></div>
          <div class="f-group full"><label>Versículo / Assinatura Institucional</label><input id="cfgVerse" value="${IBJP.escH(s.verse || '')}"></div>
          <div class="f-group full"><label>URL Pública do App (usada no QR Code, WhatsApp, E-mail e Telegram)</label><input id="cfgPubUrl" placeholder="https://ibjp-agenda.github.io/" value="${IBJP.escH(s.publicUrl || '')}"></div>
          <div class="f-group"><label>Cor Principal</label><input id="cfgPri" type="color" value="${IBJP.escH(s.primaryColor || '#8B1E1A')}" style="height:40px;padding:3px"></div>
          <div class="f-group"><label>Cor Escura (Gradiente / Sidebar)</label><input id="cfgDark" type="color" value="${IBJP.escH(s.primaryDark || '#58100E')}" style="height:40px;padding:3px"></div>
          <div class="f-group"><label>Cor de Acento</label><input id="cfgAcc" type="color" value="${IBJP.escH(s.accentColor || '#DF5A2B')}" style="height:40px;padding:3px"></div>
          <div class="f-group">
            <label>Trocar Logo da Igreja (PNG/JPG)</label>
            <input id="cfgLogoFile" type="file" accept="image/*">
          </div>
        </div>

        <h3 style="margin:18px 0 8px;font-size:12px;text-transform:uppercase;color:var(--mut)">Temas Mensais (CBB / Igreja Local)</h3>
        <div class="form-grid">
          ${IBJP.MESES.map((mn, i) => `<div class="f-group"><label>${mn}</label><input data-mtheme="${i + 1}" value="${IBJP.escH(mThemes[String(i + 1)] || '')}"></div>`).join('')}
        </div>
      </div>`;
    } else if (st.cfgTab === 'ministerios') {
      inner = `<div class="panel">
        <div class="panel-head">
          <h2>Departamentos / Ministérios Locais</h2>
          <div style="display:flex;gap:8px">
            <button class="btn sm" id="btnAddMin"><i class="bi bi-plus"></i> Novo Ministério</button>
            <button class="btn pri sm" id="btnSaveMin"><i class="bi bi-check2"></i> Salvar Ministérios</button>
          </div>
        </div>
        <div class="tbl-wrap"><table class="tbl">
          <thead><tr><th>Cor</th><th>Nome</th><th>Líder Responsável</th><th>Crítico (Mídia/Louvor)</th><th>Ativo</th><th></th></tr></thead>
          <tbody>
            ${(st.data.ministries || []).map((m, i) => `<tr>
              <td><input type="color" data-min="${i}:color" value="${IBJP.escH(m.color || '#8B1E1A')}" style="width:42px;height:30px;padding:2px"></td>
              <td><input type="text" data-min="${i}:name" value="${IBJP.escH(m.name)}" style="min-width:190px;width:100%"></td>
              <td><input type="text" data-min="${i}:leader" value="${IBJP.escH(m.leader || '')}" style="min-width:160px;width:100%"></td>
              <td style="text-align:center"><input type="checkbox" data-min="${i}:critical" ${m.critical ? 'checked' : ''}></td>
              <td style="text-align:center"><input type="checkbox" data-min="${i}:active" ${m.active !== false ? 'checked' : ''}></td>
              <td><button class="btn danger sm" data-del-min="${i}"><i class="bi bi-trash"></i></button></td>
            </tr>`).join('')}
          </tbody>
        </table></div>
      </div>`;
    } else if (st.cfgTab === 'espacos') {
      inner = `<div class="panel">
        <div class="panel-head">
          <h2>Espaços / Ambientes Físicos</h2>
          <div style="display:flex;gap:8px">
            <button class="btn sm" id="btnAddSp"><i class="bi bi-plus"></i> Novo Espaço</button>
            <button class="btn pri sm" id="btnSaveSp"><i class="bi bi-check2"></i> Salvar Espaços</button>
          </div>
        </div>
        <div class="tbl-wrap"><table class="tbl">
          <thead><tr><th>Nome do Espaço</th><th>Capacidade</th><th>Exclusivo (alerta conflito vermelho)</th><th>Ativo</th><th></th></tr></thead>
          <tbody>
            ${(st.data.spaces || []).map((sp, i) => `<tr>
              <td><input type="text" data-sp="${i}:name" value="${IBJP.escH(sp.name)}" style="min-width:220px;width:100%"></td>
              <td><input type="number" data-sp="${i}:capacity" value="${sp.capacity || 0}" style="width:90px"></td>
              <td style="text-align:center"><input type="checkbox" data-sp="${i}:exclusive" ${sp.exclusive ? 'checked' : ''}></td>
              <td style="text-align:center"><input type="checkbox" data-sp="${i}:active" ${sp.active !== false ? 'checked' : ''}></td>
              <td><button class="btn danger sm" data-del-sp="${i}"><i class="bi bi-trash"></i></button></td>
            </tr>`).join('')}
          </tbody>
        </table></div>
      </div>`;
    } else if (st.cfgTab === 'camadas') {
      const apiBase = IBJP.resolveApiBase();
      const curOrgSlug = (st.data && st.data.orgSlug) || IBJP.getOrgSlug();
      const myFeedUrl = apiBase.startsWith('http')
        ? `${apiBase}${apiBase.includes('?') ? '&' : '?'}action=public&org=${encodeURIComponent(curOrgSlug)}`
        : `${window.location.origin}${apiBase}?action=public&org=${encodeURIComponent(curOrgSlug)}`;
      const isLocalSim = st.data && st.data.mode === 'local-simulator';
      inner = `<div class="panel">
        <div class="panel-head">
          <h2>Camadas &amp; Feeds Cooperativos (Igreja Local, Associação, Convenção e Coirmãs)</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn sm" id="btnAddLay"><i class="bi bi-plus"></i> Nova Camada</button>
            <button class="btn ok sm" id="btnSyncAllFeeds"><i class="bi bi-arrow-repeat"></i> Sincronizar Feeds Agora</button>
            <button class="btn pri sm" id="btnSaveLay"><i class="bi bi-check2"></i> Salvar Camadas</button>
          </div>
        </div>

        <div class="live-check ok" style="margin-bottom:12px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
            <div>
              <strong><i class="bi bi-broadcast"></i> Integração Federada (Associação → Igrejas):</strong><br>
              Marque <strong>★ Principal</strong> na camada "dona da casa". Nas camadas externas, cole o link de feed público (<code>?action=public</code> de outro calendário igual a este ou um link <code>.ics</code> do Google Calendar) para puxar os eventos automaticamente sem mexer na sua agenda local!
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap">
              <button type="button" class="btn sm" id="btnCopyMyFeed"><i class="bi bi-clipboard"></i> Copiar Meu Link de Feed</button>
              ${isLocalSim ? '<button type="button" class="btn sm" id="btnFillDemoFeed"><i class="bi bi-magic"></i> Testar Feed Demo ABREJUND</button>' : ''}
            </div>
          </div>
          <div style="margin-top:6px;font-size:11px;opacity:.85">Seu feed público (para compartilhar com igrejas/parceiros): <code>${IBJP.escH(myFeedUrl)}</code></div>
        </div>

        <div class="tbl-wrap"><table class="tbl">
          <thead><tr>
            <th>★ Principal</th><th>Cor</th><th>Sigla / Chip</th><th>Nome Completo</th><th>URL de Sincronização (Feed JSON ou .ics)</th><th>Última Sincr.</th><th>Ativa</th><th></th>
          </tr></thead>
          <tbody>
            ${(st.data.layers || []).map((l, i) => `<tr>
              <td style="text-align:center"><input type="radio" name="primaryLayer" data-lay-pri="${i}" ${l.isPrimary ? 'checked' : ''} title="Marcar como camada dona da casa"></td>
              <td><input type="color" data-lay="${i}:color" value="${IBJP.escH(l.color || '#1D4ED8')}" style="width:40px;height:30px;padding:2px"></td>
              <td><input type="text" data-lay="${i}:short" value="${IBJP.escH(l.short || l.id)}" style="width:95px"></td>
              <td><input type="text" data-lay="${i}:name" value="${IBJP.escH(l.name)}" style="min-width:155px"></td>
              <td><input type="text" data-lay="${i}:feedUrl" value="${IBJP.escH(l.feedUrl || '')}" ${l.isPrimary ? 'disabled placeholder="(Camada principal local)"' : 'placeholder="hub://abrejund, hub://opbb, https://...?action=public ou .ics"'} style="min-width:230px;width:100%"></td>
              <td style="font-size:11px;white-space:nowrap;color:var(--mut)">${l.lastSyncAt ? `${l.lastSyncCount || 0} ev. · ${new Date(l.lastSyncAt).toLocaleDateString('pt-BR')}` : 'Manual'}</td>
              <td style="text-align:center"><input type="checkbox" data-lay="${i}:active" ${l.active !== false ? 'checked' : ''}></td>
              <td style="white-space:nowrap">
                ${!l.isPrimary && l.feedUrl ? `<button class="btn sm" data-sync-one="${IBJP.escH(l.id)}" title="Sincronizar somente esta camada"><i class="bi bi-arrow-repeat"></i></button>` : ''}
                ${!l.isPrimary ? `<button class="btn danger sm" data-clear-manual="${IBJP.escH(l.id)}" title="Limpar eventos manuais antigos desta camada externa (evita duplicidades)"><i class="bi bi-eraser"></i></button>` : ''}
              </td>
            </tr>`).join('')}
          </tbody>
        </table></div>
      </div>`;
    } else if (st.cfgTab === 'usuarios') {
      const rolesList = st.data.roles || [];
      inner = `
      <div class="panel" style="margin-bottom:14px">
        <div class="panel-head">
          <h2><i class="bi bi-shield-check"></i> Perfis de Acesso &amp; Permissões (Menu Dinâmico)</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn sm" id="btnAddRole"><i class="bi bi-plus"></i> Novo Perfil</button>
            <button class="btn pri sm" id="btnSaveRoles"><i class="bi bi-check2"></i> Salvar Perfis</button>
          </div>
        </div>
        <div class="live-check ok" style="margin-bottom:10px">
          <i class="bi bi-sliders"></i> <strong>Personalize o que cada perfil enxerga no menu lateral:</strong> desmarque o que o perfil não usa (ex.: deixe o perfil <em>Pastor</em> sem menus técnicos, ou <em>Mídia</em> só com Telão e Avisos).
        </div>
        <div class="tbl-wrap"><table class="tbl">
          <thead><tr>
            <th>Perfil</th>
            ${PERM_COLS.map(([, lb]) => `<th style="text-align:center;font-size:9.5px">${lb}</th>`).join('')}
            <th></th>
          </tr></thead>
          <tbody>
            ${rolesList.map((r, ri) => `<tr>
              <td style="min-width:190px">
                <input type="text" data-role-f="${ri}:name" value="${IBJP.escH(r.name)}" style="width:100%;font-weight:600;margin-bottom:3px">
                <input type="text" data-role-f="${ri}:description" value="${IBJP.escH(r.description || '')}" placeholder="Descrição curta..." style="width:100%;font-size:11px;color:var(--mut)">
              </td>
              ${PERM_COLS.map(([pk]) => {
                const locked = r.id === 'admin' && ['manageUsers', 'manageSettings', 'approveEvents', 'viewAudit'].includes(pk);
                return `<td style="text-align:center"><input type="checkbox" data-role-p="${ri}:${pk}" ${r.perms && r.perms[pk] ? 'checked' : ''} ${locked ? 'disabled title="Obrigatório no Administrador Geral"' : ''}></td>`;
              }).join('')}
              <td>${r.system ? '<span class="badge mut">Fixo</span>' : `<button class="btn danger sm" data-del-role="${ri}" title="Remover perfil"><i class="bi bi-trash"></i></button>`}</td>
            </tr>`).join('')}
          </tbody>
        </table></div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h2>Usuários Cadastrados (Senhas Criptografadas)</h2>
          <div style="display:flex;gap:8px">
            <button class="btn sm" id="btnAddUsr"><i class="bi bi-person-plus"></i> Novo Usuário</button>
            <button class="btn pri sm" id="btnSaveUsr"><i class="bi bi-check2"></i> Salvar Usuários</button>
          </div>
        </div>
        <div class="live-check ok" style="margin-bottom:12px">
          <i class="bi bi-shield-lock"></i> <strong>1º acesso e convite pronto:</strong> clique em <strong>+ Novo Usuário</strong> para definir a senha de 1º acesso e já gerar a mensagem pronta (WhatsApp / Copiar / E-mail), ou clique em <strong>Enviar / Resetar</strong> em um usuário existente.
        </div>
        <div class="tbl-wrap"><table class="tbl">
          <thead><tr><th>Nome</th><th>Login</th><th>E-mail (p/ recuperação)</th><th>Perfil</th><th>Departamentos (se restrito)</th><th>Segurança / Último Acesso</th><th>Ativo</th><th>Acesso &amp; Convite</th></tr></thead>
          <tbody>
            ${(() => {
              const allU = st.data.users || [];
              const me = st.data.user || {};
              const myId = me.id || me.userId || '';
              const myLogin = String(me.login || '').toLowerCase();
              const isSelfRow = u => Boolean((myId && u.id === myId) || (myLogin && String(u.login || '').toLowerCase() === myLogin));
              const bySeed = allU.find(x => x.isSuperAdmin && /^(u-super-admin|u-admin-|u-opbb-admin|u-cbesp-admin)/.test(String(x.id || '')));
              const byAdminLogin = allU.find(x => x.isSuperAdmin && String(x.login || '').toLowerCase() === 'admin');
              const firstSuper = bySeed || byAdminLogin || allU.find(x => x.isSuperAdmin);
              const founderId = (bySeed || byAdminLogin || allU.find(x => x.isFounder) || firstSuper || {}).id || '';
              const isMeFounder = Boolean((founderId && myId && myId === founderId) || (firstSuper && isSelfRow(firstSuper)));
              return allU.map((u, i) => {
              const isMe = isSelfRow(u);
              const isRowFounder = Boolean(founderId ? (u.id === founderId) : u.isFounder);
              const isOther = !isMe;
              const isProtectedOther = Boolean(u.isSuperAdmin && isOther && !(isMeFounder && !isRowFounder));
              const isLockedSelf = Boolean(isRowFounder && isMe);
              const dis = isProtectedOther ? 'disabled' : '';
              const canDeleteUsr = isOther && !isProtectedOther && !isRowFounder;
              return `<tr style="${u.isSuperAdmin ? 'background:color-mix(in srgb,var(--brand) 6%,transparent)' : ''}">
              <td>
                <input type="text" data-usr="${i}:name" value="${IBJP.escH(u.name)}" ${dis} style="min-width:140px">
                ${isRowFounder ? '<div style="margin-top:3px"><span class="badge brand" style="font-size:10px"><i class="bi bi-shield-fill-check"></i> Super-Admin Dev (Protegido)</span></div>' : (u.isSuperAdmin ? '<div style="margin-top:3px"><span class="badge info" style="font-size:10px"><i class="bi bi-shield-check"></i> Super-Admin do Hub</span></div>' : '')}
              </td>
              <td><input type="text" data-usr="${i}:login" value="${IBJP.escH(u.login)}" ${dis} style="width:92px"></td>
              <td><input type="email" data-usr="${i}:email" value="${IBJP.escH(u.email || '')}" ${dis} style="min-width:155px"></td>
              <td><select data-usr="${i}:role" ${(isProtectedOther || isLockedSelf) ? 'disabled' : ''}>${rolesList.map(r => `<option value="${IBJP.escH(r.id)}" ${u.role === r.id ? 'selected' : ''}>${IBJP.escH(r.name)}</option>`).join('')}</select></td>
              <td><input type="text" data-usr="${i}:ministryIds" value="${IBJP.escH((u.ministryIds || []).join(', '))}" ${dis} placeholder="teens, jovens" style="width:120px"></td>
              <td style="font-size:11px;white-space:nowrap">
                ${u.mustChangePassword ? '<span class="badge warn">⏳ Troca no 1º acesso</span>' : '<span class="badge ok">🔐 Hash protegido</span>'}
                <div style="color:var(--mut);margin-top:2px">${u.lastLoginAt ? 'Último: ' + new Date(u.lastLoginAt).toLocaleDateString('pt-BR') : 'Ainda não acessou'}</div>
              </td>
              <td style="text-align:center"><input type="checkbox" data-usr="${i}:active" ${u.active !== false ? 'checked' : ''} ${(isProtectedOther || isLockedSelf) ? 'disabled title="Conta Super-Admin Dev não pode ser desativada"' : ''}></td>
              <td style="white-space:nowrap">
                ${isProtectedOther
                  ? '<span class="badge mut" title="Somente o Super-Admin Dev pode gerenciar esta conta"><i class="bi bi-lock-fill"></i> Protegido</span>'
                  : `<div style="display:flex;gap:5px;align-items:center">
                      <button class="btn pri sm" data-reset-usr="${IBJP.escH(u.id)}" title="Definir/gerar senha temporária e abrir mensagem pronta"><i class="bi bi-send"></i> Enviar / Resetar</button>
                      ${canDeleteUsr ? `<button class="btn danger sm" data-del-usr="${IBJP.escH(u.id)}" title="Excluir este usuário permanentemente"><i class="bi bi-trash"></i></button>` : ''}
                    </div>`}
              </td>
            </tr>`;
            }).join('');
            })()}
          </tbody>
        </table></div>
      </div>`;
    } else {
      inner = `<div class="panel">
        <div class="panel-head">
          <h2>Integrações Seguras (Gemini IA, Telegram, E-mail &amp; Google Apps Script)</h2>
          <button class="btn pri sm" id="btnSaveInteg"><i class="bi bi-check2"></i> Salvar Integrações</button>
        </div>
        <div class="live-check ok" style="margin-bottom:14px">
          <i class="bi bi-shield-lock"></i> As chaves secretas (Gemini API e Token do Telegram) são gravadas exclusivamente no servidor/Google Apps Script e <strong>nunca</strong> são expostas no App Público da membresia.
        </div>
        <div class="form-grid">
          ${isSuperAdmin() ? `
            <div class="f-group">
              <label><i class="bi bi-shield-lock"></i> Gemini API Key — Exclusivo Super-Admin (${integ.geminiApiKeyConfigured ? '✅ Configurada no Hub' : '⏳ Não configurada'})</label>
              <input id="cfgGemKey" type="password" placeholder="Cole sua chave gratuita AIza... (deixe vazio para manter)">
              <div style="font-size:11px;color:var(--mut);margin-top:4px">Configurada uma única vez, atende todo o Hub (ABREJUND, IBJP, OPBB, CBESP e igrejas filhas).</div>
            </div>
            <div class="f-group">
              <label>Modelo Gemini (Camada Gratuita)</label>
              <select id="cfgGemModel">
                ${[
                  ['auto', '⚡ Automático — Melhor Flash Gratuito Ativo (Recomendado)'],
                  ['gemini-3.5-flash-lite', 'Gemini 3.5 Flash-Lite (Mais leve · Gratuito)'],
                  ['gemini-3.8-flash', 'Gemini 3.8 Flash (Mais completo · Gratuito)'],
                  ['gemini-3.6-flash', 'Gemini 3.6 Flash (Estável)'],
                  ['gemini-3.1-flash-lite', 'Gemini 3.1 Flash-Lite (Econômico)'],
                  ['gemini-2.5-flash', 'Gemini 2.5 Flash (Legado)']
                ].map(([val, lbl]) => `<option value="${val}" ${(integ.geminiModel || 'auto') === val ? 'selected' : ''}>${lbl}</option>`).join('')}
              </select>
              <div style="font-size:11px;color:var(--mut);margin-top:4px">No modo <strong>Automático</strong>, se algum modelo sair do ar ou atingir limite, o sistema troca sozinho para o próximo Flash ativo (e descobre novos modelos automaticamente).</div>
            </div>
          ` : `
            <div class="f-group full">
              <div class="live-check ${integ.geminiApiKeyConfigured ? 'ok' : 'warn'}" style="margin:0">
                <i class="bi bi-lock-fill"></i>
                <div>
                  <strong>Gemini IA (Gerenciada pelo Super-Admin do Hub):</strong>
                  ${integ.geminiApiKeyConfigured
                    ? '✅ Ativa e pronta para uso em <strong>Importar com IA</strong> (leitura de PDFs, fotos de cartaz e textos).'
                    : '⏳ Aguardando ativação pelo Super-Admin da ABREJUND. Enquanto isso, texto colado e CSV já funcionam normalmente.'}
                </div>
              </div>
            </div>
          `}
          <div class="f-group">
            <label>Telegram Bot Token (${integ.telegramBotConfigured ? '✅ Configurado' : '⏳ Não configurado'})</label>
            <input id="cfgTgTok" type="password" placeholder="123456:ABC-DEF... (deixe vazio para manter)">
          </div>
          <div class="f-group">
            <label>Telegram Chat ID (Grupo ou Canal da Igreja)</label>
            <input id="cfgTgChat" type="text" value="${IBJP.escH(integ.telegramChatId || '')}" placeholder="Ex.: -1001234567890">
          </div>
          <div class="f-group">
            <label>Nome do Remetente nos E-mails</label>
            <input id="cfgEmName" type="text" value="${IBJP.escH(integ.emailFromName || 'Secretaria IBJP')}">
          </div>
          <div class="f-group">
            <label>Rodapé Padrão do WhatsApp</label>
            <input id="cfgZapFoot" type="text" value="${IBJP.escH(integ.whatsappFooter || '')}">
          </div>
          <div class="f-group full">
            <label>URL da API do Google Apps Script (/exec) — opcional para conectar este navegador ao GAS em produção</label>
            <input id="cfgGasUrl" type="url" value="${IBJP.escH(localStorage.getItem('ibjp-api-url') || '')}" placeholder="Vazio = usa o simulador local (/api) ou site/shared/config.js">
          </div>
        </div>
      </div>`;
    }

    return `
      <div class="tabs-bar" style="margin-bottom:14px;flex-wrap:wrap">
        ${tabs.map(([k, l, ic]) => `<button class="${st.cfgTab === k ? 'on' : ''}" data-cfg-tab="${k}"><i class="bi bi-${ic}"></i> ${l}</button>`).join('')}
      </div>
      ${inner}
    `;
  }

  function bindConfigEvents() {
    document.querySelectorAll('[data-cfg-tab]').forEach(b => b.onclick = () => { st.cfgTab = b.dataset.cfgTab; renderPage(); });

    async function runBusyBtn(btnId, busyLabel, fn) {
      const btn = $(btnId);
      const origHtml = btn ? btn.innerHTML : '';
      if (btn) { btn.disabled = true; btn.innerHTML = `<i class="bi bi-hourglass-split"></i> ${busyLabel || 'Salvando...'}`; }
      try {
        await fn();
      } catch (err) {
        IBJP.toast((err && err.message) || 'Erro ao salvar.', 'bad');
      } finally {
        if (btn && document.body.contains(btn)) { btn.disabled = false; btn.innerHTML = origHtml; }
      }
    }

    if (st.cfgTab === 'identidade') {
      document.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => {
        const [pri, dark, acc] = b.dataset.preset.split(':');
        $('cfgPri').value = pri; $('cfgDark').value = dark; $('cfgAcc').value = acc;
        IBJP.applyBranding({ primaryColor: pri, primaryDark: dark, accentColor: acc });
      });
      let uploadedLogo = null;
      $('cfgLogoFile').onchange = e => {
        const f = e.target.files[0]; if (!f) return;
        const rd = new FileReader();
        rd.onload = () => { uploadedLogo = rd.result; IBJP.toast('Logo carregado! Clique em Salvar Identidade.'); };
        rd.readAsDataURL(f);
      };
      $('btnSaveId').onclick = () => runBusyBtn('btnSaveId', 'Salvando na nuvem...', async () => {
        const monthlyThemes = {};
        document.querySelectorAll('[data-mtheme]').forEach(el => { monthlyThemes[el.dataset.mtheme] = el.value.trim(); });
        let pubUrlVal = $('cfgPubUrl').value.trim();
        if (/\/admin(\/|\?|$)/i.test(pubUrlVal)) {
          pubUrlVal = pubUrlVal.replace(/\/admin(\/|\?|$)/i, (_, sep) => sep === '?' ? '/?' : '/');
          $('cfgPubUrl').value = pubUrlVal;
        }
        const patch = {
          churchName: $('cfgName').value.trim(),
          shortName: $('cfgShort').value.trim(),
          cityState: $('cfgCity').value.trim(),
          address: $('cfgAddr').value.trim(),
          regularServices: $('cfgRegSvc').value.trim(),
          phone: $('cfgPhone').value.trim(),
          publicEmail: $('cfgPubEmail').value.trim(),
          tagline: $('cfgTag').value.trim(),
          verse: $('cfgVerse').value.trim(),
          publicUrl: pubUrlVal,
          primaryColor: $('cfgPri').value,
          primaryDark: $('cfgDark').value,
          accentColor: $('cfgAcc').value,
          monthlyThemes
        };
        if (uploadedLogo) { patch.logoLight = uploadedLogo; patch.logoSquare = uploadedLogo; }
        const res = await IBJP.apiPost('save_settings', { settings: patch });
        applyAppData(res);
        IBJP.toast('Identidade e paleta da igreja salvas com sucesso!');
      });
    }

    if (st.cfgTab === 'ministerios') {
      $('btnAddMin').onclick = () => {
        st.data.ministries.push({ id: 'min-' + Date.now().toString(36), name: 'Novo Ministério', leader: '', color: '#0284C7', critical: false, active: true });
        renderPage();
      };
      document.querySelectorAll('[data-del-min]').forEach(b => b.onclick = () => {
        st.data.ministries.splice(Number(b.dataset.delMin), 1);
        renderPage();
      });
      $('btnSaveMin').onclick = () => runBusyBtn('btnSaveMin', 'Salvando...', async () => {
        const list = JSON.parse(JSON.stringify(st.data.ministries));
        document.querySelectorAll('[data-min]').forEach(el => {
          const [i, f] = el.dataset.min.split(':');
          list[+i][f] = el.type === 'checkbox' ? el.checked : el.value.trim();
        });
        const res = await IBJP.apiPost('save_settings', { ministries: list });
        applyAppData(res);
        IBJP.toast('Ministérios salvos com sucesso!');
      });
    }

    if (st.cfgTab === 'espacos') {
      $('btnAddSp').onclick = () => {
        st.data.spaces.push({ id: 'sp-' + Date.now().toString(36), name: 'Novo Espaço', capacity: 30, exclusive: true, active: true });
        renderPage();
      };
      document.querySelectorAll('[data-del-sp]').forEach(b => b.onclick = () => {
        st.data.spaces.splice(Number(b.dataset.delSp), 1);
        renderPage();
      });
      $('btnSaveSp').onclick = () => runBusyBtn('btnSaveSp', 'Salvando...', async () => {
        const list = JSON.parse(JSON.stringify(st.data.spaces));
        document.querySelectorAll('[data-sp]').forEach(el => {
          const [i, f] = el.dataset.sp.split(':');
          list[+i][f] = el.type === 'checkbox' ? el.checked : (f === 'capacity' ? Number(el.value) || 0 : el.value.trim());
        });
        const res = await IBJP.apiPost('save_settings', { spaces: list });
        applyAppData(res);
        IBJP.toast('Espaços físicos salvos com sucesso!');
      });
    }

    if (st.cfgTab === 'camadas') {
      const apiBase = IBJP.resolveApiBase();
      const myFeedUrl = apiBase.startsWith('http')
        ? `${apiBase}${apiBase.includes('?') ? '&' : '?'}action=public`
        : `${window.location.origin}${apiBase}?action=public`;

      if ($('btnCopyMyFeed')) {
        $('btnCopyMyFeed').onclick = () => navigator.clipboard.writeText(myFeedUrl).then(() => IBJP.toast('Link do seu feed copiado!'));
      }
      if ($('btnFillDemoFeed')) {
        $('btnFillDemoFeed').onclick = () => {
          const idx = (st.data.layers || []).findIndex(l => l.id === 'ABREJUND' || /abrejund/i.test(l.name));
          if (idx >= 0) {
            const inp = document.querySelector(`[data-lay="${idx}:feedUrl"]`);
            if (inp) {
              inp.value = 'hub://abrejund';
              IBJP.toast('Feed oficial "hub://abrejund" preenchido! Clique em "Salvar Camadas" e depois "Sincronizar Feeds Agora".');
            }
          }
        };
      }
      $('btnAddLay').onclick = () => {
        const id = prompt('ID curto da nova camada (ex.: PIBL, JUBESP, SEMINARIO):');
        if (!id) return;
        const clean = IBJP.semAc(id).replace(/[^a-z0-9]/g, '').toUpperCase();
        st.data.layers.push({ id: clean || 'EXT' + Date.now(), short: id.trim(), name: id.trim(), color: '#0E7490', description: '', isPrimary: false, feedUrl: '', lastSyncAt: '', lastSyncCount: 0, active: true, order: st.data.layers.length + 1 });
        renderPage();
      };
      document.querySelectorAll('[data-lay-pri]').forEach(r => r.onchange = () => {
        const chosen = Number(r.dataset.layPri);
        st.data.layers.forEach((l, idx) => { l.isPrimary = (idx === chosen); });
        renderPage();
      });
      async function saveLayersFromDom() {
        const list = JSON.parse(JSON.stringify(st.data.layers));
        document.querySelectorAll('[data-lay]').forEach(el => {
          const [i, f] = el.dataset.lay.split(':');
          list[+i][f] = el.type === 'checkbox' ? el.checked : el.value.trim();
        });
        const checkedPri = document.querySelector('[data-lay-pri]:checked');
        if (checkedPri) {
          const pi = Number(checkedPri.dataset.layPri);
          list.forEach((l, idx) => { l.isPrimary = (idx === pi); });
        }
        const res = await IBJP.apiPost('save_settings', { layers: list });
        applyAppData(res);
      }
      $('btnSaveLay').onclick = () => runBusyBtn('btnSaveLay', 'Salvando...', async () => {
        await saveLayersFromDom();
        IBJP.toast('Camadas e configuração de feed salvas!');
      });
      $('btnSyncAllFeeds').onclick = () => runBusyBtn('btnSyncAllFeeds', 'Sincronizando...', async () => {
        await saveLayersFromDom();
        const res = await IBJP.apiPost('sync_feeds', {});
        applyAppData(res);
        IBJP.toast(res.message || 'Feeds sincronizados!');
      });
      document.querySelectorAll('[data-sync-one]').forEach(b => b.onclick = async () => {
        try {
          await saveLayersFromDom();
          const res = await IBJP.apiPost('sync_feeds', { layerId: b.dataset.syncOne });
          applyAppData(res);
          IBJP.toast(res.message || 'Feed sincronizado!');
        } catch (err) { IBJP.toast(err.message, 'bad'); }
      });
      document.querySelectorAll('[data-clear-manual]').forEach(b => b.onclick = async () => {
        const lid = b.dataset.clearManual;
        const lay = (st.data.layers || []).find(x => x.id === lid);
        if (!confirm(`Remover todos os eventos MANUAIS antigos da camada externa "${lay ? lay.name : lid}"?\n\nOs eventos da sua igreja local e os eventos sincronizados por feed oficial NÃO serão afetados.`)) return;
        try {
          const res = await IBJP.apiPost('clear_layer_manual_events', { layerId: lid });
          applyAppData(res);
          IBJP.toast(res.message || 'Eventos manuais removidos!');
        } catch (err) { IBJP.toast(err.message, 'bad'); }
      });
    }

    if (st.cfgTab === 'usuarios') {
      // Gerenciador de Perfis de Acesso
      $('btnAddRole').onclick = () => {
        const nm = prompt('Nome do novo perfil (ex.: Diretoria, Recepção, Pastor Consulta):');
        if (!nm || !nm.trim()) return;
        const id = IBJP.semAc(nm).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || ('perfil-' + Date.now().toString(36));
        if ((st.data.roles || []).some(r => r.id === id)) return IBJP.toast('Já existe um perfil com este nome.', 'warn');
        st.data.roles.push({
          id, name: nm.trim(), description: 'Perfil personalizado', system: false,
          perms: { viewInternal: false, createEvents: true, approveEvents: false, importAI: false, manageMessages: false, viewAudit: false, manageSettings: false, manageUsers: false }
        });
        renderPage();
      };
      document.querySelectorAll('[data-del-role]').forEach(b => b.onclick = () => {
        const idx = Number(b.dataset.delRole);
        const r = st.data.roles[idx];
        if (!r || r.system) return;
        if (!confirm(`Remover o perfil "${r.name}"?`)) return;
        st.data.roles.splice(idx, 1);
        renderPage();
      });
      $('btnSaveRoles').onclick = async () => {
        const list = JSON.parse(JSON.stringify(st.data.roles || []));
        document.querySelectorAll('[data-role-f]').forEach(el => {
          const [i, f] = el.dataset.roleF.split(':');
          list[+i][f] = el.value.trim();
        });
        document.querySelectorAll('[data-role-p]').forEach(el => {
          const [i, pk] = el.dataset.roleP.split(':');
          list[+i].perms = list[+i].perms || {};
          list[+i].perms[pk] = el.checked;
        });
        const res = await IBJP.apiPost('save_settings', { roles: list });
        applyAppData(res);
        IBJP.toast('Perfis e permissões atualizados!');
      };

      function genLocalTempPwd() {
        const short = IBJP.semAc((st.data.settings && st.data.settings.shortName) || 'IBJP').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5) || 'IBJP';
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let r = '';
        for (let i = 0; i < 6; i++) r += chars[Math.floor(Math.random() * chars.length)];
        return `${short}-${r}`;
      }

      function showInviteReadyModal(info, titleLbl) {
        const s = st.data.settings || {};
        const church = s.churchName || 'Igreja Batista no Jardim Paulista';
        const short = s.shortName || 'IBJP';
        const orgSlug = (st.data && st.data.orgSlug) || IBJP.getOrgSlug();
        const adminUrl = IBJP.buildOrgUrl('admin/', orgSlug);
        const pubUrl = IBJP.buildOrgUrl('', orgSlug);
        const roleObj = (st.data.roles || []).find(r => r.id === info.targetRole);
        const roleTxt = info.targetRoleName || (roleObj ? roleObj.name : info.targetRole);
        const msgReady = [
          `⛪ *${church} (${short})*`,
          `Olá, *${info.targetName}*! Segue seu acesso ao *Painel Ministerial*:`,
          '',
          `🔐 *Painel Administrativo (Gestão):*`,
          adminUrl,
          '',
          `📲 *App Público (Membresia):*`,
          pubUrl,
          '',
          `👤 *Usuário:* ${info.targetLogin}`,
          `🔑 *Senha de 1º acesso:* ${info.tempPassword}`,
          `🛡️ *Perfil:* ${roleTxt}`,
          '',
          `🔒 _Por segurança, ao entrar pela primeira vez o sistema pedirá para você criar sua própria senha pessoal e informar seu e-mail de recuperação._`
        ].join('\n');

        openModal(titleLbl || 'Convite de Acesso Pronto!', `${info.targetName} (${info.targetLogin})`, `
          <div class="live-check warn">
            <strong>Importante:</strong> esta senha temporária é exibida <strong>apenas agora</strong>. Na planilha foi salvo somente o <strong>hash criptografado</strong>, e no próximo acesso o usuário criará a própria senha pessoal.
          </div>
          <div style="background:var(--bg-subtle);border:2px dashed var(--brand);border-radius:14px;padding:14px;text-align:center;margin:10px 0">
            <div style="font-size:10.5px;color:var(--mut);text-transform:uppercase;font-weight:700">Usuário &amp; Senha Temporária</div>
            <div style="font-size:15px;font-weight:700;margin-top:4px">Login: <code>${IBJP.escH(info.targetLogin)}</code></div>
            <div style="font-size:26px;font-weight:800;letter-spacing:2px;color:var(--brand);margin-top:2px">${IBJP.escH(info.tempPassword)}</div>
          </div>
          <div class="f-group">
            <label>Mensagem Pronta (você pode ajustar antes de enviar)</label>
            <textarea id="txtInviteMsg" rows="8" style="font-size:12.5px;line-height:1.5">${IBJP.escH(msgReady)}</textarea>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn zap" style="flex:1" id="btnZapInvite"><i class="bi bi-whatsapp"></i> Enviar no WhatsApp</button>
            <button class="btn pri" style="flex:1" id="btnCopyInvite"><i class="bi bi-clipboard"></i> Copiar Mensagem</button>
            ${info.targetEmail ? `<a class="btn" style="flex:1" href="mailto:${encodeURIComponent(info.targetEmail)}?subject=${encodeURIComponent(`[${short}] Seu acesso ao Painel Ministerial`)}&body=${encodeURIComponent(msgReady.replace(/\*/g, '').replace(/_/g, ''))}"><i class="bi bi-envelope"></i> Abrir E-mail</a>` : ''}
          </div>
        `);
        $('btnCopyInvite').onclick = () => navigator.clipboard.writeText($('txtInviteMsg').value).then(() => IBJP.toast('Mensagem de acesso copiada!'));
        $('btnZapInvite').onclick = () => IBJP.openWhatsApp($('txtInviteMsg').value);
      }

      // Modal "+ Novo Usuário" com senha de 1º acesso e seleção fácil de ministérios
      $('btnAddUsr').onclick = () => {
        const mins = st.data.ministries || [];
        const rolesList = st.data.roles || [];
        const suggested = genLocalTempPwd();
        openModal('Novo Usuário — Acesso ao Painel', 'Crie o perfil já com senha temporária de 1º acesso e mensagem pronta', `
          <form id="newUsrForm" class="form-grid">
            <div class="f-group full">
              <label>Nome Completo *</label>
              <input id="nuName" type="text" required placeholder="Ex.: Pr. Edson, Pr. Monteiro, Secretaria, Líder Teens">
            </div>
            <div class="f-group">
              <label>Usuário (Login) *</label>
              <input id="nuLogin" type="text" required placeholder="Ex.: edson, monteiro, teens">
            </div>
            <div class="f-group">
              <label>E-mail (para recuperação de senha)</label>
              <input id="nuEmail" type="email" placeholder="Ex.: lider@ibjp.org.br">
            </div>
            <div class="f-group">
              <label>Perfil de Acesso *</label>
              <select id="nuRole">
                ${rolesList.map(r => `<option value="${IBJP.escH(r.id)}" ${r.id === 'lider' ? 'selected' : ''}>${IBJP.escH(r.name)}</option>`).join('')}
              </select>
            </div>
            <div class="f-group">
              <label>Senha de 1º Acesso * (troca obrigatória no login)</label>
              <div style="display:flex;gap:6px">
                <input id="nuPwd" type="text" required minlength="6" value="${IBJP.escH(suggested)}" style="font-weight:700;letter-spacing:1px">
                <button type="button" class="btn sm" id="btnNuGen" title="Gerar outra senha"><i class="bi bi-shuffle"></i></button>
              </div>
            </div>
            <div class="f-group full" id="nuMinBox">
              <label>Ministérios que este Líder pode pré-agendar</label>
              <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:6px;max-height:145px;overflow:auto;padding:8px;border:1px solid var(--borda);border-radius:10px;background:var(--bg-subtle)">
                ${mins.map(m => `<label style="display:flex;align-items:center;gap:6px;font-weight:500;font-size:12px;cursor:pointer">
                  <input type="checkbox" class="nu-min-chk" value="${IBJP.escH(m.id)}" style="width:auto"> ${IBJP.escH(m.name)}
                </label>`).join('')}
              </div>
            </div>
            ${(isSuperAdmin() && ((st.data && st.data.orgSlug) || IBJP.getOrgSlug()) === ((st.data && st.data.defaultOrg) || 'abrejund')) ? `
            <div class="f-group full" id="nuSuperBox" style="display:none;background:var(--bg-subtle);border:1px dashed var(--brand);border-radius:10px;padding:9px 12px">
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer;color:var(--txt);margin:0">
                <input id="nuIsSuper" type="checkbox" style="width:auto;margin:0">
                <span><strong>Conceder acesso Super-Admin do Hub</strong> (pode criar/gerenciar igrejas em <em>Organizações</em>, mas <strong>nunca</strong> pode excluir ou alterar o Super-Admin Dev)</span>
              </label>
            </div>` : ''}
            <div class="f-group full" style="flex-direction:row;align-items:center;gap:8px">
              <input id="nuSendEm" type="checkbox" checked style="width:auto">
              <label for="nuSendEm" style="margin:0;cursor:pointer">Enviar também por e-mail automaticamente (quando publicado no Google Apps Script)</label>
            </div>
            <div class="full" style="display:flex;gap:8px;justify-content:flex-end;padding-top:6px;border-top:1px solid var(--linha)">
              <button type="button" class="btn" id="btnNuCancel">Cancelar</button>
              <button type="submit" class="btn pri"><i class="bi bi-person-check"></i> Criar Usuário &amp; Gerar Mensagem</button>
            </div>
          </form>
        `);
        $('btnNuCancel').onclick = closeModal;
        $('btnNuGen').onclick = () => { $('nuPwd').value = genLocalTempPwd(); };
        function syncNuMinVisibility() {
          const rObj = rolesList.find(r => r.id === $('nuRole').value);
          const needsMin = rObj && rObj.perms && rObj.perms.createEvents && !rObj.perms.approveEvents;
          $('nuMinBox').style.display = needsMin ? 'flex' : 'none';
          if ($('nuSuperBox')) $('nuSuperBox').style.display = ($('nuRole').value === 'admin') ? 'flex' : 'none';
        }
        $('nuRole').onchange = syncNuMinVisibility;
        syncNuMinVisibility();
        $('newUsrForm').onsubmit = async e => {
          e.preventDefault();
          const selMins = Array.from(document.querySelectorAll('.nu-min-chk:checked')).map(c => c.value);
          try {
            const res = await IBJP.apiPost('create_user', {
              name: $('nuName').value.trim(),
              login: $('nuLogin').value.trim(),
              email: $('nuEmail').value.trim(),
              role: $('nuRole').value,
              isSuperAdmin: Boolean($('nuIsSuper') && $('nuIsSuper').checked && $('nuRole').value === 'admin'),
              ministryIds: selMins,
              tempPassword: $('nuPwd').value.trim(),
              sendEmail: $('nuSendEm').checked
            });
            applyAppData(res);
            showInviteReadyModal(res, 'Usuário Criado — Envie o 1º Acesso');
          } catch (err) { IBJP.toast(err.message, 'bad'); }
        };
      };

      // Modal "Enviar / Resetar Acesso" para usuário existente
      document.querySelectorAll('[data-reset-usr]').forEach(b => b.onclick = () => {
        const uid = b.dataset.resetUsr;
        const u = (st.data.users || []).find(x => x.id === uid);
        if (!u) return;
        const suggested = genLocalTempPwd();
        openModal('Enviar / Resetar Acesso', `${u.name} (${u.login})`, `
          <div class="live-check ok">
            Como as senhas salvas na planilha são <strong>criptografadas e irreversíveis</strong>, para enviar um acesso ou ajudar quem esqueceu a senha basta gerar/definir uma <strong>senha temporária</strong> abaixo. Ao entrar, a pessoa criará a própria senha pessoal!
          </div>
          <form id="rstUsrForm">
            <div class="f-group">
              <label>Nova Senha Temporária de 1º Acesso * (mín. 6 caracteres)</label>
              <div style="display:flex;gap:6px">
                <input id="ruPwd" type="text" required minlength="6" value="${IBJP.escH(suggested)}" style="font-weight:700;letter-spacing:1px">
                <button type="button" class="btn sm" id="btnRuGen" title="Gerar outra"><i class="bi bi-shuffle"></i></button>
              </div>
            </div>
            <div class="f-group" style="flex-direction:row;align-items:center;gap:8px">
              <input id="ruSendEm" type="checkbox" ${u.email ? 'checked' : ''} style="width:auto">
              <label for="ruSendEm" style="margin:0;cursor:pointer">Enviar também por e-mail ${u.email ? '(' + IBJP.escH(u.email) + ')' : '(sem e-mail cadastrado)'}</label>
            </div>
            <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px">
              <button type="button" class="btn" id="btnRuCancel">Cancelar</button>
              <button type="submit" class="btn pri"><i class="bi bi-key"></i> Salvar &amp; Gerar Mensagem Pronta</button>
            </div>
          </form>
        `);
        $('btnRuCancel').onclick = closeModal;
        $('btnRuGen').onclick = () => { $('ruPwd').value = genLocalTempPwd(); };
        $('rstUsrForm').onsubmit = async e => {
          e.preventDefault();
          try {
            const res = await IBJP.apiPost('admin_reset_password', {
              userId: uid,
              tempPassword: $('ruPwd').value.trim(),
              sendEmail: $('ruSendEm').checked
            });
            res.targetRole = u.role;
            applyAppData(res);
            showInviteReadyModal(res, 'Senha Temporária Gerada — Envie ao Usuário');
          } catch (err) { IBJP.toast(err.message, 'bad'); }
        };
      });

      document.querySelectorAll('[data-del-usr]').forEach(b => b.onclick = async () => {
        const uid = b.dataset.delUsr;
        const u = (st.data.users || []).find(x => x.id === uid);
        if (!u) return;
        if (!confirm(`Excluir permanentemente o usuário "${u.name}" (${u.login})?\n\nDica: se quiser apenas suspender o acesso temporariamente mantendo o cadastro, basta desmarcar a caixinha "Ativo" e clicar em Salvar Usuários.`)) return;
        try {
          const remaining = (st.data.users || []).filter(x => x.id !== uid);
          const res = await IBJP.apiPost('save_settings', { users: remaining });
          applyAppData(res);
          IBJP.toast(`Usuário "${u.name}" excluído com sucesso!`);
        } catch (err) { IBJP.toast(err.message, 'bad'); }
      });

      $('btnSaveUsr').onclick = () => runBusyBtn('btnSaveUsr', 'Salvando...', async () => {
        const list = JSON.parse(JSON.stringify(st.data.users));
        document.querySelectorAll('[data-usr]').forEach(el => {
          const [i, f] = el.dataset.usr.split(':');
          if (f === 'ministryIds') list[+i][f] = el.value.split(',').map(x => x.trim()).filter(Boolean);
          else if (el.type === 'checkbox') list[+i][f] = el.checked;
          else list[+i][f] = el.value.trim();
        });
        const res = await IBJP.apiPost('save_settings', { users: list });
        applyAppData(res);
        IBJP.toast('Usuários atualizados com segurança!');
      });
    }

    if (st.cfgTab === 'integracoes') {
      $('btnSaveInteg').onclick = () => runBusyBtn('btnSaveInteg', 'Salvando...', async () => {
        const gasUrl = $('cfgGasUrl').value.trim();
        if (gasUrl) localStorage.setItem('ibjp-api-url', gasUrl);
        else localStorage.removeItem('ibjp-api-url');

        const integrations = Object.assign({}, st.data.settings.integrations || {}, {
          telegramChatId: $('cfgTgChat').value.trim(),
          emailFromName: $('cfgEmName').value.trim(),
          whatsappFooter: $('cfgZapFoot').value.trim()
        });
        if (isSuperAdmin() && $('cfgGemModel')) integrations.geminiModel = $('cfgGemModel').value;
        if (isSuperAdmin() && $('cfgGemKey') && $('cfgGemKey').value.trim()) integrations.geminiApiKeyNew = $('cfgGemKey').value.trim();
        if ($('cfgTgTok').value.trim()) integrations.telegramBotTokenNew = $('cfgTgTok').value.trim();

        const res = await IBJP.apiPost('save_settings', { settings: { integrations } });
        applyAppData(res);
        IBJP.toast('Integrações salvas com segurança!');
      });
    }
  }

  // ── BINDINGS GERAIS DE PÁGINA ──
  function bindPageEvents() {
    const root = $('pageRoot');

    // Dashboard shortcuts
    root.querySelectorAll('[data-kpi]').forEach(el => el.onclick = () => {
      const k = el.dataset.kpi;
      st.layer = 'TODOS'; st.ministryId = ''; st.spaceId = ''; st.query = '';
      if (k === 'pendentes') { st.statusFilter = 'Pre-agendado'; st.calView = 'lista'; }
      else if (k === 'conflitos') { st.statusFilter = 'CONFLITO'; st.calView = 'lista'; }
      else if (k === 'atencao') { st.statusFilter = 'ATENCAO'; st.calView = 'lista'; }
      else if (k === 'prox30') { st.statusFilter = 'TODOS'; st.calView = 'hoje'; }
      else { st.statusFilter = 'TODOS'; st.calView = 'mes'; }
      goPage('calendario');
    });
    root.querySelectorAll('[data-dash-layer]').forEach(el => el.onclick = () => {
      st.layer = el.dataset.dashLayer; st.statusFilter = 'TODOS'; st.calView = 'lista';
      goPage('calendario');
    });
    root.querySelectorAll('[data-go]').forEach(el => el.onclick = () => goPage(el.dataset.go));
    if ($('btnDashNew')) $('btnDashNew').onclick = () => openEventModal();
    if ($('btnDashCleanDups')) $('btnDashCleanDups').onclick = () => openDuplicatesManagerModal('dups');
    if ($('btnCalDups')) $('btnCalDups').onclick = () => openDuplicatesManagerModal();

    // Ações rápidas de evento
    root.querySelectorAll('[data-edit-ev]').forEach(el => el.onclick = e => {
      e.stopPropagation();
      const ev = (st.data.events || []).find(x => x.id === el.dataset.editEv);
      if (ev) openEventModal(ev);
    });
    root.querySelectorAll('[data-add-day]').forEach(el => el.onclick = () => openEventModal(el.dataset.addDay));
    root.querySelectorAll('[data-approve]').forEach(el => el.onclick = async e => {
      e.stopPropagation();
      try {
        const res = await IBJP.apiPost('set_event_status', { id: el.dataset.approve, status: 'Confirmado' });
        applyAppData(res);
        IBJP.toast('Evento aprovado e confirmado no calendário!');
      } catch (err) { IBJP.toast(err.message, 'bad'); }
    });
    root.querySelectorAll('[data-ics-ev]').forEach(el => el.onclick = e => {
      e.stopPropagation();
      const ev = (st.data.events || []).find(x => x.id === el.dataset.icsEv);
      if (ev) { IBJP.downloadICS(ev, st.data.settings, st.lookup); IBJP.toast('Arquivo .ics baixado!'); }
    });
    root.querySelectorAll('[data-zap-ev]').forEach(el => el.onclick = e => {
      e.stopPropagation();
      const ev = (st.data.events || []).find(x => x.id === el.dataset.zapEv);
      if (ev) IBJP.openWhatsApp(IBJP.buildWhatsAppEventText(ev, st.data.settings, st.lookup));
    });

    // Calendário controles
    root.querySelectorAll('[data-cal-view]').forEach(b => b.onclick = () => { st.calView = b.dataset.calView; renderPage(); });
    root.querySelectorAll('[data-cal-grp]').forEach(b => b.onclick = () => { st.listGroup = b.dataset.calGrp; renderPage(); });
    root.querySelectorAll('[data-cal-layer]').forEach(b => b.onclick = () => { st.layer = b.dataset.calLayer; renderPage(); });
    root.querySelectorAll('[data-plan-mode]').forEach(b => b.onclick = () => { st.planMode = b.dataset.planMode; renderPage(); });
    if ($('chkPlanOnlyActive')) $('chkPlanOnlyActive').onchange = e => { st.planOnlyActive = e.target.checked; renderPage(); };
    if (st.page === 'calendario' && st.calView === 'mes') {
      const grid = root.querySelector('.cal-cells');
      if (grid) {
        let dragEvId = null, dragOriginIso = null, lastCell = null;
        grid.addEventListener('dragstart', e => {
          const pill = e.target.closest('.ev-pill[draggable="true"]');
          if (!pill) return;
          dragEvId = pill.dataset.editEv;
          dragOriginIso = pill.dataset.evDay || '';
          pill.classList.add('dragging-ev');
          try { e.dataTransfer.setData('text/plain', dragEvId); e.dataTransfer.effectAllowed = 'move'; } catch (err) {}
        });
        grid.addEventListener('dragover', e => {
          if (!dragEvId) return;
          const cell = e.target.closest('.cal-cell[data-add-day]');
          if (!cell) return;
          e.preventDefault();
          try { e.dataTransfer.dropEffect = 'move'; } catch (err) {}
          if (lastCell && lastCell !== cell) lastCell.classList.remove('drop-over');
          cell.classList.add('drop-over');
          lastCell = cell;
        });
        grid.addEventListener('dragleave', e => {
          const cell = e.target.closest('.cal-cell.drop-over');
          if (cell && !cell.contains(e.relatedTarget)) cell.classList.remove('drop-over');
        });
        grid.addEventListener('drop', e => {
          if (!dragEvId) return;
          const cell = e.target.closest('.cal-cell[data-add-day]');
          if (lastCell) { lastCell.classList.remove('drop-over'); lastCell = null; }
          if (!cell) return;
          e.preventDefault();
          const evId = dragEvId, origIso = dragOriginIso;
          dragEvId = null;
          moveEventByDrop(evId, cell.dataset.addDay, null, origIso, null);
        });
        grid.addEventListener('dragend', () => {
          dragEvId = null;
          if (lastCell) { lastCell.classList.remove('drop-over'); lastCell = null; }
          grid.querySelectorAll('.dragging-ev').forEach(el => el.classList.remove('dragging-ev'));
        });
      }
    }

    if (st.page === 'calendario' && st.calView === 'planilha' && window.IBJPPlanilha) {
      IBJPPlanilha.bindPlanilhaInteractions(root, {
        onEvent: id => {
          const ev = (st.data.events || []).find(x => x.id === id);
          if (ev) openEventModal(ev);
        },
        onDay: iso => {
          const dayList = getFilteredEvents().filter(e => e.startDate <= iso && (e.endDate || e.startDate) >= iso);
          const html = `
            ${dayList.length ? dayList.map(e => renderAdminEventRow(e)).join('') : '<div style="padding:18px;text-align:center;color:var(--mut)">Nenhum evento neste dia.</div>'}
            <div style="margin-top:12px;text-align:right"><button class="btn pri sm" id="btnDayNewEv"><i class="bi bi-plus"></i> Novo Evento neste Dia</button></div>
          `;
          openModal(`Agenda do dia ${IBJP.fmtDateBR(iso)}`, `${dayList.length} evento(s) nesta data`, html);
          $('btnDayNewEv').onclick = () => openEventModal(iso);
          $('modalBody').querySelectorAll('[data-edit-ev]').forEach(el => el.onclick = () => {
            const ev = (st.data.events || []).find(x => x.id === el.dataset.editEv);
            if (ev) openEventModal(ev);
          });
          $('modalBody').querySelectorAll('[data-approve]').forEach(el => el.onclick = async () => {
            const res = await IBJP.apiPost('set_event_status', { id: el.dataset.approve, status: 'Confirmado' });
            closeModal(); applyAppData(res); IBJP.toast('Evento aprovado!');
          });
        },
        onEmptyCell: (iso, rowId) => {
          if (!can('createEvents') && !can('approveEvents')) return;
          const pre = {};
          if (st.planMode === 'ministerio') pre.ministryId = rowId;
          else if (st.planMode === 'origem') pre.layer = rowId;
          else if (st.planMode === 'espaco') pre.spaceId = rowId;
          openEventModal(iso, pre);
        },
        onDropEvent: (evId, targetIso, targetRowId, origIso) => {
          moveEventByDrop(evId, targetIso, targetRowId, origIso, st.planMode);
        }
      });
    }
    root.querySelectorAll('[data-jump-m]').forEach(el => el.onclick = () => {
      st.month = Number(el.dataset.jumpM);
      if (el.dataset.jumpMin) st.ministryId = el.dataset.jumpMin;
      st.calView = 'mes';
      renderPage();
    });
    if ($('btnCalPrev')) $('btnCalPrev').onclick = () => { if (st.calView === 'ano') st.year--; else { st.month--; if (st.month < 0) { st.month = 11; st.year--; } } renderPage(); };
    if ($('btnCalNext')) $('btnCalNext').onclick = () => { if (st.calView === 'ano') st.year++; else { st.month++; if (st.month > 11) { st.month = 0; st.year++; } } renderPage(); };
    if ($('inpCalBusca')) $('inpCalBusca').oninput = e => { st.query = e.target.value; renderPage(); $('inpCalBusca').focus(); };
    if ($('selCalMin')) $('selCalMin').onchange = e => { st.ministryId = e.target.value; renderPage(); };
    if ($('selCalSp')) $('selCalSp').onchange = e => { st.spaceId = e.target.value; renderPage(); };
    if ($('selCalSt')) $('selCalSt').onchange = e => { st.statusFilter = e.target.value; renderPage(); };
    if ($('btnExpXls')) $('btnExpXls').onclick = () => IBJP.exportXLSX(getExportEvents(), st.data.settings, st.lookup, currentFilterLabel());
    if ($('btnExpPdfA4')) $('btnExpPdfA4').onclick = () => IBJP.printCalendarPDF(getExportEvents(), st.data.settings, st.lookup, 'a4', currentFilterLabel());
    if ($('btnExpPdfBol')) $('btnExpPdfBol').onclick = () => IBJP.printCalendarPDF(getExportEvents(), st.data.settings, st.lookup, 'boletim', currentFilterLabel());
    if ($('btnExpPdfMob')) $('btnExpPdfMob').onclick = () => IBJP.printCalendarPDF(getExportEvents(), st.data.settings, st.lookup, 'mobile', currentFilterLabel());

    // Importação IA
    if (st.page === 'importar') {
      const drop = $('aiDrop'), fileInp = $('aiFile');
      drop.onclick = () => fileInp.click();
      drop.ondragover = e => { e.preventDefault(); drop.classList.add('drag'); };
      drop.ondragleave = () => drop.classList.remove('drag');
      drop.ondrop = e => { e.preventDefault(); drop.classList.remove('drag'); handleAiFile(e.dataTransfer.files[0]); };
      fileInp.onchange = e => handleAiFile(e.target.files[0]);
      if ($('aiText')) $('aiText').oninput = e => { st.aiText = e.target.value; };

      function guessMimeByExt(name, fallbackType) {
        if (/\.pdf$/i.test(name)) return 'application/pdf';
        if (/\.png$/i.test(name)) return 'image/png';
        if (/\.jpe?g$/i.test(name)) return 'image/jpeg';
        if (/\.webp$/i.test(name)) return 'image/webp';
        return fallbackType || 'application/octet-stream';
      }

      async function handleAiFile(f) {
        if (!f) return;
        const name = f.name || '';
        if (/\.doc$/i.test(name)) {
          st.aiFileName = ''; st.aiFileBase64 = ''; st.aiFileMime = '';
          $('aiFileBadge').textContent = '';
          IBJP.toast('Arquivo .doc (Word antigo) não é suportado diretamente. No Word, salve como ".docx" ou "PDF", ou copie e cole o texto ao lado.', 'warn', { duration: 7500 });
          return;
        }
        if (/\.docx$/i.test(name)) {
          st.aiFileName = name;
          st.aiFileBase64 = '';
          st.aiFileMime = '';
          $('aiFileBadge').textContent = '⏳ Lendo documento Word (.docx)...';
          try {
            const extracted = await extractDocxTextFromFile(f);
            if (!extracted || !extracted.trim()) {
              throw new Error('O documento Word parece estar vazio ou contém apenas imagens.');
            }
            st.aiText = extracted;
            $('aiText').value = extracted;
            const lineCnt = extracted.split(/\r?\n/).filter(Boolean).length;
            $('aiFileBadge').textContent = `📄 ${name} (${lineCnt} linhas lidas com sucesso!)`;
            IBJP.toast(`Documento Word lido (${lineCnt} linhas)! Clique em "Analisar e Extrair Eventos".`, 'ok');
          } catch (err) {
            st.aiFileName = '';
            $('aiFileBadge').textContent = '';
            IBJP.toast('Erro ao ler .docx: ' + (err.message || err), 'bad', { duration: 6500 });
          }
          return;
        }
        if (/\.(csv|txt)$/i.test(name)) {
          st.aiFileName = name;
          $('aiFileBadge').textContent = '📎 ' + name;
          const rd = new FileReader();
          rd.onload = () => {
            st.aiText = String(rd.result || '');
            $('aiText').value = st.aiText;
            st.aiFileBase64 = ''; st.aiFileMime = '';
          };
          rd.readAsText(f, 'utf-8');
          return;
        }
        if (!/\.(pdf|png|jpe?g|webp)$/i.test(name)) {
          IBJP.toast('Formato não suportado. Envie Word (.docx), PDF, imagem (PNG/JPG/WebP), CSV ou TXT.', 'warn', { duration: 6000 });
          return;
        }
        st.aiFileName = name;
        $('aiFileBadge').textContent = '📎 ' + name;
        const rd = new FileReader();
        rd.onload = () => {
          const parts = String(rd.result).split(',');
          st.aiFileBase64 = parts[1] || '';
          st.aiFileMime = guessMimeByExt(name, f.type);
        };
        rd.readAsDataURL(f);
      }

      $('btnAiSample').onclick = () => {
        st.aiText = [
          'Dia 06/02/2027 - Sábado - Congresso Regional de Louvor ABREJUND às 19:00h na PIB Jundiaí',
          'Dia 13/02/2027 - Sábado - Ensaio Especial Coral IBJP às 20:00h no Salão Social',
          'De 18 a 20/06/2027 - Retiro da Juventude IBJP na Chácara'
        ].join('\n');
        $('aiText').value = st.aiText;
      };

      function refreshPreviewDuplicates() {
        const baseEvents = (st.data && st.data.events) || [];
        const seenBatch = [];
        st.aiPreview.forEach(item => {
          const dupExisting = IBJP.checkDuplicateEvent(item, baseEvents);
          const dupInBatch = !dupExisting ? IBJP.checkDuplicateEvent(item, seenBatch) : null;
          const hit = dupExisting || dupInBatch;
          if (hit) {
            item._dupInfo = {
              title: hit.existing.title,
              date: hit.existing.startDate,
              layer: dupInBatch ? 'Mesmo arquivo' : st.lookup.layer(hit.existing.layer).short,
              status: dupInBatch ? 'Repetido no lote' : hit.existing.status,
              reason: hit.reason
            };
          } else {
            item._dupInfo = null;
            seenBatch.push(item);
          }
        });
      }

      $('btnAiRun').onclick = async () => {
        const textVal = $('aiText').value;
        st.aiText = textVal;
        if (!textVal.trim() && !st.aiFileBase64) {
          return IBJP.toast('Envie um arquivo (.docx, PDF, imagem, CSV/TXT) ou cole um texto antes de analisar.', 'warn');
        }
        const btn = $('btnAiRun');
        btn.disabled = true; btn.innerHTML = '<i class="bi bi-hourglass-split"></i> Analisando...';
        try {
          const r = await IBJP.apiPost('ai_extract', {
            text: textVal,
            fileBase64: st.aiFileBase64,
            mimeType: st.aiFileMime,
            defaultLayer: $('aiDefLayer').value,
            defaultYear: Number($('aiDefYear').value) || 2027
          });
          const curSlugAi = ((st.data && st.data.orgSlug) || IBJP.getOrgSlug()).toLowerCase();
          st.aiPreview = (r.events || []).map(x => Object.assign({ _selected: true, _dupInfo: null }, x, (curSlugAi === 'cbesp' && isAdmin()) ? { status: 'Confirmado' } : {}));
          refreshPreviewDuplicates();
          // Desmarca duplicados automaticamente para nunca remontar o calendário!
          st.aiPreview.forEach(item => { if (item._dupInfo) item._selected = false; });
          st.aiWarning = r.warning || '';
          st.aiEngine = r.engine || 'IA';
          const dupN = st.aiPreview.filter(x => x._dupInfo).length;
          const newN = st.aiPreview.length - dupN;
          renderPage();
          if (dupN > 0) {
            IBJP.toast(`${st.aiPreview.length} extraído(s): ${newN} novo(s) marcado(s) e ${dupN} já existente(s) desmarcado(s) automaticamente!`, newN ? 'ok' : 'warn', { duration: 6000 });
          } else {
            IBJP.toast(`${st.aiPreview.length} evento(s) prontos para revisão!`);
          }
        } catch (err) {
          IBJP.toast(err.message, 'bad');
          btn.disabled = false; btn.innerHTML = '<i class="bi bi-stars"></i> Analisar e Extrair Eventos';
        }
      };

      if ($('btnAiConfirmAll')) {
        $('btnAiConfirmAll').onclick = () => {
          st.aiPreview.forEach(x => { x.status = 'Confirmado'; });
          renderPage();
          IBJP.toast('Status alterado para Confirmado na prévia. Clique em "Salvar e Importar" para gravar.');
        };
      }
      if ($('btnAiSelectNewOnly')) {
        $('btnAiSelectNewOnly').onclick = () => {
          st.aiPreview.forEach(x => { x._selected = !x._dupInfo; });
          renderPage();
        };
      }
      if ($('btnAiToggleAll')) {
        $('btnAiToggleAll').onclick = () => {
          const anyUn = st.aiPreview.some(x => x._selected === false);
          st.aiPreview.forEach(x => x._selected = anyUn);
          renderPage();
        };
      }
      root.querySelectorAll('[data-ai-chk]').forEach(el => el.onchange = () => {
        st.aiPreview[+el.dataset.aiChk]._selected = el.checked;
        const btnC = $('btnAiCommit');
        if (btnC) btnC.innerHTML = `<i class="bi bi-cloud-arrow-up"></i> Salvar e Importar (${st.aiPreview.filter(x => x._selected !== false).length})`;
      });
      root.querySelectorAll('[data-ai-f]').forEach(el => el.onchange = () => {
        const [i, f] = el.dataset.aiF.split(':');
        st.aiPreview[+i][f] = el.value;
        if (f === 'startTime') st.aiPreview[+i].allDay = !el.value;
        if (f === 'startDate' && (!st.aiPreview[+i].endDate || st.aiPreview[+i].endDate < el.value)) st.aiPreview[+i].endDate = el.value;
        if (f === 'title' || f === 'startDate' || f === 'layer' || f === 'ministryId') refreshPreviewDuplicates();
        renderPage();
      });
      if ($('btnAiCommit')) {
        $('btnAiCommit').onclick = async () => {
          const selected = st.aiPreview.filter(x => x._selected !== false);
          if (!selected.length) return IBJP.toast('Nenhum evento selecionado para importar.', 'warn');
          const dupSel = selected.filter(x => x._dupInfo).length;
          if (dupSel > 0) {
            if (!confirm(`Atenção: ${dupSel} evento(s) selecionado(s) parecem já existir no calendário atual.\n\nDeseja importar mesmo assim? (Recomendado: clique em Cancelar e use o botão "Só Novos")`)) {
              return;
            }
          }
          const shareHubAll = Boolean($('chkAiShareHub') && $('chkAiShareHub').checked);
          const cleanEvents = selected.map(x => {
            const copy = Object.assign({}, x);
            delete copy._selected;
            delete copy._dupInfo;
            if (shareHubAll) copy.shareRegional = true;
            return copy;
          });
          try {
            const res = await IBJP.apiPost('save_events', {
              events: cleanEvents,
              source: 'ia',
              skipDuplicates: dupSel === 0
            });
            st.aiPreview = []; st.aiFileBase64 = ''; st.aiFileName = ''; st.aiText = '';
            applyAppData(res);
            const savedN = res.savedCount != null ? res.savedCount : cleanEvents.length;
            const skipN = res.skippedDuplicates || 0;
            const propNote = res.propagatedOrgs > 0 ? ` · Propagado p/ ${res.propagatedOrgs} org(s) do Hub!` : '';
            IBJP.toast(
              (skipN > 0
                ? `${savedN} evento(s) importado(s)! (${skipN} duplicado(s) ignorado(s))`
                : `${savedN} evento(s) importado(s) para o calendário!`) + propNote
            );
            goPage('calendario');
          } catch (err) { IBJP.toast(err.message, 'bad'); }
        };
      }
    }
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 7. ORGANIZAÇÕES DO HUB (SUPER-ADMIN — 1 CONTA GOOGLE + N PLANILHAS ISOLADAS)
  // ═══════════════════════════════════════════════════════════════════════════
  function renderOrgs() {
    const orgs = (st.data && st.data.orgs) || [];
    const curSlug = (st.data && st.data.orgSlug) || IBJP.getOrgSlug();
    const defSlug = (st.data && st.data.defaultOrg) || 'abrejund';
    const typeLbl = t => t === 'associacao' ? 'Associação' : (t === 'ordem' ? 'Ordem' : (t === 'convencao' ? 'Convenção' : 'Igreja Local'));

    return `
      <div class="live-check ok" style="margin-bottom:14px">
        <i class="bi bi-building-gear"></i> <strong>Hub Multi-Organização (R$ 0/mês):</strong> cada igreja, associação ou ordem possui sua própria <strong>base/planilha isolada</strong> sob a mesma conta Google. Por padrão, novas igrejas nascem com <strong>E-mails Automáticos = Pausado</strong> para proteger a cota gratuita de 100 e-mails/dia (a recuperação de senha por código OTP continua funcionando normalmente).
      </div>

      <div class="panel">
        <div class="panel-head">
          <h2><i class="bi bi-diagram-3"></i> Igrejas, Associações &amp; Ordens Cadastradas (${orgs.length})</h2>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            ${orgs.some(o => o.emailAutoEnabled) ? `<button class="btn warn sm" id="btnPauseAllEmails" title="Pausa os e-mails automáticos em todas as organizações (mantém recuperação de senha OTP ativa)"><i class="bi bi-pause-circle"></i> Pausar E-mails em Todas</button>` : ''}
            <button class="btn ok sm" id="btnPropagateHub" title="Atualiza imediatamente os feeds CBESP, CBB, ABREJUND, OPBB e Mural Regional em todas as organizações"><i class="bi bi-broadcast"></i> Sincronizar Todo o Hub</button>
            <button class="btn pri sm" id="btnNewOrg"><i class="bi bi-plus-circle"></i> Nova Igreja / Associação</button>
          </div>
        </div>

        <div class="tbl-wrap">
          <table class="tbl">
            <thead>
              <tr>
                <th>Organização</th>
                <th>Tipo</th>
                <th>Cidade</th>
                <th>Eventos / Mural</th>
                <th>E-mails Auto</th>
                <th>Ativa</th>
                <th>Links Prontos (PWA / Admin / Telão / Cartaz)</th>
              </tr>
            </thead>
            <tbody>
              ${orgs.map(o => {
                const isRoot = o.slug === defSlug;
                const isCur = o.slug === curSlug;
                const urlPub = IBJP.buildOrgUrl('', o.slug);
                const urlAdm = IBJP.buildOrgUrl('admin/', o.slug);
                const urlTel = IBJP.buildOrgUrl('telao/', o.slug);
                const urlCar = IBJP.buildOrgUrl('cartaz/', o.slug);
                return `<tr>
                  <td>
                    <div style="display:flex;align-items:center;gap:9px">
                      <span style="width:12px;height:12px;border-radius:50%;background:${IBJP.escH(o.primaryColor || '#005A9C')};flex:none"></span>
                      <div>
                        <b>${IBJP.escH(o.name)}</b>
                        ${isRoot ? '<span class="badge brand" style="margin-left:5px">Hub Raiz</span>' : ''}
                        ${isCur ? '<span class="badge ok" style="margin-left:5px">Atual</span>' : ''}
                        <div style="font-size:11px;color:var(--mut)"><code>?org=${IBJP.escH(o.slug)}</code> · Sigla: <b>${IBJP.escH(o.shortName)}</b></div>
                      </div>
                    </div>
                  </td>
                  <td><span class="badge mut">${typeLbl(o.type)}</span></td>
                  <td style="font-size:12px">${IBJP.escH(o.cityState || '—')}</td>
                  <td style="font-size:12px;white-space:nowrap">
                    <b>${o.eventsCount != null ? o.eventsCount : '—'}</b> ev.
                    ${o.sharedRegionalCount ? `<div style="font-size:10.5px;color:var(--ok)"><i class="bi bi-broadcast"></i> ${o.sharedRegionalCount} no Mural</div>` : ''}
                  </td>
                  <td style="text-align:center">
                    <button type="button" class="btn ${o.emailAutoEnabled ? 'ok' : ''} sm" data-org-email-btn="${IBJP.escH(o.slug)}" data-org-email-val="${o.emailAutoEnabled ? '1' : '0'}" title="Clique para ${o.emailAutoEnabled ? 'pausar' : 'ativar'} os e-mails automáticos de ${IBJP.escH(o.shortName)} (OTP de senha continua sempre ativo)" style="min-width:94px;justify-content:center">
                      <i class="bi bi-${o.emailAutoEnabled ? 'envelope-check-fill' : 'pause-circle'}"></i> ${o.emailAutoEnabled ? 'Ativo' : 'Pausado'}
                    </button>
                  </td>
                  <td style="text-align:center">
                    <input type="checkbox" data-org-active="${IBJP.escH(o.slug)}" ${o.active !== false ? 'checked' : ''} ${isRoot ? 'disabled title="A organização raiz não pode ser desativada"' : ''}>
                  </td>
                  <td style="white-space:nowrap">
                    <div style="display:flex;gap:5px;flex-wrap:wrap">
                      ${!isCur && o.active !== false
                        ? `<button class="btn pri sm" data-switch-org="${IBJP.escH(o.slug)}" title="Entrar direto no painel desta organização (1 clique, sem senha)"><i class="bi bi-lightning-charge-fill"></i> Entrar</button>`
                        : `<span class="badge ok" style="align-self:center">Aberto</span>`}
                      ${o.active !== false ? `<button class="btn sm" data-switch-org-users="${IBJP.escH(o.slug)}" title="Abrir direto em Usuários & Logins desta organização"><i class="bi bi-people"></i> Usuários</button>` : ''}
                      <a class="btn sm" href="${IBJP.escH(urlPub)}" target="_blank" title="Abrir App Público (PWA)"><i class="bi bi-phone"></i> App</a>
                      <a class="btn sm" href="${IBJP.escH(urlTel)}" target="_blank" title="Abrir Telão 16:9"><i class="bi bi-easel2"></i></a>
                      <a class="btn sm" href="${IBJP.escH(urlCar)}" target="_blank" title="Abrir Cartaz A4 QR Code"><i class="bi bi-qr-code"></i></a>
                      <button class="btn ghost sm" data-copy-org="${IBJP.escH(urlPub)}" title="Copiar link público da organização"><i class="bi bi-clipboard"></i></button>
                    </div>
                  </td>
                </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function bindOrgsEvents() {
    if ($('btnNewOrg')) $('btnNewOrg').onclick = openCreateOrgModal;
    if ($('btnPropagateHub')) {
      $('btnPropagateHub').onclick = async () => {
        const btn = $('btnPropagateHub');
        const orig = btn.innerHTML;
        btn.disabled = true; btn.innerHTML = '<i class="bi bi-hourglass-split"></i> Sincronizando Hub...';
        try {
          const res = await IBJP.apiPost('propagate_hub_feeds', { all: true });
          applyAppData(res);
          IBJP.toast(res.message || 'Feeds atualizados em todo o Hub!');
        } catch (err) {
          IBJP.toast(err.message, 'bad');
        } finally {
          if (btn && document.body.contains(btn)) { btn.disabled = false; btn.innerHTML = orig; }
        }
      };
    }
    document.querySelectorAll('[data-switch-org]').forEach(b => b.onclick = () => switchToOrg(b.dataset.switchOrg, { page: 'dashboard' }));
    document.querySelectorAll('[data-switch-org-users]').forEach(b => b.onclick = () => switchToOrg(b.dataset.switchOrgUsers, { page: 'config', cfgTab: 'usuarios' }));
    document.querySelectorAll('[data-copy-org]').forEach(b => b.onclick = () => {
      navigator.clipboard.writeText(b.dataset.copyOrg).then(() => IBJP.toast('Link público copiado!'));
    });
    if ($('btnPauseAllEmails')) {
      $('btnPauseAllEmails').onclick = async () => {
        const activeOrgs = ((st.data && st.data.orgs) || []).filter(o => o.emailAutoEnabled);
        if (!activeOrgs.length) return;
        const btn = $('btnPauseAllEmails');
        btn.disabled = true;
        try {
          let lastRes = null;
          for (const o of activeOrgs) {
            lastRes = await IBJP.apiPost('update_org', { slug: o.slug, emailAutoEnabled: false });
          }
          if (lastRes) applyAppData(lastRes);
          IBJP.toast(`E-mails automáticos pausados em ${activeOrgs.length} organização(ões). OTP de senha continua ativo!`);
        } catch (err) {
          IBJP.toast(err.message, 'bad');
          renderPage();
        }
      };
    }
    document.querySelectorAll('[data-org-email-btn]').forEach(btn => btn.onclick = async () => {
      const nextVal = btn.dataset.orgEmailVal !== '1';
      btn.disabled = true;
      try {
        const res = await IBJP.apiPost('update_org', { slug: btn.dataset.orgEmailBtn, emailAutoEnabled: nextVal });
        applyAppData(res);
        IBJP.toast(nextVal ? 'E-mails automáticos ATIVADOS!' : 'E-mails automáticos PAUSADOS (OTP de senha continua ativo).');
      } catch (err) { IBJP.toast(err.message, 'bad'); renderPage(); }
    });
    document.querySelectorAll('[data-org-active]').forEach(chk => chk.onchange = async () => {
      try {
        const res = await IBJP.apiPost('update_org', { slug: chk.dataset.orgActive, active: chk.checked });
        applyAppData(res);
        IBJP.toast(res.message || 'Status da organização atualizado!');
      } catch (err) { IBJP.toast(err.message, 'bad'); renderPage(); }
    });
  }

  function openCreateOrgModal() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let rnd = '';
    for (let i = 0; i < 6; i++) rnd += chars[Math.floor(Math.random() * chars.length)];
    const suggestedPwd = 'AG-' + rnd;

    openModal('Nova Igreja / Associação no Hub', 'Cria base/planilha isolada, 1º Admin e links prontos em 1 clique', `
      <form id="newOrgForm" class="form-grid">
        <div class="f-group full">
          <label>Nome Completo da Igreja ou Organização *</label>
          <input id="noName" type="text" required placeholder="Ex.: Primeira Igreja Batista em Louveira">
        </div>
        <div class="f-group">
          <label>Sigla Curta (exibida nos chips/ícone) *</label>
          <input id="noShort" type="text" required maxlength="14" placeholder="Ex.: PIB Louveira">
        </div>
        <div class="f-group">
          <label>Código URL (?org=...) *</label>
          <input id="noSlug" type="text" required placeholder="Ex.: pib-louveira">
        </div>
        <div class="f-group">
          <label>Tipo de Organização</label>
          <select id="noType">
            <option value="igreja" selected>Igreja Local</option>
            <option value="associacao">Associação Regional</option>
            <option value="ordem">Ordem / Departamento Regional</option>
            <option value="convencao">Convenção Estadual / Nacional</option>
          </select>
        </div>
        <div class="f-group">
          <label>Cidade / Estado</label>
          <input id="noCity" type="text" value="Região de Jundiaí/SP" placeholder="Ex.: Louveira/SP">
        </div>
        <div class="f-group">
          <label>Cor Principal</label>
          <input id="noColor" type="color" value="#1E3A5F" style="height:38px;padding:3px">
        </div>
        <div class="f-group">
          <label>Endereço (opcional)</label>
          <input id="noAddr" type="text" placeholder="Rua, bairro, cidade...">
        </div>

        <div class="f-group full" style="border-top:1px solid var(--linha);padding-top:10px;margin-top:4px">
          <strong style="font-size:12px;color:var(--brand)">Primeiro Administrador da Organização (troca senha no 1º acesso)</strong>
        </div>
        <div class="f-group">
          <label>Nome do Administrador *</label>
          <input id="noAdmName" type="text" required placeholder="Ex.: Pr. João / Secretaria">
        </div>
        <div class="f-group">
          <label>Login do Administrador *</label>
          <input id="noAdmLogin" type="text" required value="admin">
        </div>
        <div class="f-group">
          <label>E-mail do Administrador (para recuperação)</label>
          <input id="noAdmEmail" type="email" placeholder="secretaria@igreja.org.br">
        </div>
        <div class="f-group">
          <label>Senha Temporária de 1º Acesso *</label>
          <input id="noAdmPwd" type="text" required minlength="6" value="${suggestedPwd}">
        </div>

        <div class="f-group full" style="background:var(--bg-subtle);padding:10px 12px;border-radius:10px;gap:6px">
          <label style="display:flex;align-items:center;gap:7px;cursor:pointer"><input id="noLinkAbr" type="checkbox" checked style="width:auto;margin:0"> Conectar automaticamente ao feed oficial da <strong>ABREJUND</strong></label>
          <label style="display:flex;align-items:center;gap:7px;cursor:pointer"><input id="noLinkOpbb" type="checkbox" checked style="width:auto;margin:0"> Conectar automaticamente ao feed oficial da <strong>OPBB</strong></label>
          <label style="display:flex;align-items:center;gap:7px;cursor:pointer"><input id="noEmailAuto" type="checkbox" style="width:auto;margin:0"> Permitir envios automáticos de e-mail (desmarcado economiza cota gratuita Gmail 100/dia)</label>
        </div>

        <div class="full" style="display:flex;justify-content:flex-end;gap:8px;padding-top:8px;border-top:1px solid var(--linha)">
          <button type="button" class="btn" id="btnCancelNewOrg">Cancelar</button>
          <button type="submit" class="btn pri" id="btnSubmitNewOrg"><i class="bi bi-building-add"></i> Criar Espaço &amp; Gerar Convite</button>
        </div>
      </form>
    `);

    $('noShort').oninput = () => {
      if (!$('noSlug').dataset.manual) {
        $('noSlug').value = IBJP.semAc($('noShort').value).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      }
    };
    $('noSlug').oninput = () => { $('noSlug').dataset.manual = '1'; };
    $('btnCancelNewOrg').onclick = closeModal;

    $('newOrgForm').onsubmit = async e => {
      e.preventDefault();
      const btn = $('btnSubmitNewOrg');
      btn.disabled = true;
      btn.innerHTML = '<i class="bi bi-hourglass-split"></i> Criando espaço...';
      try {
        const res = await IBJP.apiPost('create_org', {
          name: $('noName').value.trim(),
          shortName: $('noShort').value.trim(),
          slug: $('noSlug').value.trim(),
          type: $('noType').value,
          cityState: $('noCity').value.trim(),
          address: $('noAddr').value.trim(),
          primaryColor: $('noColor').value,
          adminName: $('noAdmName').value.trim(),
          adminLogin: $('noAdmLogin').value.trim(),
          adminEmail: $('noAdmEmail').value.trim(),
          tempPassword: $('noAdmPwd').value.trim(),
          linkAbrejund: $('noLinkAbr').checked,
          linkOpbb: $('noLinkOpbb').checked,
          emailAutoEnabled: $('noEmailAuto').checked
        });
        applyAppData(res);
        const org = res.createdOrg;
        const pubUrl = IBJP.buildOrgUrl('', org.slug);
        const admUrl = IBJP.buildOrgUrl('admin/', org.slug);
        const telUrl = IBJP.buildOrgUrl('telao/', org.slug);
        const carUrl = IBJP.buildOrgUrl('cartaz/', org.slug);
        const msg = [
          `⛪ *${org.name} (${org.shortName})*`,
          `O Calendário Ministerial da sua igreja já está no ar e conectado à ABREJUND!`,
          '',
          `📲 *App Público (Membresia / Instalar no Celular):*`,
          pubUrl,
          '',
          `🔐 *Painel Administrativo (Liderança):*`,
          admUrl,
          `👤 *Usuário:* ${res.adminLogin}`,
          `🔑 *Senha de 1º acesso:* ${res.tempPassword}`,
          '',
          `🖥️ *Telão do Culto:* ${telUrl}`,
          `🖨️ *Cartaz A4 QR Code:* ${carUrl}`,
          '',
          `🔒 _No primeiro acesso o sistema pedirá para você criar sua senha pessoal._`
        ].join('\n');

        openModal('Organização Criada com Sucesso!', `${org.name} (?org=${org.slug})`, `
          <div class="live-check ok">
            <strong>Tudo pronto!</strong> A base isolada de <strong>${IBJP.escH(org.shortName)}</strong> foi criada e os feeds oficiais cooperativos já foram sincronizados.
          </div>
          <div class="f-group" style="margin-top:10px">
            <label>Convite Pronto para Enviar ao Pastor / Secretaria</label>
            <textarea id="txtOrgInvite" rows="12" style="font-size:12px;line-height:1.45">${IBJP.escH(msg)}</textarea>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button class="btn zap" style="flex:1" id="btnZapOrgInv"><i class="bi bi-whatsapp"></i> Enviar no WhatsApp</button>
            <button class="btn pri" style="flex:1" id="btnCopyOrgInv"><i class="bi bi-clipboard"></i> Copiar Convite</button>
            <a class="btn" style="flex:1" href="${IBJP.escH(pubUrl)}" target="_blank"><i class="bi bi-box-arrow-up-right"></i> Abrir App</a>
          </div>
        `);
        $('btnZapOrgInv').onclick = () => IBJP.openWhatsApp($('txtOrgInvite').value);
        $('btnCopyOrgInv').onclick = () => navigator.clipboard.writeText($('txtOrgInvite').value).then(() => IBJP.toast('Convite copiado!'));
      } catch (err) {
        IBJP.toast(err.message, 'bad');
        btn.disabled = false;
        btn.innerHTML = '<i class="bi bi-building-add"></i> Criar Espaço &amp; Gerar Convite';
      }
    };
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // 8. AJUDA & MANUAL INTERATIVO (ESPÍRITO BATISTA DE COOPERAÇÃO)
  // ═══════════════════════════════════════════════════════════════════════════
  function renderAjuda() {
    const s = (st.data && st.data.settings) || {};
    const orgSlug = (st.data && st.data.orgSlug) || IBJP.getOrgSlug();
    const short = s.shortName || orgSlug.toUpperCase();
    const church = s.churchName || short;
    const pubUrl = IBJP.buildOrgUrl('', orgSlug);
    const telaoUrl = IBJP.buildOrgUrl('telao/', orgSlug);
    const cartazUrl = IBJP.buildOrgUrl('cartaz/', orgSlug);
    const manualBase = IBJP.withOrg('../manual/', orgSlug);
    const manualWith = g => manualBase + (manualBase.includes('?') ? '&' : '?') + 'guia=' + g;

    return `
      <div class="panel" style="margin-bottom:14px;border-left:5px solid var(--brand);display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap">
        <div>
          <h2 style="margin:0 0 4px;font-size:15px;color:var(--txt);text-transform:none;letter-spacing:0"><i class="bi bi-book-half" style="color:var(--brand)"></i> Manual Visual Passo a Passo (Telas Reais de PC e Celular · Imprimir / PDF)</h2>
          <div style="font-size:12.2px;color:var(--txt2)">Abra o manual completo online ou escolha um guia específico por perfil para compartilhar no WhatsApp ou salvar em PDF A4:</div>
        </div>
        <div style="display:flex;gap:7px;flex-wrap:wrap">
          <a class="btn pri sm" href="${IBJP.escH(manualBase)}" target="_blank"><i class="bi bi-journal-richtext"></i> Manual Completo (PDF)</a>
          <a class="btn sm" href="${IBJP.escH(manualWith('membresia'))}" target="_blank"><i class="bi bi-phone"></i> Membresia</a>
          <a class="btn sm" href="${IBJP.escH(manualWith('lideres'))}" target="_blank"><i class="bi bi-person-badge"></i> Líderes</a>
          <a class="btn sm" href="${IBJP.escH(manualWith('gestao'))}" target="_blank"><i class="bi bi-briefcase"></i> Pastores &amp; Secretaria</a>
          ${isSuperAdmin() ? `<a class="btn sm" href="${IBJP.escH(manualWith('superadmin'))}" target="_blank"><i class="bi bi-building-gear"></i> Super-Admin</a>` : ''}
        </div>
      </div>

      <div class="help-hero">
        <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.6px;opacity:.85;margin-bottom:4px">
          <i class="bi bi-heart-fill"></i> Propósito da Ferramenta · Espírito Batista de Cooperação
        </div>
        <h2>Agenda Regional Unificada + Autonomia Total para Cada Igreja</h2>
        <p>
          Esta ferramenta nasceu para fortalecer a <strong>cooperação entre as igrejas batistas da região</strong>:
          reunir em um só lugar as programações da <strong>ABREJUND</strong>, <strong>OPBB</strong>, <strong>CBESP / CBB</strong>
          e eventos abertos das igrejas irmãs — mantendo, ao mesmo tempo, um <strong>espaço exclusivo, isolado e autônomo</strong>
          para cada igreja local administrar seu próprio calendário com identidade, cores, departamentos e liderança próprias.
        </p>
        <div class="help-pillars">
          <div class="help-pillar">
            <b><i class="bi bi-diagram-3-fill"></i> Cooperação sem Duplicidade</b>
            <span>Quando a ABREJUND, a OPBB ou a CBESP atualizam uma data, todas as igrejas conectadas visualizam automaticamente — evitando choques de agenda no planejamento anual.</span>
          </div>
          <div class="help-pillar">
            <b><i class="bi bi-house-heart-fill"></i> Autonomia da Igreja Local</b>
            <span>Cada igreja possui sua própria base isolada, sua identidade visual, seus ministérios e seus usuários. Nenhuma igreja altera a agenda ou os dados de outra.</span>
          </div>
          <div class="help-pillar">
            <b><i class="bi bi-broadcast"></i> Cadastrou 1 vez, Publicou em Tudo</b>
            <span>Um evento salvo aqui já aparece no <strong>App Público (PC e Celular)</strong>, no <strong>Telão 16:9</strong> para o culto, no <strong>Cartaz A4 com QR Code</strong> e nas mensagens prontas de WhatsApp.</span>
          </div>
        </div>
      </div>

      <div class="help-steps">
        <div class="help-step">
          <div class="num">1</div>
          <h3>Identidade &amp; Equipe</h3>
          <p>Em <strong>Configurações</strong>, defina o nome, endereço, horários de cultos, cores da igreja, departamentos, espaços físicos e crie logins com senha temporária para pastores, secretária e líderes.</p>
          ${canManageSettings() ? '<button class="btn sm" data-go="config"><i class="bi bi-sliders"></i> Abrir Configurações</button>' : ''}
        </div>
        <div class="help-step">
          <div class="num">2</div>
          <h3>Cadastre ou Importe com IA</h3>
          <p>Clique em <strong>+ Novo Evento</strong> (com recorrência semanal/mensal e arrastar-e-soltar no mês) ou use <strong>Importar com IA</strong> para ler um PDF, foto de cartaz ou lista do WhatsApp em segundos.</p>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button class="btn sm" data-go="calendario"><i class="bi bi-calendar3"></i> Calendário</button>
            ${can('importAI') ? '<button class="btn sm" data-go="importar"><i class="bi bi-stars"></i> Importar IA</button>' : ''}
          </div>
        </div>
        <div class="help-step">
          <div class="num">3</div>
          <h3>Conflitos &amp; Mural Regional</h3>
          <p>O semáforo avisa na hora: 🟢 <strong>Livre</strong>, 🟡 <strong>Atenção</strong> (data regional ou equipe de mídia/louvor dividida) e 🔴 <strong>Conflito</strong> (mesmo espaço/horário). Marque <em>"Compartilhar no Mural Regional"</em> em aniversários e cultos abertos.</p>
          <button class="btn sm" data-help-planilha="1"><i class="bi bi-table"></i> Ver Visão Planilha</button>
        </div>
        <div class="help-step">
          <div class="num">4</div>
          <h3>Divulgue para a Membresia</h3>
          <p>Envie o link público nos grupos da igreja (instala como aplicativo no celular sem loja!), imprima o <strong>Cartaz A4 com QR Code</strong> para o mural e abra o <strong>Telão 16:9</strong> no projetor antes do culto.</p>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <a class="btn sm" href="${IBJP.escH(pubUrl)}" target="_blank"><i class="bi bi-phone"></i> App</a>
            <a class="btn sm" href="${IBJP.escH(telaoUrl)}" target="_blank"><i class="bi bi-easel2"></i> Telão</a>
            <a class="btn sm" href="${IBJP.escH(cartazUrl)}" target="_blank"><i class="bi bi-qr-code"></i> Cartaz</a>
          </div>
        </div>
      </div>

      <div class="grid-2-eq" style="margin-bottom:16px">
        <div class="panel">
          <div class="panel-head">
            <h2><i class="bi bi-people-fill" style="color:var(--brand)"></i> Perfis de Acesso (Menu Limpo por Função)</h2>
          </div>
          <div class="list-row"><div class="info"><b>Administrador Geral</b><small>Acesso completo à igreja/associação: agenda, aprovações, IA, avisos, usuários, perfis, identidade e auditoria.</small></div></div>
          <div class="list-row"><div class="info"><b>Secretaria (Gestão Ampla)</b><small>Gerencia todo o calendário, aprova pré-agendamentos, importa com IA e dispara avisos (sem menus técnicos).</small></div></div>
          <div class="list-row"><div class="info"><b>Pastor (Agenda &amp; Aprovações)</b><small>Visão limpa e direta para acompanhar a agenda, aprovar datas de departamentos e enviar avisos semanais.</small></div></div>
          <div class="list-row"><div class="info"><b>Líder de Departamento</b><small>Pré-agenda eventos apenas dos seus próprios ministérios (aguardando aprovação pastoral/secretaria).</small></div></div>
          <div class="list-row"><div class="info"><b>Equipe de Mídia / Telão</b><small>Acesso focado em Telão 16:9, Cartaz A4 com QR Code e textos prontos de avisos da semana.</small></div></div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <h2><i class="bi bi-share-fill" style="color:var(--brand)"></i> Compartilhar o App de ${IBJP.escH(short)}</h2>
          </div>
          <p style="font-size:12.5px;color:var(--txt2);margin:0 0 10px;line-height:1.55">
            Envie o link oficial de <strong>${IBJP.escH(church)}</strong> para os membros acompanharem a programação pelo celular ou computador (sem precisar de login nem senha):
          </p>
          <div style="background:var(--bg-subtle);border:1px dashed var(--brand);border-radius:10px;padding:10px 12px;font-family:monospace;font-size:12px;word-break:break-all;margin-bottom:10px">
            ${IBJP.escH(pubUrl)}
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">
            <button class="btn zap sm" id="btnHelpZapApp"><i class="bi bi-whatsapp"></i> Enviar Convite no WhatsApp</button>
            <button class="btn pri sm" id="btnHelpCopyApp"><i class="bi bi-clipboard"></i> Copiar Link Público</button>
          </div>
          <div class="live-check ok" style="margin:0">
            <i class="bi bi-shield-check"></i>
            <div>
              <strong>Dica de Segurança:</strong> clique no botão <strong>Conta</strong> no rodapé do menu lateral para cadastrar seu <strong>e-mail de recuperação</strong>. Assim você consegue recuperar sua senha sozinho em <em>"Esqueci minha senha"</em>.
            </div>
          </div>
        </div>
      </div>

      <div class="panel help-faq">
        <div class="panel-head">
          <h2><i class="bi bi-question-circle-fill" style="color:var(--brand)"></i> Perguntas Frequentes (FAQ)</h2>
        </div>
        <details open>
          <summary>Como os membros instalam o calendário como aplicativo no celular?</summary>
          <p>Basta abrir o link público no celular (Chrome no Android ou Safari no iPhone) e tocar em <strong>"Instalar App"</strong> (ou <em>Compartilhar → Adicionar à Tela de Início</em> no iPhone). O ícone aparece na tela do celular com a sigla e as cores da sua igreja, funcionando até sem internet.</p>
        </details>
        <details>
          <summary>Como funciona o Mural Regional e o compartilhamento de aniversários de igreja?</summary>
          <p>Ao criar ou editar um evento local (como o <strong>Aniversário da Igreja</strong>, um Congresso de Jovens ou Conferência aberta às coirmãs), marque a caixinha <strong>"Compartilhar no Mural Regional (ABREJUND / Coirmãs)"</strong>. Esse evento aparecerá automaticamente na aba de eventos regionais da ABREJUND, facilitando a cooperação e evitando datas sobrepostas.</p>
        </details>
        <details>
          <summary>Como funciona o Telão 16:9 para passar os avisos antes do culto?</summary>
          <p>Em <strong>Avisos &amp; Envios → Telão / Projetor (16:9)</strong> você escolhe o período (próximos 7 ou 14 dias), o estilo visual (Vinho, Azul, Grafite, Escuro), adiciona um aviso extra opcional e pode tanto <strong>baixar a imagem em Full HD (PNG)</strong> para colocar no PowerPoint/EasyWorship/OBS quanto abrir o <strong>Modo Projetor ao Vivo</strong> direto no navegador.</p>
        </details>
        <details>
          <summary>Posso editar ou mudar um evento de data rapidamente?</summary>
          <p>Sim! No <strong>Calendário (visão Mês)</strong> você pode simplesmente <strong>arrastar e soltar</strong> um evento de um dia para o outro (com botão <em>Desfazer</em> imediato se soltar errado), ou clicar em qualquer evento para editar todos os detalhes. Na visão <strong>Planilha Mensal</strong> você enxerga todos os departamentos lado a lado para evitar acúmulo de datas no mesmo fim de semana.</p>
        </details>
        <details>
          <summary>Esqueci minha senha ou quero trocar meu e-mail — o que faço?</summary>
          <p>Se você já cadastrou seu e-mail no botão <strong>Conta</strong> (rodapé do menu), clique em <strong>"Esqueci minha senha"</strong> na tela de login para receber um código de 6 dígitos por e-mail (confira também Spam/Promoções). Se ainda não tinha e-mail cadastrado, peça ao Administrador da igreja para gerar uma senha temporária em <strong>Configurações → Usuários &amp; Logins</strong>.</p>
        </details>
        <details>
          <summary>Esta ferramenta tem mensalidade ou custo para as igrejas da associação?</summary>
          <p>Não! Toda a arquitetura foi desenhada para operar com <strong>custo zero (R$ 0/mês)</strong> utilizando GitHub Pages, Planilhas Google isoladas, Google Apps Script e camada gratuita da Gemini IA — para abençoar e servir as igrejas da ABREJUND em espírito de cooperação.</p>
        </details>
      </div>
    `;
  }

  function bindAjudaEvents() {
    const s = (st.data && st.data.settings) || {};
    const orgSlug = (st.data && st.data.orgSlug) || IBJP.getOrgSlug();
    const short = s.shortName || orgSlug.toUpperCase();
    const church = s.churchName || short;
    const pubUrl = IBJP.buildOrgUrl('', orgSlug);
    if ($('btnHelpCopyApp')) {
      $('btnHelpCopyApp').onclick = () => navigator.clipboard.writeText(pubUrl).then(() => IBJP.toast('Link público copiado!'));
    }
    if ($('btnHelpZapApp')) {
      $('btnHelpZapApp').onclick = () => {
        const txt = [
          `⛪ *${church} (${short})*`,
          `Acompanhe toda a nossa programação oficial, cultos e agendas da região (ABREJUND / OPBB / CBESP) em um só lugar!`,
          '',
          `📲 *Acesse e salve na tela do celular:*`,
          pubUrl,
          '',
          `✨ _"Tudo, porém, seja feito com decência e ordem." — 1 Co 14:40_`
        ].join('\n');
        IBJP.openWhatsApp(txt);
      };
    }
    document.querySelectorAll('[data-help-planilha]').forEach(b => b.onclick = () => {
      st.calView = 'planilha';
      goPage('calendario');
    });
  }

  // ── LOGIN & BOOTSTRAP ──
  function showLogin(errMsg) {
    $('appShell').classList.remove('on');
    $('loginScreen').style.display = 'flex';
    const box = $('loginErr');
    if (errMsg) { box.textContent = errMsg; box.classList.add('on'); }
    else box.classList.remove('on');
  }

  function showApp() {
    $('loginScreen').style.display = 'none';
    $('appShell').classList.add('on');
  }

  // Ajusta links com ?org= imediatamente e carrega identidade pública na tela de login
  syncOrgNavLinks();
  IBJP.apiGet('public').then(pub => {
    const s = pub.settings || {};
    IBJP.applyBranding(s);
    syncOrgNavLinks(pub.orgSlug);
    $('loginChurch').textContent = s.churchName || (pub.orgSlug || 'ABREJUND').toUpperCase();
    $('loginSub').textContent = `${s.shortName || ''} · Painel Administrativo & Gestão Ministerial`;
    setBrandVisual('loginLogo', 'loginMono', s);
    if (pub.mode === 'local-simulator') {
      $('demoHint').style.display = 'block';
    }
  }).catch(() => {});

  $('btnFillAdmin').onclick = () => { $('inpLogin').value = 'admin'; $('inpPass').value = 'ibjp2027'; };
  if ($('btnFillSec')) $('btnFillSec').onclick = () => { $('inpLogin').value = 'secretaria'; $('inpPass').value = 'ibjp2027'; };
  $('btnFillLider').onclick = () => { $('inpLogin').value = 'lider'; $('inpPass').value = 'lider2027'; };

  // Fluxo "Esqueci minha senha" na tela de Login (com aviso anti-spam e cooldown de 60s)
  let recCooldownTimer = null;
  function clearRecCooldown() {
    if (recCooldownTimer) { clearInterval(recCooldownTimer); recCooldownTimer = null; }
    const btn = $('btnRecSend');
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i class="bi bi-envelope-check"></i> Enviar Código de Recuperação';
    }
  }
  function startRecCooldown(seconds) {
    clearRecCooldown();
    let left = seconds || 60;
    const btn = $('btnRecSend');
    if (!btn) return;
    btn.disabled = true;
    btn.innerHTML = `<i class="bi bi-hourglass-split"></i> Reenviar código em ${left}s`;
    recCooldownTimer = setInterval(() => {
      left--;
      if (left <= 0) {
        clearRecCooldown();
        if (btn) btn.innerHTML = '<i class="bi bi-arrow-repeat"></i> Reenviar Código de Recuperação';
      } else if (btn) {
        btn.innerHTML = `<i class="bi bi-hourglass-split"></i> Reenviar código em ${left}s`;
      }
    }, 1000);
  }

  function toggleRecover(show) {
    $('loginForm').style.display = show ? 'none' : 'block';
    $('recoverBox').style.display = show ? 'block' : 'none';
    $('loginErr').classList.remove('on');
    $('loginOk').style.display = 'none';
    if (show) {
      $('recLogin').value = $('inpLogin').value;
      $('recoverConfirmForm').style.display = 'none';
      $('recDevHint').style.display = 'none';
      if ($('recAntiSpamCard')) $('recAntiSpamCard').style.display = 'none';
      clearRecCooldown();
    } else {
      clearRecCooldown();
    }
  }
  $('btnShowRecover').onclick = () => toggleRecover(true);
  $('btnBackLogin').onclick = () => toggleRecover(false);

  $('recoverReqForm').onsubmit = async e => {
    e.preventDefault();
    const btn = $('btnRecSend');
    btn.disabled = true;
    $('loginErr').classList.remove('on');
    let sentOk = false;
    try {
      const r = await IBJP.apiPost('request_password_reset', { login: $('recLogin').value.trim() });
      sentOk = true;
      $('loginOk').textContent = r.message || 'Código enviado!';
      $('loginOk').style.display = 'block';
      $('recoverConfirmForm').style.display = 'block';
      if ($('recSenderAddr')) $('recSenderAddr').textContent = r.senderEmail || 'calendarioabrejund@gmail.com';
      if ($('recAntiSpamCard')) $('recAntiSpamCard').style.display = 'block';
      if (r.devCode) {
        $('recDevHint').innerHTML = `<strong><i class="bi bi-laptop"></i> Modo Simulador Local:</strong> código OTP gerado para <code>${IBJP.escH(r.devEmail)}</code>: <strong style="font-size:15px;letter-spacing:2px">${IBJP.escH(r.devCode)}</strong> (no Google Apps Script este código vai por e-mail real).`;
        $('recDevHint').style.display = 'block';
      }
      startRecCooldown(60);
    } catch (err) {
      $('loginErr').textContent = err.message;
      $('loginErr').classList.add('on');
    } finally {
      if (!sentOk) btn.disabled = false;
    }
  };

  $('recoverConfirmForm').onsubmit = async e => {
    e.preventDefault();
    $('loginErr').classList.remove('on');
    const p1 = $('recNewPass').value, p2 = $('recNewPass2').value;
    if (p1 !== p2) { $('loginErr').textContent = 'As duas senhas não conferem.'; $('loginErr').classList.add('on'); return; }
    try {
      const r = await IBJP.apiPost('confirm_password_reset', {
        login: $('recLogin').value.trim(),
        code: $('recCode').value.trim(),
        newPassword: p1
      });
      toggleRecover(false);
      $('inpLogin').value = $('recLogin').value.trim();
      $('inpPass').value = '';
      $('loginOk').textContent = r.message || 'Senha redefinida com sucesso!';
      $('loginOk').style.display = 'block';
    } catch (err) {
      $('loginErr').textContent = err.message;
      $('loginErr').classList.add('on');
    }
  };

  $('loginForm').onsubmit = async e => {
    e.preventDefault();
    const btn = $('btnLoginSubmit');
    btn.disabled = true;
    $('loginErr').classList.remove('on');
    $('loginOk').style.display = 'none';
    try {
      const res = await IBJP.apiPost('login', { login: $('inpLogin').value, password: $('inpPass').value });
      IBJP.setSessionToken(res.token, $('chkRemember') && $('chkRemember').checked);
      showApp();
      applyAppData(res);
      IBJP.toast(`Bem-vindo(a), ${res.user.name}!`);
    } catch (err) {
      showLogin(err.message || 'Falha no login');
    } finally {
      btn.disabled = false;
    }
  };

  $('btnMyPass').onclick = () => openChangePasswordModal(false);

  $('btnLogout').onclick = async () => {
    try { await IBJP.apiPost('logout', {}); } catch (e) {}
    IBJP.clearSessionToken(true);
    st.page = 'dashboard';
    document.querySelectorAll('.m-item[data-page]').forEach(el => el.classList.toggle('ativo', el.dataset.page === 'dashboard'));
    $('pageTitle').textContent = PAGE_TITLES.dashboard;
    closeModal(true);
    showLogin();
    IBJP.toast('Sessão encerrada com segurança.');
  };

  // Menu lateral, temas e header
  document.querySelectorAll('.m-item[data-page]').forEach(el => el.onclick = () => goPage(el.dataset.page));
  $('btnBrandHome').onclick = () => goPage('dashboard');
  $('btnToggleSb').onclick = () => {
    const col = document.documentElement.classList.toggle('sb-colapsada');
    localStorage.setItem('ibjp-sidebar', col ? 'colapsada' : 'aberta');
  };
  document.querySelectorAll('[data-set-tema]').forEach(b => b.onclick = () => setTheme(b.dataset.setTema));
  setTheme(localStorage.getItem('ibjp-admin-tema') || 'claro');

  $('btnNewEvent').onclick = () => openEventModal();
  $('btnQuickZap').onclick = () => {
    if (!st.data) return;
    IBJP.openWhatsApp(IBJP.buildWhatsAppWeekText(st.data.events, st.data.settings, st.lookup, IBJP.todayISO()));
  };
  $('btnRefresh').onclick = async () => {
    try {
      const res = await IBJP.apiPost('admin_bootstrap', {});
      applyAppData(res);
      IBJP.toast('Dados atualizados!');
    } catch (err) {
      if (/sess[aã]o/i.test(err.message)) showLogin(err.message);
      else IBJP.toast(err.message, 'bad');
    }
  };

  $('btnCloseModal').onclick = closeModal;
  $('modalVeu').onclick = e => { if (e.target === $('modalVeu')) closeModal(); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

  // ── PWA NO PAINEL ADMIN (INSTALÁVEL NO PC E CELULAR) ──
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('../sw.js').catch(() => {});
  }
  let deferredAdminPwa = null;
  const btnInstPwa = $('btnInstallAdminPwa');
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredAdminPwa = e;
    if (btnInstPwa) btnInstPwa.style.display = 'inline-flex';
  });
  window.addEventListener('appinstalled', () => {
    deferredAdminPwa = null;
    if (btnInstPwa) btnInstPwa.style.display = 'none';
    IBJP.toast('Painel Admin instalado como aplicativo!');
  });
  if (btnInstPwa) {
    const isIosAdm = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isStandaloneAdm = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    if (isIosAdm && !isStandaloneAdm) btnInstPwa.style.display = 'inline-flex';
    btnInstPwa.onclick = async () => {
      if (deferredAdminPwa) {
        deferredAdminPwa.prompt();
        await deferredAdminPwa.userChoice;
        deferredAdminPwa = null;
        btnInstPwa.style.display = 'none';
      } else {
        IBJP.toast('No iPhone/Safari: toque em Compartilhar ⬆️ → "Adicionar à Tela de Início".', 'ok', { duration: 6000 });
      }
    };
  }

  // Restaura sessão ativa automaticamente se já estiver logado
  (async function autoRestore() {
    const tok = IBJP.getSessionToken();
    if (!tok) { showLogin(); return; }
    try {
      const res = await IBJP.apiPost('admin_bootstrap', {}, tok);
      showApp();
      applyAppData(res);
    } catch (e) {
      IBJP.clearSessionToken();
      showLogin();
    }
  })();
})();
