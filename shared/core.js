/**
 * Motor compartilhado — Calendário & Agenda Ministerial IBJP (White-Label CBB)
 * Usado pelo App Público PWA, Painel Administrativo e Cartaz A4.
 */
(function (global) {
  'use strict';

  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const MESES_CURTO = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
  const DIAS_SEM = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const DIAS_CURTO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

  function pad(n) { return String(n).padStart(2, '0'); }

  function semAc(s) {
    return String(s == null ? '' : s)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();
  }

  function escH(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function todayISO() {
    const d = new Date();
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

  function parseISO(iso) {
    if (!iso) return null;
    const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function toISO(date) {
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }

  function addDays(iso, days) {
    const d = parseISO(iso);
    d.setDate(d.getDate() + days);
    return toISO(d);
  }

  function daysDiff(isoA, isoB) {
    const a = parseISO(isoA);
    const b = parseISO(isoB);
    return Math.round((b - a) / 86400000);
  }

  function weekday(iso) {
    return parseISO(iso).getDay();
  }

  function fmtDateBR(iso) {
    if (!iso) return '';
    const [y, m, d] = iso.slice(0, 10).split('-');
    return `${d}/${m}/${y}`;
  }

  function fmtDayShort(iso) {
    if (!iso) return '';
    const d = parseISO(iso);
    return `${DIAS_CURTO[d.getDay()]}, ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;
  }

  function fmtDateRange(ev) {
    if (!ev.endDate || ev.endDate === ev.startDate) {
      return `${fmtDayShort(ev.startDate)}/${ev.startDate.slice(0, 4)}`;
    }
    return `${fmtDateBR(ev.startDate)} a ${fmtDateBR(ev.endDate)}`;
  }

  function fmtTimeRange(ev) {
    if (ev.allDay || !ev.startTime) return 'Dia inteiro';
    return ev.endTime ? `${ev.startTime} – ${ev.endTime}` : ev.startTime;
  }

  function timeToMin(t) {
    if (!t) return null;
    const m = /^(\d{1,2}):(\d{2})/.exec(String(t).trim());
    return m ? (+m[1]) * 60 + (+m[2]) : null;
  }

  function timesOverlap(evA, evB) {
    if (evA.allDay || evB.allDay || !evA.startTime || !evB.startTime) return true;
    const a1 = timeToMin(evA.startTime);
    const a2 = timeToMin(evA.endTime) ?? (a1 + 90);
    const b1 = timeToMin(evB.startTime);
    const b2 = timeToMin(evB.endTime) ?? (b1 + 90);
    return a1 < b2 && b1 < a2;
  }

  function datesOverlap(evA, evB) {
    const aEnd = evA.endDate || evA.startDate;
    const bEnd = evB.endDate || evB.startDate;
    return evA.startDate <= bEnd && evB.startDate <= aEnd;
  }

  function expandEventDays(ev) {
    const days = [];
    const end = ev.endDate && ev.endDate >= ev.startDate ? ev.endDate : ev.startDate;
    let cur = ev.startDate;
    let guard = 0;
    while (cur <= end && guard < 60) {
      days.push(cur);
      cur = addDays(cur, 1);
      guard++;
    }
    return days;
  }

  function countdownLabel(iso, refISO) {
    const diff = daysDiff(refISO || todayISO(), iso);
    if (diff < 0) return `há ${Math.abs(diff)}d`;
    if (diff === 0) return 'HOJE';
    if (diff === 1) return 'AMANHÃ';
    return `em ${diff} dias`;
  }

  // ── WHITE-LABEL BRANDING DINÂMICO ──
  function hexToRgb(hex) {
    const h = String(hex || '#8B1E1A').replace('#', '');
    const full = h.length === 3 ? h.split('').map(c => c + c).join('') : h;
    const n = parseInt(full, 16);
    if (Number.isNaN(n)) return [139, 30, 26];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function darkenHex(hex, ratio) {
    const [r, g, b] = hexToRgb(hex);
    const f = Math.max(0, 1 - ratio);
    return '#' + [r, g, b].map(v => pad(Math.round(v * f).toString(16))).join('');
  }

  function applyBranding(settings) {
    if (!settings) return;
    const root = document.documentElement;
    const pri = settings.primaryColor || '#8B1E1A';
    const dark = settings.primaryDark || darkenHex(pri, 0.36);
    const acc = settings.accentColor || '#DF5A2B';
    root.style.setProperty('--brand', pri);
    root.style.setProperty('--brand-dark', dark);
    root.style.setProperty('--brand-accent', acc);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', pri);
  }

  // ── LOOKUP HELPERS ──
  function getPrimaryLayerId(layers) {
    const arr = Array.isArray(layers) ? layers : [];
    const marked = arr.find(l => l && l.isPrimary);
    if (marked) return marked.id;
    return (arr[0] && arr[0].id) || 'IBJP';
  }

  function buildLookup(data) {
    const ministries = new Map((data.ministries || []).map(m => [m.id, m]));
    const spaces = new Map((data.spaces || []).map(s => [s.id, s]));
    const layers = new Map((data.layers || []).map(l => [l.id, l]));
    const primaryLayerId = getPrimaryLayerId(data.layers);
    return {
      ministries,
      spaces,
      layers,
      primaryLayerId,
      isPrimaryLayer(layerId) { return !layerId || layerId === primaryLayerId; },
      ministry(id) { return ministries.get(id) || { id: id || '', name: id || 'Geral', color: '#64748B', leader: '' }; },
      space(id) { return spaces.get(id) || { id: id || '', name: id || 'A definir', exclusive: false }; },
      layer(id) { return layers.get(id) || { id: id || primaryLayerId, name: id || primaryLayerId, short: id || primaryLayerId, color: '#8B1E1A' }; },
      eventColor(ev) {
        if (ev.layer && ev.layer !== primaryLayerId) {
          const lay = layers.get(ev.layer);
          if (lay && lay.color) return lay.color;
        }
        const min = ministries.get(ev.ministryId);
        return (min && min.color) || '#8B1E1A';
      },
      eventLocation(ev) {
        const sp = spaces.get(ev.spaceId);
        if (ev.locationText) {
          return sp && sp.id !== 'externo-outro' ? `${sp.name} · ${ev.locationText}` : ev.locationText;
        }
        return sp ? sp.name : 'A definir';
      }
    };
  }

  // ── MOTOR DE CONFLITOS (Vermelho = espaço físico | Amarelo = atenção externa ou equipe crítica) ──
  function analyzeConflicts(events, spaces, layers, settings) {
    const active = (events || []).filter(e => e && e.status !== 'Cancelado');
    const spaceMap = new Map((spaces || []).map(s => [s.id, s]));
    const layerMap = new Map((layers || []).map(l => [l.id, l]));
    const primaryId = getPrimaryLayerId(layers);
    const primaryShort = (layerMap.get(primaryId) && layerMap.get(primaryId).short) || primaryId;
    const externalAlertLayers = new Set((settings && settings.conflictAlertExternalLayers) || (layers || []).filter(l => l.id !== primaryId).map(l => l.id));
    const criticalMins = new Set((settings && settings.criticalMinistries) || ['louvor', 'midia']);

    const byId = {};
    active.forEach(e => { byId[e.id] = { level: 'ok', conflicts: [], attentions: [] }; });

    const conflictPairs = [];
    const attentionItems = [];

    for (let i = 0; i < active.length; i++) {
      const a = active[i];
      for (let j = i + 1; j < active.length; j++) {
        const b = active[j];
        if (!datesOverlap(a, b)) continue;

        // 1. Conflito VERMELHO: mesmo espaço físico exclusivo no mesmo dia e horário
        const spA = spaceMap.get(a.spaceId);
        if (a.spaceId && a.spaceId === b.spaceId && spA && spA.exclusive && timesOverlap(a, b)) {
          const msg = `Choque no espaço "${spA.name}" com "${b.title}" (${fmtTimeRange(b)})`;
          const msgB = `Choque no espaço "${spA.name}" com "${a.title}" (${fmtTimeRange(a)})`;
          byId[a.id].level = 'conflict';
          byId[b.id].level = 'conflict';
          byId[a.id].conflicts.push({ otherId: b.id, message: msg });
          byId[b.id].conflicts.push({ otherId: a.id, message: msgB });
          conflictPairs.push({
            date: a.startDate >= b.startDate ? a.startDate : b.startDate,
            spaceName: spA.name,
            a, b,
            message: `${fmtDateBR(a.startDate >= b.startDate ? a.startDate : b.startDate)} · ${spA.name}: "${a.title}" × "${b.title}"`
          });
          continue;
        }

        // 2. Atenção AMARELA (A): evento da camada principal coincidindo com agenda externa cooperativa relevante
        const aLocal = !a.layer || a.layer === primaryId;
        const bLocal = !b.layer || b.layer === primaryId;
        if (aLocal !== bLocal) {
          const localEv = aLocal ? a : b;
          const extEv = aLocal ? b : a;
          const extLayer = layerMap.get(extEv.layer);
          const isSubstantiveExt = !extEv.allDay || (extEv.endDate && extEv.endDate > extEv.startDate) || /assembleia|conselho|congresso|acampamento|retiro|conferencia|reuniao|interjuba|encontro|seminario/i.test(semAc(extEv.title));
          if ((externalAlertLayers.has(extEv.layer) || extEv.layer !== primaryId) && isSubstantiveExt && localEv.visibility !== 'interno') {
            const label = extLayer ? extLayer.short : extEv.layer;
            const msg = `Coincide com agenda ${label}: "${extEv.title}"`;
            if (byId[localEv.id].level !== 'conflict') byId[localEv.id].level = 'attention';
            byId[localEv.id].attentions.push({ otherId: extEv.id, message: msg });
            attentionItems.push({
              date: localEv.startDate,
              kind: 'externo',
              event: localEv,
              other: extEv,
              message: `${fmtDateBR(localEv.startDate)} · ${primaryShort} "${localEv.title}" coincide com ${label} ("${extEv.title}")`
            });
          }
        }

        // 3. Atenção AMARELA (B): sobrecarga de equipe (2 eventos IBJP simultâneos precisando de Mídia/Louvor)
        if (aLocal && bLocal && timesOverlap(a, b) && a.spaceId !== 'online' && b.spaceId !== 'online') {
          const needA = a.requiresMedia || criticalMins.has(a.ministryId);
          const needB = b.requiresMedia || criticalMins.has(b.ministryId);
          if (needA && needB && a.spaceId !== b.spaceId) {
            const msgA = `Sobrecarga de Mídia/Louvor no mesmo horário com "${b.title}"`;
            const msgB = `Sobrecarga de Mídia/Louvor no mesmo horário com "${a.title}"`;
            if (byId[a.id].level !== 'conflict') byId[a.id].level = 'attention';
            if (byId[b.id].level !== 'conflict') byId[b.id].level = 'attention';
            byId[a.id].attentions.push({ otherId: b.id, message: msgA });
            byId[b.id].attentions.push({ otherId: a.id, message: msgB });
            attentionItems.push({
              date: a.startDate,
              kind: 'equipe',
              event: a,
              other: b,
              message: `${fmtDateBR(a.startDate)} · Equipe Mídia/Louvor dividida entre "${a.title}" e "${b.title}"`
            });
          }
        }
      }
    }

    const pending = active.filter(e => e.status === 'Pre-agendado');
    return { byId, conflicts: conflictPairs, attentions: attentionItems, pending };
  }

  // Checa conflito em tempo real para um evento em edição/cadastro
  function checkSingleEventConflict(candidate, allEvents, spaces, layers, settings) {
    const tmpId = candidate.id || '__candidate__';
    const draft = Object.assign({}, candidate, { id: tmpId });
    const list = (allEvents || []).filter(e => e.id !== tmpId).concat([draft]);
    const res = analyzeConflicts(list, spaces, layers, settings);
    return res.byId[tmpId] || { level: 'ok', conflicts: [], attentions: [] };
  }

  // ── MOTOR ANTI-DUPLICIDADE (EVITA "REMONTE" NA IMPORTAÇÃO IA E GERENCIA DUPLICATAS) ──
  const DUP_STOPWORDS = new Set([
    'de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o', 'as', 'os', 'em', 'na', 'no', 'nas', 'nos',
    'para', 'pra', 'com', 'por', 'pela', 'pelo', 'ao', 'aos', 'um', 'uma', 'uns', 'umas',
    'dia', 'nossa', 'nosso', 'igreja', 'programacao', 'celebracao', 'noite', 'manha', 'tarde'
  ]);

  function normalizeDupTitle(s) {
    return semAc(s).replace(/[^a-z0-9]+/g, ' ').trim();
  }

  function dupTokens(s) {
    return normalizeDupTitle(s)
      .split(/\s+/)
      .filter(w => w.length >= 2 && !DUP_STOPWORDS.has(w));
  }

  function eventsLookDuplicate(a, b) {
    if (!a || !b || !a.startDate || !b.startDate) return null;
    if (a.status === 'Cancelado' || b.status === 'Cancelado') return null;
    // Dois eventos vindos do MESMO feed oficial sincronizado com IDs diferentes não são duplicidades locais
    if (a.sourceFeed && b.sourceFeed && a.sourceFeed === b.sourceFeed) return null;
    // Um evento local Confirmado da igreja celebrando uma data oficial de feed externo (CBB/CBESP) em camadas diferentes não é duplicidade
    if (a.status === 'Confirmado' && b.status === 'Confirmado' && Boolean(a.sourceFeed) !== Boolean(b.sourceFeed) && a.layer !== b.layer) return null;
    // Somente na mesma data de início (evita confundir Noite 1 / Noite 2 em dias seguidos)
    if (a.startDate !== b.startDate) return null;

    const na = normalizeDupTitle(a.title);
    const nb = normalizeDupTitle(b.title);
    if (!na || !nb) return null;

    // Se ambos têm horário explícito com mais de 60 min de diferença (ex.: 09:00 vs 19:00), só é duplicado se o título for idêntico
    const taMin = !a.allDay && a.startTime ? timeToMin(a.startTime) : null;
    const tbMin = !b.allDay && b.startTime ? timeToMin(b.startTime) : null;
    const diffTime = (taMin != null && tbMin != null) ? Math.abs(taMin - tbMin) : 0;

    // 1. Mesmo título exato na mesma data
    if (na === nb) {
      return { kind: 'exact', score: 100, reason: 'Título e data idênticos' };
    }
    if (diffTime > 60) return null;

    // 2. Um título contém o outro (mesma data)
    const minLen = Math.min(na.length, nb.length);
    if (minLen >= 6 && (na.includes(nb) || nb.includes(na))) {
      // Se ambos já são Confirmados de camadas diferentes com nomes distintos, só marca se um for sub-frase muito próxima
      if (a.status === 'Confirmado' && b.status === 'Confirmado' && !a.sourceFeed !== !b.sourceFeed === false && minLen / Math.max(na.length, nb.length) < 0.65) {
        // continua para checagem de tokens
      } else {
        return { kind: 'near', score: 90, reason: 'Título equivalente na mesma data' };
      }
    }

    // 3. Sobreposição de palavras relevantes na mesma data
    const ta = new Set(dupTokens(a.title));
    const tb = new Set(dupTokens(b.title));
    if (!ta.size || !tb.size) return null;

    let common = 0;
    ta.forEach(w => { if (tb.has(w)) common++; });
    const minSize = Math.min(ta.size, tb.size);
    const maxSize = Math.max(ta.size, tb.size);
    const ratioMin = common / minSize;
    const ratioMax = common / maxSize;

    // Evita falso positivo em eventos curtos genéricos (ex.: "Culto Matutino" vs "Culto Adoração")
    const bothConfirmed = a.status === 'Confirmado' && b.status === 'Confirmado';
    if (common >= 2 && ratioMin >= 0.65 && (!bothConfirmed || ratioMax >= 0.55)) {
      return { kind: 'near', score: Math.round(70 + ratioMin * 20), reason: 'Evento semelhante na mesma data' };
    }

    // 4. Palavra-chave específica + mesmo ministério ou mesmo horário (captura variações de redação na importação IA)
    const sameMin = Boolean(a.ministryId && a.ministryId === b.ministryId);
    const sameTime = Boolean(taMin != null && tbMin != null && diffTime <= 30);
    const sameLayer = Boolean(a.layer && a.layer === b.layer);
    if (!bothConfirmed && common >= 1 && (sameMin || sameTime || sameLayer)) {
      const strongMatch = ['aniversario', 'ceia', 'administrativo', 'teens', 'interjuba', 'personagem', 'sos', 'vigilia', 'virgilia', 'pascoa', 'ebd', 'ebf', 'amigo', 'coracao']
        .some(k => ta.has(k) && tb.has(k));
      if (strongMatch) {
        return { kind: 'near', score: 78, reason: 'Mesmo evento com redação diferente na mesma data' };
      }
      // Typo de 1 palavra com prefixo comum >= 6 chars (ex.: "Projeto Personagem" vs "Projeto Personalidade")
      if (sameTime && common >= 1) {
        let prefixHits = 0;
        ta.forEach(wa => {
          if (tb.has(wa)) return;
          tb.forEach(wb => {
            if (wa.length >= 6 && wb.length >= 6 && wa.slice(0, 6) === wb.slice(0, 6)) prefixHits++;
          });
        });
        if (prefixHits >= 1) {
          return { kind: 'near', score: 75, reason: 'Possível erro de digitação do mesmo evento no mesmo horário' };
        }
      }
    }
    return null;
  }

  function scoreEventKeepPriority(ev) {
    let sc = 0;
    if (ev.status === 'Confirmado') sc += 100;
    if (ev.sourceFeed) sc += 60;
    if (ev.visibility === 'interno') sc += 25;
    if (!ev.allDay && ev.startTime) sc += 15;
    if (ev.description) sc += 8;
    if (ev.locationText) sc += 5;
    if (/^ev-0\d{3}$/.test(String(ev.id || ''))) sc += 12;
    return sc;
  }

  function checkDuplicateEvent(candidate, existingEvents) {
    const list = (existingEvents || []).filter(e => e && e.id !== candidate.id && e.status !== 'Cancelado');
    let best = null;
    for (const ex of list) {
      const hit = eventsLookDuplicate(candidate, ex);
      if (hit && (!best || hit.score > best.score)) {
        best = Object.assign({ existing: ex }, hit);
      }
    }
    return best;
  }

  function findDuplicateGroups(events) {
    const active = (events || []).filter(e => e && e.status !== 'Cancelado');
    // Ordena do mais confiável (Confirmado / Feed oficial) para o menos confiável (Pré-agendado IA)
    // Evita encadeamento transitivo que juntaria 2 eventos legítimos diferentes!
    const sorted = active.slice().sort((a, b) => scoreEventKeepPriority(b) - scoreEventKeepPriority(a));
    const canonical = []; // { keep, duplicates: [], reason: '' }

    for (const ev of sorted) {
      let bestGrp = null;
      let bestHit = null;
      for (const grp of canonical) {
        const hit = eventsLookDuplicate(ev, grp.keep);
        if (hit && (!bestHit || hit.score > bestHit.score)) {
          bestHit = hit;
          bestGrp = grp;
        }
      }
      if (bestGrp) {
        bestGrp.duplicates.push(ev);
        if (!bestGrp.reason) bestGrp.reason = bestHit.reason;
      } else {
        canonical.push({ keep: ev, duplicates: [], reason: '' });
      }
    }

    return canonical
      .filter(g => g.duplicates.length > 0)
      .sort((a, b) => (a.keep.startDate || '').localeCompare(b.keep.startDate || ''));
  }

  // ── GERADOR DE RECORRÊNCIA ──
  function expandRecurrence(baseEvent, rec) {
    if (!rec || !rec.type || rec.type === 'nenhuma') return [baseEvent];
    const count = Math.min(52, Math.max(1, Number(rec.count) || 4));
    const until = rec.until || '';
    const durDays = baseEvent.endDate && baseEvent.endDate > baseEvent.startDate
      ? daysDiff(baseEvent.startDate, baseEvent.endDate) : 0;
    const out = [];
    const baseDate = parseISO(baseEvent.startDate);
    const wd = baseDate.getDay();
    const nth = Math.ceil(baseDate.getDate() / 7); // 1º, 2º, 3º, 4º dia da semana no mês

    for (let i = 0; i < count; i++) {
      let cur;
      if (rec.type === 'semanal') {
        cur = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + i * 7);
      } else if (rec.type === 'quinzenal') {
        cur = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + i * 14);
      } else if (rec.type === 'mensal-dia') {
        const y = baseDate.getFullYear();
        const m = baseDate.getMonth() + i;
        const maxD = new Date(y, m + 1, 0).getDate();
        cur = new Date(y, m, Math.min(baseDate.getDate(), maxD));
      } else if (rec.type === 'mensal-semana') {
        const y = baseDate.getFullYear();
        const m = baseDate.getMonth() + i;
        const firstOfMonth = new Date(y, m, 1);
        const offset = (wd - firstOfMonth.getDay() + 7) % 7;
        let dayNum = 1 + offset + (nth - 1) * 7;
        const maxD = new Date(y, m + 1, 0).getDate();
        if (dayNum > maxD) dayNum -= 7;
        cur = new Date(y, m, dayNum);
      } else {
        cur = baseDate;
      }
      const iso = toISO(cur);
      if (until && iso > until) break;
      out.push(Object.assign({}, baseEvent, {
        id: i === 0 ? baseEvent.id : '',
        startDate: iso,
        endDate: durDays ? addDays(iso, durDays) : iso
      }));
    }
    return out;
  }

  // ── EXPORTAR .ICS (Google Calendar / Apple / Outlook) ──
  function icsEscape(s) {
    return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  }

  function downloadICS(ev, settings, lookup) {
    const uid = `${ev.id || Date.now()}@${semAc((settings && settings.shortName) || 'ibjp')}.calendar`;
    const now = new Date();
    const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
    const lines = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      `PRODID:-//${(settings && settings.shortName) || 'IBJP'}//Agenda Ministerial//PT-BR`,
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      'BEGIN:VEVENT',
      `UID:${uid}`,
      `DTSTAMP:${stamp}`
    ];

    if (ev.allDay || !ev.startTime) {
      const d1 = ev.startDate.replace(/-/g, '');
      const d2 = addDays(ev.endDate || ev.startDate, 1).replace(/-/g, '');
      lines.push(`DTSTART;VALUE=DATE:${d1}`);
      lines.push(`DTEND;VALUE=DATE:${d2}`);
    } else {
      const d1 = ev.startDate.replace(/-/g, '');
      const d2 = (ev.endDate || ev.startDate).replace(/-/g, '');
      const t1 = ev.startTime.replace(':', '') + '00';
      const t2 = (ev.endTime || ev.startTime).replace(':', '') + '00';
      lines.push(`DTSTART;TZID=America/Sao_Paulo:${d1}T${t1}`);
      lines.push(`DTEND;TZID=America/Sao_Paulo:${d2}T${t2}`);
    }

    const min = lookup.ministry(ev.ministryId);
    const lay = lookup.layer(ev.layer);
    const loc = lookup.eventLocation(ev);
    const descParts = [
      `Instituição: ${lay.name}`,
      `Ministério: ${min.name}`,
      ev.description || '',
      settings && settings.churchName ? `${settings.churchName} — ${settings.cityState || ''}` : ''
    ].filter(Boolean);

    lines.push(`SUMMARY:${icsEscape(ev.title)}`);
    lines.push(`LOCATION:${icsEscape(loc)}`);
    lines.push(`DESCRIPTION:${icsEscape(descParts.join('\n'))}`);
    lines.push(`STATUS:${ev.status === 'Cancelado' ? 'CANCELLED' : (ev.status === 'Pre-agendado' ? 'TENTATIVE' : 'CONFIRMED')}`);
    lines.push('END:VEVENT', 'END:VCALENDAR');

    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${semAc(ev.title).replace(/[^a-z0-9]+/g, '-').slice(0, 40)}-${ev.startDate}.ics`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  // ── MULTI-ORGANIZAÇÃO (?org=slug) & PWA DINÂMICO ──
  function getDefaultOrgSlug() {
    return (global.IBJP_CONFIG && global.IBJP_CONFIG.DEFAULT_ORG) || 'abrejund';
  }

  function getOrgSlug() {
    const params = new URLSearchParams(window.location.search);
    const raw = (params.get('org') || '').trim().toLowerCase().replace(/[^a-z0-9-_]/g, '');
    return raw || getDefaultOrgSlug();
  }

  function withOrg(relPath, slug) {
    const targetSlug = (slug || getOrgSlug()).toLowerCase();
    const defSlug = getDefaultOrgSlug().toLowerCase();
    const parts = String(relPath || './').split('#');
    const hash = parts.length > 1 ? '#' + parts.slice(1).join('#') : '';
    const baseAndQs = parts[0].split('?');
    const path = baseAndQs[0];
    const qs = new URLSearchParams(baseAndQs[1] || '');
    if (targetSlug && targetSlug !== defSlug) qs.set('org', targetSlug);
    else qs.delete('org');
    const qStr = qs.toString();
    return path + (qStr ? '?' + qStr : '') + hash;
  }

  function buildOrgUrl(subpath, slug) {
    const rootPath = window.location.pathname.replace(/\/(admin|cartaz|telao|manual|boletim)(\/.*)?$/, '/');
    const cleanRoot = rootPath.endsWith('/') ? rootPath : rootPath + '/';
    const cleanSub = String(subpath || '').replace(/^\/+/, '');
    const full = `${window.location.origin}${cleanRoot}${cleanSub}`;
    return withOrg(full, slug);
  }

  function makeMonogramIconDataUrl(shortName, colorHex, size) {
    try {
      const s = size || 512;
      const cv = document.createElement('canvas');
      cv.width = s;
      cv.height = s;
      const ctx = cv.getContext('2d');
      const bg = colorHex || '#1D4ED8';
      const dark = darkenHex(bg, 0.25);
      const grd = ctx.createLinearGradient(0, 0, s, s);
      grd.addColorStop(0, dark);
      grd.addColorStop(1, bg);
      ctx.fillStyle = grd;
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = Math.round(s * 0.03);
      ctx.strokeRect(s * 0.08, s * 0.08, s * 0.84, s * 0.84);
      const txt = String(shortName || 'AG').slice(0, 5).toUpperCase();
      const fontSize = Math.round(s * (txt.length <= 3 ? 0.34 : txt.length === 4 ? 0.27 : 0.21));
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `800 ${fontSize}px Poppins, Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, s / 2, s / 2 + s * 0.02);
      return cv.toDataURL('image/png');
    } catch {
      return '';
    }
  }

  let _pwaManifestBlobUrl = null;
  function applyDynamicPWA(settings, slug, opts) {
    if (!settings) return;
    const o = opts || {};
    const subpath = String(o.subpath || '');
    const namePrefix = o.namePrefix != null ? String(o.namePrefix) : '';
    const orgSlug = (slug || getOrgSlug()).toLowerCase();
    const shortName = settings.shortName || orgSlug.toUpperCase();
    const fullName = settings.churchName || `Calendário ${shortName}`;
    const themeColor = settings.primaryColor || '#1D4ED8';
    const startUrl = buildOrgUrl(subpath, orgSlug);
    const scopeUrl = buildOrgUrl(subpath, getDefaultOrgSlug()).split('?')[0];
    const rootUrl = buildOrgUrl('', getDefaultOrgSlug()).split('?')[0];

    let icon512 = '';
    if (settings.logoSquare) {
      try {
        const raw = String(settings.logoSquare);
        icon512 = /^(https?:|data:)/i.test(raw) ? raw : new URL(raw.replace(/^\.\.\//, ''), rootUrl).href;
      } catch {
        icon512 = '';
      }
    }
    if (!icon512) icon512 = makeMonogramIconDataUrl((namePrefix ? 'ADM ' : '') + shortName, themeColor, 512);

    // Atualiza meta tags para Android e iPhone (Safari)
    const setMeta = (name, val) => {
      let el = document.querySelector(`meta[name="${name}"]`);
      if (!el) { el = document.createElement('meta'); el.name = name; document.head.appendChild(el); }
      el.content = val;
    };
    setMeta('theme-color', themeColor);
    setMeta('apple-mobile-web-app-title', namePrefix ? `${namePrefix}${shortName}` : shortName);

    if (icon512) {
      let appleIcon = document.querySelector('link[rel="apple-touch-icon"]');
      if (appleIcon) appleIcon.href = icon512;
      let fav = document.querySelector('link[rel="icon"]');
      if (fav) fav.href = icon512;
    }

    // Gera manifest.webmanifest dinâmico com start_url apontando para ?org=<slug>
    try {
      const manifest = {
        id: startUrl,
        name: namePrefix ? `${namePrefix}${shortName} — ${fullName}` : `Calendário ${shortName} — ${fullName}`,
        short_name: namePrefix ? `${namePrefix}${shortName}` : `Agenda ${shortName}`,
        description: namePrefix
          ? `Painel Administrativo e Gestão Ministerial — ${fullName}`
          : `Calendário Ministerial e Programação Oficial — ${fullName}`,
        start_url: startUrl,
        scope: scopeUrl,
        display: 'standalone',
        orientation: 'any',
        background_color: namePrefix ? '#0F172A' : '#F5F7FA',
        theme_color: themeColor,
        lang: 'pt-BR',
        icons: icon512 ? [
          { src: icon512, sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: icon512, sizes: '512x512', type: 'image/png', purpose: 'any maskable' }
        ] : []
      };
      const blob = new Blob([JSON.stringify(manifest)], { type: 'application/manifest+json' });
      if (_pwaManifestBlobUrl) URL.revokeObjectURL(_pwaManifestBlobUrl);
      _pwaManifestBlobUrl = URL.createObjectURL(blob);
      let link = document.querySelector('link[rel="manifest"]');
      if (!link) {
        link = document.createElement('link');
        link.rel = 'manifest';
        document.head.appendChild(link);
      }
      link.href = _pwaManifestBlobUrl;
    } catch (_) {}
  }

  // ── WHATSAPP EM 1 CLIQUE ──
  function getPublicUrl(settings, slug) {
    if (settings && settings.publicUrl) return settings.publicUrl;
    return buildOrgUrl('', slug);
  }

  function buildWhatsAppEventText(ev, settings, lookup) {
    const short = (settings && settings.shortName) || 'IBJP';
    const lay = lookup.layer(ev.layer);
    const min = lookup.ministry(ev.ministryId);
    const loc = lookup.eventLocation(ev);
    const statusTag = ev.status === 'Pre-agendado' ? ' *(Pré-agendado)*' : '';
    const lines = [
      `📅 *${ev.title}*${statusTag}`,
      `🏛️ ${lay.name} · ${min.name}`,
      `🗓️ ${fmtDateRange(ev)} · ⏰ ${fmtTimeRange(ev)}`,
      `📍 ${loc}`
    ];
    if (ev.description) lines.push('', ev.description);
    lines.push('', `📲 Agenda completa da ${short}: ${getPublicUrl(settings)}`);
    return lines.join('\n');
  }

  function buildWhatsAppWeekText(events, settings, lookup, refDateISO) {
    const short = (settings && settings.shortName) || 'IBJP';
    const church = (settings && settings.churchName) || 'Igreja Batista no Jardim Paulista';
    const base = refDateISO || todayISO();
    const end = addDays(base, 6);
    const list = (events || [])
      .filter(e => e.status !== 'Cancelado' && e.visibility !== 'interno' && (e.endDate || e.startDate) >= base && e.startDate <= end)
      .sort((a, b) => (a.startDate + (a.startTime || '')).localeCompare(b.startDate + (b.startTime || '')));

    const mTheme = settings && settings.monthlyThemes && settings.monthlyThemes[String(Number(base.slice(5, 7)))];
    const lines = [
      `⛪ *${church} (${short})*`,
      `📆 *Programação da Semana* (${fmtDateBR(base)} a ${fmtDateBR(end)})`
    ];
    if (mTheme) lines.push(`✨ _${mTheme}_`);
    lines.push('');

    if (!list.length) {
      lines.push('Nenhum evento especial cadastrado para esta semana além dos cultos regulares.');
    } else {
      list.forEach(ev => {
        const min = lookup.ministry(ev.ministryId);
        const layTag = ev.layer && !lookup.isPrimaryLayer(ev.layer) ? ` [${lookup.layer(ev.layer).short}]` : '';
        const hora = ev.allDay || !ev.startTime ? 'Dia inteiro' : ev.startTime;
        lines.push(`• *${fmtDayShort(ev.startDate)}* · ${hora} — *${ev.title}*${layTag}`);
        lines.push(`  _${min.name} · ${lookup.eventLocation(ev)}_`);
      });
    }
    lines.push('', (settings && settings.integrations && settings.integrations.whatsappFooter) || `📲 Confira o calendário completo da ${short}:`, getPublicUrl(settings));
    return lines.join('\n');
  }

  function openWhatsApp(text) {
    // Mantém TODOS os emojis oficiais do WhatsApp e todas as quebras de linha (\n) 100% íntegros!
    const msg = String(text || '').replace(/\r\n/g, '\n').trim();
    // Copia automaticamente para a área de transferência (Ctrl+V) como garantia para quem usa o app WhatsApp Desktop no Windows
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(msg).catch(() => {});
      }
    } catch (_) {}
    const isMobile = /Android|iPhone|iPad|iPod|Windows Phone/i.test(navigator.userAgent || '');
    // No computador, abrir direto em web.whatsapp.com/send evita a página intermediária do api.whatsapp.com
    // que junta todas as linhas em um bloco só e corrompe emojis em "" no redirecionamento do Windows.
    const base = isMobile ? 'https://api.whatsapp.com/send?text=' : 'https://web.whatsapp.com/send?text=';
    window.open(base + encodeURIComponent(msg), '_blank', 'noopener');
    toast('WhatsApp aberto! Mensagem com ícones e quebras também copiada (Ctrl+V).', 'ok');
  }

  // ── EXPORTAR EXCEL (.xlsx estilizado via ExcelJS/XLSX ou fallback rico .xls) ──
  async function exportXLSX(events, settings, lookup, filterLabel) {
    const church = (settings && settings.churchName) || 'Igreja Batista no Jardim Paulista';
    const short = (settings && settings.shortName) || 'IBJP';
    const brandHex = (settings && settings.primaryColor || '#8B1E1A').replace('#', '');
    const sorted = (events || []).slice().sort((a, b) => (a.startDate + (a.startTime || '')).localeCompare(b.startDate + (b.startTime || '')));

    const rows = sorted.map(ev => ({
      Data: fmtDateBR(ev.startDate),
      Fim: ev.endDate && ev.endDate !== ev.startDate ? fmtDateBR(ev.endDate) : fmtDateBR(ev.startDate),
      Dia: DIAS_SEM[weekday(ev.startDate)],
      Horario: fmtTimeRange(ev),
      Evento: ev.title,
      Origem: lookup.layer(ev.layer).name,
      Ministerio: lookup.ministry(ev.ministryId).name,
      Espaco: lookup.eventLocation(ev),
      Status: ev.status === 'Pre-agendado' ? 'Pré-agendado' : ev.status,
      Descricao: ev.description || ''
    }));

    // Tenta usar ExcelJS (se carregado na página) para gerar .xlsx nativo estilizado com as cores da IBJP
    if (global.ExcelJS) {
      const wb = new global.ExcelJS.Workbook();
      wb.creator = church;
      wb.created = new Date();
      const ws = wb.addWorksheet(`Calendário ${short}`, { views: [{ state: 'frozen', ySplit: 4 }] });

      ws.mergeCells('A1:J1');
      const c1 = ws.getCell('A1');
      c1.value = `${church.toUpperCase()} (${short}) — CALENDÁRIO MINISTERIAL`;
      c1.font = { name: 'Calibri', size: 14, bold: true, color: { argb: 'FFFFFFFF' } };
      c1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + brandHex } };
      c1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
      ws.getRow(1).height = 30;

      ws.mergeCells('A2:J2');
      const c2 = ws.getCell('A2');
      c2.value = `Filtro: ${filterLabel || 'Todos os eventos'} · Total: ${rows.length} evento(s) · Gerado em ${new Date().toLocaleString('pt-BR')}`;
      c2.font = { name: 'Calibri', size: 10, italic: true, color: { argb: 'FF475467' } };
      c2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      ws.getRow(2).height = 20;

      const headers = ['Data Início', 'Data Fim', 'Dia', 'Horário', 'Evento', 'Origem / Camada', 'Ministério', 'Espaço / Local', 'Status', 'Descrição'];
      const hr = ws.getRow(4);
      headers.forEach((h, idx) => {
        const cell = hr.getCell(idx + 1);
        cell.value = h;
        cell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FFFFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + darkenHex('#' + brandHex, 0.25).replace('#', '') } };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      });
      hr.height = 24;

      rows.forEach((r, i) => {
        const row = ws.addRow([r.Data, r.Fim, r.Dia, r.Horario, r.Evento, r.Origem, r.Ministerio, r.Espaco, r.Status, r.Descricao]);
        row.font = { name: 'Calibri', size: 10 };
        if (i % 2 === 1) {
          row.eachCell(cell => {
            cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF9FAFB' } };
          });
        }
        const statusCell = row.getCell(9);
        if (r.Status === 'Pré-agendado') {
          statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } };
          statusCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF92400E' } };
        } else if (r.Status === 'Confirmado') {
          statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFDCFCE7' } };
          statusCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: 'FF166534' } };
        }
        row.eachCell(cell => {
          cell.border = { bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } } };
          cell.alignment = { vertical: 'middle', wrapText: true };
        });
      });

      ws.columns = [
        { width: 13 }, { width: 13 }, { width: 12 }, { width: 14 },
        { width: 38 }, { width: 18 }, { width: 24 }, { width: 26 },
        { width: 15 }, { width: 36 }
      ];

      const buf = await wb.xlsx.writeBuffer();
      const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `Calendario-${semAc(short)}-${todayISO()}.xlsx`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
      return;
    }

    // Fallback offline estilizado compatível com Excel
    const thStyle = `background:#${brandHex};color:#fff;font-weight:bold;padding:6px 8px;border:1px solid #ccc;`;
    const html = `<!doctype html><html><head><meta charset="utf-8"></head><body>
      <table>
        <tr><th colspan="10" style="background:#${brandHex};color:#fff;font-size:15px;padding:10px;text-align:left">${escH(church)} (${escH(short)}) — Calendário Ministerial</th></tr>
        <tr><td colspan="10" style="padding:6px;color:#555">${escH(filterLabel || 'Todos os eventos')} · ${rows.length} evento(s)</td></tr>
        <tr>
          <th style="${thStyle}">Data Início</th><th style="${thStyle}">Data Fim</th><th style="${thStyle}">Dia</th>
          <th style="${thStyle}">Horário</th><th style="${thStyle}">Evento</th><th style="${thStyle}">Origem</th>
          <th style="${thStyle}">Ministério</th><th style="${thStyle}">Espaço / Local</th><th style="${thStyle}">Status</th><th style="${thStyle}">Descrição</th>
        </tr>
        ${rows.map(r => `<tr>
          <td>${escH(r.Data)}</td><td>${escH(r.Fim)}</td><td>${escH(r.Dia)}</td><td>${escH(r.Horario)}</td>
          <td><b>${escH(r.Evento)}</b></td><td>${escH(r.Origem)}</td><td>${escH(r.Ministerio)}</td>
          <td>${escH(r.Espaco)}</td><td>${escH(r.Status)}</td><td>${escH(r.Descricao)}</td>
        </tr>`).join('')}
      </table></body></html>`;
    const blob = new Blob(['\ufeff' + html], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `Calendario-${semAc(short)}-${todayISO()}.xls`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }

  // ── IMPRESSÃO / PDF (A4 Paisagem para mural/reunião OU A4 Retrato Cartões para Celular/WhatsApp) ──
  function printCalendarPDF(events, settings, lookup, mode, filterLabel) {
    const church = (settings && settings.churchName) || 'Igreja Batista no Jardim Paulista';
    const short = (settings && settings.shortName) || 'IBJP';
    const pri = (settings && settings.primaryColor) || '#8B1E1A';
    const dark = (settings && settings.primaryDark) || darkenHex(pri, 0.36);
    const acc = (settings && settings.accentColor) || '#DF5A2B';

    // Resolve logo sempre a partir da raiz do site (evita 404 quando aberto de /admin/!)
    const siteRoot = buildOrgUrl('', getDefaultOrgSlug()).split('?')[0];
    const rawLogo = (settings && (settings.logoLight || settings.logoSquare || settings.logoDark)) || '';
    let logoSrc = '';
    if (rawLogo) {
      try {
        logoSrc = /^(https?:|data:)/i.test(rawLogo)
          ? rawLogo
          : new URL(String(rawLogo).replace(/^\.\.\//, '').replace(/^\.\//, ''), siteRoot).href;
      } catch (_) {
        logoSrc = '';
      }
    }
    const pubLink = getPublicUrl(settings, getOrgSlug());

    const sorted = (events || []).slice().sort((a, b) => (a.startDate + (a.startTime || '')).localeCompare(b.startDate + (b.startTime || '')));

    // Agrupa por Mês/Ano
    const byMonth = new Map();
    sorted.forEach(ev => {
      const k = ev.startDate.slice(0, 7);
      if (!byMonth.has(k)) byMonth.set(k, []);
      byMonth.get(k).push(ev);
    });

    const isMobile = mode === 'mobile';
    const isBoletim = mode === 'boletim';
    const pageRule = isBoletim
      ? '@page { size: A4 landscape; margin: 10mm 11mm 10mm 11mm; }'
      : (isMobile
        ? '@page { size: A4 portrait; margin: 10mm 12mm 12mm 12mm; }'
        : '@page { size: A4 landscape; margin: 10mm 11mm 11mm 11mm; }');

    const filterParts = String(filterLabel || 'Todos os eventos').split(' · ').filter(Boolean);
    const filterChipsHtml = filterParts.map(p => `<span class="flt-chip">${escH(p)}</span>`).join('');

    const sectionsHtml = isBoletim
      ? `<div class="bol-cols">${[...byMonth.entries()].map(([ym, list]) => {
          const [y, m] = ym.split('-').map(Number);
          const theme = settings && settings.monthlyThemes && settings.monthlyThemes[String(m)];
          return `<section class="bol-sec">
            <div class="bol-mhead">
              <h2>${MESES[m - 1].toUpperCase()} ${y}${theme ? ` — ${escH(theme.toUpperCase())}` : ''}</h2>
            </div>
            <ul class="bol-list">
              ${list.map(ev => {
                const lay = lookup.layer(ev.layer);
                const hasEnd = ev.endDate && ev.endDate !== ev.startDate;
                const dIni = fmtDateBR(ev.startDate);
                const dTxt = hasEnd ? `De ${dIni.slice(0, 2)} a ${fmtDateBR(ev.endDate)}` : `Dia ${dIni}`;
                const dow = DIAS_SEM[weekday(ev.startDate)];
                const hr = (!ev.allDay && ev.startTime) ? ` às ${ev.startTime.replace(':', 'h')}` : '';
                const loc = ev.locationText ? ` (${ev.locationText})` : '';
                const extTag = !lookup.isPrimaryLayer(ev.layer) ? ` <span class="bol-tag" style="color:${lay.color};border-color:${lay.color}">${escH(lay.short)}</span>` : '';
                const hi = /anivers[aá]rio.*(igreja|ibjp)|batismo|p[aá]scoa/i.test(ev.title) ? ' bol-hi' : '';
                return `<li class="${hi}"><b>${dTxt}</b> – ${hasEnd ? '' : dow + ' – '}${escH(ev.title)}${hr}${escH(loc)}.${extTag}</li>`;
              }).join('')}
            </ul>
          </section>`;
        }).join('')}</div>`
      : [...byMonth.entries()].map(([ym, list]) => {
      const [y, m] = ym.split('-').map(Number);
      const theme = settings && settings.monthlyThemes && settings.monthlyThemes[String(m)];
      if (isMobile) {
        return `<section class="m-sec">
          <div class="m-head">
            <div>
              <h2>${MESES[m - 1]} de ${y}</h2>
              ${theme ? `<p>${escH(theme)}</p>` : ''}
            </div>
            <span class="m-cnt">${list.length} evento${list.length === 1 ? '' : 's'}</span>
          </div>
          ${list.map(ev => {
            const col = lookup.eventColor(ev);
            const lay = lookup.layer(ev.layer);
            const min = lookup.ministry(ev.ministryId);
            const hasEnd = ev.endDate && ev.endDate !== ev.startDate;
            return `<div class="m-card" style="border-left-color:${col}">
              <div class="m-dt" style="border-top:3px solid ${col}">
                <b>${ev.startDate.slice(8, 10)}</b>
                <span>${DIAS_CURTO[weekday(ev.startDate)]}</span>
                ${hasEnd ? `<small>até ${fmtDateBR(ev.endDate).slice(0, 5)}</small>` : ''}
              </div>
              <div class="m-info">
                <div class="m-tit">
                  ${escH(ev.title)}
                  ${ev.status === 'Pre-agendado' ? '<em class="pend">Pré-agendado</em>' : ''}
                  ${!lookup.isPrimaryLayer(ev.layer) ? `<span class="pill" style="background:${lay.color};margin-left:5px">${escH(lay.short)}</span>` : ''}
                </div>
                <div class="m-meta">
                  <b>${escH(fmtTimeRange(ev))}</b> · <span class="dot" style="background:${col}"></span>${escH(min.name)} · ${escH(lookup.eventLocation(ev))}
                </div>
                ${ev.description ? `<div class="m-desc">${escH(ev.description)}</div>` : ''}
              </div>
            </div>`;
          }).join('')}
        </section>`;
      }

      return `<section class="a4-sec">
        <div class="a4-mhead">
          <h2>${MESES[m - 1]} de ${y}</h2>
          ${theme ? `<span class="a4-theme">${escH(theme)}</span>` : ''}
          <b>${list.length} evento${list.length === 1 ? '' : 's'}</b>
        </div>
        <table>
          <thead><tr>
            <th style="width:96px">Data</th>
            <th style="width:94px">Horário</th>
            <th>Evento / Programação</th>
            <th style="width:96px">Origem</th>
            <th style="width:155px">Ministério</th>
            <th style="width:165px">Espaço / Local</th>
            <th style="width:94px">Status</th>
          </tr></thead>
          <tbody>
            ${list.map(ev => {
              const col = lookup.eventColor(ev);
              const lay = lookup.layer(ev.layer);
              const min = lookup.ministry(ev.ministryId);
              const hasEnd = ev.endDate && ev.endDate !== ev.startDate;
              return `<tr>
                <td class="td-dt">
                  <span class="dt-day">${fmtDateBR(ev.startDate).slice(0, 5)}</span>
                  <div class="ds">${DIAS_CURTO[weekday(ev.startDate)]}${hasEnd ? ' → ' + fmtDateBR(ev.endDate).slice(0, 5) : ''}</div>
                </td>
                <td class="td-hr">${escH(fmtTimeRange(ev))}</td>
                <td>
                  <div class="ev-t">${escH(ev.title)}</div>
                  ${ev.description ? `<div class="ds">${escH(ev.description)}</div>` : ''}
                </td>
                <td><span class="pill" style="background:${lay.color}">${escH(lay.short)}</span></td>
                <td><span class="dot" style="background:${col}"></span>${escH(min.name)}</td>
                <td>${escH(lookup.eventLocation(ev))}</td>
                <td><span class="st ${ev.status === 'Pre-agendado' ? 'p' : (ev.status === 'Cancelado' ? 'x' : 'c')}">${ev.status === 'Pre-agendado' ? 'Pré-agendado' : ev.status}</span></td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </section>`;
    }).join('');

    const w = window.open('', '_blank');
    if (!w) {
      alert('Permita pop-ups para abrir a visualização de impressão/PDF.');
      return;
    }

    const monoText = short.length <= 6 ? short.toUpperCase() : short.split(/\s+/).map(p => p[0]).join('').slice(0, 4).toUpperCase();
    const logoHtml = logoSrc
      ? `<div class="logo-box"><img src="${escH(logoSrc)}" alt="${escH(short)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'"><span class="logo-mono" style="display:none">${escH(monoText)}</span></div>`
      : `<div class="logo-box"><span class="logo-mono">${escH(monoText)}</span></div>`;

    const footParts = [
      settings && settings.regularServices ? settings.regularServices : '',
      settings && settings.address ? settings.address : (settings && settings.cityState ? settings.cityState : ''),
      pubLink ? 'Agenda online: ' + pubLink : ''
    ].filter(Boolean);

    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
      <title>PDF ${isBoletim ? 'Boletim 2 Colunas' : (isMobile ? 'Celular' : 'A4 Paisagem')} — ${escH(church)}</title>
      <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600;700;800&display=swap" rel="stylesheet">
      <style>
        ${pageRule}
        *{box-sizing:border-box}
        body{margin:0;font-family:Poppins,Arial,sans-serif;color:#182230;background:#E2E8F0;font-size:${isMobile ? '12px' : '10.5px'};-webkit-print-color-adjust:exact;print-color-adjust:exact}
        .bar-print{position:sticky;top:0;background:#0F172A;color:#fff;padding:10px 18px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;z-index:20;box-shadow:0 4px 16px rgba(0,0,0,.22)}
        .bar-print .bp-info{font-size:12.5px;font-weight:500}
        .bar-print .bp-acts{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
        .bar-print button{border:0;padding:8px 15px;border-radius:8px;font:600 12px Poppins,sans-serif;cursor:pointer}
        .bar-print .btn-pri{background:${pri};color:#fff}
        .bar-print .btn-sec{background:#1E293B;color:#E2E8F0;border:1px solid #334155}
        .notice-editor{display:none;background:#1E293B;color:#F8FAFC;padding:10px 18px;border-bottom:1px solid #334155}
        .notice-editor.on{display:block}
        .notice-editor textarea{width:100%;max-width:980px;min-height:62px;border-radius:8px;border:1px solid #475569;background:#0F172A;color:#fff;padding:8px 10px;font:400 12px Poppins,sans-serif}
        .wrap{max-width:${isMobile ? '620px' : '1120px'};margin:18px auto 30px;background:#fff;padding:${isMobile ? '18px 20px' : '20px 22px'};border-radius:14px;box-shadow:0 12px 36px rgba(15,23,42,.14)}

        /* Cabeçalho institucional */
        .topo{background:radial-gradient(500px 220px at 96% 0%, ${acc}66, transparent 62%), linear-gradient(135deg,${dark} 0%,${pri} 100%);color:#fff;border-radius:14px;padding:${isMobile ? '14px 16px' : '15px 20px'};display:flex;align-items:center;gap:15px;margin-bottom:14px;break-inside:avoid}
        .logo-box{background:#fff;border-radius:12px;padding:6px 10px;min-width:${isMobile ? '54px' : '64px'};height:${isMobile ? '50px' : '56px'};display:flex;align-items:center;justify-content:center;box-shadow:0 4px 14px rgba(0,0,0,.22);flex:none}
        .logo-box img{max-height:${isMobile ? '40px' : '44px'};max-width:${isMobile ? '110px' : '135px'};width:auto;object-fit:contain;display:block}
        .logo-mono{font-weight:800;font-size:15px;color:${pri};letter-spacing:.03em;align-items:center;justify-content:center}
        .topo-tx{flex:1;min-width:0}
        .topo h1{margin:0;font-size:${isMobile ? '16px' : '18.5px'};font-weight:800;line-height:1.18;letter-spacing:-.01em}
        .topo .sub{margin:3px 0 0;font-size:${isMobile ? '11px' : '11.5px'};opacity:.92}
        .flt-row{margin-top:7px;display:flex;gap:5px;flex-wrap:wrap;align-items:center}
        .flt-chip{display:inline-block;background:rgba(255,255,255,.17);border:1px solid rgba(255,255,255,.28);color:#fff;border-radius:999px;padding:2px 9px;font-size:10px;font-weight:600}
        .topo-cnt{text-align:right;flex:none;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.24);border-radius:10px;padding:6px 12px}
        .topo-cnt b{display:block;font-size:${isMobile ? '18px' : '21px'};line-height:1.05}
        .topo-cnt span{font-size:9.5px;text-transform:uppercase;letter-spacing:.05em;opacity:.9}

        /* Caixa opcional de Avisos / Recado Pastoral */
        .pastor-box{display:none;background:#FFFBEB;border:1.5px solid #FCD34D;border-left:5px solid ${pri};border-radius:11px;padding:10px 14px;margin-bottom:13px;break-inside:avoid}
        .pastor-box.on{display:block}
        .pastor-box .pb-tit{font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:${dark};margin-bottom:4px}
        .pastor-box .pb-txt{font-size:${isMobile ? '11.5px' : '11px'};color:#334155;line-height:1.55;white-space:pre-wrap}

        /* A4 Paisagem — Tabela Editorial */
        .a4-sec{margin-bottom:15px}
        .a4-mhead{display:flex;align-items:center;gap:12px;background:#F8FAFC;border:1px solid #E2E8F0;border-left:5px solid ${pri};padding:7px 12px;border-radius:8px;margin-bottom:7px;break-after:avoid;break-inside:avoid}
        .a4-mhead h2{margin:0;font-size:13.5px;font-weight:800;color:${dark}}
        .a4-theme{color:#475467;font-size:10.5px;font-style:italic}
        .a4-mhead b{margin-left:auto;color:${pri};font-size:11px}
        table{width:100%;border-collapse:collapse;border:1px solid #E2E8F0;border-radius:8px;overflow:hidden}
        thead{display:table-header-group}
        tr{break-inside:avoid}
        th{background:${dark};color:#fff;text-align:left;padding:7px 9px;font-size:9.2px;font-weight:700;text-transform:uppercase;letter-spacing:.05em}
        td{padding:6px 9px;border-bottom:1px solid #E5E7EB;vertical-align:top;line-height:1.4}
        tbody tr:nth-child(even) td{background:#F8FAFC}
        .td-dt .dt-day{font-weight:800;color:${dark};font-size:11px}
        .td-hr{white-space:nowrap;font-weight:600;color:#334155}
        .ev-t{font-weight:700;color:#0F172A;font-size:10.8px}
        .ds{font-size:9.3px;color:#64748B;margin-top:1px}
        .pill{display:inline-block;color:#fff;padding:2px 8px;border-radius:999px;font-size:9px;font-weight:700;white-space:nowrap}
        .dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;vertical-align:middle}
        .st{display:inline-block;padding:2px 8px;border-radius:999px;font-size:9px;font-weight:700;white-space:nowrap}
        .st.c{background:#DCFCE7;color:#14532D}
        .st.p{background:#FEF3C7;color:#78350F;border:1px dashed #D97706}
        .st.x{background:#FEE2E2;color:#991B1B}

        /* Celular / A4 Retrato — Cartões de Leitura Fácil */
        .m-sec{margin-bottom:16px}
        .m-head{background:linear-gradient(135deg,${dark},${pri});color:#fff;padding:9px 14px;border-radius:11px;margin-bottom:9px;display:flex;align-items:center;justify-content:space-between;gap:10px;break-after:avoid;break-inside:avoid}
        .m-head h2{margin:0;font-size:14.5px;font-weight:800}
        .m-head p{margin:2px 0 0;font-size:10.5px;opacity:.92}
        .m-cnt{background:rgba(255,255,255,.18);border-radius:999px;padding:3px 10px;font-size:10.5px;font-weight:700;white-space:nowrap}
        .m-card{display:flex;gap:12px;align-items:flex-start;border:1px solid #E2E8F0;border-left:5px solid ${pri};border-radius:11px;padding:9px 12px;margin-bottom:7px;background:#fff;break-inside:avoid}
        .m-dt{width:48px;text-align:center;flex:none;background:#F8FAFC;border:1px solid #E2E8F0;border-radius:9px;padding:5px 3px}
        .m-dt b{display:block;font-size:16px;font-weight:800;line-height:1.05;color:${dark}}
        .m-dt span{display:block;font-size:9px;font-weight:700;text-transform:uppercase;color:#64748B;margin-top:1px}
        .m-dt small{display:block;font-size:8px;color:${pri};font-weight:700;margin-top:2px}
        .m-info{flex:1;min-width:0}
        .m-tit{font-weight:700;font-size:12.5px;color:#0F172A;line-height:1.3}
        .m-meta{font-size:10.8px;color:#475467;margin-top:3px;line-height:1.4}
        .m-desc{font-size:10.5px;color:#64748B;margin-top:4px;padding-top:4px;border-top:1px dashed #E2E8F0;line-height:1.45}
        .pend{font-style:normal;background:#FEF3C7;color:#92400E;border:1px dashed #D97706;padding:1px 6px;border-radius:6px;font-size:9.5px;font-weight:700;margin-left:5px}

        /* Estilo Boletim Oficial (2 Colunas Compactas A4) */
        .bol-cols{column-count:2;column-gap:22px;column-rule:1px solid #CBD5E1}
        .bol-sec{margin-bottom:11px;padding-bottom:8px;border-bottom:1px solid #E2E8F0;break-inside:avoid-column}
        .bol-mhead{margin-bottom:4px;break-after:avoid}
        .bol-mhead h2{margin:0;font-size:10.5px;font-weight:800;color:${pri};letter-spacing:.02em;line-height:1.3}
        .bol-list{list-style:none;margin:0;padding:0}
        .bol-list li{font-size:9.3px;line-height:1.42;color:#1E293B;margin-bottom:2.2px}
        .bol-list li.bol-hi{color:${pri};font-weight:700}
        .bol-tag{display:inline-block;font-size:7.6px;font-weight:700;padding:0 4px;border:1px solid;border-radius:4px;margin-left:3px;vertical-align:middle}

        .rod{text-align:center;font-size:9.8px;color:#64748B;margin-top:14px;padding-top:9px;border-top:1px solid #E2E8F0;line-height:1.55;break-inside:avoid}
        .rod .vrs{font-style:italic;color:#334155;font-weight:500}
        @media print {
          .bar-print,.notice-editor{display:none!important}
          body{background:#fff}
          .wrap{margin:0;padding:0;max-width:none;border-radius:0;box-shadow:none}
        }
      </style></head><body>
      <div class="bar-print">
        <div class="bp-info">Visualização de Impressão / PDF (${isBoletim ? 'Boletim 2 Colunas — Estilo Clássico' : (isMobile ? 'Cartões Celular / A4 Retrato' : 'A4 Paisagem — Liderança / Mural')}) · <b>${sorted.length} evento(s)</b></div>
        <div class="bp-acts">
          <button type="button" class="btn-sec" id="btnToggleNotice">+ Avisos / Recado Pastoral</button>
          <button type="button" class="btn-pri" onclick="window.print()">Imprimir / Salvar PDF</button>
        </div>
      </div>
      <div class="notice-editor" id="noticeEditor">
        <div style="font-size:11.5px;margin-bottom:5px;color:#CBD5E1"><b>Recado / Avisos do Mês (opcional):</b> digite abaixo para aparecer destacado no topo da impressão (deixe vazio para ocultar).</div>
        <textarea id="txtPastorNotice" placeholder="Ex.: Culto de Oração todas as quartas às 20h · Oferta especial de Missões no 3º domingo · Confira mais detalhes no App da igreja!"></textarea>
      </div>
      <div class="wrap">
        <header class="topo">
          ${logoHtml}
          <div class="topo-tx">
            <h1>${escH(church)} (${escH(short)})</h1>
            <div class="sub">${escH((settings && settings.cityState) || '')}${settings && settings.tagline ? ' · ' + escH(settings.tagline) : ''} · Gerado em ${new Date().toLocaleDateString('pt-BR')}</div>
            <div class="flt-row">${filterChipsHtml}</div>
          </div>
          <div class="topo-cnt">
            <b>${sorted.length}</b>
            <span>evento${sorted.length === 1 ? '' : 's'}</span>
          </div>
        </header>
        <div class="pastor-box" id="pastorBox">
          <div class="pb-tit">Avisos &amp; Destaques</div>
          <div class="pb-txt" id="pastorTxt"></div>
        </div>
        ${sectionsHtml || '<p style="text-align:center;color:#64748B;padding:34px;font-size:13px">Nenhum evento encontrado para os filtros ativos.</p>'}
        <footer class="rod">
          ${settings && settings.verse ? `<div class="vrs">${escH(settings.verse)}</div>` : ''}
          <div>${escH(footParts.join(' · '))}</div>
        </footer>
      </div>
      <script>
        (function(){
          var btn=document.getElementById('btnToggleNotice'), ed=document.getElementById('noticeEditor'), ta=document.getElementById('txtPastorNotice'), box=document.getElementById('pastorBox'), out=document.getElementById('pastorTxt');
          if(btn&&ed){ btn.onclick=function(){ ed.classList.toggle('on'); if(ed.classList.contains('on')&&ta) ta.focus(); }; }
          if(ta&&box&&out){
            ta.oninput=function(){
              var v=ta.value.trim();
              out.textContent=v;
              box.classList.toggle('on', Boolean(v));
            };
          }
        })();
      </script></body></html>`);
    w.document.close();
  }

  // ── CLIENTE API UNIFICADO (Simulador Local OU Google Apps Script) ──
  function resolveApiBase() {
    // Em produção, a URL oficial definida em config.js prevalece (impede redirecionamento malicioso via ?api= na URL)
    if (global.IBJP_CONFIG && global.IBJP_CONFIG.GAS_EXEC_URL) {
      return global.IBJP_CONFIG.GAS_EXEC_URL;
    }
    const isLocalHost = /^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname || '');
    if (isLocalHost) {
      const params = new URLSearchParams(window.location.search);
      const paramApi = params.get('api');
      if (paramApi) return paramApi;
      const saved = localStorage.getItem('ibjp-api-url');
      if (saved) return saved;
    }
    return '/api';
  }

  function isGasUrl(url) {
    return /script\.google\.com|script\.googleusercontent\.com/i.test(url || '');
  }

  async function apiGet(action, extraParams) {
    const base = resolveApiBase();
    const sep = base.includes('?') ? '&' : '?';
    const paramsObj = Object.assign({ action, org: getOrgSlug() }, extraParams || {});
    const qs = new URLSearchParams(paramsObj).toString();
    const res = await fetch(`${base}${sep}${qs}`, { method: 'GET' });
    if (!res.ok) throw new Error(`Erro HTTP ${res.status}`);
    const data = await res.json();
    if (data && data.ok === false) throw new Error(data.error || 'Erro na requisição');
    return data;
  }

  function sessionKey(slug) {
    return `ibjp-session-token:${(slug || getOrgSlug()).toLowerCase()}`;
  }

  function getSessionToken() {
    const k = sessionKey();
    return sessionStorage.getItem(k) || localStorage.getItem(k) || '';
  }

  function setSessionToken(token, remember, slug) {
    const k = sessionKey(slug);
    sessionStorage.removeItem(k);
    localStorage.removeItem(k);
    if (!token) return;
    if (remember) localStorage.setItem(k, token);
    else sessionStorage.setItem(k, token);
  }

  function clearSessionToken(clearAll) {
    if (clearAll) {
      [sessionStorage, localStorage].forEach(store => {
        try {
          const toDel = [];
          for (let i = 0; i < store.length; i++) {
            const key = store.key(i);
            if (key && key.indexOf('ibjp-session-token:') === 0) toDel.push(key);
          }
          toDel.forEach(key => store.removeItem(key));
        } catch (_) {}
      });
      return;
    }
    const k = sessionKey();
    sessionStorage.removeItem(k);
    localStorage.removeItem(k);
  }

  // ── INDICADOR GLOBAL DE SALVAMENTO / CARREGAMENTO NA NUVEM ──
  const ACTION_LABELS = {
    login: 'Entrando no painel...',
    admin_bootstrap: 'Carregando dados da planilha...',
    save_events: 'Salvando evento na planilha...',
    set_event_status: 'Atualizando status do evento...',
    delete_event: 'Excluindo evento da planilha...',
    delete_events_batch: 'Removendo eventos duplicados em lote...',
    save_settings: 'Salvando configurações na nuvem...',
    save_bulletin: 'Salvando Boletim Mensal na nuvem...',
    delete_bulletin: 'Excluindo Boletim Mensal...',
    sync_feeds: 'Sincronizando agendas cooperativas...',
    propagate_hub_feeds: 'Propagando atualizações para todas as igrejas do Hub...',
    clear_layer_manual_events: 'Limpando eventos manuais antigos...',
    create_user: 'Criando acesso criptografado...',
    admin_reset_password: 'Gerando senha temporária...',
    change_password: 'Atualizando sua senha pessoal...',
    request_password_reset: 'Enviando código de recuperação...',
    confirm_password_reset: 'Redefinindo senha...',
    create_org: 'Criando nova planilha no Google Drive...',
    update_org: 'Atualizando organização no Hub...',
    switch_org: 'Alternando organização no Hub...',
    ai_extract: 'Analisando programação com IA...',
    ai_extract_bulletin: 'Lendo Boletim do Pastor com IA...',
    send_test_email: 'Enviando e-mail HTML...',
    send_test_telegram: 'Enviando mensagem no Telegram...',
    preview_email: 'Gerando prévia do e-mail...',
    preview_telegram: 'Gerando prévia do Telegram...',
    logout: 'Encerrando sessão...'
  };

  let _busyCount = 0;
  function setGlobalBusy(active, label) {
    try {
      let bar = document.getElementById('globalCloudBar');
      let pill = document.getElementById('globalCloudPill');
      if (!bar && document.body) {
        bar = document.createElement('div');
        bar.id = 'globalCloudBar';
        bar.className = 'cloud-bar';
        document.body.appendChild(bar);
      }
      if (!pill && document.body) {
        pill = document.createElement('div');
        pill.id = 'globalCloudPill';
        pill.className = 'cloud-pill';
        pill.innerHTML = '<span class="cloud-spin"></span><span id="globalCloudTxt">Salvando na nuvem...</span>';
        document.body.appendChild(pill);
      }
      if (active) {
        _busyCount++;
        const txt = document.getElementById('globalCloudTxt');
        if (txt && label) txt.textContent = label;
        if (bar) bar.classList.add('on');
        if (pill) pill.classList.add('on');
      } else {
        _busyCount = Math.max(0, _busyCount - 1);
        if (_busyCount === 0) {
          if (bar) bar.classList.remove('on');
          if (pill) pill.classList.remove('on');
        }
      }
    } catch (_) {}
  }

  async function apiPost(action, payload, token) {
    const base = resolveApiBase();
    const body = JSON.stringify({
      action,
      org: getOrgSlug(),
      token: token || getSessionToken(),
      payload: payload || {}
    });
    const lbl = ACTION_LABELS[action] || 'Processando na nuvem...';
    setGlobalBusy(true, lbl);
    try {
      // text/plain evita preflight CORS no Google Apps Script!
      const res = await fetch(base, {
        method: 'POST',
        headers: { 'Content-Type': isGasUrl(base) ? 'text/plain;charset=utf-8' : 'application/json' },
        body
      });
      if (!res.ok) throw new Error(`Erro HTTP ${res.status}`);
      const data = await res.json();
      if (data && data.ok === false) throw new Error(data.error || 'Erro ao salvar');
      return data;
    } finally {
      setGlobalBusy(false);
    }
  }

  // ── TOAST VISUAL (com botão opcional Desfazer) ──
  function toast(message, type, opts) {
    let wrap = document.querySelector('.toast-wrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.className = 'toast-wrap';
      document.body.appendChild(wrap);
    }
    const el = document.createElement('div');
    el.className = `toast ${type || 'ok'}`;
    const span = document.createElement('span');
    span.style.flex = '1';
    span.textContent = message;
    el.appendChild(span);

    let timer;
    const close = () => {
      clearTimeout(timer);
      el.style.opacity = '0';
      el.style.transition = 'opacity .22s';
      setTimeout(() => el.remove(), 240);
    };

    if (opts && opts.actionLabel && typeof opts.onAction === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = opts.actionLabel;
      btn.style.cssText = 'border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.15);color:#fff;border-radius:7px;padding:4px 10px;font:600 11.5px Poppins,sans-serif;cursor:pointer;white-space:nowrap';
      btn.onclick = () => { close(); opts.onAction(); };
      el.appendChild(btn);
    }

    wrap.appendChild(el);
    const ms = (opts && opts.duration) || (opts && opts.actionLabel ? 8500 : 3400);
    timer = setTimeout(close, ms);
  }

  global.IBJP = {
    MESES, MESES_CURTO, DIAS_SEM, DIAS_CURTO,
    pad, semAc, escH, todayISO, parseISO, toISO, addDays, daysDiff, weekday,
    fmtDateBR, fmtDayShort, fmtDateRange, fmtTimeRange, timeToMin,
    timesOverlap, datesOverlap, expandEventDays, countdownLabel,
    applyBranding, darkenHex, getPrimaryLayerId, buildLookup,
    getDefaultOrgSlug, getOrgSlug, withOrg, buildOrgUrl, makeMonogramIconDataUrl, applyDynamicPWA,
    analyzeConflicts, checkSingleEventConflict, expandRecurrence,
    normalizeDupTitle, eventsLookDuplicate, checkDuplicateEvent, findDuplicateGroups,
    downloadICS, getPublicUrl, buildWhatsAppEventText, buildWhatsAppWeekText, openWhatsApp,
    exportXLSX, printCalendarPDF,
    resolveApiBase, isGasUrl, getSessionToken, setSessionToken, clearSessionToken, apiGet, apiPost, toast
  };
})(window);
