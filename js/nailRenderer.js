(function (NG) {
  'use strict';

  var NAIL_W = NG.Shapes.NAIL_CANVAS.w;
  var NAIL_H = NG.Shapes.NAIL_CANVAS.h;

  var nailCaches = [[], []];
  var strokeLayers = [[], []];
  var patternImgCache = {};
  var sparkleSpots = [[], []];

  for (var handIdx = 0; handIdx < 2; handIdx++) {
    for (var i = 0; i < 5; i++) {
      var c = document.createElement('canvas');
      c.width = NAIL_W;
      c.height = NAIL_H;
      nailCaches[handIdx].push(c);

      var s = document.createElement('canvas');
      s.width = NAIL_W;
      s.height = NAIL_H;
      strokeLayers[handIdx].push(s);
      sparkleSpots[handIdx].push([]);
    }
  }

  function getPatternImage(patternObj, onReady) {
    if (!patternObj) return null;
    var cached = patternImgCache[patternObj.id];
    if (cached && cached.src === patternObj.dataUrl) {
      return cached.loaded ? cached.img : null;
    }
    var img = new Image();
    var entry = { img: img, src: patternObj.dataUrl, loaded: false };
    patternImgCache[patternObj.id] = entry;
    img.onload = function () {
      entry.loaded = true;
      NG.State.markAllDirty();
      if (onReady) onReady(img);
    };
    img.src = patternObj.dataUrl;
    if (img.complete && img.naturalWidth > 0) {
      entry.loaded = true;
      return img;
    }
    return null;
  }

  // Pré-aquece todas as estampas atuais na memória
  function preloadAllPatterns() {
    NG.State.getAllPatterns().forEach(function (p) {
      getPatternImage(p);
    });
  }

  function hashRand(seed) {
    var x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  function applyGradientFill(ctx, grad, m) {
    var sourceStops = grad && Array.isArray(grad.stops) ? grad.stops : [];
    var stops = sourceStops.filter(function (stop) {
      return stop && typeof stop.color === 'string' && Number.isFinite(Number(stop.pos));
    }).map(function (stop, index) {
      return {
        color: stop.color,
        pos: Math.max(0, Math.min(1, Number(stop.pos))),
        order: index
      };
    }).sort(function (a, b) {
      return a.pos - b.pos || a.order - b.order;
    });

    if (stops.length < 2) {
      stops = [
        { color: '#ff85c0', pos: 0 },
        { color: '#93c5fd', pos: 1 }
      ];
    } else {
      // Mantém todas as cores, mas evita offsets duplicados no CanvasGradient.
      var gap = Math.min(0.001, 0.9 / (stops.length - 1));
      for (var i = 1; i < stops.length; i++) {
        stops[i].pos = Math.max(stops[i].pos, stops[i - 1].pos + gap);
      }
      if (stops[stops.length - 1].pos > 1) {
        stops[stops.length - 1].pos = 1;
        for (var j = stops.length - 2; j >= 0; j--) {
          stops[j].pos = Math.min(stops[j].pos, stops[j + 1].pos - gap);
        }
      }
    }

    var g;
    var type = grad && grad.type;
    if (type === 'linear-h') {
      g = ctx.createLinearGradient(m.cx - m.hw, m.baseY, m.cx + m.hw, m.baseY);
    } else if (type === 'diagonal') {
      g = ctx.createLinearGradient(m.cx - m.hw, m.topY, m.cx + m.hw, m.baseY);
    } else if (type === 'radial') {
      var cy = (m.topY + m.baseY) * 0.52;
      g = ctx.createRadialGradient(m.cx, cy, 8, m.cx, cy, Math.max(m.hw, m.bodyH * 0.65));
    } else {
      g = ctx.createLinearGradient(m.cx, m.topY, m.cx, m.baseY);
    }

    stops.forEach(function (stop) {
      g.addColorStop(stop.pos, stop.color);
    });
    ctx.fillStyle = g;
  }

  function drawPatternLayer(ctx, patObj, scale, rotationDeg, opacity, bounds) {
    // O estúdio pode fornecer um canvas de prévia já rasterizado no mesmo tamanho
    // do arquivo salvo; a unha usa essa mesma função para evitar diferenças visuais.
    var img = patObj && patObj.image ? patObj.image : getPatternImage(patObj);
    if (!img) return;
    var pat = ctx.createPattern(img, 'repeat');
    if (!pat) return;

    ctx.save();
    ctx.globalAlpha = opacity != null ? opacity : 1;
    var rad = ((rotationDeg || 0) * Math.PI) / 180;
    var sc = (scale || 1) * 0.72;

    if (typeof DOMMatrix !== 'undefined' && pat.setTransform) {
      var mat = new DOMMatrix();
      mat = mat.translate(bounds.cx, bounds.cy).rotate(rotationDeg || 0).scale(sc);
      pat.setTransform(mat);
      ctx.fillStyle = pat;
      ctx.fillRect(bounds.x, bounds.y, bounds.w, bounds.h);
    } else {
      ctx.translate(bounds.cx, bounds.cy);
      ctx.rotate(rad);
      ctx.scale(sc, sc);
      ctx.fillStyle = pat;
      ctx.fillRect(-bounds.w, -bounds.h, bounds.w * 2, bounds.h * 2);
    }
    ctx.restore();
  }

  function drawGlitterField(ctx, x, y, w, h, baseColor, density, chunky, spotsOut) {
    var colors = [baseColor || '#ffd700', '#ffffff', '#fde68a', '#f9a8d4', '#93c5fd'];
    var count = Math.floor((w * h) / (chunky ? 190 : 95) * (density || 0.8));
    for (var i = 0; i < count; i++) {
      var rx = x + hashRand(i * 3.1 + 1) * w;
      var ry = y + hashRand(i * 7.7 + 2) * h;
      var r = chunky ? (2.2 + hashRand(i * 5.3) * 5.0) : (1.0 + hashRand(i * 5.3) * 2.3);
      var col = colors[Math.floor(hashRand(i * 11.1) * colors.length)];
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(hashRand(i * 9.2) * Math.PI);
      ctx.globalAlpha = 0.55 + hashRand(i * 4.7) * 0.45;
      ctx.fillStyle = col;
      if (chunky && i % 3 === 0) {
        NG.Shapes.traceStickerShape(ctx, 'hexagono', r);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (spotsOut && i % 14 === 0) {
        spotsOut.push({ x: rx, y: ry, phase: hashRand(i * 19.4) * Math.PI * 2, color: '#ffffff' });
      }
    }
  }

  /**
   * Renderiza um único traço (stroke) em um contexto offscreen
   */
  function drawStrokeOnCtx(ctx, st, spotsOut) {
    if (!st || !st.points || st.points.length === 0) return;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (st.type === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
      ctx.fillStyle = 'rgba(0,0,0,1)';
      ctx.lineWidth = st.size * 1.3;
      if (st.points.length === 1) {
        ctx.beginPath();
        ctx.arc(st.points[0].x, st.points[0].y, st.size * 0.65, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(st.points[0].x, st.points[0].y);
        for (var e = 1; e < st.points.length; e++) {
          ctx.lineTo(st.points[e].x, st.points[e].y);
        }
        ctx.stroke();
      }
      ctx.restore();
      return;
    }

    if (st.type === 'smooth' || st.type === 'neon') {
      ctx.strokeStyle = st.color;
      ctx.fillStyle = st.color;
      ctx.lineWidth = st.size;
      if (st.type === 'neon') {
        ctx.shadowColor = st.color;
        ctx.shadowBlur = st.size * 1.1;
      }
      if (st.points.length === 1) {
        ctx.beginPath();
        ctx.arc(st.points[0].x, st.points[0].y, st.size * 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(st.points[0].x, st.points[0].y);
        for (var i = 1; i < st.points.length - 1; i++) {
          var mx = (st.points[i].x + st.points[i + 1].x) * 0.5;
          var my = (st.points[i].y + st.points[i + 1].y) * 0.5;
          ctx.quadraticCurveTo(st.points[i].x, st.points[i].y, mx, my);
        }
        var last = st.points[st.points.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();

        if (st.type === 'neon') {
          ctx.shadowBlur = 0;
          ctx.strokeStyle = 'rgba(255,255,255,0.75)';
          ctx.lineWidth = Math.max(1.5, st.size * 0.35);
          ctx.stroke();
        }
      }
      ctx.restore();
      return;
    }

    if (st.type === 'dotting') {
      ctx.fillStyle = st.color;
      var lastDot = null;
      var minSpacing = Math.max(8, st.size * 1.45);
      for (var d = 0; d < st.points.length; d++) {
        var pt = st.points[d];
        if (!lastDot || Math.hypot(pt.x - lastDot.x, pt.y - lastDot.y) >= minSpacing) {
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, st.size * 0.52, 0, Math.PI * 2);
          ctx.fill();
          lastDot = pt;
        }
      }
      ctx.restore();
      return;
    }

    // Pincéis de glitter (fine, chunky, stars)
    var seedBase = st.seed || 1;
    var palette = [st.color, '#ffffff', '#fef08a', '#f9a8d4', '#bae6fd'];
    var perPoint = st.type === 'glitter_fine'
      ? Math.max(3, Math.round(7 * (st.density || 0.7)))
      : Math.max(2, Math.round(4 * (st.density || 0.7)));

    for (var p = 0; p < st.points.length; p++) {
      var cpt = st.points[p];
      for (var k = 0; k < perPoint; k++) {
        var s1 = seedBase + p * 31 + k * 17;
        var ang = hashRand(s1) * Math.PI * 2;
        var dist = Math.sqrt(hashRand(s1 + 3)) * (st.size * 1.15);
        var gx = cpt.x + Math.cos(ang) * dist;
        var gy = cpt.y + Math.sin(ang) * dist;
        var col = (hashRand(s1 + 7) < 0.58) ? st.color : palette[Math.floor(hashRand(s1 + 9) * palette.length)];

        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(hashRand(s1 + 11) * Math.PI);
        ctx.globalAlpha = 0.55 + hashRand(s1 + 13) * 0.45;
        ctx.fillStyle = col;

        if (st.type === 'glitter_fine') {
          var rf = 1.1 + hashRand(s1 + 15) * 2.3;
          ctx.beginPath();
          ctx.arc(0, 0, rf, 0, Math.PI * 2);
          ctx.fill();
        } else if (st.type === 'glitter_chunky') {
          var rc = 2.4 + hashRand(s1 + 15) * 4.5;
          NG.Shapes.traceStickerShape(ctx, (k % 2 === 0 ? 'hexagono' : 'losango'), rc);
          ctx.fill();
        } else if (st.type === 'glitter_stars') {
          var rs = 3.2 + hashRand(s1 + 15) * 5.2;
          var shapePick = (k % 3 === 0) ? 'estrela4' : (k % 3 === 1 ? 'estrela5' : 'coracao');
          NG.Shapes.traceStickerShape(ctx, shapePick, rs);
          ctx.fill();
        }
        ctx.restore();

        if (spotsOut && k === 0 && p % 5 === 0) {
          spotsOut.push({ x: gx, y: gy, phase: hashRand(s1 + 21) * Math.PI * 2, color: '#ffffff' });
        }
      }
    }
    ctx.restore();
  }

  /**
   * Renderiza qualquer definição de adesivo em (0, 0) com raio base R
   */
  function renderStickerGraphic(ctx, def, R, timeSec, spotsOut, originX, originY) {
    if (!def) return;
    ctx.save();
    NG.Shapes.traceStickerShape(ctx, def.shape, R, def.customPoints);

    // Preenchimento do adesivo
    if (def.fillType === 'gradient') {
      var g = ctx.createLinearGradient(-R, -R, R, R);
      g.addColorStop(0, def.color1 || '#ff4fa3');
      g.addColorStop(1, def.color2 || '#fde047');
      ctx.fillStyle = g;
      ctx.fill();
    } else if (def.fillType === 'holo') {
      var hg = ctx.createLinearGradient(-R, -R, R, R);
      hg.addColorStop(0, '#ff85c0');
      hg.addColorStop(0.28, '#fde047');
      hg.addColorStop(0.55, '#5eead4');
      hg.addColorStop(0.8, '#60a5fa');
      hg.addColorStop(1, '#c084fc');
      ctx.fillStyle = hg;
      ctx.fill();
    } else if (def.fillType === 'stripes') {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = def.color1 || '#ff4fa3';
      ctx.fillRect(-R * 1.4, -R * 1.4, R * 2.8, R * 2.8);
      ctx.fillStyle = def.color2 || '#ffffff';
      var step = Math.max(6, R * 0.28);
      for (var y = -R * 1.4; y < R * 1.4; y += step * 2) {
        ctx.fillRect(-R * 1.4, y, R * 2.8, step);
      }
      ctx.restore();
      NG.Shapes.traceStickerShape(ctx, def.shape, R, def.customPoints);
    } else if (def.fillType === 'dots') {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = def.color1 || '#ff4fa3';
      ctx.fillRect(-R * 1.4, -R * 1.4, R * 2.8, R * 2.8);
      ctx.fillStyle = def.color2 || '#ffffff';
      var dStep = Math.max(9, R * 0.42);
      for (var dy = -R; dy <= R; dy += dStep) {
        for (var dx = -R; dx <= R; dx += dStep) {
          ctx.beginPath();
          ctx.arc(dx + ((Math.round(dy / dStep) % 2) * dStep * 0.5), dy, R * 0.11, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
      NG.Shapes.traceStickerShape(ctx, def.shape, R, def.customPoints);
    } else if (def.fillType === 'pattern') {
      var patObj = NG.State.getPatternById(def.patternId);
      ctx.save();
      ctx.clip();
      ctx.fillStyle = def.color1 || '#ffffff';
      ctx.fillRect(-R * 1.4, -R * 1.4, R * 2.8, R * 2.8);
      if (patObj) {
        drawPatternLayer(ctx, patObj, 0.55, 0, 1, { cx: 0, cy: 0, x: -R * 1.4, y: -R * 1.4, w: R * 2.8, h: R * 2.8 });
      }
      ctx.restore();
      NG.Shapes.traceStickerShape(ctx, def.shape, R, def.customPoints);
    } else {
      ctx.fillStyle = def.color1 || '#ff4fa3';
      ctx.fill();
    }

    // Efeitos de superfície (Glitter ou Strass 3D)
    if (def.glitter === 'fine' || def.glitter === 'chunky') {
      ctx.save();
      ctx.clip();
      drawGlitterField(ctx, -R, -R, R * 2, R * 2, '#ffffff', 0.9, def.glitter === 'chunky', null);
      ctx.restore();
      if (spotsOut && originX != null) {
        spotsOut.push({ x: originX, y: originY, phase: (originX + originY) * 0.03, color: '#ffffff' });
      }
    } else if (def.glitter === 'gem') {
      ctx.save();
      ctx.clip();
      // Facetas 3D de pedraria/strass
      var facets = 6;
      for (var f = 0; f < facets; f++) {
        var fa1 = (f / facets) * Math.PI * 2;
        var fa2 = ((f + 1) / facets) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(fa1) * R * 1.3, Math.sin(fa1) * R * 1.3);
        ctx.lineTo(Math.cos(fa2) * R * 1.3, Math.sin(fa2) * R * 1.3);
        ctx.closePath();
        ctx.fillStyle = (f % 2 === 0) ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.16)';
        ctx.fill();
      }
      // Mesa central brilhante da joia
      ctx.beginPath();
      ctx.arc(-R * 0.16, -R * 0.18, R * 0.36, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.52)';
      ctx.fill();
      ctx.restore();
      if (spotsOut && originX != null) {
        spotsOut.push({ x: originX - R * 0.2, y: originY - R * 0.2, phase: 0.7, color: '#ffffff' });
      }
    }

    // Contorno / Borda do adesivo
    NG.Shapes.traceStickerShape(ctx, def.shape, R, def.customPoints);
    if (def.border === 'white') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2.2, R * 0.11);
      ctx.lineJoin = 'round';
      ctx.stroke();
    } else if (def.border === 'gold') {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = Math.max(2.2, R * 0.11);
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = Math.max(1, R * 0.04);
      ctx.stroke();
    } else if (def.border === 'dark') {
      ctx.strokeStyle = '#3b1c4a';
      ctx.lineWidth = Math.max(2, R * 0.09);
      ctx.lineJoin = 'round';
      ctx.stroke();
    }

    ctx.restore();
  }

  function rebuildNail(fingerIdx, handIdx) {
    handIdx = handIdx == null ? NG.State.data.activeHand : handIdx;
    var nail = NG.State.getNail(fingerIdx, handIdx);
    var canvas = nailCaches[handIdx][fingerIdx];
    var ctx = canvas.getContext('2d');
    var strokeCanvas = strokeLayers[handIdx][fingerIdx];
    var sCtx = strokeCanvas.getContext('2d');
    var spots = [];

    ctx.clearRect(0, 0, NAIL_W, NAIL_H);
    sCtx.clearRect(0, 0, NAIL_W, NAIL_H);

    // 1. Reconstrói camada dedicada de pincéis (permite borracha sem apagar o esmalte base!)
    for (var i = 0; i < nail.strokes.length; i++) {
      drawStrokeOnCtx(sCtx, nail.strokes[i], spots);
    }

    var m = NG.Shapes.getNailMetrics(nail.shape, nail.length);

    // 2. Sombra externa sutil de elevação da unha
    ctx.save();
    ctx.shadowColor = 'rgba(42, 16, 26, 0.24)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    NG.Shapes.traceNailPath(ctx, nail.shape, nail.length, 0);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();

    // 3. Recorte exato dentro do formato da unha
    ctx.save();
    NG.Shapes.traceNailPath(ctx, nail.shape, nail.length, 0);
    ctx.clip();

    // 3A. Cor base sólida ou Degradê
    if (nail.baseType === 'gradient') {
      applyGradientFill(ctx, nail.gradient, m);
    } else {
      ctx.fillStyle = nail.solidColor || '#f7c5cc';
    }
    ctx.fillRect(0, 0, NAIL_W, NAIL_H);

    // 3B. Camada de Estampa (Pattern)
    if (nail.patternLayer && nail.patternLayer.enabled) {
      var patObj = NG.State.getPatternById(nail.patternLayer.patternId);
      if (patObj) {
        drawPatternLayer(
          ctx,
          patObj,
          nail.patternLayer.scale,
          nail.patternLayer.rotation,
          nail.patternLayer.opacity,
          { cx: m.cx, cy: (m.topY + m.baseY) * 0.5, x: 0, y: 0, w: NAIL_W, h: NAIL_H }
        );
      }
    }

    // 3C. Camada de Francesinha / Meia-Lua / Coração na Ponta
    if (nail.french && nail.french.style && nail.french.style !== 'nenhuma') {
      var fg = NG.Shapes.getFrenchGeometry(nail.shape, nail.length, nail.french.style);
      ctx.save();
      fg.drawMask(ctx);
      ctx.clip();
      if (nail.french.fillType === 'pattern') {
        var fPat = NG.State.getPatternById(nail.french.patternId);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, NAIL_W, NAIL_H);
        if (fPat) {
          drawPatternLayer(ctx, fPat, 0.85, 0, 1, { cx: m.cx, cy: m.topY + 40, x: 0, y: 0, w: NAIL_W, h: NAIL_H });
        }
      } else if (nail.french.fillType === 'glitter') {
        ctx.fillStyle = nail.french.color || '#f4c430';
        ctx.fillRect(0, 0, NAIL_W, NAIL_H);
        drawGlitterField(ctx, m.cx - m.hw - 20, m.topY - 30, (m.hw + 20) * 2, m.bodyH + 60, nail.french.color, 1.0, true, spots);
      } else {
        ctx.fillStyle = nail.french.color || '#ffffff';
        ctx.fillRect(0, 0, NAIL_W, NAIL_H);
      }
      ctx.restore();

      if (nail.french.glitterBorder) {
        ctx.save();
        fg.drawDividerLine(ctx);
        ctx.lineCap = 'round';
        ctx.strokeStyle = nail.french.borderColor || '#f4c430';
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.setLineDash([2, 6]);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.restore();
        spots.push({ x: m.cx - 26, y: m.topY + 54, phase: 1.1, color: '#ffffff' });
        spots.push({ x: m.cx + 22, y: m.topY + 54, phase: 3.4, color: '#fde68a' });
      }
    }

    // 3D. Camada de Pincéis & Glitter livre
    ctx.drawImage(strokeCanvas, 0, 0);

    // 3E. Camada de Adesivos aplicados
    for (var s = 0; s < nail.stickers.length; s++) {
      var placed = nail.stickers[s];
      var def = NG.State.getStickerById(placed.stickerDefId);
      if (!def) continue;
      ctx.save();
      ctx.translate(placed.x, placed.y);
      ctx.rotate(((placed.rotation || 0) * Math.PI) / 180);
      ctx.scale(placed.flipX ? -1 : 1, 1);
      renderStickerGraphic(ctx, def, 54 * (placed.scale || 0.55), 0, spots, placed.x, placed.y);
      ctx.restore();
    }

    // 3F. Sombreamento 3D de curvatura cilíndrica da unha
    var shadeGrad = ctx.createLinearGradient(m.cx - m.hw, 0, m.cx + m.hw, 0);
    shadeGrad.addColorStop(0, 'rgba(40, 10, 24, 0.22)');
    shadeGrad.addColorStop(0.18, 'rgba(40, 10, 24, 0.04)');
    shadeGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.06)');
    shadeGrad.addColorStop(0.84, 'rgba(40, 10, 24, 0.05)');
    shadeGrad.addColorStop(1, 'rgba(40, 10, 24, 0.24)');
    ctx.fillStyle = shadeGrad;
    ctx.fillRect(0, 0, NAIL_W, NAIL_H);

    // Sombra suave da cutícula na base
    var cutGrad = ctx.createLinearGradient(0, m.baseY + 28, 0, m.baseY - 26);
    cutGrad.addColorStop(0, 'rgba(55, 18, 30, 0.24)');
    cutGrad.addColorStop(1, 'rgba(55, 18, 30, 0)');
    ctx.fillStyle = cutGrad;
    ctx.fillRect(0, m.baseY - 30, NAIL_W, 70);

    // 3G. Acabamento (Brilhante, Perolado ou Fosco)
    if (nail.finish === 'perolado') {
      var pearl = ctx.createLinearGradient(m.cx - m.hw, m.topY, m.cx + m.hw, m.baseY);
      pearl.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
      pearl.addColorStop(0.45, 'rgba(240, 195, 255, 0.22)');
      pearl.addColorStop(0.75, 'rgba(180, 245, 255, 0.18)');
      pearl.addColorStop(1, 'rgba(255, 255, 255, 0.08)');
      ctx.fillStyle = pearl;
      ctx.fillRect(0, 0, NAIL_W, NAIL_H);
    }

    if (nail.finish === 'brilhante' || nail.finish === 'perolado') {
      // Reflexo vetorial clássico estilo ilustração (inspirado nas referências!)
      ctx.save();
      ctx.beginPath();
      var hx = m.cx - m.hw * 0.42;
      var hyTop = m.topY + Math.max(24, m.bodyH * 0.18);
      var hyBot = m.baseY - 26;
      ctx.moveTo(hx, hyBot);
      ctx.quadraticCurveTo(hx - 8, (hyTop + hyBot) * 0.5, hx + 4, hyTop);
      ctx.strokeStyle = nail.finish === 'brilhante' ? 'rgba(255, 255, 255, 0.65)' : 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(hx + 10, hyTop - 16, 4.8, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.68)';
      ctx.fill();
      ctx.restore();
    } else if (nail.finish === 'fosco') {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fillRect(0, 0, NAIL_W, NAIL_H);
    }

    ctx.restore(); // Fim do clip da unha

    // 4. Contorno vetorial limpo da unha
    ctx.save();
    NG.Shapes.traceNailPath(ctx, nail.shape, nail.length, 0);
    var skin = NG.State.getSkinTone();
    ctx.strokeStyle = skin.line;
    ctx.lineWidth = 3.2;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    sparkleSpots[handIdx][fingerIdx] = spots.slice(0, 20);
    NG.State.data.dirtyNails[handIdx][fingerIdx] = false;
  }

  function getNailCanvas(fingerIdx, handIdx) {
    handIdx = handIdx == null ? NG.State.data.activeHand : handIdx;
    if (NG.State.data.dirtyNails[handIdx][fingerIdx]) {
      rebuildNail(fingerIdx, handIdx);
    }
    return nailCaches[handIdx][fingerIdx];
  }

  function drawAnimatedTwinkles(ctx, fingerIdx, timeSec, handIdx) {
    handIdx = handIdx == null ? NG.State.data.activeHand : handIdx;
    var spots = sparkleSpots[handIdx][fingerIdx];
    if (!spots || !spots.length) return;
    for (var i = 0; i < spots.length; i++) {
      var sp = spots[i];
      var wave = Math.sin(timeSec * 4.2 + sp.phase);
      if (wave <= 0.25) continue;
      var alpha = (wave - 0.25) / 0.75;
      var rad = 4 + alpha * 6.5;
      ctx.save();
      ctx.translate(sp.x, sp.y);
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = sp.color;
      NG.Shapes.traceStickerShape(ctx, 'estrela4', rad);
      ctx.fill();
      ctx.restore();
    }
  }

  NG.NailRenderer = {
    preloadAllPatterns: preloadAllPatterns,
    getPatternImage: getPatternImage,
    applyGradientFill: applyGradientFill,
    drawPatternLayer: drawPatternLayer,
    renderStickerGraphic: renderStickerGraphic,
    getNailCanvas: getNailCanvas,
    drawAnimatedTwinkles: drawAnimatedTwinkles
  };
})(window.NailGame = window.NailGame || {});
