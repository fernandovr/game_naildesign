(function (NG) {
  'use strict';

  var canvas = null;
  var ctx = null;
  var stageEl = null;
  var dpr = 1;
  var cssW = 800;
  var cssH = 600;
  var hoveredFinger = null;

  // Estado de interação com o Canvas
  var pointerMode = null; // 'paint' | 'dragSticker'
  var activeStrokes = [];
  var dragStickerRefs = [];
  var dragOffset = { x: 0, y: 0 };
  var lastClickTime = 0;
  var lastClickFinger = -1;
  var lastClickHand = -1;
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

    // O mini seletor do zoom troca o dedo da mão atualmente selecionada.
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

    // Na visão das duas mãos, o clique escolhe tanto o dedo quanto a mão.
    if (mode === 'open') {
      if (hit) {
        var now = Date.now();
        var isDouble = (
          hit.fingerIdx === lastClickFinger &&
          hit.handIdx === lastClickHand &&
          now - lastClickTime < 360
        );
        var selectionChanged = (
          NG.State.data.activeHand !== hit.handIdx ||
          NG.State.data.selectedFinger !== hit.fingerIdx
        );

        NG.State.data.activeHand = hit.handIdx;
        NG.State.data.selectedFinger = hit.fingerIdx;
        lastClickTime = now;
        lastClickFinger = hit.fingerIdx;
        lastClickHand = hit.handIdx;

        if (selectionChanged) {
          NG.State.data.selectedPlacedStickerId = null;
          NG.Audio.select();
          NG.UI.syncAllControls();
        } else if (NG.State.data.activeTab === 'stickers' && !isDouble) {
          NG.UI.placeStickerOnCurrentNail(NG.State.data.selectedStickerDefId, hit.local.x, hit.local.y);
          return;
        }

        if (isDouble) {
          NG.State.data.viewMode = 'zoom';
          NG.Audio.pop();
          NG.UI.syncAllControls();
        }
      }
      return;
    }

    // No zoom, a edição é feita na unha selecionada da mão ativa.
    if (mode === 'zoom') {
      var activeIdx = NG.State.data.selectedFinger;
      var activeHand = NG.State.data.activeHand;
      var nail = NG.State.getNail(activeIdx, activeHand);
      var tr = NG.HandRenderer.getTransform(activeIdx, activeHand);
      if (!tr) return;
      var local = NG.HandRenderer.screenToNail(pos.x, pos.y, tr);

      if (NG.State.data.activeTab === 'brushes') {
        canvas.setPointerCapture(ev.pointerId);
        NG.State.pushHistory();
        pointerMode = 'paint';
        activeStrokes = [];
        var br = NG.State.data.brush;
        var strokeSeed = Math.floor(Math.random() * 99999) + 1;
        NG.State.getEditHandIndices().forEach(function (handIdx) {
          var stroke = {
            type: br.type,
            color: br.color,
            size: br.size,
            density: br.density,
            seed: strokeSeed,
            points: [{ x: local.x, y: local.y }]
          };
          NG.State.getNail(activeIdx, handIdx).strokes.push(stroke);
          activeStrokes.push({ handIdx: handIdx, stroke: stroke });
          NG.State.markNailDirty(activeIdx, handIdx);
        });
        NG.UI.syncUndoRedoButtons();
        if (br.type.indexOf('glitter') === 0) NG.Audio.sparkle();
        else NG.Audio.paint();
        return;
      }

      var stHit = findPlacedStickerAt(nail, local.x, local.y);
      if (stHit) {
        canvas.setPointerCapture(ev.pointerId);
        NG.State.pushHistory();
        pointerMode = 'dragSticker';
        dragStickerRefs = [];
        NG.State.getEditHandIndices().forEach(function (handIdx) {
          var targetNail = NG.State.getNail(activeIdx, handIdx);
          for (var si = 0; si < targetNail.stickers.length; si++) {
            if (targetNail.stickers[si].id === stHit.id) {
              dragStickerRefs.push({ handIdx: handIdx, sticker: targetNail.stickers[si] });
              break;
            }
          }
        });
        if (!dragStickerRefs.length) dragStickerRefs.push({ handIdx: activeHand, sticker: stHit });
        dragOffset.x = stHit.x - local.x;
        dragOffset.y = stHit.y - local.y;
        NG.State.data.selectedPlacedStickerId = stHit.id;
        NG.Audio.select();
        NG.UI.syncStickerInspector();
        NG.UI.syncUndoRedoButtons();
        return;
      }

      if (NG.State.data.activeTab === 'stickers' && hit && hit.fingerIdx === activeIdx && hit.handIdx === activeHand) {
        NG.UI.placeStickerOnCurrentNail(NG.State.data.selectedStickerDefId, local.x, local.y);
        return;
      }

      if (NG.State.data.selectedPlacedStickerId) {
        NG.State.data.selectedPlacedStickerId = null;
        NG.UI.syncStickerInspector();
      }
    }
  }

  function onPointerMove(ev) {
    var pos = getCanvasCoords(ev);
    var mode = NG.State.data.viewMode;

    if (pointerMode === 'paint' && activeStrokes.length) {
      var activeTr = NG.HandRenderer.getTransform(NG.State.data.selectedFinger, NG.State.data.activeHand);
      if (!activeTr) return;
      var local = NG.HandRenderer.screenToNail(pos.x, pos.y, activeTr);
      var activeStroke = activeStrokes[0].stroke;
      var pts = activeStroke.points;
      var last = pts[pts.length - 1];
      if (!last || Math.hypot(local.x - last.x, local.y - last.y) >= 3) {
        activeStrokes.forEach(function (entry) {
          entry.stroke.points.push({ x: local.x, y: local.y });
          NG.State.markNailDirty(NG.State.data.selectedFinger, entry.handIdx);
        });
      }
      return;
    }

    if (pointerMode === 'dragSticker' && dragStickerRefs.length) {
      var trD = NG.HandRenderer.getTransform(NG.State.data.selectedFinger, NG.State.data.activeHand);
      if (!trD) return;
      var locD = NG.HandRenderer.screenToNail(pos.x, pos.y, trD);
      dragStickerRefs.forEach(function (entry) {
        entry.sticker.x = locD.x + dragOffset.x;
        entry.sticker.y = locD.y + dragOffset.y;
        NG.State.markNailDirty(NG.State.data.selectedFinger, entry.handIdx);
      });
      return;
    }

    if (mode === 'open') {
      var nailHit = NG.HandRenderer.hitTestNail(pos.x, pos.y);
      hoveredFinger = nailHit ? { handIdx: nailHit.handIdx, fingerIdx: nailHit.fingerIdx } : null;
      canvas.style.cursor = hoveredFinger ? 'pointer' : 'default';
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
    activeStrokes = [];
    dragStickerRefs = [];
  }

  function captureCleanPng(includeBothHands) {
    var width = includeBothHands ? 520 : 900;
    var height = includeBothHands ? 416 : 720;
    var off = document.createElement('canvas');
    off.width = width;
    off.height = height;
    var oCtx = off.getContext('2d');
    var previousViewMode = NG.State.data.viewMode;

    if (includeBothHands) NG.State.data.viewMode = 'open';
    try {
      NG.HandRenderer.renderFrame(oCtx, width, height, performance.now() / 1000, -1);
    } finally {
      NG.State.data.viewMode = previousViewMode;
    }

    return off.toDataURL(includeBothHands ? 'image/jpeg' : 'image/png', includeBothHands ? 0.82 : undefined);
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
      hoveredFinger = null;
    });

    animationFrameId = window.requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrap);
  } else {
    bootstrap();
  }
})(window.NailGame = window.NailGame || {});
