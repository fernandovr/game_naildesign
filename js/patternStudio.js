(function (NG) {
  'use strict';

  var SIZE = 320;
  var canvas = null;
  var ctx = null;
  var tilePreview = null;
  var nailPreview = null;

  var bgTransparent = true;
  var bgColor = '#ffffff';
  var activeTool = 'brush';
  var drawColor = '#4a2511';
  var drawSize = 22;
  var isDrawing = false;
  var lastPt = null;
  var onSaveCallback = null;

  // Camada de desenho separada do fundo para permitir borracha e troca de fundo sem apagar a arte
  var paintLayer = document.createElement('canvas');
  paintLayer.width = SIZE;
  paintLayer.height = SIZE;
  var pCtx = paintLayer.getContext('2d');

  function wrapOffsets(fn) {
    for (var ox = -SIZE; ox <= SIZE; ox += SIZE) {
      for (var oy = -SIZE; oy <= SIZE; oy += SIZE) {
        fn(ox, oy);
      }
    }
  }

  function renderMainAndPreviews() {
    if (!ctx) return;
    ctx.clearRect(0, 0, SIZE, SIZE);
    if (!bgTransparent) {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, SIZE, SIZE);
    }
    ctx.drawImage(paintLayer, 0, 0);

    // Preview 2x2
    if (tilePreview) {
      var tCtx = tilePreview.getContext('2d');
      var w = tilePreview.width;
      var h = tilePreview.height;
      tCtx.clearRect(0, 0, w, h);
      var hw = w / 2;
      var hh = h / 2;
      for (var ix = 0; ix < 2; ix++) {
        for (var iy = 0; iy < 2; iy++) {
          tCtx.drawImage(canvas, ix * hw, iy * hh, hw, hh);
        }
      }
    }

    // Preview dentro de uma unha
    if (nailPreview) {
      var nCtx = nailPreview.getContext('2d');
      var nw = nailPreview.width;
      var nh = nailPreview.height;
      nCtx.clearRect(0, 0, nw, nh);
      nCtx.save();
      nCtx.translate(nw / 2, nh * 0.85);
      nCtx.scale(0.32, 0.32);
      nCtx.translate(-NG.Shapes.NAIL_CANVAS.cx, -NG.Shapes.NAIL_CANVAS.baseY);
      NG.Shapes.traceNailPath(nCtx, 'squoval', 'media', 0);
      nCtx.save();
      nCtx.clip();
      nCtx.fillStyle = '#f9c5d1';
      nCtx.fillRect(0, 0, 400, 640);
      var pat = nCtx.createPattern(canvas, 'repeat');
      if (pat) {
        nCtx.fillStyle = pat;
        nCtx.fillRect(0, 0, 400, 640);
      }
      nCtx.restore();
      nCtx.strokeStyle = '#68392c';
      nCtx.lineWidth = 4;
      nCtx.stroke();
      nCtx.restore();
    }
  }

  function stampAt(x, y, tool, col, size) {
    wrapOffsets(function (ox, oy) {
      var px = x + ox;
      var py = y + oy;
      if (px < -size * 2 || px > SIZE + size * 2 || py < -size * 2 || py > SIZE + size * 2) return;

      pCtx.save();
      if (tool === 'eraser') {
        pCtx.globalCompositeOperation = 'destination-out';
        pCtx.fillStyle = 'rgba(0,0,0,1)';
        pCtx.beginPath();
        pCtx.arc(px, py, size * 0.65, 0, Math.PI * 2);
        pCtx.fill();
      } else if (tool === 'dots') {
        pCtx.fillStyle = col;
        pCtx.beginPath();
        pCtx.arc(px, py, size * 0.5, 0, Math.PI * 2);
        pCtx.fill();
      } else if (tool === 'cow') {
        pCtx.fillStyle = col;
        pCtx.translate(px, py);
        pCtx.rotate(((x + y) % 314) / 100);
        pCtx.beginPath();
        pCtx.ellipse(0, 0, size * 0.72, size * 0.50, 0, 0, Math.PI * 2);
        pCtx.fill();
        pCtx.beginPath();
        pCtx.arc(size * 0.45, -size * 0.25, size * 0.28, 0, Math.PI * 2);
        pCtx.fill();
      } else {
        var shapeMap = { heart: 'coracao', star: 'estrela5', diamond: 'losango', flower: 'flor' };
        var shp = shapeMap[tool] || 'coracao';
        pCtx.fillStyle = col;
        pCtx.translate(px, py);
        NG.Shapes.traceStickerShape(pCtx, shp, size * 0.68);
        pCtx.fill();
      }
      pCtx.restore();
    });
  }

  function strokeSegment(p1, p2) {
    wrapOffsets(function (ox, oy) {
      pCtx.save();
      pCtx.lineCap = 'round';
      pCtx.lineJoin = 'round';
      if (activeTool === 'eraser') {
        pCtx.globalCompositeOperation = 'destination-out';
        pCtx.strokeStyle = 'rgba(0,0,0,1)';
        pCtx.lineWidth = drawSize * 1.2;
      } else {
        pCtx.strokeStyle = drawColor;
        pCtx.lineWidth = drawSize;
      }
      pCtx.beginPath();
      pCtx.moveTo(p1.x + ox, p1.y + oy);
      pCtx.lineTo(p2.x + ox, p2.y + oy);
      pCtx.stroke();
      pCtx.restore();
    });
  }

  function getCanvasPos(ev) {
    var rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * SIZE,
      y: ((ev.clientY - rect.top) / rect.height) * SIZE
    };
  }

  function init(saveCb) {
    onSaveCallback = saveCb;
    canvas = document.getElementById('patternCanvas');
    ctx = canvas.getContext('2d');
    tilePreview = document.getElementById('patternTilePreview');
    nailPreview = document.getElementById('patternNailPreview');

    // Eventos de desenho no estúdio
    canvas.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      canvas.setPointerCapture(ev.pointerId);
      isDrawing = true;
      var pt = getCanvasPos(ev);
      lastPt = pt;
      if (activeTool === 'brush' || activeTool === 'eraser') {
        strokeSegment(pt, { x: pt.x + 0.1, y: pt.y + 0.1 });
      } else {
        stampAt(pt.x, pt.y, activeTool, drawColor, drawSize);
      }
      NG.Audio.paint();
      renderMainAndPreviews();
    });

    canvas.addEventListener('pointermove', function (ev) {
      if (!isDrawing) return;
      var pt = getCanvasPos(ev);
      if (activeTool === 'brush' || activeTool === 'eraser') {
        strokeSegment(lastPt, pt);
        lastPt = pt;
        renderMainAndPreviews();
      } else if (Math.hypot(pt.x - lastPt.x, pt.y - lastPt.y) >= drawSize * (activeTool === 'dots' ? 1.25 : 1.55)) {
        // Ferramentas de carimbo também podem criar trilhas decorativas ao arrastar.
        stampAt(pt.x, pt.y, activeTool, drawColor, drawSize);
        lastPt = pt;
        renderMainAndPreviews();
      }
    });

    function endDraw() { isDrawing = false; }
    canvas.addEventListener('pointerup', endDraw);
    canvas.addEventListener('pointercancel', endDraw);

    // Controles do modal
    var bgTransBtn = document.getElementById('patBgTransparent');
    var bgColorInput = document.getElementById('patBgColor');
    var bgApplyBtn = document.getElementById('patBgApply');

    bgTransBtn.addEventListener('click', function () {
      bgTransparent = true;
      bgTransBtn.classList.add('active');
      NG.Audio.pop();
      renderMainAndPreviews();
    });

    bgApplyBtn.addEventListener('click', function () {
      bgTransparent = false;
      bgColor = bgColorInput.value;
      bgTransBtn.classList.remove('active');
      NG.Audio.pop();
      renderMainAndPreviews();
    });

    bgColorInput.addEventListener('input', function () {
      bgTransparent = false;
      bgColor = bgColorInput.value;
      bgTransBtn.classList.remove('active');
      renderMainAndPreviews();
    });

    document.getElementById('patToolGrid').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-ptool]');
      if (!btn) return;
      activeTool = btn.getAttribute('data-ptool');
      document.querySelectorAll('#patToolGrid [data-ptool]').forEach(function (b) {
        b.classList.toggle('active', b === btn);
      });
      NG.Audio.select();
    });

    document.getElementById('patDrawColor').addEventListener('input', function (ev) {
      drawColor = ev.target.value;
    });

    document.getElementById('patDrawSize').addEventListener('input', function (ev) {
      drawSize = Number(ev.target.value);
      document.getElementById('patSizeLabel').textContent = String(drawSize);
    });

    document.getElementById('patQuickStripes').addEventListener('click', function () {
      pCtx.clearRect(0, 0, SIZE, SIZE);
      pCtx.fillStyle = drawColor;
      for (var y = 0; y < SIZE; y += 40) {
        pCtx.fillRect(0, y, SIZE, 18);
      }
      NG.Audio.magic();
      renderMainAndPreviews();
    });

    document.getElementById('patQuickGrid').addEventListener('click', function () {
      pCtx.clearRect(0, 0, SIZE, SIZE);
      pCtx.fillStyle = drawColor;
      pCtx.globalAlpha = 0.55;
      for (var i = 0; i < SIZE; i += 80) {
        pCtx.fillRect(0, i, SIZE, 40);
        pCtx.fillRect(i, 0, 40, SIZE);
      }
      pCtx.globalAlpha = 1;
      NG.Audio.magic();
      renderMainAndPreviews();
    });

    document.getElementById('patQuickCow').addEventListener('click', function () {
      pCtx.clearRect(0, 0, SIZE, SIZE);
      bgTransparent = false;
      bgColor = '#ffffff';
      bgColorInput.value = '#ffffff';
      bgTransBtn.classList.remove('active');
      var spots = [
        [52, 58, 42], [190, 46, 48], [285, 118, 36],
        [115, 148, 34], [220, 212, 46], [56, 252, 40], [160, 290, 30]
      ];
      spots.forEach(function (sp) {
        stampAt(sp[0], sp[1], 'cow', drawColor, sp[2]);
      });
      NG.Audio.magic();
      renderMainAndPreviews();
    });

    document.getElementById('patClearCanvas').addEventListener('click', function () {
      pCtx.clearRect(0, 0, SIZE, SIZE);
      NG.Audio.pop();
      renderMainAndPreviews();
    });

    document.getElementById('patSaveBtn').addEventListener('click', function () {
      renderMainAndPreviews();
      var nameEl = document.getElementById('patNameInput');
      var name = (nameEl.value || '').trim() || 'Estampa Mágica';
      var out = document.createElement('canvas');
      out.width = 160;
      out.height = 160;
      out.getContext('2d').drawImage(canvas, 0, 0, 160, 160);

      var patObj = {
        id: 'pat_custom_' + Date.now(),
        name: name,
        dataUrl: out.toDataURL('image/png'),
        builtin: false
      };
      NG.State.addCustomPattern(patObj);
      NG.NailRenderer.getPatternImage(patObj);
      NG.Audio.magic();
      if (onSaveCallback) onSaveCallback(patObj);
      close();
    });
  }

  function open() {
    document.getElementById('patternModal').classList.remove('hidden');
    renderMainAndPreviews();
  }

  function close() {
    document.getElementById('patternModal').classList.add('hidden');
  }

  NG.PatternStudio = {
    init: init,
    open: open,
    close: close
  };
})(window.NailGame = window.NailGame || {});
