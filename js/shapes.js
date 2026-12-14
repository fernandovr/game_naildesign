(function (NG) {
  'use strict';

  /**
   * Convenção Canônica da Unha (espaço local 400 x 640):
   * - Centro da base/cutícula em (cx = 200, baseY = 430)
   * - Cutícula fica na parte inferior (+Y)
   * - Ponta livre cresce para cima (-Y)
   */
  var NAIL_CANVAS = {
    w: 400,
    h: 640,
    cx: 200,
    baseY: 430,
    halfW: 72
  };

  var LENGTH_CONFIG = {
    curta:       { label: 'Curta',       factor: 0.72, tipExtra: 0 },
    media:       { label: 'Média',       factor: 1.00, tipExtra: 0 },
    longa:       { label: 'Longa',       factor: 1.30, tipExtra: 10 },
    extra_longa: { label: 'Super Longa', factor: 1.60, tipExtra: 20 }
  };

  var NAIL_SHAPES = [
    { id: 'natural',       name: 'Natural',         desc: 'Suave e delicada' },
    { id: 'redonda',       name: 'Redonda',         desc: 'Curva clássica' },
    { id: 'quadrada',      name: 'Quadrada',        desc: 'Retinha nos cantos' },
    { id: 'squoval',       name: 'Squoval',         desc: 'Quadrada suave' },
    { id: 'oval',          name: 'Oval',            desc: 'Alonga os dedos' },
    { id: 'amendoada',     name: 'Amendoada',       desc: 'Formato de amêndoa' },
    { id: 'bailarina',     name: 'Bailarina',       desc: 'Afunilada e reta' },
    { id: 'stiletto',      name: 'Stiletto',        desc: 'Super pontiaguda' },
    { id: 'pico_montanha', name: 'Pico Montanha',   desc: 'Triangular moderna' },
    { id: 'batom',         name: 'Batom',           desc: 'Corte diagonal' },
    { id: 'flare',         name: 'Leque (Flare)',   desc: 'Aberta na ponta' }
  ];

  function getNailMetrics(shapeId, lengthId) {
    var len = LENGTH_CONFIG[lengthId] || LENGTH_CONFIG.media;
    var hw = NAIL_CANVAS.halfW;
    var cx = NAIL_CANVAS.cx;
    var baseY = NAIL_CANVAS.baseY;
    var baseBodyH = 170 * len.factor + len.tipExtra;
    // Garante que mesmo unhas curtas fiquem proporcionais ao leito ungueal
    if (lengthId === 'curta') baseBodyH = 132;
    var topY = baseY - baseBodyH;
    var cutDepth = 30;
    return {
      cx: cx,
      baseY: baseY,
      topY: topY,
      bodyH: baseBodyH,
      hw: hw,
      cutDepth: cutDepth,
      shape: shapeId || 'squoval',
      length: lengthId || 'media'
    };
  }

  function traceNailPath(ctx, shapeId, lengthId, inset) {
    var m = getNailMetrics(shapeId, lengthId);
    var pad = inset || 0;
    var cx = m.cx;
    var baseY = m.baseY - pad * 0.6;
    var topY = m.topY + pad;
    var hw = Math.max(18, m.hw - pad);
    var cut = Math.max(10, m.cutDepth - pad * 0.5);
    var h = baseY - topY;

    ctx.beginPath();
    // Ponto inicial: base lateral direita próximo à cutícula
    var sideStartY = baseY - cut * 0.55;
    ctx.moveTo(cx - hw, sideStartY);
    // Curva da cutícula na parte inferior (+Y)
    ctx.bezierCurveTo(
      cx - hw * 0.65, baseY + cut * 0.72,
      cx + hw * 0.65, baseY + cut * 0.72,
      cx + hw, sideStartY
    );

    switch (shapeId) {
      case 'quadrada': {
        var rTop = topY + 5;
        ctx.lineTo(cx + hw * 0.98, rTop + 6);
        ctx.quadraticCurveTo(cx + hw * 0.98, rTop, cx + hw * 0.90, rTop);
        ctx.lineTo(cx - hw * 0.90, rTop);
        ctx.quadraticCurveTo(cx - hw * 0.98, rTop, cx - hw * 0.98, rTop + 6);
        ctx.closePath();
        break;
      }
      case 'squoval': {
        var sy = topY + 4;
        ctx.bezierCurveTo(cx + hw * 1.01, baseY - h * 0.45, cx + hw * 0.98, sy + 24, cx + hw * 0.86, sy + 6);
        ctx.quadraticCurveTo(cx + hw * 0.74, sy - 4, cx + hw * 0.46, sy - 4);
        ctx.lineTo(cx - hw * 0.46, sy - 4);
        ctx.quadraticCurveTo(cx - hw * 0.74, sy - 4, cx - hw * 0.86, sy + 6);
        ctx.bezierCurveTo(cx - hw * 0.98, sy + 24, cx - hw * 1.01, baseY - h * 0.45, cx - hw, sideStartY);
        ctx.closePath();
        break;
      }
      case 'redonda': {
        var ry = topY + hw * 0.45;
        ctx.lineTo(cx + hw * 0.98, ry + 18);
        ctx.bezierCurveTo(cx + hw * 0.96, topY - 4, cx + hw * 0.45, topY - 6, cx, topY - 6);
        ctx.bezierCurveTo(cx - hw * 0.45, topY - 6, cx - hw * 0.96, topY - 4, cx - hw * 0.98, ry + 18);
        ctx.closePath();
        break;
      }
      case 'natural': {
        var ny = topY + hw * 0.35;
        ctx.bezierCurveTo(cx + hw * 1.02, baseY - h * 0.45, cx + hw * 0.96, ny + 14, cx + hw * 0.80, ny);
        ctx.bezierCurveTo(cx + hw * 0.50, topY - 4, cx - hw * 0.50, topY - 4, cx - hw * 0.80, ny);
        ctx.bezierCurveTo(cx - hw * 0.96, ny + 14, cx - hw * 1.02, baseY - h * 0.45, cx - hw, sideStartY);
        ctx.closePath();
        break;
      }
      case 'oval': {
        ctx.bezierCurveTo(cx + hw * 1.02, baseY - h * 0.42, cx + hw * 0.90, topY + h * 0.20, cx + hw * 0.56, topY + 14);
        ctx.bezierCurveTo(cx + hw * 0.34, topY - 8, cx - hw * 0.34, topY - 8, cx - hw * 0.56, topY + 14);
        ctx.bezierCurveTo(cx - hw * 0.90, topY + h * 0.20, cx - hw * 1.02, baseY - h * 0.42, cx - hw, sideStartY);
        ctx.closePath();
        break;
      }
      case 'amendoada': {
        var ay = topY - 10;
        ctx.bezierCurveTo(cx + hw * 1.0, baseY - h * 0.38, cx + hw * 0.78, ay + h * 0.34, cx + hw * 0.34, ay + 16);
        ctx.quadraticCurveTo(cx, ay - 6, cx - hw * 0.34, ay + 16);
        ctx.bezierCurveTo(cx - hw * 0.78, ay + h * 0.34, cx - hw * 1.0, baseY - h * 0.38, cx - hw, sideStartY);
        ctx.closePath();
        break;
      }
      case 'bailarina': {
        var by = topY - 4;
        var tipHalf = hw * 0.44;
        ctx.bezierCurveTo(cx + hw * 0.98, baseY - h * 0.35, cx + hw * 0.72, by + h * 0.35, cx + tipHalf, by + 5);
        ctx.quadraticCurveTo(cx + tipHalf - 2, by, cx + tipHalf - 10, by);
        ctx.lineTo(cx - tipHalf + 10, by);
        ctx.quadraticCurveTo(cx - tipHalf + 2, by, cx - tipHalf, by + 5);
        ctx.bezierCurveTo(cx - hw * 0.72, by + h * 0.35, cx - hw * 0.98, baseY - h * 0.35, cx - hw, sideStartY);
        ctx.closePath();
        break;
      }
      case 'stiletto': {
        var stY = topY - 22;
        ctx.bezierCurveTo(cx + hw * 0.95, baseY - h * 0.32, cx + hw * 0.52, stY + h * 0.38, cx + 6, stY + 8);
        ctx.quadraticCurveTo(cx, stY - 2, cx - 6, stY + 8);
        ctx.bezierCurveTo(cx - hw * 0.52, stY + h * 0.38, cx - hw * 0.95, baseY - h * 0.32, cx - hw, sideStartY);
        ctx.closePath();
        break;
      }
      case 'pico_montanha': {
        var pmY = topY - 8;
        ctx.lineTo(cx + hw * 0.94, baseY - h * 0.42);
        ctx.lineTo(cx + 8, pmY + 8);
        ctx.quadraticCurveTo(cx, pmY, cx - 8, pmY + 8);
        ctx.lineTo(cx - hw * 0.94, baseY - h * 0.42);
        ctx.closePath();
        break;
      }
      case 'batom': {
        var hiY = topY - 12;
        var loY = topY + 42;
        ctx.lineTo(cx + hw * 0.92, loY + 8);
        ctx.quadraticCurveTo(cx + hw * 0.90, loY, cx + hw * 0.76, loY - 4);
        ctx.lineTo(cx - hw * 0.74, hiY + 4);
        ctx.quadraticCurveTo(cx - hw * 0.90, hiY, cx - hw * 0.92, hiY + 12);
        ctx.closePath();
        break;
      }
      case 'flare': {
        var flY = topY;
        var wide = hw * 1.24;
        ctx.bezierCurveTo(cx + hw * 0.96, baseY - h * 0.45, cx + wide * 0.95, flY + h * 0.25, cx + wide, flY + 8);
        ctx.quadraticCurveTo(cx + wide, flY, cx + wide - 10, flY);
        ctx.lineTo(cx - wide + 10, flY);
        ctx.quadraticCurveTo(cx - wide, flY, cx - wide, flY + 8);
        ctx.bezierCurveTo(cx - wide * 0.95, flY + h * 0.25, cx - hw * 0.96, baseY - h * 0.45, cx - hw, sideStartY);
        ctx.closePath();
        break;
      }
      default: {
        ctx.lineTo(cx + hw, topY + 16);
        ctx.quadraticCurveTo(cx, topY - 10, cx - hw, topY + 16);
        ctx.closePath();
      }
    }
    return m;
  }

  /**
   * Traça o path da francesinha/detalhe dentro da área da unha.
   * Retorna também coordenadas da linha divisória para desenhar o filete de glitter.
   */
  function getFrenchGeometry(shapeId, lengthId, frenchStyle) {
    var m = getNailMetrics(shapeId, lengthId);
    var cx = m.cx;
    var topY = m.topY - 26;
    var baseY = m.baseY;
    var h = baseY - topY;
    var tipDepth = Math.max(46, Math.min(82, h * 0.31));
    var lineY = m.topY + tipDepth;

    return {
      m: m,
      drawMask: function (ctx) {
        ctx.beginPath();
        switch (frenchStyle) {
          case 'classica': {
            ctx.moveTo(cx - 120, topY);
            ctx.lineTo(cx + 120, topY);
            ctx.lineTo(cx + 120, lineY - 22);
            ctx.quadraticCurveTo(cx, lineY + 26, cx - 120, lineY - 22);
            ctx.closePath();
            break;
          }
          case 'reta': {
            ctx.rect(cx - 120, topY, 240, (lineY - topY));
            break;
          }
          case 'diagonal': {
            ctx.moveTo(cx - 120, topY);
            ctx.lineTo(cx + 120, topY);
            ctx.lineTo(cx + 120, lineY + 28);
            ctx.lineTo(cx - 120, lineY - 34);
            ctx.closePath();
            break;
          }
          case 'dupla': {
            ctx.rect(cx - 120, topY, 240, (lineY - topY) * 0.55);
            ctx.rect(cx - 120, lineY - 12, 240, 18);
            break;
          }
          case 'meia_lua': {
            var moonY = baseY + 18;
            ctx.arc(cx, moonY, 64, Math.PI, 0, false);
            ctx.closePath();
            break;
          }
          case 'coracao_ponta': {
            var cy = lineY - 4;
            ctx.moveTo(cx - 120, topY);
            ctx.lineTo(cx + 120, topY);
            ctx.lineTo(cx + 120, cy - 18);
            ctx.quadraticCurveTo(cx + 42, cy - 32, cx, cy + 16);
            ctx.quadraticCurveTo(cx - 42, cy - 32, cx - 120, cy - 18);
            ctx.closePath();
            break;
          }
          default:
            break;
        }
      },
      drawDividerLine: function (ctx) {
        ctx.beginPath();
        switch (frenchStyle) {
          case 'classica':
            ctx.moveTo(cx - 110, lineY - 20);
            ctx.quadraticCurveTo(cx, lineY + 24, cx + 110, lineY - 20);
            break;
          case 'reta':
            ctx.moveTo(cx - 110, lineY);
            ctx.lineTo(cx + 110, lineY);
            break;
          case 'diagonal':
            ctx.moveTo(cx - 110, lineY - 31);
            ctx.lineTo(cx + 110, lineY + 25);
            break;
          case 'dupla':
            ctx.moveTo(cx - 110, lineY - 12);
            ctx.lineTo(cx + 110, lineY - 12);
            break;
          case 'meia_lua':
            ctx.arc(cx, baseY + 18, 64, Math.PI, 0, false);
            break;
          case 'coracao_ponta':
            var cy = lineY - 4;
            ctx.moveTo(cx - 110, cy - 16);
            ctx.quadraticCurveTo(cx + 42 * -1, cy - 32, cx, cy + 16);
            ctx.quadraticCurveTo(cx + 42, cy - 32, cx + 110, cy - 16);
            break;
          default:
            break;
        }
      }
    };
  }

  /**
   * Formas base vetoriais para adesivos (centradas em (0, 0), raio ~50)
   */
  var STICKER_SHAPES = [
    { id: 'coracao',   name: 'Coração' },
    { id: 'estrela5',  name: 'Estrela' },
    { id: 'estrela4',  name: 'Brilho' },
    { id: 'losango',   name: 'Losango' },
    { id: 'lua',       name: 'Lua' },
    { id: 'flor',      name: 'Flor' },
    { id: 'borboleta', name: 'Borboleta' },
    { id: 'laco',      name: 'Laço' },
    { id: 'coroa',     name: 'Coroa' },
    { id: 'nuvem',     name: 'Nuvem' },
    { id: 'gota',      name: 'Gota' },
    { id: 'hexagono',  name: 'Hexágono' },
    { id: 'circulo',   name: 'Pérola' }
  ];

  function traceStickerShape(ctx, shapeId, r, customPoints) {
    var R = r || 50;
    ctx.beginPath();

    if (shapeId === 'custom' && Array.isArray(customPoints) && customPoints.length >= 3) {
      ctx.moveTo(customPoints[0].x * R, customPoints[0].y * R);
      for (var i = 1; i < customPoints.length - 1; i++) {
        var xc = ((customPoints[i].x + customPoints[i + 1].x) * 0.5) * R;
        var yc = ((customPoints[i].y + customPoints[i + 1].y) * 0.5) * R;
        ctx.quadraticCurveTo(customPoints[i].x * R, customPoints[i].y * R, xc, yc);
      }
      var last = customPoints[customPoints.length - 1];
      ctx.lineTo(last.x * R, last.y * R);
      ctx.closePath();
      return;
    }

    switch (shapeId) {
      case 'coracao': {
        ctx.moveTo(0, R * 0.85);
        ctx.bezierCurveTo(-R * 1.15, R * 0.25, -R * 1.05, -R * 0.82, -R * 0.45, -R * 0.82);
        ctx.bezierCurveTo(-R * 0.14, -R * 0.82, 0, -R * 0.52, 0, -R * 0.36);
        ctx.bezierCurveTo(0, -R * 0.52, R * 0.14, -R * 0.82, R * 0.45, -R * 0.82);
        ctx.bezierCurveTo(R * 1.05, -R * 0.82, R * 1.15, R * 0.25, 0, R * 0.85);
        ctx.closePath();
        break;
      }
      case 'estrela5': {
        for (var s = 0; s < 10; s++) {
          var rad = (s % 2 === 0) ? R : R * 0.44;
          var ang = (s * Math.PI) / 5 - Math.PI / 2;
          var px = Math.cos(ang) * rad;
          var py = Math.sin(ang) * rad;
          if (s === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        break;
      }
      case 'estrela4': {
        ctx.moveTo(0, -R);
        ctx.quadraticCurveTo(R * 0.14, -R * 0.14, R, 0);
        ctx.quadraticCurveTo(R * 0.14, R * 0.14, 0, R);
        ctx.quadraticCurveTo(-R * 0.14, R * 0.14, -R, 0);
        ctx.quadraticCurveTo(-R * 0.14, -R * 0.14, 0, -R);
        ctx.closePath();
        break;
      }
      case 'losango': {
        ctx.moveTo(0, -R);
        ctx.lineTo(R * 0.74, 0);
        ctx.lineTo(0, R);
        ctx.lineTo(-R * 0.74, 0);
        ctx.closePath();
        break;
      }
      case 'lua': {
        ctx.arc(0, 0, R * 0.9, -Math.PI * 0.65, Math.PI * 0.65, false);
        ctx.bezierCurveTo(-R * 0.15, R * 0.55, -R * 0.15, -R * 0.55, Math.cos(-Math.PI * 0.65) * R * 0.9, Math.sin(-Math.PI * 0.65) * R * 0.9);
        ctx.closePath();
        break;
      }
      case 'flor': {
        var petals = 5;
        for (var p = 0; p < petals; p++) {
          var a1 = (p / petals) * Math.PI * 2 - Math.PI / 2;
          var a2 = ((p + 1) / petals) * Math.PI * 2 - Math.PI / 2;
          var am = (a1 + a2) * 0.5;
          var ix1 = Math.cos(a1) * R * 0.34;
          var iy1 = Math.sin(a1) * R * 0.34;
          var cxp = Math.cos(am) * R * 1.22;
          var cyp = Math.sin(am) * R * 1.22;
          var ix2 = Math.cos(a2) * R * 0.34;
          var iy2 = Math.sin(a2) * R * 0.34;
          if (p === 0) ctx.moveTo(ix1, iy1);
          ctx.quadraticCurveTo(cxp, cyp, ix2, iy2);
        }
        ctx.closePath();
        break;
      }
      case 'borboleta': {
        ctx.moveTo(0, -R * 0.28);
        ctx.bezierCurveTo(R * 0.45, -R * 1.05, R * 1.15, -R * 0.65, R * 0.85, -R * 0.05);
        ctx.bezierCurveTo(R * 1.05, R * 0.45, R * 0.55, R * 0.95, 0, R * 0.45);
        ctx.bezierCurveTo(-R * 0.55, R * 0.95, -R * 1.05, R * 0.45, -R * 0.85, -R * 0.05);
        ctx.bezierCurveTo(-R * 1.15, -R * 0.65, -R * 0.45, -R * 1.05, 0, -R * 0.28);
        ctx.closePath();
        break;
      }
      case 'laco': {
        ctx.moveTo(0, -R * 0.22);
        ctx.bezierCurveTo(R * 0.55, -R * 0.82, R * 1.05, -R * 0.45, R * 0.95, 0);
        ctx.bezierCurveTo(R * 1.05, R * 0.45, R * 0.55, R * 0.82, 0, R * 0.22);
        ctx.bezierCurveTo(-R * 0.55, R * 0.82, -R * 1.05, R * 0.45, -R * 0.95, 0);
        ctx.bezierCurveTo(-R * 1.05, -R * 0.45, -R * 0.55, -R * 0.82, 0, -R * 0.22);
        ctx.closePath();
        break;
      }
      case 'coroa': {
        ctx.moveTo(-R * 0.88, R * 0.62);
        ctx.lineTo(-R * 0.95, -R * 0.38);
        ctx.lineTo(-R * 0.42, R * 0.06);
        ctx.lineTo(0, -R * 0.72);
        ctx.lineTo(R * 0.42, R * 0.06);
        ctx.lineTo(R * 0.95, -R * 0.38);
        ctx.lineTo(R * 0.88, R * 0.62);
        ctx.closePath();
        break;
      }
      case 'nuvem': {
        ctx.moveTo(-R * 0.68, R * 0.42);
        ctx.bezierCurveTo(-R * 1.05, R * 0.42, -R * 1.02, -R * 0.14, -R * 0.62, -R * 0.16);
        ctx.bezierCurveTo(-R * 0.52, -R * 0.68, R * 0.12, -R * 0.72, R * 0.24, -R * 0.28);
        ctx.bezierCurveTo(R * 0.62, -R * 0.45, R * 1.0, -R * 0.12, R * 0.88, R * 0.24);
        ctx.bezierCurveTo(R * 0.96, R * 0.42, R * 0.72, R * 0.42, R * 0.62, R * 0.42);
        ctx.closePath();
        break;
      }
      case 'gota': {
        ctx.moveTo(0, -R);
        ctx.bezierCurveTo(R * 0.72, -R * 0.15, R * 0.82, R * 0.75, 0, R * 0.92);
        ctx.bezierCurveTo(-R * 0.82, R * 0.75, -R * 0.72, -R * 0.15, 0, -R);
        ctx.closePath();
        break;
      }
      case 'hexagono': {
        for (var h = 0; h < 6; h++) {
          var ha = (h * Math.PI) / 3 - Math.PI / 6;
          var hx = Math.cos(ha) * R * 0.9;
          var hy = Math.sin(ha) * R * 0.9;
          if (h === 0) ctx.moveTo(hx, hy);
          else ctx.lineTo(hx, hy);
        }
        ctx.closePath();
        break;
      }
      case 'circulo':
      default: {
        ctx.arc(0, 0, R * 0.82, 0, Math.PI * 2);
        ctx.closePath();
        break;
      }
    }
  }

  NG.Shapes = {
    NAIL_CANVAS: NAIL_CANVAS,
    LENGTH_CONFIG: LENGTH_CONFIG,
    NAIL_SHAPES: NAIL_SHAPES,
    STICKER_SHAPES: STICKER_SHAPES,
    getNailMetrics: getNailMetrics,
    traceNailPath: traceNailPath,
    getFrenchGeometry: getFrenchGeometry,
    traceStickerShape: traceStickerShape
  };
})(window.NailGame = window.NailGame || {});
