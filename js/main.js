(function (NG) {
  'use strict';

  var canvas = null;
  var ctx = null;
  var stageEl = null;
  var dpr = 1;
  var cssW = 800;
  var cssH = 600;
  var hoveredFinger = -1;

  // Estado de interação com o Canvas
  var pointerMode = null; // 'paint' | 'dragSticker'
  var activeStroke = null;
  var dragStickerRef = null;
  var dragOffset = { x: 0, y: 0 };
  var lastClickTime = 0;
  var lastClickFinger = -1;
  var resizeObserver = null;
  var animationFrameId = null;

  function resizeCanvas() {
    if (!stageEl || !canvas) return;
    var rect = stageEl.getBoundingClientRect();
    cssW = Math.max(280, Math.floor(rect.width));
    cssH = Math.max(240, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    canvas.style.width = cssW + 'px';
    canvas.style.height = cssH + 'px';
  }

  function getCanvasCoords(ev) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: ev.clientX - rect.left,
      y: ev.clientY - rect.top
    };
  }

  function findPlacedStickerAt(nail, nx, ny) {
    for (var i = nail.stickers.length - 1; i >= 0; i--) {
      var st = nail.stickers[i];
      var hitR = Math.max(26, 56 * (st.scale || 0.55));
      if (Math.hypot(nx - st.x, ny - st.y) <= hitR) {
        return st;
      }
    }
    return null;
  }

  function onPointerDown(ev) {
    ev.preventDefault();
    var pos = getCanvasCoords(ev);
    var mode = NG.State.data.viewMode;

    // 1. Mini-mapa da mão no modo Zoom para trocar de dedo (inclusive Dedão!)
    if (mode === 'zoom') {
      var miniIdx = NG.HandRenderer.hitTestMiniHand(pos.x, pos.y);
      if (miniIdx >= 0) {
        NG.State.data.selectedFinger = miniIdx;
        NG.State.data.selectedPlacedStickerId = null;
        NG.Audio.select();
        NG.UI.syncAllControls();
        return;
      }
    }

    var hit = NG.HandRenderer.hitTestNail(pos.x, pos.y);

    // 2. Na Mão Aberta ou Mão Fechada: selecionar o dedo clicado (+ duplo clique abre Zoom!)
    if (mode === 'open' || mode === 'closed') {
      if (hit) {
        var now = Date.now();
        var isDouble = (hit.fingerIdx === lastClickFinger && now - lastClickTime < 360);
        lastClickTime = now;
        lastClickFinger = hit.fingerIdx;

        if (NG.State.data.selectedFinger !== hit.fingerIdx) {
          NG.State.data.selectedFinger = hit.fingerIdx;
          NG.State.data.selectedPlacedStickerId = null;
          NG.Audio.select();
          NG.UI.syncAllControls();
        } else if (mode === 'open' && NG.State.data.activeTab === 'stickers' && !isDouble) {
          // Se já estava no dedo e na aba adesivos, cola direto onde clicou
          NG.UI.placeStickerOnCurrentNail(NG.State.data.selectedStickerDefId, hit.local.x, hit.local.y);
          return;
        }

        if (isDouble && mode === 'open') {
          NG.State.data.viewMode = 'zoom';
          NG.Audio.pop();
          NG.UI.syncAllControls();
        }
      }
      return;
    }

    // 3. No modo Zoom no Dedo: pintar com pincel/glitter ou mover/colar adesivos
    if (mode === 'zoom') {
      var activeIdx = NG.State.data.selectedFinger;
      var nail = NG.State.data.nails[activeIdx];
      var tr = NG.HandRenderer.getTransform(activeIdx);
      if (!tr) return;
      var local = NG.HandRenderer.screenToNail(pos.x, pos.y, tr);

      // Se aba Pincéis está ativa, inicia pintura direta na unha
      if (NG.State.data.activeTab === 'brushes') {
        canvas.setPointerCapture(ev.pointerId);
        NG.State.pushHistory();
        pointerMode = 'paint';
        var br = NG.State.data.brush;
        activeStroke = {
          type: br.type,
          color: br.color,
          size: br.size,
          density: br.density,
          seed: Math.floor(Math.random() * 99999) + 1,
          points: [{ x: local.x, y: local.y }]
        };
        nail.strokes.push(activeStroke);
        NG.State.markNailDirty(activeIdx);
        NG.UI.syncUndoRedoButtons();
        if (br.type.indexOf('glitter') === 0) NG.Audio.sparkle();
        else NG.Audio.paint();
        return;
      }

      // Caso contrário, verifica se clicou em um adesivo para arrastar
      var stHit = findPlacedStickerAt(nail, local.x, local.y);
      if (stHit) {
        canvas.setPointerCapture(ev.pointerId);
        NG.State.pushHistory();
        pointerMode = 'dragSticker';
        dragStickerRef = stHit;
        dragOffset.x = stHit.x - local.x;
        dragOffset.y = stHit.y - local.y;
        NG.State.data.selectedPlacedStickerId = stHit.id;
        NG.Audio.select();
        NG.UI.syncStickerInspector();
        NG.UI.syncUndoRedoButtons();
        return;
      }

      // Se clicou na unha enquanto está na aba Adesivos e não pegou nenhum adesivo existente, cola um novo!
      if (NG.State.data.activeTab === 'stickers' && hit && hit.fingerIdx === activeIdx) {
        NG.UI.placeStickerOnCurrentNail(NG.State.data.selectedStickerDefId, local.x, local.y);
        return;
      }

      // Clicar fora desmarca adesivo selecionado
      if (NG.State.data.selectedPlacedStickerId) {
        NG.State.data.selectedPlacedStickerId = null;
        NG.UI.syncStickerInspector();
      }
    }
  }

  function onPointerMove(ev) {
    var pos = getCanvasCoords(ev);
    var mode = NG.State.data.viewMode;

    if (pointerMode === 'paint' && activeStroke) {
      var tr = NG.HandRenderer.getTransform(NG.State.data.selectedFinger);
      if (!tr) return;
      var local = NG.HandRenderer.screenToNail(pos.x, pos.y, tr);
      var pts = activeStroke.points;
      var last = pts[pts.length - 1];
      if (!last || Math.hypot(local.x - last.x, local.y - last.y) >= 3) {
        pts.push({ x: local.x, y: local.y });
        NG.State.markNailDirty(NG.State.data.selectedFinger);
      }
      return;
    }

    if (pointerMode === 'dragSticker' && dragStickerRef) {
      var trD = NG.HandRenderer.getTransform(NG.State.data.selectedFinger);
      if (!trD) return;
      var locD = NG.HandRenderer.screenToNail(pos.x, pos.y, trD);
      dragStickerRef.x = locD.x + dragOffset.x;
      dragStickerRef.y = locD.y + dragOffset.y;
      NG.State.markNailDirty(NG.State.data.selectedFinger);
      return;
    }

    // Hover feedback
    if (mode === 'open' || mode === 'closed') {
      var hit = NG.HandRenderer.hitTestNail(pos.x, pos.y);
      hoveredFinger = hit ? hit.fingerIdx : -1;
      canvas.style.cursor = hoveredFinger >= 0 ? 'pointer' : 'default';
    } else if (mode === 'zoom') {
      var mini = NG.HandRenderer.hitTestMiniHand(pos.x, pos.y);
      if (mini >= 0) {
        canvas.style.cursor = 'pointer';
      } else if (NG.State.data.activeTab === 'brushes') {
        canvas.style.cursor = 'crosshair';
      } else {
        canvas.style.cursor = 'grab';
      }
    }
  }

  function onPointerUp() {
    pointerMode = null;
    activeStroke = null;
    dragStickerRef = null;
  }

  function captureCleanPng() {
    var off = document.createElement('canvas');
    off.width = 900;
    off.height = 720;
    var oCtx = off.getContext('2d');
    NG.HandRenderer.renderFrame(oCtx, 900, 720, performance.now() / 1000, -1);
    return off.toDataURL('image/png');
  }

  function loop(ts) {
    animationFrameId = null;
    if (document.hidden) return;
    var timeSec = ts / 1000;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    NG.HandRenderer.renderFrame(ctx, cssW, cssH, timeSec, hoveredFinger);
    ctx.restore();
    animationFrameId = window.requestAnimationFrame(loop);
  }

  function bootstrap() {
    canvas = document.getElementById('gameCanvas');
    ctx = canvas.getContext('2d');
    stageEl = document.getElementById('canvasStage');

    NG.NailRenderer.preloadAllPatterns();
    NG.UI.init(captureCleanPng);

    resizeCanvas();
    window.addEventListener('resize', resizeCanvas, { passive: true });
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(resizeCanvas);
      resizeObserver.observe(stageEl);
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) {
        if (animationFrameId !== null) {
          window.cancelAnimationFrame(animationFrameId);
          animationFrameId = null;
        }
      } else if (animationFrameId === null) {
        animationFrameId = window.requestAnimationFrame(loop);
      }
    });

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('pointerleave', function () {
      hoveredFinger = -1;
    });

    animationFrameId = window.requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window.NailGame = window.NailGame || {});
