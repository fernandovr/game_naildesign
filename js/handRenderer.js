(function (NG) {
  'use strict';

  var NAIL_CX = NG.Shapes.NAIL_CANVAS.cx;
  var NAIL_BASE_Y = NG.Shapes.NAIL_CANVAS.baseY;

  // Armazena os transforms atuais de cada unha para hit-test e conversão de coordenadas
  var lastTransforms = [null, null, null, null, null];
  var miniFingerHits = [];

  function drawBackdrop(ctx, w, h, timeSec) {
    var bd = NG.State.getBackdrop();
    var g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, bd.c1);
    g.addColorStop(1, bd.c2);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    for (var i = 0; i < 12; i++) {
      var bx = ((i * 193 + 60) % (w + 80)) - 40;
      var by = ((i * 137 + 40) % (h + 80)) - 40 + Math.sin(timeSec * 0.7 + i) * 5;
      var br = 18 + (i % 4) * 13;
      ctx.globalAlpha = bd.dark ? 0.16 : 0.22;
      ctx.fillStyle = bd.accent;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    if (bd.dark) {
      for (var s = 0; s < 16; s++) {
        var sx = ((s * 241 + 35) % w);
        var sy = ((s * 173 + 25) % h);
        var pulse = 0.4 + 0.6 * Math.abs(Math.sin(timeSec * 1.8 + s));
        ctx.globalAlpha = pulse * 0.8;
        ctx.fillStyle = '#fef08a';
        ctx.save();
        ctx.translate(sx, sy);
        NG.Shapes.traceStickerShape(ctx, 'estrela4', 5 + (s % 3) * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  /**
   * Desenha um par de tracinhos curvos delicados nas dobras das falanges (estilo ilustração vetorial)
   */
  function drawDoubleFold(ctx, cx, cy, angleRad, halfSpan, skin, alpha) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angleRad);
    ctx.strokeStyle = skin.line;
    ctx.globalAlpha = alpha != null ? alpha : 0.48;
    ctx.lineCap = 'round';

    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.moveTo(-halfSpan, 1);
    ctx.quadraticCurveTo(0, -3.2, halfSpan, 1);
    ctx.stroke();

    ctx.lineWidth = 1.25;
    ctx.globalAlpha = (alpha != null ? alpha : 0.48) * 0.72;
    ctx.beginPath();
    ctx.moveTo(-halfSpan * 0.72, 4.8);
    ctx.quadraticCurveTo(0, 1.5, halfSpan * 0.72, 4.8);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Desenha a prega anatômica da cutícula e encaixa a unha dentro da falange distal (~75% da largura do dedo)
   */
  function drawNailAtTransform(ctx, fingerIdx, cx, cy, angleDeg, scaleX, scaleY, timeSec, highlightActive, hoveredFinger, skin) {
    var nailCanvas = NG.NailRenderer.getNailCanvas(fingerIdx);
    var rad = (angleDeg * Math.PI) / 180;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rad);
    ctx.scale(scaleX, scaleY);
    ctx.translate(-NAIL_CX, -NAIL_BASE_Y);

    // Prega anatômica suave da pele ao redor da cutícula (dá sensação de unha encaixada no dedo)
    if (skin) {
      ctx.save();
      var m = NG.Shapes.getNailMetrics(NG.State.data.nails[fingerIdx].shape, NG.State.data.nails[fingerIdx].length);
      ctx.beginPath();
      ctx.moveTo(m.cx - m.hw - 5, m.baseY - 22);
      ctx.bezierCurveTo(m.cx - m.hw * 0.65, m.baseY + m.cutDepth * 0.92, m.cx + m.hw * 0.65, m.baseY + m.cutDepth * 0.92, m.cx + m.hw + 5, m.baseY - 22);
      ctx.strokeStyle = skin.fold;
      ctx.globalAlpha = 0.52;
      ctx.lineWidth = 5.5;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // Aura de seleção/hover perfeitamente alinhada ao path da unha
    if (highlightActive || hoveredFinger === fingerIdx) {
      var nail = NG.State.data.nails[fingerIdx];
      ctx.save();
      NG.Shapes.traceNailPath(ctx, nail.shape, nail.length, -7);
      ctx.strokeStyle = hoveredFinger === fingerIdx ? 'rgba(255, 92, 168, 0.92)' : 'rgba(168, 85, 247, 0.80)';
      ctx.lineWidth = 7.5;
      ctx.stroke();
      ctx.restore();
    }

    ctx.drawImage(nailCanvas, 0, 0);
    NG.NailRenderer.drawAnimatedTwinkles(ctx, fingerIdx, timeSec);
    ctx.restore();

    lastTransforms[fingerIdx] = {
      cx: cx,
      cy: cy,
      angleRad: rad,
      scaleX: scaleX,
      scaleY: scaleY
    };
  }

  /**
   * Posiciona a unha anatomicamente dentro da polpa distal do dedo:
   * - Unha ocupa ~75% da largura do dedo (sobrando bordas laterais naturais de pele)
   * - Cutícula recuada 126 unidades locais a partir da extremidade da polpa, de modo que
   *   a unha Curta termina rente ao dedo e Média/Longa projetam apenas a borda livre!
   */
  function placeFingerNail(ctx, fingerIdx, padX, padY, rTip, angleDeg, timeSec, highlightActive, hoveredFinger, skin) {
    var rad = (angleDeg * Math.PI) / 180;
    // Vetor unitário apontando da cutícula em direção à ponta livre da unha (-Y rotacionado por rad)
    var ux = Math.sin(rad);
    var uy = -Math.cos(rad);

    var widthRatio = fingerIdx === 0 ? 0.78 : 0.75;
    var scaleX = (widthRatio * rTip) / 72;
    var scaleY = scaleX * (fingerIdx === 0 ? 0.94 : 1.0);

    var tipX = padX + ux * (rTip * 0.92);
    var tipY = padY + uy * (rTip * 0.92);
    var nailBaseX = tipX - ux * (126 * scaleY);
    var nailBaseY = tipY - uy * (126 * scaleY);

    drawNailAtTransform(ctx, fingerIdx, nailBaseX, nailBaseY, angleDeg, scaleX, scaleY, timeSec, highlightActive, hoveredFinger, skin);
  }

  /**
   * Calcula os pontos laterais esquerdo/direito e a ponta arredondada de um dedo anatômico
   */
  function getFingerGeom(padX, padY, len, angleDeg, rTip, rMid, rBase) {
    var rad = (angleDeg * Math.PI) / 180;
    var ux = Math.sin(rad);
    var uy = -Math.cos(rad);
    // Perpendicular direita (sentido horário a partir de u)
    var rx = Math.cos(rad);
    var ry = Math.sin(rad);

    var baseX = padX - ux * len;
    var baseY = padY - uy * len;
    var midX = padX - ux * (len * 0.48);
    var midY = padY - uy * (len * 0.48);
    var dipX = padX - ux * (len * 0.24);
    var dipY = padY - uy * (len * 0.24);

    return {
      padX: padX, padY: padY,
      baseX: baseX, baseY: baseY,
      midX: midX, midY: midY,
      dipX: dipX, dipY: dipY,
      ux: ux, uy: uy,
      rx: rx, ry: ry,
      rad: rad,
      rTip: rTip, rMid: rMid, rBase: rBase,
      L_base: { x: baseX - rx * rBase, y: baseY - ry * rBase },
      L_mid:  { x: midX  - rx * rMid,  y: midY  - ry * rMid },
      L_tip:  { x: padX  - rx * rTip,  y: padY  - ry * rTip },
      R_tip:  { x: padX  + rx * rTip,  y: padY  + ry * rTip },
      R_mid:  { x: midX  + rx * rMid,  y: midY  + ry * rMid },
      R_base: { x: baseX + rx * rBase, y: baseY + ry * rBase },
      apex:   { x: padX  + ux * rTip,  y: padY  + uy * rTip }
    };
  }

  function traceFingerTipAndRightSide(ctx, g) {
    // Da lateral esquerda da ponta -> arco semicircular suave da ponta -> lateral direita até a base
    ctx.bezierCurveTo(
      g.L_tip.x + g.ux * g.rTip * 0.65, g.L_tip.y + g.uy * g.rTip * 0.65,
      g.apex.x - g.rx * g.rTip * 0.58, g.apex.y - g.ry * g.rTip * 0.58,
      g.apex.x, g.apex.y
    );
    ctx.bezierCurveTo(
      g.apex.x + g.rx * g.rTip * 0.58, g.apex.y + g.ry * g.rTip * 0.58,
      g.R_tip.x + g.ux * g.rTip * 0.65, g.R_tip.y + g.uy * g.rTip * 0.65,
      g.R_tip.x, g.R_tip.y
    );
    ctx.quadraticCurveTo(g.R_mid.x, g.R_mid.y, g.R_base.x, g.R_base.y);
  }

  /**
   * VISÃO 1: MÃO ABERTA REALISTA (Silhueta Contínua Única, Dorso da Mão Esquerda)
   */
  function renderOpenHand(ctx, w, h, timeSec, hoveredFinger) {
    var skin = NG.State.getSkinTone();
    var unit = Math.min(w / 590, h / 650);
    var ox = w * 0.52;
    var oy = h * 0.66;

    // Geometria anatômica proporcionada dos 4 dedos dorsais (afunilamento suave, leque natural)
    var g1 = getFingerGeom(-82,  -216, 152, -5.5, 16.5, 19.2, 21.5); // Indicador
    var g2 = getFingerGeom(-16,  -248, 178, -0.5, 17.5, 20.5, 22.8); // Médio
    var g3 = getFingerGeom(50,   -224, 164,  5.5, 16.4, 19.0, 21.2); // Anelar
    var g4 = getFingerGeom(106,  -164, 124, 13.5, 14.2, 16.5, 18.8); // Mindinho

    // Geometria do Dedão (polegar aberto em curva em S natural à esquerda)
    var thumbPad = { x: -168, y: -18, r: 21.0, ang: -34 };
    var tRad = (thumbPad.ang * Math.PI) / 180;
    var tUx = Math.sin(tRad), tUy = -Math.cos(tRad);
    var tRx = Math.cos(tRad), tRy = Math.sin(tRad);
    var tLTip = { x: thumbPad.x - tRx * thumbPad.r, y: thumbPad.y - tRy * thumbPad.r };
    var tRTip = { x: thumbPad.x + tRx * thumbPad.r, y: thumbPad.y + tRy * thumbPad.r };
    var tApex = { x: thumbPad.x + tUx * thumbPad.r, y: thumbPad.y + tUy * thumbPad.r };

    function traceOpenHandPath() {
      ctx.beginPath();
      // Pulso esquerdo subindo suavemente
      ctx.moveTo(-54, 275);
      ctx.bezierCurveTo(-54, 210, -56, 162, -68, 128);
      // Borda radial (1º metacarpo -> falange proximal do polegar em curva orgânica)
      ctx.bezierCurveTo(-88, 92, -122, 66, -148, 32);
      ctx.bezierCurveTo(-162, 12, -178, -4, tLTip.x, tLTip.y);
      // Ponta arredondada do Dedão
      ctx.bezierCurveTo(
        tLTip.x + tUx * thumbPad.r * 0.65, tLTip.y + tUy * thumbPad.r * 0.65,
        tApex.x - tRx * thumbPad.r * 0.58, tApex.y - tRy * thumbPad.r * 0.58,
        tApex.x, tApex.y
      );
      ctx.bezierCurveTo(
        tApex.x + tRx * thumbPad.r * 0.58, tApex.y + tRy * thumbPad.r * 0.58,
        tRTip.x + tUx * thumbPad.r * 0.65, tRTip.y + tUy * thumbPad.r * 0.65,
        tRTip.x, tRTip.y
      );
      // Face interna do dedão -> membrana macia (purlicue) -> borda externa do Indicador
      ctx.bezierCurveTo(-128, 6, -112, 26, -94, 22);
      ctx.bezierCurveTo(-82, 18, -86, -24, g1.L_base.x, g1.L_base.y);

      // Dedo 1: Indicador
      ctx.quadraticCurveTo(g1.L_mid.x, g1.L_mid.y, g1.L_tip.x, g1.L_tip.y);
      traceFingerTipAndRightSide(ctx, g1);

      // Membrana em U entre Indicador e Médio
      ctx.bezierCurveTo(g1.R_base.x - 1, g1.R_base.y + 12, g2.L_base.x + 1, g2.L_base.y + 12, g2.L_base.x, g2.L_base.y);

      // Dedo 2: Médio
      ctx.quadraticCurveTo(g2.L_mid.x, g2.L_mid.y, g2.L_tip.x, g2.L_tip.y);
      traceFingerTipAndRightSide(ctx, g2);

      // Membrana em U entre Médio e Anelar
      ctx.bezierCurveTo(g2.R_base.x - 1, g2.R_base.y + 12, g3.L_base.x + 1, g3.L_base.y + 12, g3.L_base.x, g3.L_base.y);

      // Dedo 3: Anelar
      ctx.quadraticCurveTo(g3.L_mid.x, g3.L_mid.y, g3.L_tip.x, g3.L_tip.y);
      traceFingerTipAndRightSide(ctx, g3);

      // Membrana em U entre Anelar e Mindinho (naturalmente um pouco mais baixa)
      ctx.bezierCurveTo(g3.R_base.x - 1, g3.R_base.y + 13, g4.L_base.x + 1, g4.L_base.y + 13, g4.L_base.x, g4.L_base.y);

      // Dedo 4: Mindinho
      ctx.quadraticCurveTo(g4.L_mid.x, g4.L_mid.y, g4.L_tip.x, g4.L_tip.y);
      traceFingerTipAndRightSide(ctx, g4);

      // Borda ulnar direita descendo da base do mindinho até o punho e antebraço
      ctx.bezierCurveTo(g4.R_base.x + 12, 12, 102, 74, 72, 128);
      ctx.bezierCurveTo(56, 158, 54, 210, 56, 275);
      ctx.closePath();
    }

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(unit, unit);

    // 1. Sombra suave projetada da mão inteira sobre o cenário
    ctx.save();
    ctx.translate(6, 10);
    traceOpenHandPath();
    ctx.fillStyle = 'rgba(84, 34, 62, 0.14)';
    ctx.fill();
    ctx.restore();

    // 2. Preenchimento base da silhueta contínua única
    traceOpenHandPath();
    var baseGrad = ctx.createLinearGradient(-150, -180, 120, 180);
    baseGrad.addColorStop(0, skin.highlight);
    baseGrad.addColorStop(0.5, skin.base);
    baseGrad.addColorStop(1, skin.shadow);
    ctx.fillStyle = baseGrad;
    ctx.fill();

    // 3. Cel-shading interno esculpido (recortado dentro da silhueta única)
    ctx.save();
    traceOpenHandPath();
    ctx.clip();

    // Sombra ulnar na lateral direita de cada dedo e da palma
    ctx.fillStyle = skin.shadow;
    ctx.globalAlpha = 0.55;
    [g1, g2, g3, g4].forEach(function (g) {
      ctx.save();
      ctx.translate(g.midX, g.midY);
      ctx.rotate(g.rad);
      ctx.beginPath();
      ctx.ellipse(g.rMid * 0.58, 0, g.rMid * 0.45, 95, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Sombra lateral direita do dorso da mão e pulso
    ctx.beginPath();
    ctx.moveTo(64, -40);
    ctx.bezierCurveTo(114, 15, 112, 90, 74, 150);
    ctx.lineTo(66, 285);
    ctx.lineTo(22, 285);
    ctx.bezierCurveTo(36, 185, 58, 95, 42, 0);
    ctx.closePath();
    ctx.fill();

    // Sombra suave sob a dobra do polegar (área da membrana radial)
    ctx.beginPath();
    ctx.ellipse(-96, 48, 28, 42, -0.35, 0, Math.PI * 2);
    ctx.fill();

    // Brilho suave na face esquerda/dorsal dos dedos e do dorso da mão
    ctx.fillStyle = skin.highlight;
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.ellipse(-28, 30, 52, 74, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Blush rosado sutil nas pontas dos dedos e nós
    ctx.fillStyle = skin.blush;
    ctx.globalAlpha = 1;
    [g1, g2, g3, g4].forEach(function (g) {
      ctx.beginPath();
      ctx.arc(g.padX, g.padY, g.rTip * 1.1, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.beginPath();
    ctx.arc(thumbPad.x, thumbPad.y, thumbPad.r * 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Detalhes anatômicos sutis: linhas de dobras articulares e prega da palma
    [g1, g2, g3, g4].forEach(function (g) {
      drawDoubleFold(ctx, g.midX, g.midY, g.rad, g.rMid * 0.46, skin, 0.45);
      drawDoubleFold(ctx, g.dipX, g.dipY, g.rad, g.rTip * 0.40, skin, 0.32);
    });
    // Dobra da articulação do dedão
    drawDoubleFold(ctx, -142, 16, tRad, 10, skin, 0.44);

    // Prega delicada entre o monte do polegar e o dorso (dobra da pele na membrana)
    ctx.save();
    ctx.strokeStyle = skin.line;
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-95, 22);
    ctx.quadraticCurveTo(-84, 34, -76, 46);
    ctx.stroke();

    // Pequenas sombrinhas em V/arco abaixo das membranas interdigitais
    [[g1.R_base.x + 2, g1.R_base.y + 10], [g2.R_base.x + 2, g2.R_base.y + 10], [g3.R_base.x + 2, g3.R_base.y + 12]].forEach(function (wb) {
      ctx.beginPath();
      ctx.moveTo(wb[0] - 4, wb[1]);
      ctx.quadraticCurveTo(wb[0], wb[1] + 4, wb[0] + 4, wb[1]);
      ctx.stroke();
    });
    ctx.restore();

    // 5. Contorno vetorial limpo da silhueta única (sem fechar a base do antebraço embaixo)
    ctx.save();
    traceOpenHandPath();
    ctx.strokeStyle = skin.line;
    ctx.lineWidth = 3.0;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    ctx.restore(); // Fim do transform da mão

    // 6. As 5 Unhas encaixadas anatomicamente dentro das falanges distais
    var nailTargets = [
      { idx: 0, px: thumbPad.x, py: thumbPad.y, r: thumbPad.r, ang: thumbPad.ang },
      { idx: 1, px: g1.padX,    py: g1.padY,    r: g1.rTip,    ang: -5.5 },
      { idx: 2, px: g2.padX,    py: g2.padY,    r: g2.rTip,    ang: -0.5 },
      { idx: 3, px: g3.padX,    py: g3.padY,    r: g3.rTip,    ang:  5.5 },
      { idx: 4, px: g4.padX,    py: g4.padY,    r: g4.rTip,    ang: 13.5 }
    ];

    nailTargets.forEach(function (nt) {
      placeFingerNail(
        ctx,
        nt.idx,
        ox + nt.px * unit,
        oy + nt.py * unit,
        nt.r * unit,
        nt.ang,
        timeSec,
        nt.idx === NG.State.data.selectedFinger,
        hoveredFinger,
        skin
      );
    });

    // Etiqueta flutuante do dedo ativo sempre livre acima da ponta real da unha
    var sel = NG.State.data.selectedFinger;
    var trSel = lastTransforms[sel];
    if (trSel) {
      var selNail = NG.State.data.nails[sel];
      var mSel = NG.Shapes.getNailMetrics(selNail.shape, selNail.length);
      var tipPos = nailToScreen(NAIL_CX, mSel.topY - 40, trSel);
      drawFloatingFingerLabel(ctx, tipPos.x, tipPos.y, NG.State.FINGER_NAMES[sel]);
    }
  }

  function drawFloatingFingerLabel(ctx, x, y, text) {
    ctx.save();
    ctx.font = '800 13px "Segoe UI", sans-serif';
    var tw = ctx.measureText(text).width + 20;
    var bx = x - tw / 2;
    var by = Math.max(44, y - 14);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.strokeStyle = '#ff5ca8';
    ctx.lineWidth = 2;
    roundRectPath(ctx, bx, by, tw, 24, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#db2777';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, by + 12);
    ctx.restore();
  }

  /**
   * VISÃO 2: ZOOM NO DEDO INDIVIDUAL (incluindo o Dedão com proporção realista!)
   */
  function renderZoomFinger(ctx, w, h, timeSec) {
    var fingerIdx = NG.State.data.selectedFinger;
    var skin = NG.State.getSkinTone();
    var unit = Math.min(w / 460, h / 520);
    var widthFactor = [1.20, 0.96, 1.0, 0.93, 0.82][fingerIdx] || 1.0;

    var cx = w * 0.5;
    var padY = h * 0.53;
    var rTip = 92 * unit * widthFactor;
    var rMid = 97 * unit * widthFactor;
    var rBase = 108 * unit * widthFactor;
    var botY = h + 40;

    function traceZoomFingerPath() {
      ctx.beginPath();
      ctx.moveTo(cx - rBase, botY);
      ctx.bezierCurveTo(cx - rBase, h * 0.78, cx - rMid, h * 0.66, cx - rTip, padY);
      ctx.bezierCurveTo(
        cx - rTip, padY - rTip * 0.65,
        cx - rTip * 0.58, padY - rTip,
        cx, padY - rTip
      );
      ctx.bezierCurveTo(
        cx + rTip * 0.58, padY - rTip,
        cx + rTip, padY - rTip * 0.65,
        cx + rTip, padY
      );
      ctx.bezierCurveTo(cx + rMid, h * 0.66, cx + rBase, h * 0.78, cx + rBase, botY);
      ctx.closePath();
    }

    // Sombra suave atrás do dedo
    ctx.save();
    ctx.translate(8, 10);
    traceZoomFingerPath();
    ctx.fillStyle = 'rgba(84, 34, 62, 0.14)';
    ctx.fill();
    ctx.restore();

    // Pele base com volume cilíndrico
    traceZoomFingerPath();
    var fg = ctx.createLinearGradient(cx - rBase, 0, cx + rBase, 0);
    fg.addColorStop(0, skin.highlight);
    fg.addColorStop(0.55, skin.base);
    fg.addColorStop(1, skin.shadow);
    ctx.fillStyle = fg;
    ctx.fill();

    // Cel-shading lateral + blush
    ctx.save();
    traceZoomFingerPath();
    ctx.clip();
    ctx.fillStyle = skin.shadow;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.ellipse(cx + rBase * 0.72, h * 0.72, rBase * 0.45, h * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skin.blush;
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(cx, padY, rTip * 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Dobrinha suave da articulação distal abaixo da unha
    drawDoubleFold(ctx, cx, padY + 95 * unit, 0, 44 * unit * widthFactor, skin, 0.44);

    // Contorno vetorial do dedo
    traceZoomFingerPath();
    ctx.strokeStyle = skin.line;
    ctx.lineWidth = 3.2;
    ctx.stroke();

    // Unha ampliada encaixada no leito ungueal
    for (var k = 0; k < 5; k++) lastTransforms[k] = null;
    placeFingerNail(ctx, fingerIdx, cx, padY, rTip, 0, timeSec, false, -1, skin);

    // Caixa de seleção visual caso haja um adesivo selecionado
    var selId = NG.State.data.selectedPlacedStickerId;
    var nail = NG.State.data.nails[fingerIdx];
    if (selId) {
      var placed = null;
      for (var s = 0; s < nail.stickers.length; s++) {
        if (nail.stickers[s].id === selId) { placed = nail.stickers[s]; break; }
      }
      if (placed) {
        var tr = lastTransforms[fingerIdx];
        var screenPos = nailToScreen(placed.x, placed.y, tr);
        var rad = 60 * (placed.scale || 0.55) * tr.scaleY;
        ctx.save();
        ctx.translate(screenPos.x, screenPos.y);
        ctx.strokeStyle = '#ff5ca8';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    renderMiniHandSwitcher(ctx, w, h, fingerIdx);
  }

  function renderMiniHandSwitcher(ctx, w, h, activeIdx) {
    miniFingerHits = [];
    var bx = 18;
    var by = h - 118;
    var bw = 114;
    var bh = 98;

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.strokeStyle = '#f2cce6';
    ctx.lineWidth = 2;
    roundRectPath(ctx, bx, by, bw, bh, 16);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#755b84';
    ctx.font = '800 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Trocar Dedo', bx + bw / 2, by + 13);

    var pts = [
      { idx: 0, x: bx + 20, y: by + 62, r: 9 },
      { idx: 1, x: bx + 38, y: by + 35, r: 8 },
      { idx: 2, x: bx + 57, y: by + 29, r: 8 },
      { idx: 3, x: bx + 76, y: by + 35, r: 8 },
      { idx: 4, x: bx + 94, y: by + 48, r: 7.5 }
    ];

    ctx.fillStyle = NG.State.getSkinTone().base;
    ctx.beginPath();
    ctx.ellipse(bx + 60, by + 68, 28, 20, 0, 0, Math.PI * 2);
    ctx.fill();

    pts.forEach(function (p) {
      var isAct = p.idx === activeIdx;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + (isAct ? 2 : 0), 0, Math.PI * 2);
      ctx.fillStyle = isAct ? '#ff5ca8' : '#fbcfe8';
      ctx.fill();
      ctx.strokeStyle = isAct ? '#831843' : '#9d174d';
      ctx.lineWidth = isAct ? 2.4 : 1.3;
      ctx.stroke();

      ctx.fillStyle = isAct ? '#ffffff' : '#6b21a8';
      ctx.font = '800 9px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.idx === 0 ? 'D' : String(p.idx + 1), p.x, p.y + 0.5);

      miniFingerHits.push({ idx: p.idx, x: p.x, y: p.y, r: p.r + 6 });
    });

    ctx.restore();
  }

  /**
   * Calcula os pontos anatômicos de um dedo fletido na Mão Fechada
   */
  function getCurledFingerGeom(cfg) {
    var rad = (cfg.ang * Math.PI) / 180;
    var ux = Math.sin(rad), uy = -Math.cos(rad);
    var rx = Math.cos(rad), ry = Math.sin(rad);

    // Lado 'top' fica para cima-esquerda (lado do Indicador); lado 'bot' para baixo-direita (lado do Mindinho)
    var kTop = { x: cfg.knX - rx * cfg.rK, y: cfg.knY - ry * cfg.rK };
    var kBot = { x: cfg.knX + rx * cfg.rK, y: cfg.knY + ry * cfg.rK };
    var kBack = { x: cfg.knX - ux * cfg.rK * 0.94, y: cfg.knY - uy * cfg.rK * 0.94 };

    var pTop = { x: cfg.padX - rx * cfg.rTip, y: cfg.padY - ry * cfg.rTip };
    var pBot = { x: cfg.padX + rx * cfg.rTip, y: cfg.padY + ry * cfg.rTip };
    var pApex = { x: cfg.padX + ux * cfg.rTip, y: cfg.padY + uy * cfg.rTip };

    return {
      cfg: cfg,
      rad: rad,
      ux: ux, uy: uy,
      rx: rx, ry: ry,
      kTop: kTop, kBot: kBot, kBack: kBack,
      pTop: pTop, pBot: pBot, pApex: pApex
    };
  }

  /**
   * Desenha um dedo fletido integrado à silhueta da mão (sem contorno fechado atrás do nó,
   * eliminando o efeito de "feijão flutuando" — apenas contorno frontal/ponta/contato + dobra interna PIP)
   */
  function drawIntegratedCurledFinger(ctx, g, skin, isTopmost, isBottommost) {
    var cfg = g.cfg;
    var ux = g.ux, uy = g.uy, rx = g.rx, ry = g.ry;

    function traceFullFill() {
      ctx.beginPath();
      ctx.moveTo(g.kTop.x, g.kTop.y);
      ctx.quadraticCurveTo((g.kTop.x + g.pTop.x) * 0.5 - rx * 1.5, (g.kTop.y + g.pTop.y) * 0.5 - ry * 1.5, g.pTop.x, g.pTop.y);
      ctx.bezierCurveTo(
        g.pTop.x + ux * cfg.rTip * 0.65, g.pTop.y + uy * cfg.rTip * 0.65,
        g.pApex.x - rx * cfg.rTip * 0.58, g.pApex.y - ry * cfg.rTip * 0.58,
        g.pApex.x, g.pApex.y
      );
      ctx.bezierCurveTo(
        g.pApex.x + rx * cfg.rTip * 0.58, g.pApex.y + ry * cfg.rTip * 0.58,
        g.pBot.x + ux * cfg.rTip * 0.65, g.pBot.y + uy * cfg.rTip * 0.65,
        g.pBot.x, g.pBot.y
      );
      ctx.quadraticCurveTo((g.pBot.x + g.kBot.x) * 0.5 + rx * 1.5, (g.pBot.y + g.kBot.y) * 0.5 + ry * 1.5, g.kBot.x, g.kBot.y);
      ctx.bezierCurveTo(
        g.kBot.x - ux * cfg.rK * 0.72, g.kBot.y - uy * cfg.rK * 0.72,
        g.kBack.x + rx * cfg.rK * 0.56, g.kBack.y + ry * cfg.rK * 0.56,
        g.kBack.x, g.kBack.y
      );
      ctx.bezierCurveTo(
        g.kBack.x - rx * cfg.rK * 0.56, g.kBack.y - ry * cfg.rK * 0.56,
        g.kTop.x - ux * cfg.rK * 0.72, g.kTop.y - uy * cfg.rK * 0.72,
        g.kTop.x, g.kTop.y
      );
      ctx.closePath();
    }

    // Sombra projetada sobre o dedo vizinho / cova da palma
    ctx.save();
    ctx.translate(-4, 7);
    traceFullFill();
    ctx.fillStyle = skin.deepShadow;
    ctx.globalAlpha = 0.25;
    ctx.fill();
    ctx.restore();

    // Preenchimento interno suave do dedo
    traceFullFill();
    var fg = ctx.createLinearGradient(g.kTop.x, g.kTop.y, g.pBot.x, g.pBot.y);
    fg.addColorStop(0, skin.highlight);
    fg.addColorStop(0.55, skin.base);
    fg.addColorStop(1, skin.shadow);
    ctx.fillStyle = fg;
    ctx.fill();

    // Cel-shading interno (sombra inferior do cilindro do dedo + blush na polpa)
    ctx.save();
    traceFullFill();
    ctx.clip();
    ctx.fillStyle = skin.shadow;
    ctx.globalAlpha = 0.56;
    ctx.beginPath();
    ctx.moveTo(g.pBot.x - rx * 3, g.pBot.y - ry * 3);
    ctx.lineTo(g.kBot.x - rx * 3, g.kBot.y - ry * 3);
    ctx.lineTo(g.kBot.x + rx * 14, g.kBot.y + ry * 14);
    ctx.lineTo(g.pBot.x + rx * 14, g.pBot.y + ry * 14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = skin.blush;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(cfg.padX, cfg.padY, cfg.rTip * 1.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Dobrinha dupla curvilínea na articulação PIP (como em female-hand...jpg)
    var foldX = cfg.knX + ux * (cfg.rK * 0.30);
    var foldY = cfg.knY + uy * (cfg.rK * 0.30);
    drawDoubleFold(ctx, foldX, foldY, g.rad, cfg.rK * 0.42, skin, 0.52);

    // Traço aberto do dedo: contorna a falange superior (se não encoberta), a ponta e a borda inferior,
    // deixando a parte de trás da articulação fundida à massa da mão!
    ctx.save();
    ctx.strokeStyle = skin.line;
    ctx.lineWidth = 3.0;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    if (isTopmost) {
      // Indicador: vem da rampa dorsal e contorna todo o arco superior até a ponta e borda inferior
      ctx.moveTo(g.kBack.x - rx * cfg.rK * 0.45, g.kBack.y - ry * cfg.rK * 0.45);
      ctx.bezierCurveTo(
        g.kTop.x - ux * cfg.rK * 0.65, g.kTop.y - uy * cfg.rK * 0.65,
        g.kTop.x, g.kTop.y,
        g.kTop.x, g.kTop.y
      );
      ctx.quadraticCurveTo((g.kTop.x + g.pTop.x) * 0.5 - rx * 1.5, (g.kTop.y + g.pTop.y) * 0.5 - ry * 1.5, g.pTop.x, g.pTop.y);
    } else {
      ctx.moveTo(g.kTop.x + ux * 6, g.kTop.y + uy * 6);
      ctx.quadraticCurveTo((g.kTop.x + g.pTop.x) * 0.5 - rx * 1.5, (g.kTop.y + g.pTop.y) * 0.5 - ry * 1.5, g.pTop.x, g.pTop.y);
    }
    ctx.bezierCurveTo(
      g.pTop.x + ux * cfg.rTip * 0.65, g.pTop.y + uy * cfg.rTip * 0.65,
      g.pApex.x - rx * cfg.rTip * 0.58, g.pApex.y - ry * cfg.rTip * 0.58,
      g.pApex.x, g.pApex.y
    );
    ctx.bezierCurveTo(
      g.pApex.x + rx * cfg.rTip * 0.58, g.pApex.y + ry * cfg.rTip * 0.58,
      g.pBot.x + ux * cfg.rTip * 0.65, g.pBot.y + uy * cfg.rTip * 0.65,
      g.pBot.x, g.pBot.y
    );
    ctx.quadraticCurveTo((g.pBot.x + g.kBot.x) * 0.5 + rx * 1.5, (g.pBot.y + g.kBot.y) * 0.5 + ry * 1.5, g.kBot.x, g.kBot.y);

    // Arco externo traseiro da articulação dobrada (forma a borda direita da mão, terminando suavemente!)
    if (!isBottommost) {
      ctx.bezierCurveTo(
        g.kBot.x - ux * cfg.rK * 0.70, g.kBot.y - uy * cfg.rK * 0.70,
        g.kBack.x + rx * cfg.rK * 0.45, g.kBack.y + ry * cfg.rK * 0.45,
        g.kBack.x, g.kBack.y
      );
    }
    ctx.stroke();

    // Linha curta de dobra interna da pele na base do dedo indicador (dobra da falange)
    if (isTopmost) {
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(g.kTop.x - ux * 16, g.kTop.y - uy * 16);
      ctx.quadraticCurveTo(g.kTop.x - ux * 4 + rx * 10, g.kTop.y - uy * 4 + ry * 10, g.kTop.x + ux * 10 + rx * 16, g.kTop.y + uy * 10 + ry * 16);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * VISÃO 3: MÃO FECHADA REALISTA (Fiel a female-hand...jpg + pose das 5 unhas de image.webp)
   * - Silhueta única contínua: pulso inclinado -> eminência tenar -> ponte côncava purlicue ->
   *   dorso do indicador -> arcos dos 4 dedos dobrados -> borda hipotenar -> pulso;
   * - ZERO domo/"bola" no canto superior-esquerdo e ZERO cápsulas flutuando.
   */
  function renderClosedHand(ctx, w, h, timeSec, hoveredFinger) {
    var skin = NG.State.getSkinTone();
    var unit = Math.min(w / 540, h / 560);
    var ox = w * 0.50;
    var oy = h * 0.54;

    var fingerDefs = [
      { idx: 1, knX: 64,  knY: -110, padX: -8,  padY: -58, rK: 27.5, rTip: 22.0, ang: -126 }, // Indicador
      { idx: 2, knX: 94,  knY: -66,  padX: 12,  padY: -14, rK: 29.0, rTip: 23.2, ang: -124 }, // Médio
      { idx: 3, knX: 112, knY: -18,  padX: 32,  padY: 26,  rK: 27.0, rTip: 21.8, ang: -121 }, // Anelar
      { idx: 4, knX: 118, knY: 26,   padX: 48,  padY: 62,  rK: 23.5, rTip: 18.8, ang: -117 }  // Mindinho
    ];
    var geoms = fingerDefs.map(getCurledFingerGeom);
    var g1 = geoms[0], g2 = geoms[1], g3 = geoms[2], g4 = geoms[3];

    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(unit, unit);

    // 1. Silhueta única unificada da mão fechada (sem bola vazia atrás dos dedos!)
    function traceUnifiedHandSilhouette() {
      ctx.beginPath();
      // Punho: entra na palma com uma transição gradual, sem formar um bloco retangular.
      ctx.moveTo(-96, 276);
      ctx.bezierCurveTo(-91, 238, -87, 204, -94, 176);
      // Monte tenar: curva larga e contínua que dá volume à base do polegar.
      ctx.bezierCurveTo(-119, 157, -143, 130, -157, 98);
      ctx.bezierCurveTo(-171, 66, -170, 34, -154, 8);
      // Encaixe entre o polegar e a palma, com uma concavidade mais rasa e natural.
      ctx.bezierCurveTo(-140, -12, -116, -25, -91, -39);
      // Dorso da mão: uma rampa suave até a base do indicador.
      ctx.bezierCurveTo(-68, -55, -47, -76, -23, -94);
      ctx.bezierCurveTo(5, -113, 31, -126, 53, -130);
      ctx.quadraticCurveTo(69, -135, g1.kBack.x, g1.kBack.y);
      // A borda superior acompanha os quatro nós sem alterar a geometria dos dedos.
      ctx.bezierCurveTo(g1.kBack.x + 24, g1.kBack.y + 8, g2.kBack.x + 12, g2.kBack.y - 16, g2.kBack.x, g2.kBack.y);
      ctx.bezierCurveTo(g2.kBack.x + 22, g2.kBack.y + 10, g3.kBack.x + 12, g3.kBack.y - 16, g3.kBack.x, g3.kBack.y);
      ctx.bezierCurveTo(g3.kBack.x + 20, g3.kBack.y + 12, g4.kBack.x + 10, g4.kBack.y - 14, g4.kBack.x, g4.kBack.y);
      // Lado do mindinho e descida gradual até o punho.
      ctx.bezierCurveTo(g4.kBack.x + 19, g4.kBack.y + 25, 143, 78, 126, 116);
      ctx.bezierCurveTo(111, 148, 87, 171, 68, 193);
      ctx.bezierCurveTo(50, 214, 37, 240, 25, 276);
      ctx.closePath();
    }

    // Sombra suave projetada da mão sobre o cenário
    ctx.save();
    ctx.translate(6, 10);
    traceUnifiedHandSilhouette();
    ctx.fillStyle = 'rgba(84, 34, 62, 0.14)';
    ctx.fill();
    ctx.restore();

    // Preenchimento base da mão unificada
    traceUnifiedHandSilhouette();
    var handGrad = ctx.createLinearGradient(-150, -112, 126, 252);
    handGrad.addColorStop(0, skin.highlight);
    handGrad.addColorStop(0.42, skin.base);
    handGrad.addColorStop(0.82, skin.base);
    handGrad.addColorStop(1, skin.shadow);
    ctx.fillStyle = handGrad;
    ctx.fill();

    // Volume da palma: luz ampla e sombras leves, sem a cavidade escura que pesava
    // visualmente sobre o centro da mão.
    ctx.save();
    traceUnifiedHandSilhouette();
    ctx.clip();

    // Sombra muito suave sob os dedos dobrados: ajuda a separar os planos da mão.
    ctx.fillStyle = skin.deepShadow;
    ctx.globalAlpha = 0.13;
    ctx.beginPath();
    ctx.ellipse(5, 2, 105, 47, -0.12, 0, Math.PI * 2);
    ctx.fill();

    // Sombra lateral na borda do mindinho, mantendo o volume sem criar uma faixa dura.
    ctx.fillStyle = skin.shadow;
    ctx.globalAlpha = 0.16;
    ctx.beginPath();
    ctx.ellipse(99, 115, 27, 86, 0.38, 0, Math.PI * 2);
    ctx.fill();

    // Luz macia no centro da palma.
    ctx.fillStyle = skin.highlight;
    ctx.globalAlpha = 0.30;
    ctx.beginPath();
    ctx.ellipse(-35, 69, 66, 92, -0.18, 0, Math.PI * 2);
    ctx.fill();

    // Volume acolchoado da eminência tenar (base do polegar).
    ctx.fillStyle = skin.highlight;
    ctx.globalAlpha = 0.24;
    ctx.beginPath();
    ctx.ellipse(-112, 83, 31, 58, -0.28, 0, Math.PI * 2);
    ctx.fill();

    // Transição sutil junto ao punho.
    var wristShade = ctx.createLinearGradient(0, 178, 0, 276);
    wristShade.addColorStop(0, 'rgba(0,0,0,0)');
    wristShade.addColorStop(1, skin.shadow);
    ctx.fillStyle = wristShade;
    ctx.globalAlpha = 0.12;
    ctx.fillRect(-108, 172, 150, 112);
    ctx.restore();

    // Pregas palmares delicadas: poucas linhas, finas e discretas.
    ctx.save();
    ctx.strokeStyle = skin.line;
    ctx.globalAlpha = 0.25;
    ctx.lineWidth = 1.55;
    ctx.lineCap = 'round';

    // Linha tenar acompanha a curva natural da base do polegar.
    ctx.beginPath();
    ctx.moveTo(-105, 14);
    ctx.bezierCurveTo(-80, 39, -70, 77, -75, 118);
    ctx.stroke();

    // Prega transversal curta, abaixo dos dedos dobrados.
    ctx.beginPath();
    ctx.moveTo(-48, 112);
    ctx.bezierCurveTo(-16, 99, 26, 99, 58, 115);
    ctx.stroke();

    // Duas dobras discretas no início do punho.
    ctx.globalAlpha = 0.18;
    ctx.beginPath();
    ctx.moveTo(-77, 201);
    ctx.quadraticCurveTo(-28, 214, 18, 199);
    ctx.moveTo(-73, 211);
    ctx.quadraticCurveTo(-27, 222, 14, 210);
    ctx.stroke();
    ctx.restore();

    // Contorno externo limpo e uniforme da mão.
    traceUnifiedHandSilhouette();
    ctx.strokeStyle = skin.line;
    ctx.lineWidth = 3.0;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // 2. Os 4 dedos dobrados de baixo para cima (Mindinho -> Anelar -> Médio -> Indicador)
    // integrados sem vãos e sem cortes retos!
    for (var di = geoms.length - 1; di >= 0; di--) {
      drawIntegratedCurledFinger(ctx, geoms[di], skin, di === 0, di === geoms.length - 1);
    }

    // 3. Dedão (Polegar=0) nascendo organicamente da eminência tenar esquerda e apontando para a direita
    var thumbCfg = { idx: 0, padX: -108, padY: 20, rTip: 24.8, ang: 94 };
    var tRad = (thumbCfg.ang * Math.PI) / 180;
    var tUx = Math.sin(tRad), tUy = -Math.cos(tRad);
    var tRx = Math.cos(tRad), tRy = Math.sin(tRad);
    var tPTop = { x: thumbCfg.padX - tRx * thumbCfg.rTip, y: thumbCfg.padY - tRy * thumbCfg.rTip };
    var tPBot = { x: thumbCfg.padX + tRx * thumbCfg.rTip, y: thumbCfg.padY + tRy * thumbCfg.rTip };
    var tPApex = { x: thumbCfg.padX + tUx * thumbCfg.rTip, y: thumbCfg.padY + tUy * thumbCfg.rTip };

    function traceAttachedThumbFill() {
      ctx.beginPath();
      ctx.moveTo(-174, -2);
      ctx.bezierCurveTo(-152, -14, -128, -8, tPTop.x, tPTop.y);
      ctx.bezierCurveTo(
        tPTop.x + tUx * thumbCfg.rTip * 0.65, tPTop.y + tUy * thumbCfg.rTip * 0.65,
        tPApex.x - tRx * thumbCfg.rTip * 0.58, tPApex.y - tRy * thumbCfg.rTip * 0.58,
        tPApex.x, tPApex.y
      );
      ctx.bezierCurveTo(
        tPApex.x + tRx * thumbCfg.rTip * 0.58, tPApex.y + tRy * thumbCfg.rTip * 0.58,
        tPBot.x + tUx * thumbCfg.rTip * 0.65, tPBot.y + tUy * thumbCfg.rTip * 0.65,
        tPBot.x, tPBot.y
      );
      ctx.bezierCurveTo(-128, 52, -152, 54, -168, 46);
      ctx.bezierCurveTo(-180, 32, -182, 12, -174, -2);
      ctx.closePath();
    }

    // Sombra projetada do dedão sobre a cova da palma
    ctx.save();
    ctx.translate(3, 10);
    traceAttachedThumbFill();
    ctx.fillStyle = skin.deepShadow;
    ctx.globalAlpha = 0.17;
    ctx.fill();
    ctx.restore();

    traceAttachedThumbFill();
    var thGrad = ctx.createLinearGradient(-172, -10, -90, 52);
    thGrad.addColorStop(0, skin.highlight);
    thGrad.addColorStop(0.55, skin.base);
    thGrad.addColorStop(1, skin.shadow);
    ctx.fillStyle = thGrad;
    ctx.fill();

    ctx.save();
    traceAttachedThumbFill();
    ctx.clip();
    ctx.fillStyle = skin.shadow;
    ctx.globalAlpha = 0.32;
    ctx.beginPath();
    ctx.ellipse(-134, 50, 43, 12, 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = skin.blush;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.arc(thumbCfg.padX, thumbCfg.padY, thumbCfg.rTip * 1.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    drawDoubleFold(ctx, -146, 20, tRad, 11, skin, 0.48);

    // Contorno superior -> ponta -> inferior do polegar (base esquerda fundida ao monte tenar!)
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-174, -2);
    ctx.bezierCurveTo(-152, -14, -128, -8, tPTop.x, tPTop.y);
    ctx.bezierCurveTo(
      tPTop.x + tUx * thumbCfg.rTip * 0.65, tPTop.y + tUy * thumbCfg.rTip * 0.65,
      tPApex.x - tRx * thumbCfg.rTip * 0.58, tPApex.y - tRy * thumbCfg.rTip * 0.58,
      tPApex.x, tPApex.y
    );
    ctx.bezierCurveTo(
      tPApex.x + tRx * thumbCfg.rTip * 0.58, tPApex.y + tRy * thumbCfg.rTip * 0.58,
      tPBot.x + tUx * thumbCfg.rTip * 0.65, tPBot.y + tUy * thumbCfg.rTip * 0.65,
      tPBot.x, tPBot.y
    );
    ctx.bezierCurveTo(-128, 52, -148, 54, -160, 46);
    ctx.strokeStyle = skin.line;
    ctx.lineWidth = 3.1;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    ctx.restore(); // Fim do transform da mão fechada

    // 4. Todas as 5 unhas decoradas
    var allClosed = [thumbCfg].concat(fingerDefs);
    allClosed.forEach(function (f) {
      placeFingerNail(
        ctx,
        f.idx,
        ox + f.padX * unit,
        oy + f.padY * unit,
        f.rTip * unit,
        f.ang,
        timeSec,
        false,
        hoveredFinger,
        skin
      );
    });
  }

  /**
   * Conversão de ponto de tela (sx, sy) -> espaço local da unha (0..400, 0..640)
   */
  function screenToNail(sx, sy, tr) {
    if (!tr) return null;
    var dx = sx - tr.cx;
    var dy = sy - tr.cy;
    var cos = Math.cos(-tr.angleRad);
    var sin = Math.sin(-tr.angleRad);
    var rx = dx * cos - dy * sin;
    var ry = dx * sin + dy * cos;
    return {
      x: rx / tr.scaleX + NAIL_CX,
      y: ry / tr.scaleY + NAIL_BASE_Y
    };
  }

  function nailToScreen(nx, ny, tr) {
    var lx = (nx - NAIL_CX) * tr.scaleX;
    var ly = (ny - NAIL_BASE_Y) * tr.scaleY;
    var cos = Math.cos(tr.angleRad);
    var sin = Math.sin(tr.angleRad);
    return {
      x: tr.cx + lx * cos - ly * sin,
      y: tr.cy + lx * sin + ly * cos
    };
  }

  var hitCtx = document.createElement('canvas').getContext('2d');

  function hitTestNail(sx, sy) {
    for (var i = 0; i < 5; i++) {
      var tr = lastTransforms[i];
      if (!tr) continue;
      var local = screenToNail(sx, sy, tr);
      var nail = NG.State.data.nails[i];
      NG.Shapes.traceNailPath(hitCtx, nail.shape, nail.length, -8);
      if (hitCtx.isPointInPath(local.x, local.y)) {
        return { fingerIdx: i, local: local, transform: tr };
      }
    }
    return null;
  }

  function hitTestMiniHand(sx, sy) {
    for (var i = 0; i < miniFingerHits.length; i++) {
      var h = miniFingerHits[i];
      if (Math.hypot(sx - h.x, sy - h.y) <= h.r) {
        return h.idx;
      }
    }
    return -1;
  }

  function renderFrame(ctx, w, h, timeSec, hoveredFinger) {
    drawBackdrop(ctx, w, h, timeSec);
    var mode = NG.State.data.viewMode;
    if (mode === 'zoom') {
      renderZoomFinger(ctx, w, h, timeSec);
    } else if (mode === 'closed') {
      renderClosedHand(ctx, w, h, timeSec, hoveredFinger);
    } else {
      renderOpenHand(ctx, w, h, timeSec, hoveredFinger);
    }
  }

  NG.HandRenderer = {
    renderFrame: renderFrame,
    hitTestNail: hitTestNail,
    hitTestMiniHand: hitTestMiniHand,
    screenToNail: screenToNail,
    nailToScreen: nailToScreen,
    getTransform: function (idx) { return lastTransforms[idx]; }
  };
})(window.NailGame = window.NailGame || {});
