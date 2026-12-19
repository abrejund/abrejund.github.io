/**
 * Visão Planilha Mensal (1..31) — Estilo "Linha do Tempo / Remonte de Datas"
 * Mostra todos os dias do mês (1 a 28/30/31) em colunas e os Departamentos/Ministérios,
 * Instituições/Igrejas (IBJP, ABREJUND, OPBB, CBESP, CBB, Coirmãs) ou Espaços Físicos nas linhas,
 * destacando visualmente remontes de data, pré-agendamentos listrados e conflitos de espaço.
 */
(function (global) {
  'use strict';

  const DOW_1 = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];

  function renderPlanilhaMes(opts) {
    const { year, month, events, data, lookup, analysis, mode, onlyWithEvents, isAdmin } = opts;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const today = IBJP.todayISO();
    const ymPrefix = `${year}-${IBJP.pad(month + 1)}`;

    // Calcula dias do mês e agrupa semanas (Domingo..Sábado)
    const days = [];
    const weeks = [];
    let curWeek = null;
    let weekIdx = 0;

    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${ymPrefix}-${IBJP.pad(d)}`;
      const wd = IBJP.weekday(iso);
      const isNewWeek = (d === 1) || (wd === 0);
      if (isNewWeek) {
        weekIdx++;
        curWeek = { num: weekIdx, odd: weekIdx % 2 === 1, span: 0, startDay: d };
        weeks.push(curWeek);
      }
      curWeek.span++;
      days.push({
        d,
        iso,
        wd,
        dow1: DOW_1[wd],
        fs: wd === 0 || wd === 6,
        hj: iso === today,
        ws: d > 1 && wd === 0,
        odd: curWeek.odd
      });
    }

    // Filtra eventos que intersectam este mês
    const monthStart = `${ymPrefix}-01`;
    const monthEnd = `${ymPrefix}-${IBJP.pad(daysInMonth)}`;
    const monthEvs = (events || []).filter(e =>
      e.status !== 'Cancelado' && e.startDate <= monthEnd && (e.endDate || e.startDate) >= monthStart
    );

    // Indexa todos os eventos por dia ISO para a linha de resumo de remontes
    const dayAllMap = new Map();
    days.forEach(x => dayAllMap.set(x.iso, []));
    monthEvs.forEach(ev => {
      IBJP.expandEventDays(ev).forEach(iso => {
        if (dayAllMap.has(iso)) dayAllMap.get(iso).push(ev);
      });
    });

    // Monta as linhas conforme o agrupamento escolhido
    const groupMode = mode || 'ministerio'; // ministerio | origem | espaco
    let rows = [];
    if (groupMode === 'origem') {
      rows = (data.layers || []).map(l => ({
        id: l.id,
        name: l.short || l.name,
        sub: l.name !== l.short ? l.name : '',
        color: l.color || '#8B1E1A',
        events: monthEvs.filter(e => e.layer === l.id)
      }));
    } else if (groupMode === 'espaco') {
      rows = (data.spaces || []).map(sp => ({
        id: sp.id,
        name: sp.name,
        sub: sp.exclusive ? 'Exclusivo' : 'Compartilhável',
        color: sp.exclusive ? '#8B1E1A' : '#475569',
        events: monthEvs.filter(e => e.spaceId === sp.id)
      }));
    } else {
      // Por Departamento / Ministério
      rows = (data.ministries || []).map(m => ({
        id: m.id,
        name: m.name,
        sub: m.leader || '',
        color: m.color || '#8B1E1A',
        events: monthEvs.filter(e => e.ministryId === m.id)
      }));
    }

    const totalRows = rows.length;
    if (onlyWithEvents) {
      const filtered = rows.filter(r => r.events.length > 0);
      if (filtered.length) rows = filtered;
    }

    // Conta quantos dias têm remonte (2+ eventos) ou conflito vermelho no mês
    let diasRemonte = 0, diasConflito = 0;
    const summaryCells = days.map((x, ci) => {
      const list = dayAllMap.get(x.iso) || [];
      const n = list.length;
      const hasConf = list.some(e => analysis.byId[e.id] && analysis.byId[e.id].level === 'conflict');
      const hasAtt = !hasConf && list.some(e => analysis.byId[e.id] && analysis.byId[e.id].level === 'attention');
      if (hasConf) diasConflito++;
      if (n >= 2) diasRemonte++;
      const cls = ['plan-d', x.ws ? 'ws' : '', x.fs ? 'fs' : '', x.odd ? 'imp' : '', x.hj ? 'hj' : ''].filter(Boolean).join(' ');
      let badge = '';
      if (n > 0) {
        const bCls = hasConf ? 'n3' : ((n >= 2 || hasAtt) ? 'n2' : 'n1');
        badge = `<span class="plan-nf ${bCls}">${n}</span>`;
      }
      const tipText = n
        ? `${IBJP.fmtDayShort(x.iso)} · ${n} evento(s)${hasConf ? ' · CONFLITO DE ESPAÇO!' : (n >= 2 ? ' · Remonte de data' : '')}`
        : `${IBJP.fmtDayShort(x.iso)} · Livre`;
      return `<td class="${cls}" data-col="${ci}" data-plan-day="${x.iso}" data-tip="${IBJP.escH(tipText)}">${badge}</td>`;
    }).join('');

    // Monta cada linha da matriz
    const bodyRows = rows.map(row => {
      const byDay = new Map();
      row.events.forEach(ev => {
        IBJP.expandEventDays(ev).forEach(iso => {
          if (dayAllMap.has(iso)) {
            if (!byDay.has(iso)) byDay.set(iso, []);
            byDay.get(iso).push(ev);
          }
        });
      });

      const tds = days.map((x, ci) => {
        const list = byDay.get(x.iso) || [];
        const baseCls = [x.ws ? 'ws' : '', x.fs ? 'fs' : '', x.odd ? 'imp' : '', x.hj ? 'hj' : ''];
        if (!list.length) {
          return `<td class="${baseCls.filter(Boolean).join(' ')}" data-col="${ci}" data-plan-empty="${x.iso}" data-row-id="${IBJP.escH(row.id)}"></td>`;
        }

        const hasConf = list.some(e => analysis.byId[e.id] && analysis.byId[e.id].level === 'conflict');
        const hasAtt = !hasConf && list.some(e => analysis.byId[e.id] && analysis.byId[e.id].level === 'attention');
        const allPend = list.every(e => e.status === 'Pre-agendado');
        const firstEv = list[0];
        const cellColor = groupMode === 'espaco' ? lookup.eventColor(firstEv) : row.color;

        const stCls = hasConf ? 'v cf' : (allPend ? 'v p' : 'v m');
        const attCls = hasAtt ? ' at' : '';
        const allInDay = dayAllMap.get(x.iso) || [];
        const othersInDay = allInDay.filter(e => !list.some(le => le.id === e.id));

        // Monta conteúdo rico do tooltip (passado em data-tip-json)
        const tipPayload = {
          day: `${IBJP.fmtDayShort(x.iso)}/${year}`,
          rowName: row.name,
          items: list.map(e => ({
            title: e.title,
            time: IBJP.fmtTimeRange(e),
            loc: lookup.eventLocation(e),
            lay: lookup.layer(e.layer).short,
            min: lookup.ministry(e.ministryId).name,
            status: e.status,
            level: (analysis.byId[e.id] && analysis.byId[e.id].level) || 'ok',
            reasons: (analysis.byId[e.id] ? analysis.byId[e.id].conflicts.concat(analysis.byId[e.id].attentions) : []).map(r => r.message)
          })),
          others: othersInDay.slice(0, 4).map(e => `${e.title} (${lookup.layer(e.layer).short} · ${lookup.ministry(e.ministryId).name})`)
        };

        const lbl = list.length > 1 ? String(list.length) : (allPend ? '•' : '');
        const dragAttr = (isAdmin && list.length === 1) ? ' draggable="true"' : '';
        return `<td class="${baseCls.concat([stCls + attCls]).filter(Boolean).join(' ')}" style="--ct:${cellColor}" data-col="${ci}" data-plan-day="${x.iso}" data-row-id="${IBJP.escH(row.id)}" data-plan-ev="${list.length === 1 ? IBJP.escH(firstEv.id) : ''}" data-tip-json="${IBJP.escH(JSON.stringify(tipPayload))}"${dragAttr}>${lbl}</td>`;
      }).join('');

      return `<tr data-row="${IBJP.escH(row.id)}">
        <td class="nome" data-plan-day="">
          <span class="pt" style="background:${row.color}"></span>
          <span class="n" title="${IBJP.escH(row.name)}">${IBJP.escH(row.name)}</span>
          <span class="q">${row.events.length}</span>
        </td>
        ${tds}
      </tr>`;
    }).join('');

    const colgroup = `<colgroup><col class="cn">${days.map(() => '<col>').join('')}</colgroup>`;

    const r1 = `<tr class="r1"><th class="nome" rowspan="3">${groupMode === 'origem' ? 'Instituição / Camada' : (groupMode === 'espaco' ? 'Espaço Físico' : 'Departamento / Ministério')}</th>${
      weeks.map(w => `<th colspan="${w.span}" class="sem ${w.odd ? 'imp' : 'par'} ${w.startDay > 1 ? 'ws' : ''}"><span class="pl">Sem ${w.num}</span><span class="pc">S${w.num}</span></th>`).join('')
    }</tr>`;

    const r2 = `<tr class="r2">${days.map((x, ci) =>
      `<th class="${[x.ws ? 'ws' : '', x.fs ? 'fs' : '', x.odd ? 'imp' : '', x.hj ? 'hj' : ''].filter(Boolean).join(' ')}" data-col="${ci}" data-plan-day="${x.iso}" title="Ver dia ${IBJP.fmtDateBR(x.iso)}">${x.d}</th>`
    ).join('')}</tr>`;

    const r3 = `<tr class="r3">${days.map((x, ci) =>
      `<th class="${[x.ws ? 'ws' : '', x.fs ? 'fs' : '', x.odd ? 'imp' : '', x.hj ? 'hj' : ''].filter(Boolean).join(' ')}" data-col="${ci}" data-plan-day="${x.iso}">${x.dow1}</th>`
    ).join('')}</tr>`;

    return `
      <div class="plan-bar">
        <div class="plan-bar-l">
          <span style="font-size:11.5px;font-weight:700;color:var(--mut);text-transform:uppercase;letter-spacing:.04em">Linhas por:</span>
          <div class="plan-pills">
            <button class="${groupMode === 'ministerio' ? 'on' : ''}" data-plan-mode="ministerio">Ministérios</button>
            <button class="${groupMode === 'origem' ? 'on' : ''}" data-plan-mode="origem">Instituições / Igrejas</button>
            <button class="${groupMode === 'espaco' ? 'on' : ''}" data-plan-mode="espaco">Espaços Físicos</button>
          </div>
          <label class="plan-chk">
            <input type="checkbox" id="chkPlanOnlyActive" ${onlyWithEvents ? 'checked' : ''}> Só com evento no mês (${rows.length}/${totalRows})
          </label>
        </div>
        <div class="plan-bar-r">
          <span class="badge ${diasConflito ? 'bad' : 'ok'}">${diasConflito ? `🔴 ${diasConflito} dia(s) com conflito` : '🟢 Sem conflito de espaço'}</span>
          <span class="badge ${diasRemonte ? 'warn' : 'mut'}">${diasRemonte} dia(s) com remonte (2+)</span>
        </div>
      </div>

      <div class="plan-wrap" id="planTableWrap">
        <table class="plan-tbl">
          ${colgroup}
          <thead>${r1}${r2}${r3}</thead>
          <tbody>
            <tr class="fora">
              <td class="nome"><span class="fr">Total / Remontes no dia</span></td>
              ${summaryCells}
            </tr>
            ${bodyRows || `<tr><td colspan="${daysInMonth + 1}" style="padding:28px;color:var(--mut)">Nenhum evento neste mês para os filtros ativos.</td></tr>`}
          </tbody>
        </table>
      </div>

      <div class="plan-leg">
        <span><i class="sw" style="background:var(--brand)"></i> Confirmado</span>
        <span><i class="sw ev-stripe" style="--ev-c:var(--brand)"></i> Pré-agendado</span>
        <span><i class="sw" style="background:repeating-linear-gradient(135deg,#DC2626 0 3px,#FCA5A5 3px 5px)"></i> Conflito de espaço</span>
        <span><i class="sw" style="background:#F59E0B"></i> Remonte / Atenção</span>
        <span style="margin-left:auto;opacity:.85">💡 ${isAdmin ? 'Arraste uma célula para mudar de data (ou de linha!) · Clique para editar/criar' : 'Passe o mouse para ver sobreposições · Toque para detalhes'}</span>
      </div>
    `;
  }

  // Instala crosshair (destaque linha + coluna) e tooltip flutuante global para qualquer tabela .plan-tbl
  let tipEl = null;
  function ensureTip() {
    if (!tipEl) {
      tipEl = document.createElement('div');
      tipEl.id = 'planTip';
      document.body.appendChild(tipEl);
    }
    return tipEl;
  }

  function bindPlanilhaInteractions(container, callbacks) {
    const wrap = container.querySelector('#planTableWrap');
    if (!wrap) return;
    const tbl = wrap.querySelector('.plan-tbl');
    const tip = ensureTip();
    let lastRow = null;
    let lastCol = -1;

    function clearHL() {
      if (lastRow) { lastRow.classList.remove('hl'); lastRow = null; }
      if (lastCol >= 0) {
        tbl.querySelectorAll('.hc').forEach(el => el.classList.remove('hc'));
        lastCol = -1;
      }
      tip.classList.remove('on');
    }

    function moveTip(e) {
      const pad = 14;
      let x = e.clientX + pad;
      let y = e.clientY + pad;
      const rect = tip.getBoundingClientRect();
      if (x + rect.width > window.innerWidth - 10) x = Math.max(10, e.clientX - rect.width - pad);
      if (y + rect.height > window.innerHeight - 10) y = Math.max(10, e.clientY - rect.height - pad);
      tip.style.left = x + 'px';
      tip.style.top = y + 'px';
    }

    tbl.addEventListener('mouseover', e => {
      const cell = e.target.closest('td, th');
      if (!cell) return;
      const tr = cell.closest('tr');
      const col = cell.dataset.col != null ? Number(cell.dataset.col) : -1;

      if (tr !== lastRow) {
        if (lastRow) lastRow.classList.remove('hl');
        if (tr && !tr.classList.contains('fora') && !tr.closest('thead')) {
          tr.classList.add('hl');
          lastRow = tr;
        } else {
          lastRow = null;
        }
      }
      if (col !== lastCol) {
        tbl.querySelectorAll('.hc').forEach(el => el.classList.remove('hc'));
        if (col >= 0) tbl.querySelectorAll(`[data-col="${col}"]`).forEach(el => el.classList.add('hc'));
        lastCol = col;
      }

      if (cell.dataset.tipJson) {
        try {
          const d = JSON.parse(cell.dataset.tipJson);
          let html = `<b>${IBJP.escH(d.rowName)} · ${IBJP.escH(d.day)}</b>`;
          d.items.forEach(it => {
            html += `<div class="pt-it">
              <div class="pt-t">${IBJP.escH(it.title)}${it.status === 'Pre-agendado' ? ' <span class="pt-w">(Pré-agendado)</span>' : ''}</div>
              <div class="pt-m">${IBJP.escH(it.time)} · ${IBJP.escH(it.loc)} · ${IBJP.escH(it.lay)}</div>
              ${it.reasons && it.reasons.length ? `<div class="${it.level === 'conflict' ? 'pt-r' : 'pt-w'}">${it.reasons.map(r => '⚠ ' + IBJP.escH(r)).join('<br>')}</div>` : ''}
            </div>`;
          });
          if (d.others && d.others.length) {
            html += `<div class="pt-rem"><strong>📌 Também nesta data (${d.others.length}):</strong><br>${d.others.map(o => '• ' + IBJP.escH(o)).join('<br>')}</div>`;
          }
          tip.innerHTML = html;
          tip.classList.add('on');
          moveTip(e);
        } catch (err) {}
      } else if (cell.dataset.tip) {
        tip.innerHTML = `<b>${IBJP.escH(cell.dataset.tip)}</b>`;
        tip.classList.add('on');
        moveTip(e);
      } else {
        tip.classList.remove('on');
      }
    });

    tbl.addEventListener('mousemove', e => {
      if (tip.classList.contains('on')) moveTip(e);
    });
    tbl.addEventListener('mouseleave', clearHL);

    tbl.addEventListener('click', e => {
      const cell = e.target.closest('td, th');
      if (!cell) return;
      clearHL();
      if (cell.dataset.planEv && callbacks.onEvent) {
        callbacks.onEvent(cell.dataset.planEv);
      } else if (cell.dataset.planDay && callbacks.onDay) {
        callbacks.onDay(cell.dataset.planDay);
      } else if (cell.dataset.planEmpty && callbacks.onEmptyCell) {
        callbacks.onEmptyCell(cell.dataset.planEmpty, cell.dataset.rowId);
      }
    });

    // Arrastar e soltar (Drag & Drop) na Planilha 1–31 (muda dia e opcionalmente espaço/ministério/camada!)
    if (callbacks.onDropEvent) {
      let dragEvId = null;
      let dragOriginIso = null;
      let lastDropCell = null;

      tbl.addEventListener('dragstart', e => {
        const td = e.target.closest('td[data-plan-ev]');
        if (!td || !td.dataset.planEv) return;
        dragEvId = td.dataset.planEv;
        dragOriginIso = td.dataset.planDay || '';
        td.classList.add('dragging-ev');
        clearHL();
        try { e.dataTransfer.setData('text/plain', dragEvId); e.dataTransfer.effectAllowed = 'move'; } catch (err) {}
      });

      tbl.addEventListener('dragover', e => {
        if (!dragEvId) return;
        const td = e.target.closest('tbody tr:not(.fora) td:not(.nome)');
        if (!td) return;
        e.preventDefault();
        try { e.dataTransfer.dropEffect = 'move'; } catch (err) {}
        if (lastDropCell && lastDropCell !== td) lastDropCell.classList.remove('drop-over');
        td.classList.add('drop-over');
        lastDropCell = td;
      });

      tbl.addEventListener('dragleave', e => {
        const td = e.target.closest('td.drop-over');
        if (td && !td.contains(e.relatedTarget)) td.classList.remove('drop-over');
      });

      tbl.addEventListener('drop', e => {
        if (!dragEvId) return;
        const td = e.target.closest('tbody tr:not(.fora) td:not(.nome)');
        if (lastDropCell) { lastDropCell.classList.remove('drop-over'); lastDropCell = null; }
        if (!td) return;
        e.preventDefault();
        const targetIso = td.dataset.planDay || td.dataset.planEmpty || '';
        const targetRowId = td.dataset.rowId || (td.closest('tr') && td.closest('tr').dataset.row) || '';
        const evId = dragEvId;
        const origIso = dragOriginIso;
        dragEvId = null;
        if (targetIso) callbacks.onDropEvent(evId, targetIso, targetRowId, origIso);
      });

      tbl.addEventListener('dragend', () => {
        dragEvId = null;
        if (lastDropCell) { lastDropCell.classList.remove('drop-over'); lastDropCell = null; }
        tbl.querySelectorAll('.dragging-ev').forEach(el => el.classList.remove('dragging-ev'));
      });
    }
  }

  global.IBJPPlanilha = { renderPlanilhaMes, bindPlanilhaInteractions };
})(window);
