/* ============================================================================
   Motor Compartilhado do Boletim Mensal da Igreja (IBJP / Hub ABREJUND)
   - 100% configurável e opcional por igreja (white-label)
   - Regras padrão por Domingo (1º..5º) + sugestões rápidas editáveis
   - Renderização editorial moderna: Online/Celular, A4 2 Colunas e Livreto Dobrado
   ============================================================================ */
(function (global) {
  'use strict';

  const DIAS_ABREV_PT = ['Dom', '2ªF', '3ªF', '4ªF', '5ªF', '6ªF', 'Sáb'];
  const DIAS_EXT_PT = ['Domingo', '2ª-feira', '3ª-feira', '4ª-feira', '5ª-feira', '6ª-feira', 'Sábado'];

  function esc(s) {
    return (global.IBJP && global.IBJP.escH)
      ? global.IBJP.escH(s)
      : String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function isIbjpOrg(settings, orgSlug) {
    const sl = String(orgSlug || (global.IBJP && global.IBJP.getOrgSlug && global.IBJP.getOrgSlug()) || '').toLowerCase();
    const sh = String((settings && settings.shortName) || '').toUpperCase();
    return sl === 'ibjp' || sh === 'IBJP';
  }

  function getDefaultConfig(settings, orgSlug) {
    const ibjp = isIbjpOrg(settings, orgSlug);
    const saved = (settings && settings.bulletinConfig && typeof settings.bulletinConfig === 'object')
      ? settings.bulletinConfig
      : {};

    const base = {
      enabled: true,
      showLogo: true,
      showAffiliation: ibjp,
      affiliation: ibjp
        ? 'Filiada à Convenção Batista Brasileira e organizada em 05/05/2001.'
        : 'Filiada à Convenção Batista Brasileira (CBB) · ABREJUND.',
      showThemeMotto: true,
      yearTheme: ibjp ? 'COOPERAÇÃO PELA FÉ' : '',
      yearMotto: ibjp ? 'Tenham o mesmo modo de pensar, o mesmo amor, um só espírito e uma só atitude.' : (settings && settings.verse ? settings.verse : ''),
      yearMottoRef: ibjp ? 'Filipenses 2.2' : '',
      showQrCode: true,
      showBirthdays: false,
      defaultFontScale: 'normal', // normal | grande
      defaultPrintLayout: 'colunas', // colunas | livreto | vertical
      includeExternalLayers: true,
      midweekEnabled: ibjp,
      midweekWeekday: 4, // 5ª-feira
      midweekTitle: 'Culto de estudo e oração',
      midweekTime: '20:00',
      showSundayRoster: true,
      preacherSuggestions: ibjp
        ? ['Pr. Edson', 'Pr. Rogério', 'Pr. Monteiro', 'Irmão Tales', 'Irmão Rogério', 'Irmã Regiane', 'Suelir', 'Pr. Convidado']
        : ['Pastor Titular', 'Pastor Auxiliar', 'Pregador Convidado'],
      leaderSuggestions: ibjp
        ? ['Irmão Rogério', 'Irmã Regiane', 'Irmão Tales', 'Pr. Edson', 'Pr. Rogério', 'Pr. Monteiro', 'Irmão Luiz', 'Irmão Aguinaldo']
        : ['Dirigente 1', 'Diácono', 'Líder de Ministério'],
      rosterFields: ibjp
        ? [
            { id: 'infantil_0_3', label: 'De 0 a 3 anos', group: 'Culto Infantil', suggestions: ['Rita', 'Júlia Barbosa', 'Regiane'] },
            { id: 'infantil_4_9', label: 'De 4 a 9 anos', group: 'Culto Infantil', suggestions: ['Regiane', 'Raquel', 'Vitória', 'Rita'] },
            { id: 'especiais', label: 'Especiais', group: '', suggestions: ['Ayslan e Levi', 'Priscila', 'Aguinaldo', 'MM'] },
            { id: 'lm', label: 'L.M. (Líder de Música)', group: '', suggestions: ['Andinho', 'Irmão Aguinaldo', 'Irmã Priscila'] },
            { id: 'som', label: 'Som', group: '', suggestions: ['Carlos', 'Félix', 'Irmão Neno'] },
            { id: 'imagens', label: 'Imagens / Projeção', group: '', suggestions: ['Mateus e Aline', 'Aline e Mateus'] }
          ]
        : [
            { id: 'infantil', label: 'Culto Infantil', group: '', suggestions: [] },
            { id: 'louvor', label: 'Louvor / Música', group: '', suggestions: [] },
            { id: 'som', label: 'Som', group: '', suggestions: [] },
            { id: 'midia', label: 'Imagens / Projeção', group: '', suggestions: [] }
          ],
      sundayDefaults: ibjp
        ? {
            '1': {
              highlight: 'Momento Missionário na EBD',
              morningLines: ['Das 09h00 às 09h50 – EBD – ', 'Das 09h50 às 10h00 – Momento missionário.', 'Das 10h00 às 11h00 – EBD – Classes.'],
              nightPreacher: 'Pr. Rogério'
            },
            '2': {
              highlight: '',
              morningLines: ['Das 09h00 às 10h00 – EBD – ', 'Das 10h00 às 11h00 – EBD – Classes.'],
              nightPreacher: 'Pr. Edson'
            },
            '3': {
              highlight: 'Culto Administrativo e Momento Missionário à noite',
              morningLines: ['Das 09h00 às 09h20 – Abertura da EBD.', 'Das 09h20 às 10h00 – Culto administrativo.', 'Das 10h00 às 11h00 – EBD – Classes.'],
              nightPreacher: 'Pr. Monteiro e momento missionário'
            },
            '4': {
              highlight: '',
              morningLines: ['Das 09h00 às 10h00 – EBD – ', 'Das 10h00 às 11h00 – EBD – Classes.'],
              nightPreacher: 'Pr. Edson'
            },
            '5': {
              highlight: '',
              morningLines: ['Das 09h00 às 10h00 – EBD – ', 'Das 10h00 às 11h00 – EBD – Classes.'],
              nightPreacher: 'Pr. Rogério'
            }
          }
        : {
            '1': { highlight: 'Ceia do Senhor', morningLines: ['09h00 – Escola Bíblica Dominical'], nightPreacher: '' },
            '2': { highlight: '', morningLines: ['09h00 – Escola Bíblica Dominical'], nightPreacher: '' },
            '3': { highlight: '', morningLines: ['09h00 – Escola Bíblica Dominical'], nightPreacher: '' },
            '4': { highlight: '', morningLines: ['09h00 – Escola Bíblica Dominical'], nightPreacher: '' },
            '5': { highlight: '', morningLines: ['09h00 – Escola Bíblica Dominical'], nightPreacher: '' }
          },
      showContacts: ibjp || Boolean(settings && settings.phone),
      contacts: ibjp
        ? [
            { name: 'Pr. Edson', phones: '97656-7712' },
            { name: 'Pr. Rogério', phones: '99905-6897' },
            { name: 'Pr. Monteiro', phones: '4581-1712 e 97299-3380' },
            { name: 'Irmão Luiz', phones: '97293-2216' }
          ]
        : (settings && settings.phone ? [{ name: 'Secretaria / Contato', phones: settings.phone }] : [])
    };

    const merged = Object.assign({}, base, saved);
    if (saved.sundayDefaults) {
      merged.sundayDefaults = Object.assign({}, base.sundayDefaults);
      ['1', '2', '3', '4', '5'].forEach(k => {
        if (saved.sundayDefaults[k]) {
          merged.sundayDefaults[k] = Object.assign({}, base.sundayDefaults[k] || {}, saved.sundayDefaults[k]);
        }
      });
    }
    if (!Array.isArray(merged.rosterFields)) merged.rosterFields = base.rosterFields;
    if (!Array.isArray(merged.contacts)) merged.contacts = base.contacts;
    if (!Array.isArray(merged.preacherSuggestions)) merged.preacherSuggestions = base.preacherSuggestions;
    if (!Array.isArray(merged.leaderSuggestions)) merged.leaderSuggestions = base.leaderSuggestions;
    return merged;
  }

  function formatShortDateBR(iso) {
    if (!iso || iso.length < 10) return '';
    return `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(2, 4)}`;
  }

  function formatEventDateHeader(item) {
    if (!item || !item.date) return '';
    const d1 = item.date;
    const w1 = IBJP.weekday(d1);
    if (item.endDate && item.endDate > d1) {
      const d2 = item.endDate;
      const w2 = IBJP.weekday(d2);
      const sameMonth = d1.slice(0, 7) === d2.slice(0, 7);
      const diff = IBJP.daysDiff(d1, d2);
      const daySpan = sameMonth
        ? (diff === 1
          ? `Dias ${d1.slice(8, 10)} e ${d2.slice(8, 10)}/${d1.slice(5, 7)}/${d1.slice(2, 4)}`
          : `De ${d1.slice(8, 10)} a ${d2.slice(8, 10)}/${d1.slice(5, 7)}/${d1.slice(2, 4)}`)
        : `De ${formatShortDateBR(d1)} a ${formatShortDateBR(d2)}`;
      const wSpan = diff === 1 ? `${DIAS_ABREV_PT[w1]} e ${DIAS_ABREV_PT[w2]}` : `${DIAS_ABREV_PT[w1]} a ${DIAS_ABREV_PT[w2]}`;
      return `${daySpan} · ${wSpan}`;
    }
    const wLabel = w1 === 6 ? 'Sábado' : (w1 === 0 ? 'Domingo' : DIAS_ABREV_PT[w1]);
    return `Dia ${formatShortDateBR(d1)} · ${wLabel}`;
  }

  function isGenericRegularSundayEvent(ev) {
    const t = IBJP.semAc(ev.title || '');
    return /^(ebd|escola biblica|culto dominical|culto matutino|culto noturno|culto da noite|culto de domingo)\b/.test(t);
  }

  function buildMonthDraft(ym, events, settings, orgSlug, existingBulletin) {
    const cfg = getDefaultConfig(settings, orgSlug);
    const [year, month] = String(ym || IBJP.todayISO().slice(0, 7)).split('-').map(Number);
    const pad = IBJP.pad;
    const daysInMonth = new Date(year, month, 0).getDate();
    const ymStr = `${year}-${pad(month)}`;
    const mStart = `${ymStr}-01`;
    const mEnd = `${ymStr}-${pad(daysInMonth)}`;
    const monthTheme = (settings && settings.monthlyThemes && settings.monthlyThemes[String(month)]) || '';

    const base = existingBulletin ? clone(existingBulletin) : {
      ym: ymStr,
      status: 'rascunho',
      monthTitle: `Programações do Mês de ${IBJP.MESES[month - 1]}/${String(year).slice(-2)}`,
      monthTheme: monthTheme,
      issueDate: IBJP.todayISO(),
      pastorNote: '',
      birthdays: '',
      fontScale: cfg.defaultFontScale || 'normal',
      items: []
    };
    if (!Array.isArray(base.items)) base.items = [];

    const existingSundayDates = new Set(base.items.filter(i => i.type === 'sunday').map(i => i.date));
    const existingSourceIds = new Set(base.items.map(i => i.sourceEventId).filter(Boolean));
    const existingEventKeys = new Set(base.items.filter(i => i.type === 'event').map(i => `${i.date}|${IBJP.semAc(i.title)}`));

    // 1. Garante todos os Domingos do mês (1º..5º)
    let sunOrdinal = 0;
    const midweekDates = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${ymStr}-${pad(d)}`;
      const wd = IBJP.weekday(iso);
      if (wd === 0) {
        sunOrdinal++;
        if (!existingSundayDates.has(iso)) {
          const def = (cfg.sundayDefaults && cfg.sundayDefaults[String(sunOrdinal)]) || {};
          const roster = {};
          (cfg.rosterFields || []).forEach(f => { roster[f.id] = ''; });
          base.items.push({
            id: `bi-dom-${ymStr}-${sunOrdinal}`,
            type: 'sunday',
            date: iso,
            ordinal: sunOrdinal,
            highlightTitle: def.highlight || '',
            highlight: true,
            morningLines: Array.isArray(def.morningLines) ? def.morningLines.slice() : ['09h00 – Escola Bíblica Dominical'],
            nightPreacher: def.nightPreacher || '',
            nightLeader: def.nightLeader || '',
            roster: roster,
            extraNotes: ''
          });
        }
      } else if (cfg.midweekEnabled && wd === Number(cfg.midweekWeekday)) {
        midweekDates.push(iso);
      }
    }

    // 2. Puxa eventos do Calendário deste mês
    const monthEvents = (events || [])
      .filter(ev => ev && ev.status !== 'Cancelado' && ev.visibility !== 'interno')
      .filter(ev => ev.startDate <= mEnd && (ev.endDate || ev.startDate) >= mStart)
      .filter(ev => {
        if (cfg.includeExternalLayers) return true;
        const priId = IBJP.getPrimaryLayerId((settings && settings._layers) || []);
        return !ev.layer || ev.layer === priId || ev.layer === ((settings && settings.shortName) || '').toUpperCase();
      })
      .sort((a, b) => (a.startDate + (a.startTime || '')).localeCompare(b.startDate + (b.startTime || '')));

    monthEvents.forEach(ev => {
      if (ev.id && existingSourceIds.has(ev.id)) return;
      const isSundayOnly = IBJP.weekday(ev.startDate) === 0 && (!ev.endDate || ev.endDate === ev.startDate);
      if (isSundayOnly && isGenericRegularSundayEvent(ev)) return;

      // Se for evento especial no Domingo (ex.: Culto Administrativo, Dia da Bíblia), enriquece o Domingo em vez de duplicar!
      if (isSundayOnly) {
        const sun = base.items.find(i => i.type === 'sunday' && i.date === ev.startDate);
        if (sun) {
          const ttl = String(ev.title || '').trim();
          if (ttl && !IBJP.semAc(sun.highlightTitle).includes(IBJP.semAc(ttl))) {
            sun.highlightTitle = sun.highlightTitle ? `${sun.highlightTitle} · ${ttl}` : ttl;
          }
          if (ev.description && !IBJP.semAc(sun.extraNotes).includes(IBJP.semAc(ev.description))) {
            sun.extraNotes = sun.extraNotes ? `${sun.extraNotes}\n${ev.description}` : ev.description;
          }
          return;
        }
      }

      const key = `${ev.startDate}|${IBJP.semAc(ev.title)}`;
      if (existingEventKeys.has(key)) return;
      existingEventKeys.add(key);

      const detParts = [];
      if (!ev.allDay && ev.startTime) detParts.push(`às ${ev.startTime.replace(':', 'h')}`);
      if (ev.locationText) detParts.push(ev.locationText);
      if (ev.description) detParts.push(ev.description);
      const isSpecial = /natal|ano novo|passagem|ceia|assembleia|conferencia|aniversario|batismo|fechamento|congresso/i.test(IBJP.semAc(ev.title));

      base.items.push({
        id: `bi-ev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        type: 'event',
        date: ev.startDate,
        endDate: ev.endDate && ev.endDate > ev.startDate ? ev.endDate : '',
        title: ev.title,
        details: detParts.join(' · '),
        highlight: isSpecial,
        sourceEventId: ev.id || ''
      });
    });

    // 3. Opcional: Cultos de Estudo e Oração na semana (se habilitado e ainda não existir culto nessa data)
    if (cfg.midweekEnabled && cfg.midweekTitle) {
      midweekDates.forEach(iso => {
        const hasSame = base.items.some(i => i.type === 'event' && i.date === iso && /orac|estudo|culto/i.test(IBJP.semAc(i.title)));
        if (!hasSame) {
          base.items.push({
            id: `bi-mw-${iso}`,
            type: 'event',
            date: iso,
            endDate: '',
            title: cfg.midweekTitle,
            details: cfg.midweekTime ? `às ${cfg.midweekTime.replace(':', 'h')}` : '',
            highlight: false,
            sourceEventId: ''
          });
        }
      });
    }

    base.items.sort((a, b) => {
      const c = String(a.date || '').localeCompare(String(b.date || ''));
      if (c !== 0) return c;
      if (a.type !== b.type) return a.type === 'sunday' ? -1 : 1;
      return 0;
    });

    return base;
  }

  function resolveChurchLogo(settings) {
    const siteRoot = IBJP.buildOrgUrl('', IBJP.getDefaultOrgSlug()).split('?')[0];
    const rawLogo = (settings && (settings.logoLight || settings.logoSquare || settings.logoDark)) || '';
    if (!rawLogo) return '';
    try {
      return /^(https?:|data:)/i.test(rawLogo)
        ? rawLogo
        : new URL(String(rawLogo).replace(/^\.\.\//, '').replace(/^\.\//, ''), siteRoot).href;
    } catch (_) {
      return '';
    }
  }

  function makePhoneLinksHtml(phonesStr, clickable) {
    const raw = String(phonesStr || '').trim();
    if (!clickable) return esc(raw);
    // Transforma números de telefone em links clicáveis (tel:/WhatsApp) mantendo conectores ("e", "/")
    return raw.replace(/(\(?\d{2}\)?\s*)?(\d{4,5}[-\s]?\d{4})/g, (match) => {
      const digits = match.replace(/\D/g, '');
      const full = digits.length <= 9 ? '11' + digits : digits;
      const isCell = digits.length >= 9 && (digits.slice(-9)[0] === '9');
      const href = isCell ? `https://wa.me/55${full}` : `tel:+55${full}`;
      const ico = isCell ? '💬' : '📞';
      return `<a class="bol-tel" href="${href}" target="_blank" rel="noopener">${ico} ${esc(match)}</a>`;
    });
  }

  function renderHeaderBlock(bulletin, settings, cfg, orgSlug) {
    const church = (settings && settings.churchName) || 'Igreja Batista';
    const short = (settings && settings.shortName) || String(orgSlug || 'HUB').toUpperCase();
    const pri = (settings && settings.primaryColor) || '#8B1E1A';
    const logoSrc = cfg.showLogo ? resolveChurchLogo(settings) : '';
    const monoTxt = short.length <= 6 ? short.toUpperCase() : short.split(/\s+/).map(p => p[0]).join('').slice(0, 4).toUpperCase();
    const logoHtml = cfg.showLogo
      ? (logoSrc
          ? `<div class="bol-logo"><img src="${esc(logoSrc)}" alt="${esc(short)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"><span class="bol-mono" style="display:none">${esc(monoTxt)}</span></div>`
          : `<div class="bol-logo"><span class="bol-mono">${esc(monoTxt)}</span></div>`)
      : '';
    const [y, m] = String(bulletin.ym || IBJP.todayISO().slice(0, 7)).split('-').map(Number);
    const mTitle = bulletin.monthTitle || `Programações do Mês de ${IBJP.MESES[(m || 1) - 1]}/${String(y || 2027).slice(-2)}`;

    return `
      <header class="bol-head">
        <div class="bol-head-top">
          ${logoHtml}
          <div class="bol-head-tx">
            <h1>${esc(church)}</h1>
            ${cfg.showAffiliation && cfg.affiliation ? `<div class="bol-aff">${esc(cfg.affiliation)}</div>` : ''}
            ${settings && (settings.address || settings.cityState) ? `<div class="bol-addr">${esc(settings.address || settings.cityState)}</div>` : ''}
          </div>
        </div>
        ${cfg.showThemeMotto && (cfg.yearTheme || cfg.yearMotto) ? `
          <div class="bol-theme-box">
            ${cfg.yearTheme ? `<div class="bol-year-t"><span>TEMA</span> ${esc(cfg.yearTheme)}</div>` : ''}
            ${cfg.yearMotto ? `<div class="bol-motto"><b>Divisa:</b> "${esc(cfg.yearMotto)}"${cfg.yearMottoRef ? ` <em>${esc(cfg.yearMottoRef)}</em>` : ''}</div>` : ''}
          </div>
        ` : ''}
        <div class="bol-month-bar">
          <div class="bol-month-t">${esc(mTitle)}</div>
          ${bulletin.monthTheme ? `<div class="bol-month-sub">${esc(bulletin.monthTheme)}</div>` : ''}
        </div>
      </header>
      ${bulletin.pastorNote && bulletin.pastorNote.trim() ? `
        <div class="bol-note">
          <div class="bol-note-lbl">Avisos &amp; Palavra Pastoral</div>
          <div class="bol-note-txt">${esc(bulletin.pastorNote.trim())}</div>
        </div>
      ` : ''}
    `;
  }

  function renderItemBlock(item, cfg, opts) {
    const isPrint = Boolean(opts && opts.forPrint);
    if (item.type === 'sunday') {
      const ord = item.ordinal || 1;
      const lines = (Array.isArray(item.morningLines) ? item.morningLines : [])
        .map(l => String(l || '').trim())
        .filter(Boolean);

      // Agrupa campos da escala (ex.: Culto Infantil 0-3 e 4-9 juntos)
      const fields = cfg.showSundayRoster ? (cfg.rosterFields || []) : [];
      const roster = item.roster || {};
      const rosterItemsHtml = fields.map(f => {
        const val = String(roster[f.id] || '').trim();
        const prefix = f.group ? `<span class="r-grp">${esc(f.group)} ·</span> ` : '';
        const disp = val
          ? `<strong>${esc(val)}</strong>`
          : (isPrint ? '<span class="r-blank">____________</span>' : '<span class="r-empty">a definir</span>');
        return `<div class="bol-r-item"><span class="r-lbl">${prefix}${esc(f.label)}:</span> ${disp}</div>`;
      }).join('');

      return `
        <article class="bol-card bol-sun">
          <div class="bol-sun-head">
            <span class="bol-sun-badge">${ord}º Domingo</span>
            <span class="bol-sun-dt">${esc(formatShortDateBR(item.date))}</span>
            ${item.highlightTitle ? `<span class="bol-sun-hl">— ${esc(item.highlightTitle)}</span>` : ''}
          </div>
          <div class="bol-sun-body">
            ${lines.length ? `
              <div class="bol-sun-sec">
                ${lines.map(l => `<div class="bol-line">${esc(l)}</div>`).join('')}
              </div>
            ` : ''}
            ${(item.nightPreacher || item.nightLeader) ? `
              <div class="bol-night">
                <b>Culto da Noite:</b>
                ${item.nightPreacher ? `<span>${esc(item.nightPreacher)}${item.nightLeader ? ' <em class="bol-role">(Palavra)</em>' : ''}</span>` : ''}
                ${item.nightPreacher && item.nightLeader ? ' · ' : ''}
                ${item.nightLeader ? `<span><b>Dirigente:</b> ${esc(item.nightLeader)}</span>` : ''}
              </div>
            ` : ''}
            ${item.extraNotes && item.extraNotes.trim() ? `
              <div class="bol-extra">${esc(item.extraNotes.trim())}</div>
            ` : ''}
            ${rosterItemsHtml ? `
              <div class="bol-roster">${rosterItemsHtml}</div>
            ` : ''}
          </div>
        </article>
      `;
    }

    // Evento da semana / especial
    const detLines = String(item.details || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    const evFields = (item.highlight && cfg.showSundayRoster && item.roster && typeof item.roster === 'object')
      ? (cfg.rosterFields || []).filter(f => String(item.roster[f.id] || '').trim())
      : [];
    const evRosterHtml = evFields.length ? `
      <div class="bol-roster" style="margin-top:5px;padding-top:5px">
        ${evFields.map(f => {
          const prefix = f.group ? `<span class="r-grp">${esc(f.group)} ·</span> ` : '';
          return `<div class="bol-r-item"><span class="r-lbl">${prefix}${esc(f.label)}:</span> <strong>${esc(String(item.roster[f.id]).trim())}</strong></div>`;
        }).join('')}
      </div>
    ` : '';
    return `
      <article class="bol-card bol-ev ${item.highlight ? 'hl' : ''}">
        <div class="bol-ev-head">
          ${item.highlight ? '<span class="bol-sp-badge">★ Especial</span>' : ''}
          <span class="bol-ev-dt">${esc(formatEventDateHeader(item))}</span>
          <span class="bol-ev-tit">${esc(item.title)}</span>
        </div>
        ${detLines.length ? `
          <div class="bol-ev-det">
            ${detLines.map(l => `<div>${esc(l)}</div>`).join('')}
          </div>
        ` : ''}
        ${evRosterHtml}
      </article>
    `;
  }

  function renderBirthdaysBlock(bulletin, cfg) {
    const raw = String((bulletin && bulletin.birthdays) || '').trim();
    if (!raw) return '';
    if (cfg && cfg.showBirthdays === false && !raw) return '';
    const lines = raw.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (!lines.length) return '';
    return `
      <section class="bol-bday">
        <div class="bol-bday-tit">🎂 Aniversariantes do Mês</div>
        <div class="bol-bday-grid">
          ${lines.map(l => `<div class="bol-bday-item">${esc(l)}</div>`).join('')}
        </div>
      </section>
    `;
  }

  function renderFooterBlock(bulletin, settings, cfg, orgSlug, opts) {
    const clickable = !(opts && opts.forPrint);
    const city = String((settings && settings.cityState) || 'Várzea Paulista').split('/')[0].trim();
    const dtBr = bulletin.issueDate ? formatShortDateBR(bulletin.issueDate) : formatShortDateBR(IBJP.todayISO());
    const pubUrl = IBJP.getPublicUrl(settings, orgSlug);
    const qrSvg = (cfg.showQrCode && global.IBJPQR && typeof global.IBJPQR.toSVG === 'function')
      ? global.IBJPQR.toSVG(pubUrl, { size: 78, margin: 2 })
      : '';

    const contacts = cfg.showContacts ? (cfg.contacts || []).filter(c => c && (c.name || c.phones)) : [];

    return `
      <footer class="bol-foot">
        <div class="bol-foot-grid">
          ${contacts.length ? `
            <div class="bol-contacts">
              <div class="bol-c-tit">Telefones para Contatos</div>
              ${contacts.map(c => `
                <div class="bol-c-row"><b>${esc(c.name)}:</b> ${makePhoneLinksHtml(c.phones, clickable)}</div>
              `).join('')}
            </div>
          ` : '<div></div>'}
          ${qrSvg ? `
            <div class="bol-qr">
              <div class="bol-qr-box">${qrSvg}</div>
              <span>Agenda online</span>
            </div>
          ` : ''}
        </div>
        <div class="bol-sig">
          <span>${esc(city)} – ${esc(dtBr)}</span>
          ${pubUrl ? `<span class="bol-url">${esc(pubUrl.replace(/^https?:\/\//, ''))}</span>` : ''}
        </div>
      </footer>
    `;
  }

  function getBulletinCSS(settings, opts) {
    const pri = (settings && settings.primaryColor) || '#8B1E1A';
    const dark = (settings && settings.primaryDark) || IBJP.darkenHex(pri, 0.36);
    const acc = (settings && settings.accentColor) || '#DF5A2B';
    const mode = (opts && opts.layout) || 'web'; // web | colunas | livreto | vertical
    const grande = (opts && opts.fontScale) === 'grande';
    const basePx = mode === 'web' || mode === 'vertical'
      ? (grande ? '14.5px' : '12.5px')
      : (grande ? '11.4px' : '10.1px');

    const pageRule = (mode === 'colunas' || mode === 'livreto')
      ? '@page { size: A4 landscape; margin: 9mm 10mm 10mm 10mm; }'
      : '@page { size: A4 portrait; margin: 10mm 12mm 11mm 12mm; }';

    return `
      ${pageRule}
      .bol-doc {
        --b-pri: ${pri};
        --b-dark: ${dark};
        --b-acc: ${acc};
        font-family: 'Poppins', system-ui, -apple-system, Arial, sans-serif;
        color: #182230;
        font-size: ${basePx};
        line-height: 1.44;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .bol-doc * { box-sizing: border-box; }
      .bol-head {
        border: 1px solid #E2E8F0;
        border-radius: 12px;
        overflow: hidden;
        margin-bottom: 10px;
        background: #fff;
        break-inside: avoid;
      }
      .bol-head-top {
        background: linear-gradient(135deg, var(--b-dark) 0%, var(--b-pri) 100%);
        color: #fff;
        padding: ${mode === 'web' || mode === 'vertical' ? '14px 16px' : '10px 12px'};
        display: flex;
        align-items: center;
        gap: 11px;
      }
      .bol-logo {
        background: #fff;
        border-radius: 10px;
        padding: 4px 7px;
        min-width: 44px;
        height: 44px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex: none;
        box-shadow: 0 3px 10px rgba(0,0,0,.22);
      }
      .bol-logo img { max-height: 36px; max-width: 90px; width: auto; object-fit: contain; display: block; }
      .bol-mono { font-weight: 800; font-size: 13px; color: var(--b-pri); align-items: center; justify-content: center; }
      .bol-head-tx { flex: 1; min-width: 0; }
      .bol-head-tx h1 { margin: 0; font-size: ${mode === 'web' || mode === 'vertical' ? '1.25em' : '1.15em'}; font-weight: 800; line-height: 1.18; text-transform: uppercase; letter-spacing: .01em; color: #fff; }
      .bol-aff { font-size: .82em; opacity: .94; margin-top: 2px; }
      .bol-addr { font-size: .8em; opacity: .88; margin-top: 1px; }
      .bol-theme-box {
        background: #FFFBEB;
        border-bottom: 1px solid #FDE68A;
        padding: 7px 12px;
        color: #334155;
      }
      .bol-year-t { font-weight: 800; font-size: .92em; color: var(--b-dark); letter-spacing: .02em; }
      .bol-year-t span { display: inline-block; background: var(--b-pri); color: #fff; font-size: .78em; padding: 1px 6px; border-radius: 5px; margin-right: 5px; vertical-align: middle; }
      .bol-motto { font-size: .86em; margin-top: 2px; line-height: 1.4; }
      .bol-motto em { color: var(--b-pri); font-weight: 700; font-style: normal; }
      .bol-month-bar {
        background: #F8FAFC;
        padding: 7px 12px;
        display: flex;
        align-items: baseline;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
      }
      .bol-month-t { font-weight: 800; font-size: 1.04em; color: #0F172A; text-transform: uppercase; letter-spacing: .02em; }
      .bol-month-sub { font-weight: 700; font-size: .88em; color: var(--b-pri); }

      .bol-note {
        background: #FEF3C7;
        border: 1px solid #FCD34D;
        border-left: 4px solid var(--b-pri);
        border-radius: 9px;
        padding: 7px 10px;
        margin-bottom: 9px;
        break-inside: avoid;
      }
      .bol-note-lbl { font-size: .78em; font-weight: 800; text-transform: uppercase; letter-spacing: .04em; color: var(--b-dark); margin-bottom: 2px; }
      .bol-note-txt { font-size: .92em; white-space: pre-wrap; color: #1E293B; }

      .bol-bday {
        margin-top: 8px;
        border: 1px solid #E2E8F0;
        border-left: 4px solid var(--b-acc);
        border-radius: 10px;
        padding: 8px 11px;
        background: #FFFBF5;
        break-inside: avoid;
      }
      .bol-bday-tit { font-size: .84em; font-weight: 800; text-transform: uppercase; letter-spacing: .04em; color: var(--b-dark); margin-bottom: 4px; }
      .bol-bday-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 2px 10px; }
      .bol-bday-item { font-size: .88em; color: #334155; }

      .bol-card {
        border: 1px solid #E2E8F0;
        border-radius: 10px;
        background: #fff;
        margin-bottom: 7px;
        break-inside: avoid;
        page-break-inside: avoid;
      }
      .bol-ev {
        padding: 6px 10px;
        border-left: 4px solid #64748B;
      }
      .bol-ev.hl {
        border-left-color: #D97706;
        background: #FFFBF0;
        border-color: #FDE68A;
      }
      .bol-ev-head { display: flex; flex-wrap: wrap; gap: 5px; align-items: center; }
      .bol-sp-badge {
        display: inline-block;
        background: #FEF3C7;
        color: #92400E;
        border: 1px solid #F59E0B;
        font-weight: 800;
        font-size: .74em;
        padding: 1px 6px;
        border-radius: 999px;
        text-transform: uppercase;
        letter-spacing: .03em;
      }
      .bol-ev-dt { font-weight: 800; color: var(--b-dark); font-size: .92em; }
      .bol-ev.hl .bol-ev-dt { color: #B45309; }
      .bol-ev.hl .bol-ev-tit { color: #78350F; }
      .bol-ev-tit { font-weight: 700; color: #0F172A; }
      .bol-ev-det { font-size: .9em; color: #334155; margin-top: 2px; padding-left: 2px; }

      .bol-sun {
        border-color: color-mix(in srgb, var(--b-pri) 35%, #CBD5E1);
        overflow: hidden;
      }
      .bol-sun-head {
        background: color-mix(in srgb, var(--b-pri) 11%, #fff);
        border-bottom: 1px solid color-mix(in srgb, var(--b-pri) 22%, #E2E8F0);
        border-left: 5px solid var(--b-pri);
        padding: 6px 10px;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
      }
      .bol-sun-badge {
        background: var(--b-pri);
        color: #fff;
        font-weight: 800;
        font-size: .8em;
        padding: 1px 7px;
        border-radius: 999px;
        text-transform: uppercase;
        letter-spacing: .03em;
      }
      .bol-sun-dt { font-weight: 800; color: var(--b-dark); font-size: .96em; }
      .bol-sun-hl { font-weight: 700; color: #991B1B; font-size: .94em; }
      .bol-sun-body { padding: 7px 10px 8px; }
      .bol-line { font-size: .93em; color: #1E293B; margin-bottom: 1.5px; }
      .bol-night {
        margin-top: 4px;
        padding: 4px 8px;
        background: #F8FAFC;
        border-left: 3px solid var(--b-dark);
        border-radius: 5px;
        font-size: .94em;
        color: #0F172A;
      }
      .bol-role { font-style: normal; font-size: .84em; color: #64748B; font-weight: 500; }
      .bol-extra { font-size: .88em; color: #475467; margin-top: 4px; white-space: pre-wrap; font-style: italic; }
      .bol-roster {
        margin-top: 6px;
        padding-top: 6px;
        border-top: 1px dashed #CBD5E1;
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: 3px 10px;
      }
      .bol-r-item { font-size: .86em; color: #334155; line-height: 1.38; }
      .bol-r-item .r-grp { color: var(--b-pri); font-weight: 700; }
      .bol-r-item .r-lbl { color: #475467; }
      .bol-r-item strong { color: #0F172A; font-weight: 700; }
      .bol-r-item .r-empty { color: #94A3B8; font-style: italic; font-size: .9em; }
      .bol-r-item .r-blank { color: #94A3B8; letter-spacing: .04em; }

      .bol-foot {
        margin-top: 9px;
        border: 1px solid #CBD5E1;
        border-top: 3px solid var(--b-pri);
        border-radius: 10px;
        padding: 9px 11px 7px;
        background: #F8FAFC;
        break-inside: avoid;
      }
      .bol-foot-grid { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
      .bol-contacts { flex: 1; min-width: 0; }
      .bol-c-tit { font-size: .82em; font-weight: 800; text-transform: uppercase; letter-spacing: .04em; color: var(--b-dark); margin-bottom: 3px; }
      .bol-c-row { font-size: .9em; color: #1E293B; margin-bottom: 2px; }
      .bol-tel { color: var(--b-pri); font-weight: 600; text-decoration: none; white-space: nowrap; }
      .bol-tel:hover { text-decoration: underline; }
      .bol-qr { text-align: center; flex: none; }
      .bol-qr-box { background: #fff; border: 1px solid #CBD5E1; border-radius: 8px; padding: 4px; display: inline-block; line-height: 0; }
      .bol-qr span { display: block; font-size: .74em; color: #475467; font-weight: 600; margin-top: 2px; }
      .bol-sig {
        margin-top: 7px;
        padding-top: 5px;
        border-top: 1px solid #E2E8F0;
        display: flex;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        font-size: .8em;
        color: #64748B;
        font-weight: 600;
      }
      .bol-url { color: var(--b-pri); }

      /* Modo A4 Paisagem 2 Colunas Corridas (Tradição do Pastor) */
      .bol-cols {
        column-count: 2;
        column-gap: 11mm;
        column-rule: 1px solid #CBD5E1;
      }

      /* Modo Livreto Dobrado A4 Frente e Verso (4 painéis A5: 4|1 e 2|3) */
      .bol-booklet-sheet {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 10mm;
        min-height: 185mm;
        position: relative;
        page-break-after: always;
        break-after: page;
      }
      .bol-booklet-sheet:last-child { page-break-after: auto; break-after: auto; }
      .bol-booklet-sheet::after {
        content: '';
        position: absolute;
        top: 0;
        bottom: 0;
        left: 50%;
        border-left: 1px dashed #CBD5E1;
      }
      .bol-panel { min-width: 0; position: relative; padding-bottom: 18px; }
      .bol-pnum {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        text-align: center;
        font-size: 8.5px;
        color: #94A3B8;
      }

      @media (max-width: 640px) {
        .bol-roster { grid-template-columns: 1fr; }
        .bol-cols { column-count: 1; }
      }
    `;
  }

  function renderBulletinHTML(bulletin, settings, orgSlug, opts) {
    const o = opts || {};
    const cfg = getDefaultConfig(settings, orgSlug);
    const mode = o.layout || 'web'; // web | vertical | colunas | livreto
    const items = (bulletin && Array.isArray(bulletin.items)) ? bulletin.items : [];

    const headHtml = renderHeaderBlock(bulletin, settings, cfg, orgSlug);
    const bdayHtml = cfg.showBirthdays !== false || (bulletin && bulletin.birthdays && bulletin.birthdays.trim()) ? renderBirthdaysBlock(bulletin, cfg) : '';
    const footHtml = renderFooterBlock(bulletin, settings, cfg, orgSlug, o);
    const blocks = items.map(it => ({
      weight: it.type === 'sunday' ? 3.2 : 1.15,
      html: renderItemBlock(it, cfg, o)
    }));

    if (mode === 'livreto') {
      // Distribui os blocos equilibradamente em 4 painéis A5 (Painel 1 começa com o Cabeçalho, Painel 4 termina com Contatos)
      const p1 = [headHtml];
      const p2 = [];
      const p3 = [];
      const p4 = [];
      const totalW = blocks.reduce((a, b) => a + b.weight, 0);
      const cap1 = Math.max(2.5, totalW * 0.21);
      const cap2 = Math.max(3.0, totalW * 0.29);
      const cap3 = Math.max(3.0, totalW * 0.29);
      let accW = 0;
      blocks.forEach(b => {
        if (accW < cap1) p1.push(b.html);
        else if (accW < cap1 + cap2) p2.push(b.html);
        else if (accW < cap1 + cap2 + cap3) p3.push(b.html);
        else p4.push(b.html);
        accW += b.weight;
      });
      if (bdayHtml) p4.push(bdayHtml);
      p4.push(footHtml);

      // Imposição Frente e Verso (virar na borda curta): Folha 1 = [Pág 4 | Pág 1], Folha 2 = [Pág 2 | Pág 3]
      return `
        <div class="bol-doc">
          <div class="bol-booklet-sheet">
            <div class="bol-panel">${p4.join('')}<div class="bol-pnum">4</div></div>
            <div class="bol-panel">${p1.join('')}<div class="bol-pnum">1</div></div>
          </div>
          <div class="bol-booklet-sheet">
            <div class="bol-panel">${p2.join('')}<div class="bol-pnum">2</div></div>
            <div class="bol-panel">${p3.join('')}<div class="bol-pnum">3</div></div>
          </div>
        </div>
      `;
    }

    if (mode === 'colunas') {
      return `
        <div class="bol-doc bol-cols">
          ${headHtml}
          ${blocks.map(b => b.html).join('')}
          ${bdayHtml}
          ${footHtml}
        </div>
      `;
    }

    // web / vertical
    return `
      <div class="bol-doc">
        ${headHtml}
        ${blocks.map(b => b.html).join('')}
        ${bdayHtml}
        ${footHtml}
      </div>
    `;
  }

  function buildWhatsAppBulletinText(bulletin, settings, orgSlug) {
    const cfg = getDefaultConfig(settings, orgSlug);
    const church = (settings && settings.churchName) || 'Igreja Batista';
    const lines = [`⛪ *${church.toUpperCase()}*`];
    if (cfg.showThemeMotto && cfg.yearTheme) lines.push(`✨ *TEMA:* ${cfg.yearTheme}`);
    if (cfg.showThemeMotto && cfg.yearMotto) lines.push(`_"${cfg.yearMotto}"_ ${cfg.yearMottoRef || ''}`);
    lines.push('', `📅 *${bulletin.monthTitle || 'Programações do Mês'}*`);
    if (bulletin.monthTheme) lines.push(`📌 _${bulletin.monthTheme}_`);
    if (bulletin.pastorNote && bulletin.pastorNote.trim()) {
      lines.push('', `📢 *Avisos:* ${bulletin.pastorNote.trim()}`);
    }
    lines.push('');

    (bulletin.items || []).forEach(it => {
      if (it.type === 'sunday') {
        lines.push(`🔴 *${it.ordinal || ''}º Domingo (${formatShortDateBR(it.date)})${it.highlightTitle ? ' — ' + it.highlightTitle : ''}*`);
        (it.morningLines || []).filter(Boolean).forEach(l => lines.push(`  • ${l}`));
        if (it.nightPreacher || it.nightLeader) {
          const np = [
            it.nightPreacher ? `${it.nightPreacher}${it.nightLeader ? ' (Palavra)' : ''}` : '',
            it.nightLeader ? `Dirigente: ${it.nightLeader}` : ''
          ].filter(Boolean).join(' · ');
          lines.push(`  🌙 *Noite:* ${np}`);
        }
        if (cfg.showSundayRoster && it.roster) {
          const filled = (cfg.rosterFields || []).map(f => {
            const v = String(it.roster[f.id] || '').trim();
            return v ? `${f.group ? f.group + ' ' : ''}${f.label}: ${v}` : '';
          }).filter(Boolean);
          if (filled.length) lines.push(`  👥 _Escala:_ ${filled.join(' | ')}`);
        }
        lines.push('');
      } else {
        const star = it.highlight ? '⭐ ' : '• ';
        lines.push(`${star}*${formatEventDateHeader(it)}* — ${it.title}${it.details ? ' (' + it.details.replace(/\r?\n/g, ' · ') + ')' : ''}`);
        if (it.highlight && cfg.showSundayRoster && it.roster) {
          const filledEv = (cfg.rosterFields || []).map(f => {
            const v = String(it.roster[f.id] || '').trim();
            return v ? `${f.group ? f.group + ' ' : ''}${f.label}: ${v}` : '';
          }).filter(Boolean);
          if (filledEv.length) lines.push(`  👥 _Escala:_ ${filledEv.join(' | ')}`);
        }
      }
    });

    if (bulletin.birthdays && bulletin.birthdays.trim()) {
      lines.push('', '🎂 *Aniversariantes do Mês:*');
      bulletin.birthdays.trim().split(/\r?\n/).map(s => s.trim()).filter(Boolean).forEach(l => lines.push(`• ${l}`));
    }

    if (cfg.showContacts && (cfg.contacts || []).length) {
      lines.push('', '📞 *Contatos:*');
      cfg.contacts.forEach(c => { if (c.name || c.phones) lines.push(`• ${c.name}: ${c.phones}`); });
    }
    const bolUrl = IBJP.buildOrgUrl('boletim/', orgSlug);
    lines.push('', `📖 Veja o boletim bonito no celular: ${bolUrl}`);
    return lines.join('\n');
  }

  function buildWhatsAppSundayRosterText(item, bulletin, settings, orgSlug) {
    const cfg = getDefaultConfig(settings, orgSlug);
    const church = (settings && settings.churchName) || 'Igreja Batista';
    const short = (settings && settings.shortName) || String(orgSlug || '').toUpperCase();
    const lines = [
      'Graça e paz! ⛪',
      `*Lembrete da Escala — ${item.ordinal || ''}º Domingo (${formatShortDateBR(item.date)})*`,
      `_${church} (${short})_`
    ];
    if (item.highlightTitle) lines.push(`✨ *Destaque:* ${item.highlightTitle}`);

    const mLines = (Array.isArray(item.morningLines) ? item.morningLines : []).map(s => String(s || '').trim()).filter(Boolean);
    if (mLines.length) {
      lines.push('', '☀️ *Manhã / EBD:*');
      mLines.forEach(l => lines.push(`• ${l}`));
    }
    if (item.nightPreacher || item.nightLeader) {
      const np = [
        item.nightPreacher ? `${item.nightPreacher}${item.nightLeader ? ' (Palavra)' : ''}` : '',
        item.nightLeader ? `Dirigente: ${item.nightLeader}` : ''
      ].filter(Boolean).join(' · ');
      lines.push('', `🌙 *Culto da Noite:* ${np}`);
    }
    if (cfg.showSundayRoster && (cfg.rosterFields || []).length) {
      const rLines = (cfg.rosterFields || []).map(f => {
        const v = String((item.roster && item.roster[f.id]) || '').trim();
        return `• ${f.group ? f.group + ' · ' : ''}${f.label}: ${v || '_(a definir)_'}`;
      });
      if (rLines.length) {
        lines.push('', '👥 *Escala de Serviço:*', ...rLines);
      }
    }
    if (item.extraNotes && item.extraNotes.trim()) {
      lines.push('', `📌 *Obs.:* ${item.extraNotes.trim()}`);
    }
    lines.push('', 'Que o Senhor abençoe grandemente o serviço de cada irmão(ã)! 🙏');
    return lines.join('\n');
  }

  function openPrintWindow(bulletin, settings, orgSlug, initialLayout, initialFontScale) {
    const cfg = getDefaultConfig(settings, orgSlug);
    const layout = initialLayout || cfg.defaultPrintLayout || 'colunas';
    const fontScale = initialFontScale || bulletin.fontScale || cfg.defaultFontScale || 'normal';
    const church = (settings && settings.churchName) || 'Igreja';
    const pri = (settings && settings.primaryColor) || '#8B1E1A';

    const w = window.open('', '_blank');
    if (!w) {
      alert('Permita pop-ups para abrir a visualização de impressão do Boletim.');
      return;
    }

    const cssCol = getBulletinCSS(settings, { layout: 'colunas', fontScale, forPrint: true });
    const cssLiv = getBulletinCSS(settings, { layout: 'livreto', fontScale, forPrint: true });
    const cssVer = getBulletinCSS(settings, { layout: 'vertical', fontScale, forPrint: true });
    const htmlCol = renderBulletinHTML(bulletin, settings, orgSlug, { layout: 'colunas', forPrint: true });
    const htmlLiv = renderBulletinHTML(bulletin, settings, orgSlug, { layout: 'livreto', forPrint: true });
    const htmlVer = renderBulletinHTML(bulletin, settings, orgSlug, { layout: 'vertical', forPrint: true });

    // Também pré-computa versões com fonte grande para troca instantânea na barra!
    const cssMap = {
      colunas_normal: getBulletinCSS(settings, { layout: 'colunas', fontScale: 'normal', forPrint: true }),
      colunas_grande: getBulletinCSS(settings, { layout: 'colunas', fontScale: 'grande', forPrint: true }),
      livreto_normal: getBulletinCSS(settings, { layout: 'livreto', fontScale: 'normal', forPrint: true }),
      livreto_grande: getBulletinCSS(settings, { layout: 'livreto', fontScale: 'grande', forPrint: true }),
      vertical_normal: getBulletinCSS(settings, { layout: 'vertical', fontScale: 'normal', forPrint: true }),
      vertical_grande: getBulletinCSS(settings, { layout: 'vertical', fontScale: 'grande', forPrint: true })
    };
    const htmlMap = { colunas: htmlCol, livreto: htmlLiv, vertical: htmlVer };

    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
      <title>Boletim Mensal — ${esc(church)} (${esc(bulletin.ym)})</title>
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet">
      <style id="dynStyle">${cssMap[`${layout}_${fontScale}`] || cssCol}</style>
      <style>
        body { margin: 0; background: #CBD5E1; font-family: 'Poppins', Arial, sans-serif; }
        .pbar { position: sticky; top: 0; z-index: 30; background: #0F172A; color: #fff; padding: 10px 16px; display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; box-shadow: 0 4px 16px rgba(0,0,0,.25); }
        .pbar .grp { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
        .pbar button { border: 1px solid #334155; background: #1E293B; color: #E2E8F0; border-radius: 8px; padding: 6px 11px; font: 600 11.5px Poppins, sans-serif; cursor: pointer; }
        .pbar button.on { background: ${pri}; border-color: ${pri}; color: #fff; }
        .pbar button.go { background: #15803D; border-color: #15803D; color: #fff; padding: 7px 15px; }
        .tip-liv { display: none; background: #FEF3C7; color: #78350F; text-align: center; font-size: 11.5px; padding: 6px 12px; border-bottom: 1px solid #FDE68A; }
        .tip-liv.on { display: block; }
        .sheet-wrap { max-width: ${layout === 'vertical' ? '660px' : '1100px'}; margin: 16px auto 30px; background: #fff; padding: 18px 20px; border-radius: 12px; box-shadow: 0 12px 36px rgba(15,23,42,.18); }
        @media print {
          .pbar, .tip-liv { display: none !important; }
          body { background: #fff !important; }
          .sheet-wrap { max-width: none !important; margin: 0 !important; padding: 0 !important; border-radius: 0 !important; box-shadow: none !important; }
        }
      </style>
    </head><body>
      <div class="pbar">
        <div class="grp">
          <button type="button" data-lay="colunas" class="${layout === 'colunas' ? 'on' : ''}">📄 2 Colunas (Tradicional)</button>
          <button type="button" data-lay="livreto" class="${layout === 'livreto' ? 'on' : ''}">📖 Livreto Dobrado (Frente/Verso)</button>
          <button type="button" data-lay="vertical" class="${layout === 'vertical' ? 'on' : ''}">📱 PDF Celular (Vertical)</button>
        </div>
        <div class="grp">
          <button type="button" data-fs="normal" class="${fontScale === 'normal' ? 'on' : ''}">A Fonte Normal</button>
          <button type="button" data-fs="grande" class="${fontScale === 'grande' ? 'on' : ''}">A+ Fonte Grande</button>
          <button type="button" class="go" onclick="window.print()">🖨️ Imprimir / Salvar PDF</button>
        </div>
      </div>
      <div class="tip-liv ${layout === 'livreto' ? 'on' : ''}" id="tipLiv">
        💡 <b>Dica de Impressão (Livreto Dobrado):</b> imprima em <b>A4 Paisagem · Frente e Verso (virar na borda curta)</b> e dobre a folha ao meio — vira um livrinho de 4 páginas na ordem certa!
      </div>
      <div class="sheet-wrap" id="sheetWrap">${htmlMap[layout] || htmlCol}</div>
      <script>
        (function(){
          var cssMap = ${JSON.stringify(cssMap)};
          var htmlMap = ${JSON.stringify(htmlMap)};
          var curLay = ${JSON.stringify(layout)};
          var curFs = ${JSON.stringify(fontScale)};
          function apply(){
            document.getElementById('dynStyle').textContent = cssMap[curLay + '_' + curFs] || cssMap.colunas_normal;
            document.getElementById('sheetWrap').innerHTML = htmlMap[curLay] || htmlMap.colunas;
            document.getElementById('sheetWrap').style.maxWidth = curLay === 'vertical' ? '660px' : '1100px';
            document.getElementById('tipLiv').classList.toggle('on', curLay === 'livreto');
            document.querySelectorAll('[data-lay]').forEach(function(b){ b.classList.toggle('on', b.dataset.lay === curLay); });
            document.querySelectorAll('[data-fs]').forEach(function(b){ b.classList.toggle('on', b.dataset.fs === curFs); });
          }
          document.querySelectorAll('[data-lay]').forEach(function(b){ b.onclick = function(){ curLay = b.dataset.lay; apply(); }; });
          document.querySelectorAll('[data-fs]').forEach(function(b){ b.onclick = function(){ curFs = b.dataset.fs; apply(); }; });
        })();
      </script>
    </body></html>`);
    w.document.close();
  }

  function getPresetIbjpDec2026() {
    return {
      ym: '2026-12',
      status: 'rascunho',
      monthTitle: 'Programações do Mês de Dezembro/26',
      monthTheme: 'Mês da Bíblia',
      issueDate: '2026-12-03',
      pastorNote: '',
      fontScale: 'normal',
      items: [
        { id: 'ibjp-2612-01', type: 'event', date: '2026-12-01', endDate: '2026-12-02', title: 'Acampamento dos Embaixadores do Rei em Sumaré', details: '', highlight: false, sourceEventId: '' },
        { id: 'ibjp-2612-02', type: 'event', date: '2026-12-03', endDate: '', title: 'Culto de estudo e oração', details: 'Irmão Tales e Pr. Edson.', highlight: false, sourceEventId: '' },
        { id: 'ibjp-2612-03', type: 'event', date: '2026-12-05', endDate: '2026-12-06', title: 'Confraternização dos diáconos e família em Sumaré', details: '', highlight: false, sourceEventId: '' },
        {
          id: 'ibjp-2612-dom1', type: 'sunday', date: '2026-12-06', ordinal: 1,
          highlightTitle: 'Momento Missionário na EBD', highlight: true,
          morningLines: ['Das 09h00 às 09h50 – EBD – Pr. Monteiro.', 'Das 09h50 às 10h00 – Momento missionário.', 'Das 10h00 às 11h00 – EBD – Classes.'],
          nightPreacher: 'Pr. Rogério', nightLeader: '',
          roster: { infantil_0_3: 'Rita', infantil_4_9: 'Regiane', especiais: 'Ayslan e Levi', lm: 'Andinho', som: 'Carlos', imagens: 'EBD – Mateus e Aline' },
          extraNotes: ''
        },
        { id: 'ibjp-2612-04', type: 'event', date: '2026-12-10', endDate: '', title: 'Culto de estudo e oração', details: 'Pr. Edson e irmã Regiane.', highlight: false, sourceEventId: '' },
        { id: 'ibjp-2612-05', type: 'event', date: '2026-12-12', endDate: '', title: 'Programações de Sábado', details: '1º – Programação PG Teens às 14h30.\n2º – Festa de Natal no Recanto dos Avós.', highlight: false, sourceEventId: '' },
        { id: 'ibjp-2612-06', type: 'event', date: '2026-12-12', endDate: '', title: 'Fechamento do calendário 2027', details: '3º – às 19h30 no templo.', highlight: true, sourceEventId: '' },
        {
          id: 'ibjp-2612-dom2', type: 'sunday', date: '2026-12-13', ordinal: 2,
          highlightTitle: 'EBD na Casa SOS Natal', highlight: true,
          morningLines: ['Das 09h30 às 10h30 – EBD na Casa SOS.', 'Das 09h00 às 10h00 – EBD – Suelir.', 'Das 10h00 às 11h00 – EBD – Classes.'],
          nightPreacher: 'Pr. Edson', nightLeader: 'Irmão Rogério',
          roster: { infantil_0_3: '', infantil_4_9: 'Raquel', especiais: 'Priscila', lm: 'Aguinaldo', som: 'Félix', imagens: 'EBD – Aline e Mateus' },
          extraNotes: ''
        },
        { id: 'ibjp-2612-07', type: 'event', date: '2026-12-16', endDate: '', title: 'Reunião online da diretoria e pastores e 122º Aniversário da CBESP', details: 'às 19h30.', highlight: false, sourceEventId: '' },
        { id: 'ibjp-2612-08', type: 'event', date: '2026-12-17', endDate: '', title: 'Culto de estudo e oração', details: 'Irmão Rogério e Pr. Edson.', highlight: false, sourceEventId: '' },
        { id: 'ibjp-2612-09', type: 'event', date: '2026-12-18', endDate: '', title: 'Confraternização da MM', details: '', highlight: false, sourceEventId: '' },
        { id: 'ibjp-2612-10', type: 'event', date: '2026-12-19', endDate: '', title: 'Programação especial dos jovens', details: '', highlight: false, sourceEventId: '' },
        {
          id: 'ibjp-2612-dom3', type: 'sunday', date: '2026-12-20', ordinal: 3,
          highlightTitle: 'Culto Administrativo e Momento Missionário à noite', highlight: true,
          morningLines: ['Das 09h00 às 09h20 – Abertura da EBD.', 'Das 09h20 às 10h00 – Culto administrativo.', 'Das 10h00 às 11h00 – EBD – Classes.'],
          nightPreacher: 'Pr. Monteiro e momento missionário', nightLeader: '',
          roster: { infantil_0_3: 'Júlia Barbosa', infantil_4_9: 'Vitória', especiais: 'Aguinaldo', lm: 'Irmão Aguinaldo', som: 'Irmão Neno', imagens: 'Mateus e Aline' },
          extraNotes: ''
        },
        { id: 'ibjp-2612-11', type: 'event', date: '2026-12-24', endDate: '', title: 'Culto alusivo ao Natal', details: 'Culto programado pela Comissão de programações especiais (inclusive as músicas) às 20h00.', highlight: true, sourceEventId: '' },
        { id: 'ibjp-2612-12', type: 'event', date: '2026-12-25', endDate: '', title: 'Natal em família', details: '', highlight: true, sourceEventId: '' },
        {
          id: 'ibjp-2612-dom4', type: 'sunday', date: '2026-12-27', ordinal: 4,
          highlightTitle: 'Dia da Bíblia na EBD', highlight: true,
          morningLines: ['Das 09h00 às 10h00 – EBD – Dia da Bíblia.', 'Das 10h00 às 11h00 – EBD – Classes.'],
          nightPreacher: 'Pr. Edson', nightLeader: 'Irmão Rogério',
          roster: { infantil_0_3: '', infantil_4_9: 'Rita', especiais: 'MM', lm: 'Irmã Priscila', som: 'Irmão Carlos', imagens: 'Aline e Mateus' },
          extraNotes: ''
        },
        { id: 'ibjp-2612-13', type: 'event', date: '2026-12-31', endDate: '', title: 'Culto alusivo à Passagem de Ano — Ano Novo', details: 'Culto promovido pela Comissão de programações especiais às 22h00.\n• Culto especial\n• Celebração da Ceia do Senhor — Pr. Edson e diáconos irmãos Rogério e Regiane\n• Confraternização', highlight: true, sourceEventId: '' },
        { id: 'ibjp-2612-14', type: 'event', date: '2027-01-01', endDate: '', title: 'Ano Novo em família', details: '', highlight: false, sourceEventId: '' }
      ]
    };
  }

  function buildWhatsAppItemReminderText(item, bulletin, settings, orgSlug) {
    if (item && item.type === 'sunday') {
      return buildWhatsAppSundayRosterText(item, bulletin, settings, orgSlug);
    }
    const cfg = getDefaultConfig(settings, orgSlug);
    const church = (settings && settings.churchName) || 'Igreja Batista';
    const short = (settings && settings.shortName) || String(orgSlug || '').toUpperCase();
    const lines = [
      'Graça e paz! ⛪',
      `*Lembrete — ${item.title}*`,
      `📅 *${formatEventDateHeader(item)}*`,
      `_${church} (${short})_`
    ];
    const detLines = String(item.details || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (detLines.length) {
      lines.push('', '📌 *Programação / Detalhes:*');
      detLines.forEach(l => lines.push(l.startsWith('•') || l.startsWith('-') ? l : `• ${l}`));
    }
    if (cfg.showSundayRoster && item.roster && typeof item.roster === 'object') {
      const filled = (cfg.rosterFields || []).map(f => {
        const v = String(item.roster[f.id] || '').trim();
        return v ? `• ${f.group ? f.group + ' · ' : ''}${f.label}: ${v}` : '';
      }).filter(Boolean);
      if (filled.length) {
        lines.push('', '👥 *Escala de Serviço:*', ...filled);
      }
    }
    lines.push('', 'Que o Senhor abençoe grandemente este momento especial! 🙏');
    return lines.join('\n');
  }

  global.IBJPBoletim = {
    getDefaultConfig,
    getPresetIbjpDec2026,
    buildMonthDraft,
    formatShortDateBR,
    formatEventDateHeader,
    getBulletinCSS,
    renderBulletinHTML,
    buildWhatsAppBulletinText,
    buildWhatsAppSundayRosterText,
    buildWhatsAppItemReminderText,
    openPrintWindow
  };
})(window);
