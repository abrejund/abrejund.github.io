/**
 * Renderizador de Slides Full HD (1920x1080 · 16:9) para Telão / Projetor de Culto
 * Gera imagens PNG prontas para Holyrics, EasyWorship, ProPresenter, PowerPoint e OBS,
 * usando apenas Canvas 2D nativo (zero CORS, funciona 100% offline).
 */
(function (global) {
  'use strict';

  const W = 1920;
  const H = 1080;

  const imageCache = new Map();
  function loadImage(src) {
    if (!src) return Promise.resolve(null);
    if (imageCache.has(src)) return imageCache.get(src);
    const p = new Promise(resolve => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
    imageCache.set(src, p);
    return p;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function wrapLines(ctx, text, maxW, maxLines) {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const lines = [];
    let cur = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = cur + ' ' + words[i];
      if (ctx.measureText(test).width <= maxW) {
        cur = test;
      } else {
        lines.push(cur);
        cur = words[i];
        if (maxLines && lines.length >= maxLines - 1) {
          // Junta o restante e trunca com reticências se estourar
          let rest = [cur].concat(words.slice(i + 1)).join(' ');
          while (rest.length > 3 && ctx.measureText(rest + '…').width > maxW) rest = rest.slice(0, -1);
          lines.push(rest + (ctx.measureText([cur].concat(words.slice(i + 1)).join(' ')).width > maxW ? '…' : ''));
          return lines;
        }
      }
    }
    lines.push(cur);
    return lines;
  }

  function drawQRCanvas(ctx, url, x, y, size, fgColor, logoImg) {
    // Cartão branco arredondado para o QR
    ctx.save();
    roundRect(ctx, x, y, size, size, 24);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.restore();

    if (!global.QRMini) return;
    const mods = global.QRMini.makeQRMatrix(url);
    const n = mods.length;
    const pad = Math.round(size * 0.08);
    const inner = size - pad * 2;
    const cell = inner / n;
    ctx.fillStyle = fgColor || '#58100E';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mods[r][c]) {
          ctx.fillRect(x + pad + c * cell, y + pad + r * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
    if (logoImg) {
      const ls = Math.round(size * 0.24);
      const lx = x + (size - ls) / 2;
      const ly = y + (size - ls) / 2;
      ctx.save();
      roundRect(ctx, lx - 6, ly - 6, ls + 12, ls + 12, 14);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.drawImage(logoImg, lx, ly, ls, ls);
      ctx.restore();
    }
  }

  function resolveAssetUrl(rel, basePrefix) {
    if (!rel) return '';
    if (/^(https?:|data:|\/)/i.test(rel)) return rel;
    return (basePrefix || '') + rel;
  }

  function getPalette(styleName, settings) {
    const pri = (settings && settings.primaryColor) || '#8B1E1A';
    const dark = (settings && settings.primaryDark) || '#58100E';
    const acc = (settings && settings.accentColor) || '#DF5A2B';
    if (styleName === 'claro') {
      return {
        bg1: '#F8FAFC', bg2: '#EEF2F6', glow: acc,
        cardBg: '#FFFFFF', cardBorder: '#E2E8F0',
        txt: '#182230', txt2: '#475467', mut: '#64748B',
        pri, dark, acc, pillBg: '#FDF2F1', pillTx: dark, qrFg: dark, isDark: false
      };
    }
    if (styleName === 'noite') {
      return {
        bg1: '#0B1120', bg2: '#151E32', glow: pri,
        cardBg: 'rgba(255,255,255,0.065)', cardBorder: 'rgba(255,255,255,0.13)',
        txt: '#F8FAFC', txt2: '#CBD5E1', mut: '#94A3B8',
        pri, dark, acc, pillBg: 'rgba(255,255,255,0.12)', pillTx: '#FDE68A', qrFg: '#0F172A', isDark: true
      };
    }
    // Padrão: Institucional Escuro (Vinho IBJP — ideal para telão sem ofuscar o templo)
    return {
      bg1: '#2A0807', bg2: dark, glow: acc,
      cardBg: 'rgba(255,255,255,0.085)', cardBorder: 'rgba(255,255,255,0.16)',
      txt: '#FFFFFF', txt2: '#F5DDD9', mut: '#E2BDB8',
      pri, dark, acc, pillBg: 'rgba(255,255,255,0.14)', pillTx: '#FDE68A', qrFg: dark, isDark: true
    };
  }

  function drawBackground(ctx, pal) {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, pal.bg1);
    grad.addColorStop(1, pal.bg2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Brilho suave decorativo no canto superior direito
    const rad = ctx.createRadialGradient(W * 0.88, H * 0.08, 20, W * 0.88, H * 0.08, 760);
    rad.addColorStop(0, pal.isDark ? 'rgba(223, 90, 43, 0.28)' : 'rgba(139, 30, 26, 0.10)');
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, W, H);

    // Detalhe geométrico sutil no canto inferior esquerdo
    ctx.save();
    ctx.strokeStyle = pal.isDark ? 'rgba(255,255,255,0.04)' : 'rgba(139,30,26,0.05)';
    ctx.lineWidth = 42;
    ctx.beginPath();
    ctx.arc(80, H + 40, 320, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawHeader(ctx, pal, settings, logoImg, title, subtitle) {
    // Cartão branco com logo da igreja
    ctx.save();
    roundRect(ctx, 72, 52, 132, 110, 22);
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 20;
    ctx.fill();
    ctx.restore();

    if (logoImg) {
      const maxW = 108, maxH = 88;
      const sc = Math.min(maxW / logoImg.width, maxH / logoImg.height);
      const dw = logoImg.width * sc, dh = logoImg.height * sc;
      ctx.drawImage(logoImg, 72 + (132 - dw) / 2, 52 + (110 - dh) / 2, dw, dh);
    }

    // Título e nome da igreja
    ctx.fillStyle = pal.isDark ? '#FDE68A' : pal.pri;
    ctx.font = '700 24px Poppins, "Segoe UI", Arial, sans-serif';
    ctx.fillText(((settings && settings.churchName) || 'IGREJA BATISTA NO JARDIM PAULISTA').toUpperCase(), 230, 86);

    ctx.fillStyle = pal.txt;
    ctx.font = '800 54px Poppins, "Segoe UI", Arial, sans-serif';
    ctx.fillText(title, 230, 148);

    // Pílula de subtítulo / período à direita
    if (subtitle) {
      ctx.font = '600 25px Poppins, "Segoe UI", Arial, sans-serif';
      const tw = ctx.measureText(subtitle).width;
      const bw = Math.min(620, tw + 52);
      const bx = W - 72 - bw;
      roundRect(ctx, bx, 72, bw, 62, 31);
      ctx.fillStyle = pal.pillBg;
      ctx.fill();
      ctx.strokeStyle = pal.cardBorder;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = pal.pillTx;
      ctx.textAlign = 'center';
      ctx.fillText(subtitle, bx + bw / 2, 112);
      ctx.textAlign = 'left';
    }

    // Linha divisória elegante
    ctx.fillStyle = pal.cardBorder;
    ctx.fillRect(72, 184, W - 144, 2);
  }

  function drawFooter(ctx, pal, settings, customNote) {
    const y = H - 56;
    ctx.fillStyle = pal.cardBorder;
    ctx.fillRect(72, y - 34, W - 144, 2);
    ctx.fillStyle = pal.mut;
    ctx.font = '500 22px Poppins, "Segoe UI", Arial, sans-serif';
    const leftText = customNote || (settings && settings.verse) || '';
    const short = (settings && settings.shortName) || 'IBJP';
    const city = (settings && (settings.address || settings.cityState)) || 'Várzea Paulista/SP';
    ctx.fillText(leftText.slice(0, 95), 72, y + 6);
    ctx.textAlign = 'right';
    ctx.font = '600 22px Poppins, "Segoe UI", Arial, sans-serif';
    ctx.fillText(`${short} · ${city}`.slice(0, 52), W - 72, y + 6);
    ctx.textAlign = 'left';
  }

  function collectSlideEvents(data, opts) {
    const refDate = opts.refDate || IBJP.todayISO();
    const daysAhead = Number(opts.weekDays) || 7;
    const weekEnd = IBJP.addDays(refDate, daysAhead);
    const includeExternal = opts.includeExternal !== false;
    const includePending = Boolean(opts.includePending);
    const primaryLayerId = IBJP.getPrimaryLayerId(data.layers);

    const visible = (data.events || []).filter(e => {
      if (!e || e.status === 'Cancelado' || e.visibility === 'interno') return false;
      if (!includePending && e.status === 'Pre-agendado') return false;
      if (!includeExternal && e.layer && e.layer !== primaryLayerId) return false;
      return true;
    }).sort((a, b) => (a.startDate + (a.startTime || '')).localeCompare(b.startDate + (b.startTime || '')));

    const weekEvents = visible.filter(e => (e.endDate || e.startDate) >= refDate && e.startDate <= weekEnd);

    // Mês de referência (se a semana atual não tiver eventos no mês corrente e o mês seguinte for o dominante, usa o mês de refDate)
    const refYM = refDate.slice(0, 7);
    let monthEvents = visible.filter(e => e.startDate.startsWith(refYM) && e.startDate >= refDate);
    let monthNum = Number(refDate.slice(5, 7));
    let monthYear = Number(refDate.slice(0, 4));
    if (monthEvents.length < 2) {
      // Avança para o próximo mês se estivermos nos últimos dias do mês
      const nextM = monthNum === 12 ? 1 : monthNum + 1;
      const nextY = monthNum === 12 ? monthYear + 1 : monthYear;
      const nextYM = `${nextY}-${IBJP.pad(nextM)}`;
      const nextEvs = visible.filter(e => e.startDate.startsWith(nextYM));
      if (nextEvs.length) {
        monthEvents = nextEvs;
        monthNum = nextM;
        monthYear = nextY;
      }
    }

    return { refDate, weekEnd, weekEvents, monthEvents, monthNum, monthYear };
  }

  /**
   * Renderiza 1 slide em um <canvas> 1920x1080.
   * slideType:
   *  - 'combinado' : Avisos da Semana + Principais do Mês + QR Code (tudo em 1 imagem pronta p/ telão!)
   *  - 'semana'    : Somente Avisos da Semana em fonte gigante (ideal para leitura fácil no culto)
   *  - 'mes'       : Principais Programações do Mês + Tema Mensal CBB
   *  - 'boasvindas': Tela de Boas-Vindas / Pré-Culto com Logo, Tema do Mês e QR Code gigante
   */
  async function renderSlide(canvas, data, opts) {
    opts = opts || {};
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const s = data.settings || {};
    const lk = IBJP.buildLookup(data);
    const pal = getPalette(opts.style || 'vinho', s);
    const basePrefix = opts.assetPrefix || '../';
    const [logoImg, qrLogoImg] = await Promise.all([
      loadImage(resolveAssetUrl(s.logoLight || 'assets/logo-claro.png', basePrefix)),
      loadImage(resolveAssetUrl(s.logoSquare || 'assets/logo-quadrado.jpg', basePrefix))
    ]);

    const { refDate, weekEnd, weekEvents, monthEvents, monthNum, monthYear } = collectSlideEvents(data, opts);
    const pubUrl = opts.publicUrl || IBJP.getPublicUrl(s);
    const mTheme = (s.monthlyThemes && s.monthlyThemes[String(monthNum)]) || '';
    const slideType = opts.slideType || 'combinado';

    drawBackground(ctx, pal);

    // ── SLIDE 1: COMBINADO (SEMANA + DESTAQUES DO MÊS + QR CODE) ──
    if (slideType === 'combinado') {
      drawHeader(ctx, pal, s, logoImg, 'Avisos & Programação', `${IBJP.fmtDateBR(refDate)} a ${IBJP.fmtDateBR(weekEnd)}`);

      // Coluna esquerda: Avisos da Semana (x: 72..1230)
      const col1X = 72, col1W = 1150;
      ctx.fillStyle = pal.isDark ? '#FDE68A' : pal.pri;
      ctx.font = '700 28px Poppins, "Segoe UI", Arial, sans-serif';
      ctx.fillText(`📅 AVISOS DA SEMANA (${weekEvents.length})`, col1X, 240);

      const listW = weekEvents.slice(0, 5);
      if (!listW.length) {
        roundRect(ctx, col1X, 266, col1W, 180, 22);
        ctx.fillStyle = pal.cardBg; ctx.fill();
        ctx.fillStyle = pal.txt2;
        ctx.font = '600 32px Poppins, "Segoe UI", Arial, sans-serif';
        ctx.fillText('Cultos regulares da semana confirmados.', col1X + 36, 345);
        ctx.font = '500 24px Poppins, "Segoe UI", Arial, sans-serif';
        ctx.fillStyle = pal.mut;
        ctx.fillText('Confira ao lado os destaques do mês e a agenda completa pelo QR Code.', col1X + 36, 395);
      } else {
        const cardH = Math.min(130, Math.floor(675 / Math.max(listW.length, 1)) - 14);
        listW.forEach((ev, idx) => {
          const cy = 264 + idx * (cardH + 14);
          const col = lk.eventColor(ev);
          roundRect(ctx, col1X, cy, col1W, cardH, 20);
          ctx.fillStyle = pal.cardBg; ctx.fill();
          ctx.strokeStyle = pal.cardBorder; ctx.lineWidth = 2; ctx.stroke();

          // Barra de cor do ministério
          roundRect(ctx, col1X, cy, 12, cardH, 6);
          ctx.fillStyle = col; ctx.fill();

          // Caixinha de data
          const dbX = col1X + 28, dbY = cy + (cardH - 86) / 2;
          roundRect(ctx, dbX, dbY, 108, 86, 16);
          ctx.fillStyle = col; ctx.fill();
          ctx.fillStyle = '#FFFFFF';
          ctx.textAlign = 'center';
          ctx.font = '800 36px Poppins, "Segoe UI", Arial, sans-serif';
          ctx.fillText(ev.startDate.slice(8, 10), dbX + 54, dbY + 46);
          ctx.font = '700 18px Poppins, "Segoe UI", Arial, sans-serif';
          ctx.fillText(`${IBJP.DIAS_CURTO[IBJP.weekday(ev.startDate)].toUpperCase()} · ${IBJP.MESES_CURTO[Number(ev.startDate.slice(5, 7)) - 1].toUpperCase()}`, dbX + 54, dbY + 74);
          ctx.textAlign = 'left';

          // Título e detalhes
          const tx = dbX + 132;
          ctx.fillStyle = pal.txt;
          ctx.font = '700 32px Poppins, "Segoe UI", Arial, sans-serif';
          const titleLine = wrapLines(ctx, ev.title, col1W - 190, 1)[0] || ev.title;
          ctx.fillText(titleLine, tx, cy + cardH * 0.44);

          const meta = `${IBJP.fmtTimeRange(ev)}  ·  ${lk.eventLocation(ev)}  ·  ${lk.ministry(ev.ministryId).name}${!lk.isPrimaryLayer(ev.layer) ? ' [' + lk.layer(ev.layer).short + ']' : ''}`;
          ctx.fillStyle = pal.txt2;
          ctx.font = '500 22px Poppins, "Segoe UI", Arial, sans-serif';
          const metaLine = wrapLines(ctx, meta, col1W - 190, 1)[0] || meta;
          ctx.fillText(metaLine, tx, cy + cardH * 0.78);
        });
      }

      // Aviso Extra digitado pela mídia/secretaria (se houver espaço na coluna 1)
      if (opts.extraNotice && opts.extraNotice.trim()) {
        const ny = H - 180;
        roundRect(ctx, col1X, ny, col1W, 74, 16);
        ctx.fillStyle = pal.isDark ? 'rgba(253, 230, 138, 0.16)' : '#FEF3C7';
        ctx.fill();
        ctx.strokeStyle = '#F59E0B'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = pal.isDark ? '#FDE68A' : '#78350F';
        ctx.font = '700 24px Poppins, "Segoe UI", Arial, sans-serif';
        const nLine = wrapLines(ctx, '📢 ' + opts.extraNotice.trim(), col1W - 44, 1)[0];
        ctx.fillText(nLine, col1X + 22, ny + 46);
      }

      // Coluna direita: Destaques do Mês + QR Code (x: 1265..1848)
      const col2X = 1265, col2W = W - 72 - col2X;
      ctx.fillStyle = pal.isDark ? '#FDE68A' : pal.pri;
      ctx.font = '700 26px Poppins, "Segoe UI", Arial, sans-serif';
      ctx.fillText(`✨ DESTAQUES DE ${IBJP.MESES[monthNum - 1].toUpperCase()}`, col2X, 240);

      // Bloco destaques do mês
      const mBoxH = 420;
      roundRect(ctx, col2X, 264, col2W, mBoxH, 22);
      ctx.fillStyle = pal.cardBg; ctx.fill();
      ctx.strokeStyle = pal.cardBorder; ctx.lineWidth = 2; ctx.stroke();

      let my = 304;
      if (mTheme) {
        ctx.fillStyle = pal.isDark ? '#FDE68A' : pal.pri;
        ctx.font = '600 19px Poppins, "Segoe UI", Arial, sans-serif';
        const tLines = wrapLines(ctx, mTheme, col2W - 48, 2);
        tLines.forEach(l => { ctx.fillText(l, col2X + 24, my); my += 26; });
        my += 8;
        ctx.fillStyle = pal.cardBorder; ctx.fillRect(col2X + 24, my - 10, col2W - 48, 1.5);
        my += 14;
      }

      const monthPick = monthEvents.slice(0, 6);
      if (!monthPick.length) {
        ctx.fillStyle = pal.mut;
        ctx.font = '500 22px Poppins, "Segoe UI", Arial, sans-serif';
        ctx.fillText('Confira a agenda completa no app.', col2X + 24, my + 24);
      } else {
        monthPick.forEach(ev => {
          if (my > 264 + mBoxH - 22) return;
          ctx.fillStyle = lk.eventColor(ev);
          ctx.beginPath(); ctx.arc(col2X + 34, my - 7, 7, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = pal.isDark ? '#FDE68A' : pal.pri;
          ctx.font = '700 21px Poppins, "Segoe UI", Arial, sans-serif';
          const dtLbl = `${ev.startDate.slice(8, 10)}/${ev.startDate.slice(5, 7)}`;
          ctx.fillText(dtLbl, col2X + 52, my);
          ctx.fillStyle = pal.txt;
          ctx.font = '600 21px Poppins, "Segoe UI", Arial, sans-serif';
          const evLbl = wrapLines(ctx, ev.title, col2W - 140, 1)[0];
          ctx.fillText(evLbl, col2X + 124, my);
          my += 48;
        });
      }

      // Bloco QR Code no canto inferior direito
      const qrBoxY = 708, qrBoxH = 264;
      roundRect(ctx, col2X, qrBoxY, col2W, qrBoxH, 22);
      ctx.fillStyle = pal.cardBg; ctx.fill();
      ctx.strokeStyle = pal.cardBorder; ctx.lineWidth = 2; ctx.stroke();

      drawQRCanvas(ctx, pubUrl, col2X + 22, qrBoxY + 22, 220, pal.qrFg, qrLogoImg);
      const qtx = col2X + 264;
      ctx.fillStyle = pal.txt;
      ctx.font = '800 27px Poppins, "Segoe UI", Arial, sans-serif';
      ctx.fillText('Agenda no', qtx, qrBoxY + 74);
      ctx.fillText('seu Celular!', qtx, qrBoxY + 110);
      ctx.fillStyle = pal.txt2;
      ctx.font = '500 19px Poppins, "Segoe UI", Arial, sans-serif';
      wrapLines(ctx, 'Aponte a câmera para o QR Code e tenha todos os avisos atualizados.', col2W - 284, 3)
        .forEach((l, i) => ctx.fillText(l, qtx, qrBoxY + 150 + i * 26));

      drawFooter(ctx, pal, s, '');
      return;
    }

    // ── SLIDE 2: AVISOS DA SEMANA (FONTE GIGANTE) ──
    if (slideType === 'semana') {
      drawHeader(ctx, pal, s, logoImg, 'Avisos da Semana', `${IBJP.fmtDateBR(refDate)} a ${IBJP.fmtDateBR(weekEnd)}`);
      const list = weekEvents.slice(0, 6);
      if (!list.length) {
        ctx.fillStyle = pal.txt;
        ctx.font = '700 44px Poppins, "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('Programação regular da igreja mantida nesta semana!', W / 2, H / 2);
        ctx.textAlign = 'left';
      } else {
        const cols = list.length > 3 ? 2 : 1;
        const gap = 24;
        const cardW = cols === 2 ? Math.floor((W - 144 - gap) / 2) : (W - 144);
        const rows = Math.ceil(list.length / cols);
        const cardH = Math.min(220, Math.floor((H - 320 - (rows - 1) * gap) / rows));

        list.forEach((ev, idx) => {
          const r = Math.floor(idx / cols), c = idx % cols;
          const cx = 72 + c * (cardW + gap);
          const cy = 224 + r * (cardH + gap);
          const col = lk.eventColor(ev);

          roundRect(ctx, cx, cy, cardW, cardH, 24);
          ctx.fillStyle = pal.cardBg; ctx.fill();
          ctx.strokeStyle = pal.cardBorder; ctx.lineWidth = 2; ctx.stroke();

          roundRect(ctx, cx, cy, 14, cardH, 7);
          ctx.fillStyle = col; ctx.fill();

          const dx = cx + 34, dy = cy + (cardH - 110) / 2;
          roundRect(ctx, dx, dy, 128, 110, 18);
          ctx.fillStyle = col; ctx.fill();
          ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center';
          ctx.font = '800 48px Poppins, "Segoe UI", Arial, sans-serif';
          ctx.fillText(ev.startDate.slice(8, 10), dx + 64, dy + 60);
          ctx.font = '700 22px Poppins, "Segoe UI", Arial, sans-serif';
          ctx.fillText(`${IBJP.DIAS_CURTO[IBJP.weekday(ev.startDate)].toUpperCase()} · ${IBJP.MESES_CURTO[Number(ev.startDate.slice(5, 7)) - 1].toUpperCase()}`, dx + 64, dy + 94);
          ctx.textAlign = 'left';

          const tx = dx + 156;
          ctx.fillStyle = pal.txt;
          ctx.font = '800 36px Poppins, "Segoe UI", Arial, sans-serif';
          const tLines = wrapLines(ctx, ev.title, cardW - 220, 2);
          tLines.forEach((l, li) => ctx.fillText(l, tx, cy + (tLines.length === 1 ? cardH * 0.45 : cardH * 0.36 + li * 42)));

          ctx.fillStyle = pal.isDark ? '#FDE68A' : pal.pri;
          ctx.font = '700 25px Poppins, "Segoe UI", Arial, sans-serif';
          ctx.fillText(`⏰ ${IBJP.fmtTimeRange(ev)}   ·   📍 ${lk.eventLocation(ev)}`, tx, cy + cardH - 36);
        });
      }
      drawFooter(ctx, pal, s, opts.extraNotice || '');
      return;
    }

    // ── SLIDE 3: PRINCIPAIS PROGRAMAÇÕES DO MÊS ──
    if (slideType === 'mes') {
      drawHeader(ctx, pal, s, logoImg, `Agenda de ${IBJP.MESES[monthNum - 1]} ${monthYear}`, mTheme ? mTheme.slice(0, 38) : 'Programações do Mês');
      if (mTheme) {
        roundRect(ctx, 72, 206, W - 144, 58, 16);
        ctx.fillStyle = pal.pillBg; ctx.fill();
        ctx.fillStyle = pal.pillTx;
        ctx.font = '700 25px Poppins, "Segoe UI", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`✨ ${mTheme}`, W / 2, 244);
        ctx.textAlign = 'left';
      }

      const list = monthEvents.slice(0, 10);
      const startY = mTheme ? 286 : 224;
      const gap = 18;
      const cardW = Math.floor((W - 144 - gap) / 2);
      const rows = Math.max(1, Math.ceil(list.length / 2));
      const cardH = Math.min(126, Math.floor((H - startY - 108 - (rows - 1) * gap) / rows));

      list.forEach((ev, idx) => {
        const r = Math.floor(idx / 2), c = idx % 2;
        const cx = 72 + c * (cardW + gap);
        const cy = startY + r * (cardH + gap);
        const col = lk.eventColor(ev);

        roundRect(ctx, cx, cy, cardW, cardH, 18);
        ctx.fillStyle = pal.cardBg; ctx.fill();
        ctx.strokeStyle = pal.cardBorder; ctx.lineWidth = 2; ctx.stroke();

        roundRect(ctx, cx + 18, cy + (cardH - 72) / 2, 92, 72, 14);
        ctx.fillStyle = col; ctx.fill();
        ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'center';
        ctx.font = '800 32px Poppins, "Segoe UI", Arial, sans-serif';
        ctx.fillText(ev.startDate.slice(8, 10), cx + 64, cy + cardH / 2 + 4);
        ctx.font = '700 16px Poppins, "Segoe UI", Arial, sans-serif';
        ctx.fillText(IBJP.DIAS_CURTO[IBJP.weekday(ev.startDate)].toUpperCase(), cx + 64, cy + cardH / 2 + 27);
        ctx.textAlign = 'left';

        ctx.fillStyle = pal.txt;
        ctx.font = '700 28px Poppins, "Segoe UI", Arial, sans-serif';
        ctx.fillText(wrapLines(ctx, ev.title, cardW - 150, 1)[0], cx + 130, cy + cardH * 0.45);
        ctx.fillStyle = pal.txt2;
        ctx.font = '500 21px Poppins, "Segoe UI", Arial, sans-serif';
        const sub = `${IBJP.fmtTimeRange(ev)} · ${lk.eventLocation(ev)}${!lk.isPrimaryLayer(ev.layer) ? ' · ' + lk.layer(ev.layer).short : ''}`;
        ctx.fillText(wrapLines(ctx, sub, cardW - 150, 1)[0], cx + 130, cy + cardH * 0.78);
      });
      drawFooter(ctx, pal, s, opts.extraNotice || '');
      return;
    }

    // ── SLIDE 4: BOAS-VINDAS / PRÉ-CULTO + QR CODE GIGANTE ──
    drawHeader(ctx, pal, s, logoImg, 'Sejam Bem-Vindos!', `${s.shortName || 'IBJP'} · ${s.cityState || 'Várzea Paulista/SP'}`);

    // Esquerda: mensagem de boas-vindas + tema do mês + aviso extra
    ctx.fillStyle = pal.isDark ? '#FDE68A' : pal.pri;
    ctx.font = '700 30px Poppins, "Segoe UI", Arial, sans-serif';
    ctx.fillText(((s && s.churchName) || 'IGREJA BATISTA NO JARDIM PAULISTA').toUpperCase(), 92, 320);

    ctx.fillStyle = pal.txt;
    ctx.font = '800 66px Poppins, "Segoe UI", Arial, sans-serif';
    wrapLines(ctx, 'Alegrei-me quando me disseram: Vamos à casa do Senhor!', 1080, 3)
      .forEach((l, i) => ctx.fillText(l, 92, 412 + i * 82));

    ctx.fillStyle = pal.txt2;
    ctx.font = '600 28px Poppins, "Segoe UI", Arial, sans-serif';
    ctx.fillText('Salmos 122:1', 92, 680);

    if (mTheme) {
      roundRect(ctx, 92, 730, 1040, 88, 20);
      ctx.fillStyle = pal.cardBg; ctx.fill();
      ctx.strokeStyle = pal.cardBorder; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = pal.isDark ? '#FDE68A' : pal.pri;
      ctx.font = '700 26px Poppins, "Segoe UI", Arial, sans-serif';
      ctx.fillText(`✨ ${IBJP.MESES[monthNum - 1]}: ${mTheme}`, 124, 784);
    }

    if (opts.extraNotice && opts.extraNotice.trim()) {
      roundRect(ctx, 92, 842, 1040, 80, 18);
      ctx.fillStyle = pal.isDark ? 'rgba(253,230,138,0.16)' : '#FEF3C7'; ctx.fill();
      ctx.fillStyle = pal.isDark ? '#FDE68A' : '#78350F';
      ctx.font = '700 26px Poppins, "Segoe UI", Arial, sans-serif';
      ctx.fillText('📢 ' + wrapLines(ctx, opts.extraNotice.trim(), 980, 1)[0], 124, 892);
    }

    // Direita: QR Code gigante
    const qx = 1280, qy = 260, qs = 490;
    drawQRCanvas(ctx, pubUrl, qx, qy, qs, pal.qrFg, qrLogoImg);
    ctx.textAlign = 'center';
    ctx.fillStyle = pal.txt;
    ctx.font = '800 32px Poppins, "Segoe UI", Arial, sans-serif';
    ctx.fillText('Instale o App da Agenda', qx + qs / 2, qy + qs + 56);
    ctx.fillStyle = pal.txt2;
    ctx.font = '500 24px Poppins, "Segoe UI", Arial, sans-serif';
    ctx.fillText('Aponte a câmera do seu celular', qx + qs / 2, qy + qs + 94);
    ctx.textAlign = 'left';

    drawFooter(ctx, pal, s, '');
  }

  function downloadCanvasPNG(canvas, filename) {
    const name = filename || `Telao-IBJP-${IBJP.todayISO()}.png`;
    if (canvas.toBlob) {
      canvas.toBlob(blob => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = name;
        link.href = url;
        document.body.appendChild(link);
        link.click();
        setTimeout(() => { URL.revokeObjectURL(url); link.remove(); }, 800);
      }, 'image/png');
      return;
    }
    const link = document.createElement('a');
    link.download = name;
    link.href = canvas.toDataURL('image/png');
    document.body.appendChild(link);
    link.click();
    setTimeout(() => link.remove(), 300);
  }

  global.IBJPTelao = { W, H, renderSlide, downloadCanvasPNG, collectSlideEvents };
})(window);
