/* ============================================================================
   Editor Interativo do Boletim Mensal da Igreja (Painel Admin)
   - Prévia ao vivo lado a lado (Celular/Online ou Folheto A4 2 Colunas)
   - Regras padrão configuráveis por Domingo (1º..5º), escalas e contatos
   - Salva na Planilha Google (aba Boletins, com fallback automático em settings)
   ============================================================================ */
(function (global) {
  'use strict';

  const bSt = {
    orgSlug: '',
    ym: '',
    draft: null,
    dirty: false,
    unlockedYm: '', // trava de segurança: boletim publicado só edita após desbloquear!
    previewMode: 'web', // web | colunas
    tabMobile: 'editor' // editor | preview
  };

  function esc(s) { return IBJP.escH(s); }

  function defaultYmForOrg(data) {
    const all = getAllBulletins(data);
    if (all.length) return all[0].ym;
    const now = IBJP.todayISO();
    const y = Number(now.slice(0, 4)), m = Number(now.slice(5, 7));
    // Se estamos no fim do mês (dia >= 20), já abre no próximo mês para facilitar o preparo do boletim!
    const day = Number(now.slice(8, 10));
    if (day >= 20) {
      const ny = m === 12 ? y + 1 : y;
      const nm = m === 12 ? 1 : m + 1;
      return `${ny}-${IBJP.pad(nm)}`;
    }
    return `${y}-${IBJP.pad(m)}`;
  }

  function getAllBulletins(data) {
    const s = (data && data.settings) || {};
    const listA = Array.isArray(data && data.bulletins) ? data.bulletins : [];
    const listB = Array.isArray(s.bulletins) ? s.bulletins : [];
    const map = {};
    listB.forEach(b => { if (b && b.ym) map[b.ym] = b; });
    listA.forEach(b => { if (b && b.ym) map[b.ym] = b; });
    return Object.keys(map).sort((a, b) => b.localeCompare(a)).map(k => map[k]);
  }

  function ensureDraft(ctx, forceYm) {
    const slug = (ctx.data && ctx.data.orgSlug) || IBJP.getOrgSlug();
    if (bSt.orgSlug !== slug) {
      bSt.orgSlug = slug;
      bSt.ym = '';
      bSt.draft = null;
      bSt.dirty = false;
      bSt.unlockedYm = '';
    }
    const targetYm = forceYm || bSt.ym || defaultYmForOrg(ctx.data);
    if (!bSt.draft || bSt.ym !== targetYm) {
      bSt.ym = targetYm;
      bSt.unlockedYm = '';
      const saved = getAllBulletins(ctx.data).find(b => b.ym === targetYm);
      const settingsWithLayers = Object.assign({}, ctx.data.settings || {}, { _layers: ctx.data.layers || [] });
      bSt.draft = saved
        ? JSON.parse(JSON.stringify(saved))
        : IBJPBoletim.buildMonthDraft(targetYm, ctx.data.events || [], settingsWithLayers, slug, null);
      bSt.dirty = false;
    }
    return bSt.draft;
  }

  function shiftYm(ym, delta) {
    let [y, m] = String(ym).split('-').map(Number);
    m += delta;
    while (m > 12) { m -= 12; y++; }
    while (m < 1) { m += 12; y--; }
    return `${y}-${IBJP.pad(m)}`;
  }

  function buildDatalistsHtml(cfg) {
    const preOpts = (cfg.preacherSuggestions || []).map(v => `<option value="${esc(v)}">`).join('');
    const lidOpts = (cfg.leaderSuggestions || []).map(v => `<option value="${esc(v)}">`).join('');
    const rosLists = (cfg.rosterFields || []).map(f =>
      `<datalist id="dl-ros-${esc(f.id)}">${(f.suggestions || []).map(v => `<option value="${esc(v)}">`).join('')}</datalist>`
    ).join('');
    return `
      <datalist id="dl-preachers">${preOpts}</datalist>
      <datalist id="dl-leaders">${lidOpts}</datalist>
      ${rosLists}
    `;
  }

  function renderPage(ctx) {
    const d = ensureDraft(ctx);
    const s = ctx.data.settings || {};
    const slug = ctx.data.orgSlug || IBJP.getOrgSlug();
    const cfg = IBJPBoletim.getDefaultConfig(s, slug);
    const allSaved = getAllBulletins(ctx.data);
    const savedRec = allSaved.find(b => b.ym === d.ym);
    const isPub = d.status === 'publicado';
    const isLocked = Boolean(isPub && bSt.unlockedYm !== d.ym);
    const [y, m] = d.ym.split('-').map(Number);
    const mName = `${IBJP.MESES[(m || 1) - 1]} de ${y}`;
    const pubUrl = IBJP.buildOrgUrl('boletim/?mes=' + encodeURIComponent(d.ym), slug);

    const statusBadge = isPub
      ? '<span class="badge ok"><i class="bi bi-globe2"></i> Publicado Online</span>'
      : (savedRec
        ? '<span class="badge warn"><i class="bi bi-pencil-square"></i> Rascunho Salvo</span>'
        : '<span class="badge info"><i class="bi bi-magic"></i> Novo (gerado do Calendário)</span>');

    const itemsHtml = (d.items || []).map((it, idx) => {
      if (it.type === 'sunday') {
        const morningTxt = (Array.isArray(it.morningLines) ? it.morningLines : []).join('\n');
        const roster = it.roster || {};
        return `
          <div class="panel" style="padding:12px 14px;margin-bottom:10px;border-left:4px solid var(--brand)" data-bidx="${idx}">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px">
              <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap">
                <span class="badge brand">${it.ordinal || ''}º Domingo</span>
                <strong style="font-size:13px">${IBJP.fmtDateBR(it.date)}</strong>
              </div>
              <div style="display:flex;gap:5px">
                <button type="button" class="btn zap sm" data-bol-item-zap="${idx}" title="Copiar / enviar lembrete da escala deste domingo no WhatsApp"><i class="bi bi-whatsapp"></i> Escala</button>
                <button type="button" class="btn danger sm" data-bol-del="${idx}" title="Remover este bloco"><i class="bi bi-trash"></i></button>
              </div>
            </div>

            <div class="form-grid" style="gap:8px">
              <div class="f-group full" style="margin:0">
                <label>Destaque do Domingo (opcional — aparece em vermelho/vinho no cabeçalho)</label>
                <input type="text" data-bf="${idx}:highlightTitle" value="${esc(it.highlightTitle || '')}" placeholder="Ex.: Momento Missionário na EBD · Dia da Bíblia · Culto Administrativo">
              </div>

              <div class="f-group full" style="margin:0">
                <label>Manhã / EBD (1 horário por linha — edite ou adicione como quiser)</label>
                <textarea rows="3" data-bf="${idx}:morningLines" placeholder="Ex.: Das 09h00 às 09h50 – EBD – Pr. Monteiro">${esc(morningTxt)}</textarea>
              </div>

              <div class="f-group" style="margin:0">
                <label>Culto da Noite · Ministração da Palavra</label>
                <input type="text" list="dl-preachers" data-bf="${idx}:nightPreacher" value="${esc(it.nightPreacher || '')}" placeholder="Escolha ou digite qualquer convidado...">
              </div>
              <div class="f-group" style="margin:0">
                <label>Culto da Noite · Dirigente do Culto (opcional)</label>
                <input type="text" list="dl-leaders" data-bf="${idx}:nightLeader" value="${esc(it.nightLeader || '')}" placeholder="Ex.: Irmão Rogério, Irmã Regiane...">
              </div>

              ${cfg.showSundayRoster && (cfg.rosterFields || []).length ? `
                <div class="f-group full" style="margin:2px 0 0">
                  <label style="color:var(--brand)"><i class="bi bi-people-fill"></i> Escala de Serviço do Domingo (deixe vazio se ainda for definir)</label>
                  <div class="form-grid" style="gap:7px;margin-top:4px">
                    ${cfg.rosterFields.map(f => `
                      <div class="f-group" style="margin:0">
                        <label style="font-size:10.5px">${f.group ? `<span style="color:var(--brand)">${esc(f.group)} ·</span> ` : ''}${esc(f.label)}</label>
                        <input type="text" list="dl-ros-${esc(f.id)}" data-bros="${idx}:${esc(f.id)}" value="${esc(roster[f.id] || '')}" placeholder="A definir...">
                      </div>
                    `).join('')}
                  </div>
                </div>
              ` : ''}

              <div class="f-group full" style="margin:0">
                <label>Observação extra deste domingo (opcional — ex.: Ceia do Senhor, Diáconos)</label>
                <input type="text" data-bf="${idx}:extraNotes" value="${esc(it.extraNotes || '')}" placeholder="Opcional...">
              </div>
            </div>
          </div>
        `;
      }

      // Evento da semana / especial
      const evRos = it.roster || {};
      const filledEvRosCount = (cfg.rosterFields || []).filter(f => String(evRos[f.id] || '').trim()).length;
      return `
        <div class="panel" style="padding:11px 13px;margin-bottom:8px;border-left:4px solid ${it.highlight ? '#D97706' : '#64748B'}" data-bidx="${idx}">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:7px">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
              <input type="date" data-bf="${idx}:date" value="${esc(it.date || '')}" style="padding:4px 7px;border:1px solid var(--borda);border-radius:7px;background:var(--input-bg);font-size:12px">
              <span style="font-size:11px;color:var(--mut)">até</span>
              <input type="date" data-bf="${idx}:endDate" value="${esc(it.endDate || '')}" title="Data fim (opcional para eventos de 2 ou mais dias)" style="padding:4px 7px;border:1px solid var(--borda);border-radius:7px;background:var(--input-bg);font-size:12px">
              <label style="display:inline-flex;align-items:center;gap:4px;font-size:11.5px;cursor:pointer;margin-left:4px">
                <input type="checkbox" data-bf="${idx}:highlight" ${it.highlight ? 'checked' : ''}>
                <span style="color:#B45309;font-weight:700">★ Especial</span>
              </label>
            </div>
            <div style="display:flex;gap:5px">
              ${it.highlight ? `<button type="button" class="btn zap sm" data-bol-item-zap="${idx}" title="Copiar / enviar lembrete e escala deste culto especial no WhatsApp"><i class="bi bi-whatsapp"></i> Lembrete</button>` : ''}
              <button type="button" class="btn danger sm" data-bol-del="${idx}" title="Remover este item do boletim"><i class="bi bi-trash"></i></button>
            </div>
          </div>
          <div class="form-grid" style="gap:7px">
            <div class="f-group full" style="margin:0">
              <input type="text" data-bf="${idx}:title" value="${esc(it.title || '')}" placeholder="Título do culto ou evento (ex.: Culto de estudo e oração)">
            </div>
            <div class="f-group full" style="margin:0">
              <textarea rows="2" data-bf="${idx}:details" placeholder="Detalhes, horário, pregador/dirigente ou sub-itens (1 por linha)...">${esc(it.details || '')}</textarea>
            </div>
            ${(it.highlight && cfg.showSundayRoster && (cfg.rosterFields || []).length) ? `
              <div class="f-group full" style="margin:2px 0 0">
                <details ${filledEvRosCount ? 'open' : ''} style="background:var(--bg-subtle);border:1px solid var(--borda);border-radius:9px;padding:7px 10px">
                  <summary style="cursor:pointer;font-size:11.5px;font-weight:700;color:var(--brand)"><i class="bi bi-people-fill"></i> Escala deste culto especial (opcional${filledEvRosCount ? ' · ' + filledEvRosCount + ' preenchido(s)' : ''})</summary>
                  <div class="form-grid" style="gap:7px;margin-top:8px">
                    ${cfg.rosterFields.map(f => `
                      <div class="f-group" style="margin:0">
                        <label style="font-size:10.5px">${f.group ? `<span style="color:var(--brand)">${esc(f.group)} ·</span> ` : ''}${esc(f.label)}</label>
                        <input type="text" list="dl-ros-${esc(f.id)}" data-bros="${idx}:${esc(f.id)}" value="${esc(evRos[f.id] || '')}" placeholder="Opcional...">
                      </div>
                    `).join('')}
                  </div>
                </details>
              </div>
            ` : ''}
          </div>
        </div>
      `;
    }).join('');

    return `
      ${buildDatalistsHtml(cfg)}
      <style id="bolAdminPrevCss">${IBJPBoletim.getBulletinCSS(s, { layout: bSt.previewMode, fontScale: d.fontScale || 'normal' })}</style>

      <!-- Barra superior de mês e ações -->
      <div class="panel" style="margin-bottom:12px;padding:13px 15px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn sm" id="btnBolPrevM" title="Mês anterior"><i class="bi bi-chevron-left"></i></button>
            <input type="month" id="inpBolYm" value="${esc(d.ym)}" style="padding:6px 10px;border:1.5px solid var(--borda);border-radius:9px;background:var(--input-bg);font:700 13px Poppins,sans-serif;color:var(--txt)">
            <button type="button" class="btn sm" id="btnBolNextM" title="Próximo mês"><i class="bi bi-chevron-right"></i></button>
            ${statusBadge}
            ${bSt.dirty ? '<span class="badge warn">Alterações não salvas</span>' : ''}
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <button type="button" class="btn sm" id="btnBolAiImport" style="background:linear-gradient(135deg,#7C3AED,#4F46E5);color:#fff;border-color:#6D28D9" title="Suba o boletim em Word (.docx), PDF, foto ou texto e a IA preenche todos os domingos, escalas e eventos automaticamente"><i class="bi bi-stars"></i> Importar Boletim (IA)</button>
            <button type="button" class="btn sm" id="btnBolSyncCal" ${isLocked ? 'disabled' : ''} title="${isLocked ? 'Desbloqueie o boletim publicado abaixo para sincronizar' : 'Puxa novos eventos do Calendário sem apagar o que você já editou'}"><i class="bi bi-arrow-repeat"></i> Puxar do Calendário</button>
            <button type="button" class="btn sm" id="btnBolCfg" title="Configurar Tema do Ano, Regras por Domingo (1º..5º), Escalas e Contatos"><i class="bi bi-sliders"></i> Configurar Modelo</button>
            ${!isLocked ? `<button type="button" class="btn sm" id="btnBolSaveDraft"><i class="bi bi-floppy"></i> Salvar Rascunho</button>` : ''}
            ${isLocked
              ? `<button type="button" class="btn warn sm" id="btnBolUnlockTop" title="Libera este boletim publicado para fazer correções"><i class="bi bi-unlock-fill"></i> Desbloquear p/ Editar</button>`
              : `<button type="button" class="btn ${isPub ? 'warn' : 'ok'} sm" id="btnBolPublish"><i class="bi bi-${isPub ? 'check2-circle' : 'globe2'}"></i> ${isPub ? 'Salvar & Travar Publicado' : 'Publicar Online'}</button>`}
            ${isPub ? `<button type="button" class="btn sm" id="btnBolUnpub" title="Volta o boletim para rascunho (oculta do link público)"><i class="bi bi-pause-circle"></i> Ocultar</button>` : ''}
            <button type="button" class="btn pri sm" id="btnBolPrint"><i class="bi bi-printer"></i> Imprimir / PDF</button>
            <button type="button" class="btn zap sm" id="btnBolZap"><i class="bi bi-whatsapp"></i> WhatsApp</button>
            ${isPub ? `<a class="btn sm" href="${esc(pubUrl)}" target="_blank" rel="noopener" title="Abrir página pública do boletim"><i class="bi bi-box-arrow-up-right"></i> Ver Online</a>` : ''}
          </div>
        </div>
        ${allSaved.length ? `
          <div style="margin-top:9px;padding-top:8px;border-top:1px solid var(--linha);display:flex;align-items:center;gap:6px;flex-wrap:wrap;font-size:11.5px;color:var(--mut)">
            <span><i class="bi bi-archive"></i> Boletins salvos:</span>
            ${allSaved.map(b => `
              <button type="button" class="chip ${b.ym === d.ym ? 'on' : ''}" data-bol-open="${esc(b.ym)}" style="padding:3px 9px;font-size:11px">
                <span class="pt" style="background:${b.status === 'publicado' ? '#16A34A' : '#D97706'}"></span>
                ${esc(b.ym.slice(5, 7) + '/' + b.ym.slice(0, 4))} ${b.status === 'publicado' ? '· Publicado' : '· Rascunho'}
              </button>
            `).join('')}
          </div>
        ` : ''}
      </div>

      <!-- Grade 2 colunas: Editor à esquerda | Prévia ao vivo à direita -->
      <div style="display:grid;grid-template-columns:minmax(0,1.08fr) minmax(0,.92fr);gap:14px;align-items:start" class="bol-workspace">
        <!-- COLUNA ESQUERDA: EDITOR -->
        <div>
          ${isLocked ? `
            <div class="panel" style="margin-bottom:10px;padding:11px 14px;border-left:4px solid var(--ok);background:color-mix(in srgb, var(--ok) 7%, var(--card));display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
              <div style="font-size:12px;color:var(--txt)">
                <i class="bi bi-lock-fill" style="color:var(--ok)"></i> <strong>Boletim Publicado e Protegido:</strong> os campos estão travados contra alterações acidentais. Imprimir, WhatsApp e Ver Online funcionam normalmente.
              </div>
              <button type="button" class="btn warn sm" id="btnBolUnlock"><i class="bi bi-unlock-fill"></i> Desbloquear para Editar</button>
            </div>
          ` : (isPub ? `
            <div class="panel" style="margin-bottom:10px;padding:10px 14px;border-left:4px solid #D97706;background:var(--warn-bg);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap">
              <div style="font-size:12px;color:var(--warn-tx)">
                <i class="bi bi-unlock-fill"></i> <strong>Edição desbloqueada neste boletim publicado.</strong> Ao concluir, clique em <em>Salvar &amp; Travar Publicado</em>.
              </div>
              <button type="button" class="btn sm" id="btnBolRelock"><i class="bi bi-lock"></i> Travar</button>
            </div>
          ` : '')}
          ${(() => {
            const quickItems = (d.items || []).map((it, idx) => ({ it, idx })).filter(x => x.it.type === 'sunday' || x.it.highlight);
            if (!quickItems.length) return '';
            return `<div class="panel" style="margin-bottom:10px;padding:9px 12px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;background:var(--bg-subtle)">
              <span style="font-size:11.5px;font-weight:700;color:var(--mut)"><i class="bi bi-whatsapp" style="color:#16A34A"></i> Lembretes de Escala &amp; Cultos Especiais:</span>
              ${quickItems.map(({ it, idx }) => {
                const dtShort = it.date ? `${it.date.slice(8, 10)}/${it.date.slice(5, 7)}` : '';
                if (it.type === 'sunday') {
                  return `<button type="button" class="btn sm" data-bol-item-zap="${idx}" title="Ver / copiar lembrete da escala do ${it.ordinal || ''}º Domingo (${IBJP.fmtDateBR(it.date)})" style="padding:4px 9px;font-size:11px"><i class="bi bi-whatsapp" style="color:#16A34A"></i> ${it.ordinal || ''}º Dom (${dtShort})</button>`;
                }
                const shortTit = String(it.title || 'Especial').length > 22 ? String(it.title).slice(0, 21) + '…' : String(it.title || 'Especial');
                return `<button type="button" class="btn sm" data-bol-item-zap="${idx}" title="Ver / copiar lembrete de ${esc(it.title || '')} (${IBJP.fmtDateBR(it.date)})" style="padding:4px 9px;font-size:11px;background:#FFFBF0;border-color:#F59E0B;color:#92400E"><i class="bi bi-star-fill" style="color:#D97706;font-size:10px"></i> ${dtShort} · ${esc(shortTit)}</button>`;
              }).join('')}
            </div>`;
          })()}
          <fieldset ${isLocked ? 'disabled' : ''} style="border:0;padding:0;margin:0;min-width:0;${isLocked ? 'opacity:.72' : ''}">
          <div class="panel" style="padding:13px 15px;margin-bottom:10px">
            <div class="panel-head" style="margin-bottom:8px">
              <h2><i class="bi bi-card-heading"></i> Cabeçalho &amp; Opções de ${esc(mName)}</h2>
              <select id="selBolFontScale" style="padding:5px 9px;border:1px solid var(--borda);border-radius:8px;background:var(--input-bg);font-size:12px">
                <option value="normal" ${(d.fontScale || 'normal') === 'normal' ? 'selected' : ''}>Letra: Normal</option>
                <option value="grande" ${d.fontScale === 'grande' ? 'selected' : ''}>Letra: Grande (leitura confortável)</option>
              </select>
            </div>
            <div class="form-grid" style="gap:8px">
              <div class="f-group" style="margin:0">
                <label>Título do Mês</label>
                <input type="text" id="inpBolTitle" value="${esc(d.monthTitle || '')}" placeholder="Ex.: Programações do Mês de Janeiro/27">
              </div>
              <div class="f-group" style="margin:0">
                <label>Tema Mensal (CBB / Igreja)</label>
                <input type="text" id="inpBolTheme" value="${esc(d.monthTheme || '')}" placeholder="Ex.: Mês da Bíblia · Oferta de Missões">
              </div>
              <div class="f-group" style="margin:0">
                <label>Data de Emissão (rodapé)</label>
                <input type="date" id="inpBolIssue" value="${esc(d.issueDate || IBJP.todayISO())}">
              </div>
              <div class="f-group full" style="margin:0">
                <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap;margin-bottom:3px">
                  <label style="margin:0">Avisos / Palavra Pastoral (opcional — deixe vazio para ocultar)</label>
                  <div style="display:flex;gap:4px;flex-wrap:wrap">
                    <button type="button" class="btn ghost sm" data-bol-note-tpl="ferias" style="padding:2px 7px;font-size:10.5px">+ Férias Pastorais</button>
                    <button type="button" class="btn ghost sm" data-bol-note-tpl="ceia" style="padding:2px 7px;font-size:10.5px">+ Ceia do Senhor</button>
                    <button type="button" class="btn ghost sm" data-bol-note-tpl="missoes" style="padding:2px 7px;font-size:10.5px">+ Missões</button>
                    <button type="button" class="btn ghost sm" data-bol-note-tpl="assembleia" style="padding:2px 7px;font-size:10.5px">+ Assembleia</button>
                  </div>
                </div>
                <textarea rows="2" id="inpBolNote" placeholder="Ex.: Férias Pastorais, avisos especiais ou palavra do pastor...">${esc(d.pastorNote || '')}</textarea>
              </div>
              ${(cfg.showBirthdays || (d.birthdays && d.birthdays.trim())) ? `
                <div class="f-group full" style="margin:4px 0 0">
                  <label>🎂 Aniversariantes do Mês (opcional — 1 por linha, ex.: <code>05/01 – Irmã Maria</code>)</label>
                  <textarea rows="3" id="inpBolBdays" placeholder="03/01 – Nome&#10;12/01 – Nome">${esc(d.birthdays || '')}</textarea>
                </div>
              ` : ''}
            </div>
          </div>

          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin:10px 2px 8px">
            <strong style="font-size:12.5px;color:var(--mut);text-transform:uppercase;letter-spacing:.04em">Programação &amp; Escalas (${(d.items || []).length} blocos)</strong>
            <div style="display:flex;gap:6px">
              <button type="button" class="btn sm" id="btnBolAddEv"><i class="bi bi-plus-circle"></i> Adicionar Evento</button>
              <button type="button" class="btn ghost sm" id="btnBolRebuild" title="Regera o mês inteiro a partir do Calendário e das regras padrão"><i class="bi bi-arrow-counterclockwise"></i> Regerar Mês</button>
            </div>
          </div>

          <div id="bolItemsList">${itemsHtml || '<div class="panel" style="padding:22px;text-align:center;color:var(--mut)">Nenhum bloco neste mês. Clique em "Puxar do Calendário" ou "Adicionar Evento".</div>'}</div>
          </fieldset>
        </div>

        <!-- COLUNA DIREITA: PRÉVIA AO VIVO -->
        <div style="position:sticky;top:74px">
          <div class="panel" style="padding:12px 14px">
            <div class="panel-head" style="margin-bottom:10px">
              <h2><i class="bi bi-eye"></i> Prévia Ao Vivo</h2>
              <div style="display:flex;gap:5px">
                <button type="button" class="btn ${bSt.previewMode === 'web' ? 'pri' : ''} sm" id="btnPrevWeb"><i class="bi bi-phone"></i> Celular / Online</button>
                <button type="button" class="btn ${bSt.previewMode === 'colunas' ? 'pri' : ''} sm" id="btnPrevCols"><i class="bi bi-layout-split"></i> 2 Colunas A4</button>
              </div>
            </div>
            <div id="bolLivePreview" style="max-height:76vh;overflow-y:auto;padding:10px;background:#F8FAFC;border:1px solid var(--borda);border-radius:10px">
              ${IBJPBoletim.renderBulletinHTML(d, s, slug, { layout: bSt.previewMode, forPrint: bSt.previewMode === 'colunas' })}
            </div>
          </div>
        </div>
      </div>
      <style>
        @media (max-width: 1080px) { .bol-workspace { grid-template-columns: 1fr !important; } }
      </style>
    `;
  }

  function refreshLivePreview(ctx) {
    const box = document.getElementById('bolLivePreview');
    const stTag = document.getElementById('bolAdminPrevCss');
    if (!box || !bSt.draft) return;
    const s = ctx.data.settings || {};
    const slug = ctx.data.orgSlug || IBJP.getOrgSlug();
    if (stTag) stTag.textContent = IBJPBoletim.getBulletinCSS(s, { layout: bSt.previewMode, fontScale: bSt.draft.fontScale || 'normal' });
    box.innerHTML = IBJPBoletim.renderBulletinHTML(bSt.draft, s, slug, { layout: bSt.previewMode, forPrint: bSt.previewMode === 'colunas' });
  }

  async function saveBulletinCloud(ctx, status) {
    if (!bSt.draft) return;
    const toSave = JSON.parse(JSON.stringify(bSt.draft));
    toSave.status = status;
    toSave.items = (toSave.items || []).slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    try {
      const res = await IBJP.apiPost('save_bulletin', { bulletin: toSave });
      bSt.draft = toSave;
      bSt.dirty = false;
      bSt.unlockedYm = '';
      ctx.applyAppData(res);
      IBJP.toast(res.message || (status === 'publicado' ? 'Boletim publicado online!' : 'Rascunho salvo!'));
    } catch (err) {
      // Fallback transparente caso o GAS em produção ainda não tenha sido republicado com save_bulletin
      if (/desconhecida|save_bulletin/i.test(String(err.message || ''))) {
        const list = getAllBulletins(ctx.data).filter(x => x.ym !== toSave.ym);
        toSave.updatedAt = new Date().toISOString();
        list.unshift(toSave);
        const res2 = await IBJP.apiPost('save_settings', { settings: { bulletins: list } });
        bSt.draft = toSave;
        bSt.dirty = false;
        bSt.unlockedYm = '';
        ctx.applyAppData(res2);
        IBJP.toast(status === 'publicado' ? 'Boletim publicado online!' : 'Rascunho do Boletim salvo!');
        return;
      }
      IBJP.toast(err.message || 'Erro ao salvar boletim', 'bad');
    }
  }

  function openConfigModal(ctx) {
    const s = ctx.data.settings || {};
    const slug = ctx.data.orgSlug || IBJP.getOrgSlug();
    const cfg = IBJPBoletim.getDefaultConfig(s, slug);
    const rosterJsonText = (cfg.rosterFields || []).map(f =>
      `${f.group ? f.group + ' | ' : ''}${f.label} :: ${(f.suggestions || []).join(', ')}`
    ).join('\n');
    const contactsText = (cfg.contacts || []).map(c => `${c.name} | ${c.phones}`).join('\n');

    const sundayCards = ['1', '2', '3', '4', '5'].map(k => {
      const sd = (cfg.sundayDefaults && cfg.sundayDefaults[k]) || {};
      return `
        <div style="border:1px solid var(--borda);border-radius:10px;padding:9px 11px;background:var(--bg-subtle)">
          <strong style="font-size:12px;color:var(--brand)">${k}º Domingo do Mês (sugestão padrão)</strong>
          <div class="form-grid" style="gap:6px;margin-top:6px">
            <div class="f-group full" style="margin:0">
              <label style="font-size:10.5px">Destaque padrão (opcional)</label>
              <input type="text" id="bcSunHl_${k}" value="${esc(sd.highlight || '')}" placeholder="Ex.: Momento Missionário na EBD">
            </div>
            <div class="f-group full" style="margin:0">
              <label style="font-size:10.5px">Horários da Manhã / EBD (1 por linha)</label>
              <textarea rows="2" id="bcSunMorn_${k}">${esc((sd.morningLines || []).join('\n'))}</textarea>
            </div>
            <div class="f-group" style="margin:0">
              <label style="font-size:10.5px">Noite · Ministração da Palavra padrão</label>
              <input type="text" id="bcSunPre_${k}" value="${esc(sd.nightPreacher || '')}" placeholder="Ex.: Pr. Rogério">
            </div>
            <div class="f-group" style="margin:0">
              <label style="font-size:10.5px">Noite · Dirigente padrão (opcional)</label>
              <input type="text" id="bcSunLid_${k}" value="${esc(sd.nightLeader || '')}" placeholder="Opcional...">
            </div>
          </div>
        </div>
      `;
    }).join('');

    ctx.openModal('Configurar Modelo do Boletim Mensal', 'Tudo é opcional e personalizável para sua igreja (reaproveitado em todos os meses)', `
      <form id="bolCfgForm" class="form-grid" style="gap:10px">
        <div class="f-group full" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:9px 14px;background:var(--bg-subtle);padding:12px 14px;border-radius:10px;border:1px solid var(--borda);margin-bottom:2px">
          <label class="chk-lbl"><input type="checkbox" id="bcEnabled" ${cfg.enabled !== false ? 'checked' : ''}> <span>Exibir botão "Boletim" no App Público</span></label>
          <label class="chk-lbl"><input type="checkbox" id="bcLogo" ${cfg.showLogo !== false ? 'checked' : ''}> <span>Exibir Logo da Igreja</span></label>
          <label class="chk-lbl"><input type="checkbox" id="bcQr" ${cfg.showQrCode !== false ? 'checked' : ''}> <span>Exibir QR Code da agenda</span></label>
          <label class="chk-lbl"><input type="checkbox" id="bcExt" ${cfg.includeExternalLayers !== false ? 'checked' : ''}> <span>Puxar datas ABREJUND / CBESP / OPBB</span></label>
          <label class="chk-lbl"><input type="checkbox" id="bcShowRoster" ${cfg.showSundayRoster !== false ? 'checked' : ''}> <span>Exibir Escala de Domingo</span></label>
          <label class="chk-lbl"><input type="checkbox" id="bcShowBdays" ${cfg.showBirthdays ? 'checked' : ''}> <span>Bloco "Aniversariantes do Mês" (opcional)</span></label>
        </div>

        <div class="f-group full">
          <label class="chk-lbl"><input type="checkbox" id="bcShowAff" ${cfg.showAffiliation ? 'checked' : ''}> <span>Filiação / Data de Organização (opcional)</span></label>
          <input type="text" id="bcAff" value="${esc(cfg.affiliation || '')}" placeholder="Ex.: Filiada à Convenção Batista Brasileira e organizada em 05/05/2001.">
        </div>

        <div class="f-group full">
          <label>Preencher Tema &amp; Divisa oficial (opcional — ou digite o tema próprio da igreja abaixo)</label>
          <select id="bcThemePreset">
            <option value="">— Escolher modelo denominacional (CBESP / CBB) —</option>
            <option value="cbesp2026">CBESP 2026 — Cooperação pela Fé (Filipenses 2.2)</option>
            <option value="cbb2026">CBB 2026 — Somos Um (João 17.11)</option>
            <option value="cbb2027">CBB 2027 — Somos Um — Na excelência da cooperação (1 Coríntios 3.9)</option>
          </select>
        </div>

        <div class="f-group">
          <label class="chk-lbl"><input type="checkbox" id="bcShowTheme" ${cfg.showThemeMotto !== false ? 'checked' : ''}> <span>Tema do Ano</span></label>
          <input type="text" id="bcYearTheme" value="${esc(cfg.yearTheme || '')}" placeholder="Ex.: COOPERAÇÃO PELA FÉ">
        </div>
        <div class="f-group">
          <label>Referência da Divisa</label>
          <input type="text" id="bcMottoRef" value="${esc(cfg.yearMottoRef || '')}" placeholder="Ex.: Filipenses 2.2">
        </div>
        <div class="f-group full">
          <label>Divisa Bíblica</label>
          <input type="text" id="bcMotto" value="${esc(cfg.yearMotto || '')}" placeholder="Texto do versículo da divisa...">
        </div>

        <div class="f-group full" style="border-top:1px solid var(--linha);padding-top:10px">
          <label class="chk-lbl"><input type="checkbox" id="bcMidOn" ${cfg.midweekEnabled ? 'checked' : ''}> <span>Gerar automaticamente Culto de Estudo / Oração na semana</span></label>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:5px">
            <select id="bcMidDay" style="width:auto;min-width:130px;padding:7px 10px">
              ${['Domingo', '2ª-feira', '3ª-feira', '4ª-feira', '5ª-feira', '6ª-feira', 'Sábado'].map((dn, i) => `<option value="${i}" ${Number(cfg.midweekWeekday) === i ? 'selected' : ''}>${dn}</option>`).join('')}
            </select>
            <input type="text" id="bcMidTitle" value="${esc(cfg.midweekTitle || 'Culto de estudo e oração')}" style="flex:1;min-width:190px;width:auto">
            <input type="time" id="bcMidTime" value="${esc(cfg.midweekTime || '20:00')}" style="width:120px">
          </div>
        </div>

        <div class="f-group">
          <label>Sugestões rápidas de Pregadores (separados por vírgula)</label>
          <input type="text" id="bcPreSug" value="${esc((cfg.preacherSuggestions || []).join(', '))}">
        </div>
        <div class="f-group">
          <label>Sugestões rápidas de Dirigentes (separados por vírgula)</label>
          <input type="text" id="bcLidSug" value="${esc((cfg.leaderSuggestions || []).join(', '))}">
        </div>

        <div class="f-group full" style="border-top:1px solid var(--linha);padding-top:10px">
          <label style="font-weight:700;color:var(--txt)">Regras Padrão por Domingo (1º ao 5º — pré-preenchimento editável)</label>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:8px;margin-top:6px">
            ${sundayCards}
          </div>
        </div>

        <div class="f-group full" style="border-top:1px solid var(--linha);padding-top:10px">
          <label>Campos da Escala de Domingo (1 por linha · formato: <code>Grupo | Nome :: Sugestão 1, Sugestão 2</code>)</label>
          <textarea rows="6" id="bcRosterTxt" style="font-family:monospace;font-size:11.5px">${esc(rosterJsonText)}</textarea>
        </div>

        <div class="f-group full">
          <label class="chk-lbl"><input type="checkbox" id="bcShowContacts" ${cfg.showContacts !== false ? 'checked' : ''}> <span>Telefones para Contatos no Rodapé (1 por linha · formato: <code>Nome | Telefone(s)</code>)</span></label>
          <textarea rows="4" id="bcContactsTxt" style="font-family:monospace;font-size:12px">${esc(contactsText)}</textarea>
        </div>

        <div class="f-group full" style="display:flex;justify-content:flex-end;gap:8px;border-top:1px solid var(--linha);padding-top:10px">
          <button type="button" class="btn" id="btnCancelBolCfg">Cancelar</button>
          <button type="submit" class="btn pri"><i class="bi bi-check2"></i> Salvar Modelo da Igreja</button>
        </div>
      </form>
    `);

    document.getElementById('btnCancelBolCfg').onclick = ctx.closeModal;
    const selPreset = document.getElementById('bcThemePreset');
    if (selPreset) {
      const PRESETS = {
        cbesp2026: { theme: 'COOPERAÇÃO PELA FÉ', motto: 'Tenham o mesmo modo de pensar, o mesmo amor, um só espírito e uma só atitude.', ref: 'Filipenses 2.2' },
        cbb2026: { theme: 'SOMOS UM', motto: '...para que sejam um, assim como somos um.', ref: 'João 17.11 (NAA)' },
        cbb2027: { theme: 'SOMOS UM — NA EXCELÊNCIA DA COOPERAÇÃO', motto: 'Porque nós somos cooperadores de Deus; vós sois lavoura de Deus e edifício de Deus.', ref: '1 Coríntios 3.9' }
      };
      selPreset.onchange = () => {
        const p = PRESETS[selPreset.value];
        if (!p) return;
        document.getElementById('bcShowTheme').checked = true;
        document.getElementById('bcYearTheme').value = p.theme;
        document.getElementById('bcMotto').value = p.motto;
        document.getElementById('bcMottoRef').value = p.ref;
        IBJP.toast('Tema e Divisa preenchidos! Você pode editar livremente antes de salvar.');
      };
    }
    document.getElementById('bolCfgForm').onsubmit = async (e) => {
      e.preventDefault();
      const parseCsv = v => String(v || '').split(',').map(x => x.trim()).filter(Boolean);
      const rosterFields = String(document.getElementById('bcRosterTxt').value || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean).map((line, i) => {
        const [left, right] = line.split('::');
        const parts = String(left || '').split('|').map(x => x.trim());
        const group = parts.length > 1 ? parts[0] : '';
        const label = parts.length > 1 ? parts.slice(1).join(' | ') : parts[0];
        const id = IBJP.semAc((group ? group + '_' : '') + label).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || ('campo_' + i);
        return { id, label, group, suggestions: parseCsv(right || '') };
      });
      const contacts = String(document.getElementById('bcContactsTxt').value || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
        const [name, phones] = line.split('|').map(x => x.trim());
        return { name: name || '', phones: phones || '' };
      }).filter(c => c.name || c.phones);

      const sundayDefaults = {};
      ['1', '2', '3', '4', '5'].forEach(k => {
        sundayDefaults[k] = {
          highlight: document.getElementById(`bcSunHl_${k}`).value.trim(),
          morningLines: document.getElementById(`bcSunMorn_${k}`).value.split(/\r?\n/).map(x => x.trim()).filter(Boolean),
          nightPreacher: document.getElementById(`bcSunPre_${k}`).value.trim(),
          nightLeader: document.getElementById(`bcSunLid_${k}`).value.trim()
        };
      });

      const nextCfg = {
        enabled: document.getElementById('bcEnabled').checked,
        showLogo: document.getElementById('bcLogo').checked,
        showQrCode: document.getElementById('bcQr').checked,
        showBirthdays: document.getElementById('bcShowBdays').checked,
        includeExternalLayers: document.getElementById('bcExt').checked,
        showSundayRoster: document.getElementById('bcShowRoster').checked,
        showAffiliation: document.getElementById('bcShowAff').checked,
        affiliation: document.getElementById('bcAff').value.trim(),
        showThemeMotto: document.getElementById('bcShowTheme').checked,
        yearTheme: document.getElementById('bcYearTheme').value.trim(),
        yearMotto: document.getElementById('bcMotto').value.trim(),
        yearMottoRef: document.getElementById('bcMottoRef').value.trim(),
        midweekEnabled: document.getElementById('bcMidOn').checked,
        midweekWeekday: Number(document.getElementById('bcMidDay').value),
        midweekTitle: document.getElementById('bcMidTitle').value.trim(),
        midweekTime: document.getElementById('bcMidTime').value.trim(),
        preacherSuggestions: parseCsv(document.getElementById('bcPreSug').value),
        leaderSuggestions: parseCsv(document.getElementById('bcLidSug').value),
        sundayDefaults,
        rosterFields,
        showContacts: document.getElementById('bcShowContacts').checked,
        contacts,
        defaultFontScale: (bSt.draft && bSt.draft.fontScale) || cfg.defaultFontScale || 'normal',
        defaultPrintLayout: cfg.defaultPrintLayout || 'colunas'
      };

      try {
        const res = await IBJP.apiPost('save_settings', { settings: { bulletinConfig: nextCfg } });
        ctx.closeModal();
        ctx.applyAppData(res);
        IBJP.toast('Modelo do Boletim da igreja salvo!');
      } catch (err) {
        IBJP.toast(err.message || 'Erro ao salvar modelo do boletim', 'bad');
      }
    };
  }

  function bindEvents(ctx) {
    const d = ensureDraft(ctx);
    const s = ctx.data.settings || {};
    const slug = ctx.data.orgSlug || IBJP.getOrgSlug();

    const changeMonth = (newYm) => {
      if (!/^\d{4}-\d{2}$/.test(newYm)) return;
      ensureDraft(ctx, newYm);
      ctx.renderPage();
    };

    const el = id => document.getElementById(id);
    if (el('btnBolPrevM')) el('btnBolPrevM').onclick = () => changeMonth(shiftYm(d.ym, -1));
    if (el('btnBolNextM')) el('btnBolNextM').onclick = () => changeMonth(shiftYm(d.ym, 1));
    if (el('inpBolYm')) el('inpBolYm').onchange = e => changeMonth(e.target.value);
    document.querySelectorAll('[data-bol-open]').forEach(b => b.onclick = () => changeMonth(b.dataset.bolOpen));

    if (el('btnBolUnlock')) el('btnBolUnlock').onclick = () => {
      bSt.unlockedYm = d.ym;
      ctx.renderPage();
      IBJP.toast('Boletim desbloqueado para edição. Salve ao concluir para travar novamente!', 'warn');
    };
    if (el('btnBolUnlockTop')) el('btnBolUnlockTop').onclick = () => {
      bSt.unlockedYm = d.ym;
      ctx.renderPage();
      IBJP.toast('Boletim desbloqueado para edição. Salve ao concluir para travar novamente!', 'warn');
    };
    if (el('btnBolRelock')) el('btnBolRelock').onclick = () => {
      if (bSt.dirty && !confirm('Existem alterações não salvas. Deseja travar e descartar essas alterações não salvas?')) return;
      bSt.unlockedYm = '';
      bSt.draft = null;
      ensureDraft(ctx, d.ym);
      ctx.renderPage();
    };

    if (el('btnBolAiImport')) el('btnBolAiImport').onclick = () => openAiImportModal(ctx);

    if (el('btnBolSyncCal')) el('btnBolSyncCal').onclick = () => {
      const settingsWithLayers = Object.assign({}, s, { _layers: ctx.data.layers || [] });
      bSt.draft = IBJPBoletim.buildMonthDraft(d.ym, ctx.data.events || [], settingsWithLayers, slug, bSt.draft);
      bSt.dirty = true;
      ctx.renderPage();
      IBJP.toast('Eventos do Calendário sincronizados neste boletim!');
    };

    if (el('btnBolRebuild')) el('btnBolRebuild').onclick = () => {
      if (!confirm('Regerar este mês do zero usando o Calendário e as regras padrão da igreja? (As alterações não salvas serão substituídas.)')) return;
      const settingsWithLayers = Object.assign({}, s, { _layers: ctx.data.layers || [] });
      bSt.draft = IBJPBoletim.buildMonthDraft(d.ym, ctx.data.events || [], settingsWithLayers, slug, null);
      bSt.dirty = true;
      ctx.renderPage();
      IBJP.toast('Boletim regerado a partir do Calendário!');
    };

    if (el('btnBolCfg')) el('btnBolCfg').onclick = () => openConfigModal(ctx);
    if (el('btnBolSaveDraft')) el('btnBolSaveDraft').onclick = () => saveBulletinCloud(ctx, 'rascunho');
    if (el('btnBolPublish')) el('btnBolPublish').onclick = () => saveBulletinCloud(ctx, 'publicado');
    if (el('btnBolUnpub')) el('btnBolUnpub').onclick = () => saveBulletinCloud(ctx, 'rascunho');
    if (el('btnBolPrint')) el('btnBolPrint').onclick = () => IBJPBoletim.openPrintWindow(bSt.draft, s, slug, 'colunas', bSt.draft.fontScale || 'normal');
    if (el('btnBolZap')) el('btnBolZap').onclick = () => openWhatsAppShareModal(ctx, 'Boletim Mensal Completo (WhatsApp)', IBJPBoletim.buildWhatsAppBulletinText(bSt.draft, s, slug));

    if (el('btnPrevWeb')) el('btnPrevWeb').onclick = () => { bSt.previewMode = 'web'; ctx.renderPage(); };
    if (el('btnPrevCols')) el('btnPrevCols').onclick = () => { bSt.previewMode = 'colunas'; ctx.renderPage(); };

    if (el('selBolFontScale')) el('selBolFontScale').onchange = e => { bSt.draft.fontScale = e.target.value; bSt.dirty = true; refreshLivePreview(ctx); };
    if (el('inpBolTitle')) el('inpBolTitle').oninput = e => { bSt.draft.monthTitle = e.target.value; bSt.dirty = true; refreshLivePreview(ctx); };
    if (el('inpBolTheme')) el('inpBolTheme').oninput = e => { bSt.draft.monthTheme = e.target.value; bSt.dirty = true; refreshLivePreview(ctx); };
    if (el('inpBolIssue')) el('inpBolIssue').onchange = e => { bSt.draft.issueDate = e.target.value; bSt.dirty = true; refreshLivePreview(ctx); };
    if (el('inpBolNote')) el('inpBolNote').oninput = e => { bSt.draft.pastorNote = e.target.value; bSt.dirty = true; refreshLivePreview(ctx); };
    if (el('inpBolBdays')) el('inpBolBdays').oninput = e => { bSt.draft.birthdays = e.target.value; bSt.dirty = true; refreshLivePreview(ctx); };

    const cfgNow = IBJPBoletim.getDefaultConfig(s, slug);
    const cList = (cfgNow.contacts || []).filter(c => c && c.name);
    const pTitular = (cList[0] && cList[0].name) || 'Pastor [Nome]';
    const pCobertura = cList.slice(1, 3).map(c => c.phones ? `${c.name} (${c.phones})` : c.name).join(' ou ') || '[Pastor/Líder de plantão e telefone]';
    const NOTE_TPLS = {
      ferias: `Férias Pastorais: O ${pTitular} estará em merecido período de férias de __/__ a __/__. Oremos por seu descanso e renovação! Em caso de necessidade pastoral neste período, entre em contato com ${pCobertura}.`,
      ceia: 'Ceia do Senhor: Preparemos o nosso coração em oração para celebrarmos juntos a Ceia do Senhor no próximo culto especial.',
      missoes: 'Campanha de Missões: Vamos orar, divulgar e contribuir com alegria para o avanço do Evangelho em nossa região, estado e nação!',
      assembleia: 'Assembleia da Igreja: Convidamos todos os membros para nossa Assembleia Ordinária logo após o culto/EBD. Sua presença é muito importante!'
    };
    document.querySelectorAll('[data-bol-note-tpl]').forEach(btn => btn.onclick = () => {
      const tpl = NOTE_TPLS[btn.dataset.bolNoteTpl];
      if (!tpl || !el('inpBolNote')) return;
      const cur = el('inpBolNote').value.trim();
      const next = cur ? (cur + '\n\n' + tpl) : tpl;
      el('inpBolNote').value = next;
      bSt.draft.pastorNote = next;
      bSt.dirty = true;
      refreshLivePreview(ctx);
      el('inpBolNote').focus();
      IBJP.toast('Modelo de aviso inserido! Ajuste as datas/nomes conforme necessário.');
    });

    document.querySelectorAll('[data-bol-item-zap]').forEach(btn => btn.onclick = () => {
      const it = (bSt.draft && bSt.draft.items) ? bSt.draft.items[Number(btn.dataset.bolItemZap)] : null;
      if (!it) return;
      const msg = IBJPBoletim.buildWhatsAppItemReminderText(it, bSt.draft, s, slug);
      const label = it.type === 'sunday'
        ? `Lembrete de Escala — ${it.ordinal || ''}º Domingo (${IBJP.fmtDateBR(it.date)})`
        : `Lembrete de Culto Especial — ${it.title || ''} (${IBJP.fmtDateBR(it.date)})`;
      openWhatsAppShareModal(ctx, label, msg);
    });

    if (el('btnBolAddEv')) el('btnBolAddEv').onclick = () => {
      bSt.draft.items.push({
        id: 'bi-ev-' + Date.now().toString(36),
        type: 'event',
        date: d.ym + '-01',
        endDate: '',
        title: 'Novo Evento / Programação',
        details: '',
        highlight: false,
        sourceEventId: ''
      });
      bSt.dirty = true;
      ctx.renderPage();
    };

    document.querySelectorAll('[data-bol-del]').forEach(btn => btn.onclick = () => {
      const idx = Number(btn.dataset.bolDel);
      bSt.draft.items.splice(idx, 1);
      bSt.dirty = true;
      ctx.renderPage();
    });

    document.querySelectorAll('[data-bf]').forEach(inp => {
      const handler = () => {
        const [idxStr, field] = inp.dataset.bf.split(':');
        const it = bSt.draft.items[Number(idxStr)];
        if (!it) return;
        if (field === 'morningLines') it.morningLines = inp.value.split(/\r?\n/);
        else if (field === 'highlight') {
          it.highlight = inp.checked;
          bSt.dirty = true;
          ctx.renderPage();
          return;
        }
        else it[field] = inp.value;
        bSt.dirty = true;
        refreshLivePreview(ctx);
      };
      inp.oninput = handler;
      if (inp.type === 'checkbox' || inp.type === 'date') inp.onchange = handler;
    });

    document.querySelectorAll('[data-bros]').forEach(inp => {
      inp.oninput = () => {
        const [idxStr, fid] = inp.dataset.bros.split(':');
        const it = bSt.draft.items[Number(idxStr)];
        if (!it) return;
        if (!it.roster) it.roster = {};
        it.roster[fid] = inp.value;
        bSt.dirty = true;
        refreshLivePreview(ctx);
      };
    });
  }

  function openAiImportModal(ctx) {
    const d = ensureDraft(ctx);
    const s = ctx.data.settings || {};
    const slug = ctx.data.orgSlug || IBJP.getOrgSlug();
    const cfg = IBJPBoletim.getDefaultConfig(s, slug);
    let aiFileBase64 = '';
    let aiFileMime = '';
    let aiFileName = '';

    ctx.openModal('Importar Boletim com Inteligência Artificial', 'Suba o boletim do pastor em Word (.docx), PDF, foto ou cole o texto — a IA preenche o editor automaticamente para você revisar', `
      <div class="form-grid" style="gap:10px">
        <div class="f-group full" style="margin:0">
          <div id="bolAiDrop" style="border:2px dashed var(--borda);border-radius:12px;padding:18px 14px;text-align:center;cursor:pointer;background:var(--bg-subtle)">
            <i class="bi bi-cloud-arrow-up" style="font-size:26px;color:var(--brand);display:block;margin-bottom:4px"></i>
            <strong style="font-size:13px">Clique ou arraste o Boletim aqui</strong>
            <div style="font-size:11.5px;color:var(--mut);margin-top:2px">Aceita <b>Word (.docx)</b>, <b>PDF (.pdf)</b> ou <b>Foto (.jpg / .png / .webp)</b></div>
            <div id="bolAiFileBadge" style="margin-top:6px;font-size:12px;font-weight:700;color:var(--brand)"></div>
            <input type="file" id="bolAiFile" accept=".docx,.pdf,image/png,image/jpeg,image/webp,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" style="display:none">
          </div>
        </div>

        <div class="f-group full" style="margin:0">
          <label>Ou cole o texto do boletim (copiado do Word ou WhatsApp):</label>
          <textarea id="bolAiText" rows="7" placeholder="Cole aqui a programação do mês, escalas dos domingos, avisos..."></textarea>
        </div>

        <div class="f-group full" style="margin:0;font-size:11.5px;color:var(--mut)">
          <i class="bi bi-info-circle"></i> A IA identifica automaticamente o mês, cada Domingo (1º ao 5º), horários da EBD, Ministração da Palavra, Dirigente, todas as escalas configuradas da igreja e datas especiais — e carrega tudo no editor para você revisar antes de salvar ou publicar.
        </div>

        <div class="f-group full" style="display:flex;justify-content:flex-end;gap:8px;border-top:1px solid var(--linha);padding-top:10px;margin:0">
          <button type="button" class="btn" id="btnBolAiCancel">Cancelar</button>
          <button type="button" class="btn pri" id="btnBolAiRun" style="background:linear-gradient(135deg,#7C3AED,#4F46E5);border-color:#6D28D9"><i class="bi bi-stars"></i> Ler Boletim com IA</button>
        </div>
      </div>
    `);

    const drop = document.getElementById('bolAiDrop');
    const inpFile = document.getElementById('bolAiFile');
    const badge = document.getElementById('bolAiFileBadge');
    const txtEl = document.getElementById('bolAiText');

    async function handleFile(f) {
      if (!f) return;
      const name = f.name || '';
      if (/\.doc$/i.test(name)) {
        aiFileBase64 = ''; aiFileMime = ''; aiFileName = '';
        badge.textContent = '';
        IBJP.toast('Word antigo (.doc) não é aceito diretamente. No Word, salve como ".docx" ou "PDF", ou copie e cole o texto abaixo.', 'warn', { duration: 7500 });
        return;
      }
      if (/\.docx$/i.test(name) && typeof ctx.extractDocxTextFromFile === 'function') {
        aiFileBase64 = ''; aiFileMime = ''; aiFileName = name;
        badge.textContent = '⏳ Lendo documento Word (.docx)...';
        try {
          const text = await ctx.extractDocxTextFromFile(f);
          if (!text || !text.trim()) throw new Error('Documento Word vazio ou contendo apenas imagens.');
          txtEl.value = text;
          badge.textContent = `✓ Word lido: ${name} (${text.split(/\n+/).length} linhas prontas para a IA!)`;
        } catch (err) {
          badge.textContent = '';
          IBJP.toast(err.message || 'Não foi possível ler o .docx', 'bad');
        }
        return;
      }
      aiFileName = name;
      aiFileMime = /\.pdf$/i.test(name) ? 'application/pdf' : (/\.png$/i.test(name) ? 'image/png' : (/\.webp$/i.test(name) ? 'image/webp' : (f.type || 'image/jpeg')));
      badge.textContent = `⏳ Preparando ${name}...`;
      const rd = new FileReader();
      rd.onload = () => {
        const resStr = String(rd.result || '');
        aiFileBase64 = resStr.includes(',') ? resStr.split(',')[1] : resStr;
        badge.textContent = `✓ Arquivo pronto: ${name}`;
      };
      rd.readAsDataURL(f);
    }

    drop.onclick = () => inpFile.click();
    drop.ondragover = e => { e.preventDefault(); drop.style.borderColor = 'var(--brand)'; };
    drop.ondragleave = () => { drop.style.borderColor = 'var(--borda)'; };
    drop.ondrop = e => { e.preventDefault(); drop.style.borderColor = 'var(--borda)'; handleFile(e.dataTransfer.files[0]); };
    inpFile.onchange = e => handleFile(e.target.files[0]);

    document.getElementById('btnBolAiCancel').onclick = ctx.closeModal;
    document.getElementById('btnBolAiRun').onclick = async () => {
      const text = String(txtEl.value || '').trim();
      if (!text && !aiFileBase64) {
        IBJP.toast('Envie um arquivo (.docx, PDF ou foto) ou cole o texto do boletim.', 'warn');
        return;
      }
      const btn = document.getElementById('btnBolAiRun');
      btn.disabled = true;
      btn.innerHTML = '<i class="bi bi-hourglass-split"></i> Analisando com IA...';
      try {
        const r = await IBJP.apiPost('ai_extract_bulletin', {
          text,
          fileBase64: aiFileBase64,
          mimeType: aiFileMime,
          defaultYm: d.ym,
          rosterFields: cfg.rosterFields || []
        });
        if (!r || !r.bulletin || !Array.isArray(r.bulletin.items) || !r.bulletin.items.length) {
          throw new Error('A IA não encontrou datas ou blocos de programação nesse arquivo.');
        }
        const b = r.bulletin;
        const ym = /^\d{4}-\d{2}$/.test(b.ym || '') ? b.ym : d.ym;
        const alreadyPub = getAllBulletins(ctx.data).find(x => x.ym === ym && x.status === 'publicado');
        if (alreadyPub && !confirm(`O Boletim de ${ym.slice(5, 7)}/${ym.slice(0, 4)} já está PUBLICADO online. Deseja carregar o conteúdo lido pela IA no editor para revisar? (Ele só será atualizado na nuvem quando você clicar em Salvar.)`)) {
          return;
        }
        const [y, m] = ym.split('-').map(Number);
        bSt.ym = ym;
        bSt.unlockedYm = alreadyPub ? ym : '';
        bSt.draft = {
          ym,
          status: 'rascunho',
          monthTitle: b.monthTitle || `Programações do Mês de ${IBJP.MESES[(m || 1) - 1]}/${String(y).slice(-2)}`,
          monthTheme: b.monthTheme || (s.monthlyThemes && s.monthlyThemes[String(m)]) || '',
          issueDate: b.issueDate || IBJP.todayISO(),
          pastorNote: b.pastorNote || '',
          birthdays: b.birthdays || '',
          fontScale: cfg.defaultFontScale || 'normal',
          items: b.items
        };
        bSt.dirty = true;
        ctx.closeModal();
        ctx.renderPage();
        IBJP.toast(`Boletim carregado pela IA (${r.engine || 'Gemini'}) com ${b.items.length} bloco(s)! Revise a prévia e clique em Salvar ou Publicar.`, 'ok', { duration: 6500 });
      } catch (err) {
        const msg = String(err.message || '');
        if (/desconhecida|ai_extract_bulletin/i.test(msg)) {
          IBJP.toast('Atualize e implante a nova versão do gas/Codigo.gs no Apps Script para ativar o Importador de Boletim com IA!', 'warn', { duration: 8500 });
        } else {
          IBJP.toast(msg || 'Erro ao analisar boletim com IA.', 'bad');
        }
      } finally {
        if (btn && document.body.contains(btn)) {
          btn.disabled = false;
          btn.innerHTML = '<i class="bi bi-stars"></i> Ler Boletim com IA';
        }
      }
    };
  }

  function openWhatsAppShareModal(ctx, title, text) {
    ctx.openModal(title, 'Revise ou ajuste o texto abaixo — você pode só copiar (para colar no WhatsApp Desktop do Windows) ou abrir direto no WhatsApp Web / Celular', `
      <div class="form-grid" style="gap:10px">
        <div class="f-group full" style="margin:0">
          <textarea id="bolZapPreviewTxt" rows="13" style="font-family:inherit;font-size:12.5px;line-height:1.5">${esc(text)}</textarea>
        </div>
        <div class="f-group full" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;border-top:1px solid var(--linha);padding-top:10px;margin:0">
          <button type="button" class="btn" id="btnBolZapClose">Fechar</button>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn pri" id="btnBolZapCopy"><i class="bi bi-clipboard-check"></i> Copiar Texto (p/ WhatsApp Desktop)</button>
            <button type="button" class="btn zap" id="btnBolZapOpenWeb"><i class="bi bi-whatsapp"></i> Abrir WhatsApp Web / Celular</button>
          </div>
        </div>
      </div>
    `);
    document.getElementById('btnBolZapClose').onclick = ctx.closeModal;
    document.getElementById('btnBolZapCopy').onclick = () => {
      const val = document.getElementById('bolZapPreviewTxt').value;
      navigator.clipboard.writeText(val).then(() => {
        IBJP.toast('Mensagem copiada! Agora basta dar Ctrl+V no grupo do WhatsApp.');
        ctx.closeModal();
      }).catch(() => {
        document.getElementById('bolZapPreviewTxt').select();
        document.execCommand('copy');
        IBJP.toast('Mensagem copiada! Agora basta dar Ctrl+V no WhatsApp.');
      });
    };
    document.getElementById('btnBolZapOpenWeb').onclick = () => {
      const val = document.getElementById('bolZapPreviewTxt').value;
      IBJP.openWhatsApp(val);
    };
  }

  global.IBJPBoletimAdmin = { renderPage, bindEvents };
})(window);
