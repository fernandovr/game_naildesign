(function (NG) {
  'use strict';

  var SIZE = 320;
  var TILE_SIZE = 160;

  var canvas = null;
  var ctx = null;
  var tilePreview = null;
  var nailPreview = null;
  var tileCanvas = document.createElement('canvas');
  tileCanvas.width = TILE_SIZE;
  tileCanvas.height = TILE_SIZE;
  var tileCtx = tileCanvas.getContext('2d');

  var bgTransparent = true;
  var bgColor = '#ffffff';
  var activeTool = 'brush';
  var drawColor = '#4a2511';
  var drawSize = 16;
  var isDrawing = false;
  var lastPt = null;
  var onSaveCallback = null;

  // A arte é editada em 320px, mas o bloco final tem 160px.
  // A prévia e o arquivo salvo usam sempre este mesmo bloco final.
  var paintLayer = document.createElement('canvas');
  paintLayer.width = SIZE;
  paintLayer.height = SIZE;
  var pCtx = paintLayer.getContext('2d');

  var TOOL_NAMES = {
    brush: 'Pincel',
    dots: 'Bolinhas',
    cow: 'Manchas',
    heart: 'Corações',
    star: 'Estrelas',
    diamond: 'Losangos',
    flower: 'Flores',
    eraser: 'Borracha'
  };

  function getNailPatternScale() {
    var input = document.getElementById('patNailScale');
    return input ? Number(input.value) || 0.45 : 0.45;
  }

  function updateBackgroundButtons() {
    var transparentButton = document.getElementById('patBgTransparent');
    transparentButton.classList.toggle('active', bgTransparent);
    transparentButton.setAttribute('aria-pressed', bgTransparent ? 'true' : 'false');
  }

  function updateToolButtons() {
    document.querySelectorAll('#patToolGrid [data-ptool]').forEach(function (button) {
      var selected = button.getAttribute('data-ptool') === activeTool;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
    var label = document.getElementById('patCurrentToolLabel');
    if (label) label.textContent = TOOL_NAMES[activeTool] || 'Pincel';
  }

  function buildPatternTile() {
    tileCtx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
    if (!bgTransparent) {
      tileCtx.fillStyle = bgColor;
      tileCtx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
    }
    tileCtx.drawImage(paintLayer, 0, 0, TILE_SIZE, TILE_SIZE);
    return tileCanvas;
  }

  function renderTilePreview(tile) {
    if (!tilePreview) return;
    var tCtx = tilePreview.getContext('2d');
    var w = tilePreview.width;
    var h = tilePreview.height;
    var cellW = w / 2;
    var cellH = h / 2;

    tCtx.clearRect(0, 0, w, h);
    for (var x = 0; x < 2; x++) {
      for (var y = 0; y < 2; y++) {
        tCtx.drawImage(tile, x * cellW, y * cellH, cellW, cellH);
      }
    }
  }

  function renderNailPreview(tile) {
    if (!nailPreview) return;

    var nCtx = nailPreview.getContext('2d');
    var w = nailPreview.width;
    var h = nailPreview.height;
    var nail = NG.State.getNail(NG.State.data.selectedFinger, NG.State.data.activeHand);
    var metrics = NG.Shapes.getNailMetrics(nail.shape, nail.length);

    nCtx.clearRect(0, 0, w, h);
    nCtx.save();

    // A prévia usa a geometria da unha selecionada e o mesmo renderizador
    // da camada de estampa que reconstrói a unha real no palco.
    var previewScale = Math.min(
      (w - 16) / (metrics.hw * 2.7),
      (h * 0.74) / (metrics.bodyH + 70)
    );
    nCtx.translate(w / 2, h * 0.84);
    nCtx.scale(previewScale, previewScale);
    nCtx.translate(-metrics.cx, -metrics.baseY);

    NG.Shapes.traceNailPath(nCtx, nail.shape, nail.length, 0);
    nCtx.save();
    nCtx.clip();
    nCtx.fillStyle = nail.baseType === 'solid' ? (nail.solidColor || '#f7c5cc') : '#f4cbd9';
    nCtx.fillRect(0, 0, NG.Shapes.NAIL_CANVAS.w, NG.Shapes.NAIL_CANVAS.h);

    NG.NailRenderer.drawPatternLayer(
      nCtx,
      { id: 'pattern-studio-live', image: tile },
      getNailPatternScale(),
      0,
      1,
      {
        cx: metrics.cx,
        cy: (metrics.topY + metrics.baseY) * 0.5,
        x: 0,
        y: 0,
        w: NG.Shapes.NAIL_CANVAS.w,
        h: NG.Shapes.NAIL_CANVAS.h
      }
    );
    nCtx.restore();

    NG.Shapes.traceNailPath(nCtx, nail.shape, nail.length, 0);
    nCtx.strokeStyle = '#7a4b55';
    nCtx.lineWidth = 4;
    nCtx.stroke();
    nCtx.restore();
  }

  function renderMainAndPreviews() {
    if (!ctx) return;

    ctx.clearRect(0, 0, SIZE, SIZE);
    if (!bgTransparent) {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, SIZE, SIZE);
    }
    ctx.drawImage(paintLayer, 0, 0);

    var tile = buildPatternTile();
    renderTilePreview(tile);
    renderNailPreview(tile);
  }

  function wrapOffsets(fn) {
    for (var ox = -SIZE; ox <= SIZE; ox += SIZE) {
      for (var oy = -SIZE; oy <= SIZE; oy += SIZE) {
        fn(ox, oy);
      }
    }
  }

  function stampAt(x, y, tool, color, size) {
    wrapOffsets(function (ox, oy) {
      var px = x + ox;
      var py = y + oy;
      if (px < -size * 2 || px > SIZE + size * 2 || py < -size * 2 || py > SIZE + size * 2) return;

      pCtx.save();
      if (tool === 'eraser') {
        pCtx.globalCompositeOperation = 'destination-out';
        pCtx.beginPath();
        pCtx.arc(px, py, size * 0.7, 0, Math.PI * 2);
        pCtx.fill();
      } else if (tool === 'dots') {
        pCtx.fillStyle = color;
        pCtx.beginPath();
        pCtx.arc(px, py, size * 0.5, 0, Math.PI * 2);
        pCtx.fill();
      } else if (tool === 'cow') {
        pCtx.fillStyle = color;
        pCtx.translate(px, py);
        pCtx.rotate(((x + y) % 314) / 100);
        pCtx.beginPath();
        pCtx.ellipse(0, 0, size * 0.72, size * 0.5, 0, 0, Math.PI * 2);
        pCtx.fill();
        pCtx.beginPath();
        pCtx.arc(size * 0.45, -size * 0.25, size * 0.28, 0, Math.PI * 2);
        pCtx.fill();
      } else {
        var shapeMap = {
          heart: 'coracao',
          star: 'estrela5',
          diamond: 'losango',
          flower: 'flor'
        };
        pCtx.fillStyle = color;
        pCtx.translate(px, py);
        NG.Shapes.traceStickerShape(pCtx, shapeMap[tool] || 'coracao', size * 0.68);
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
      x: ((ev.clientX - rect.left) / Math.max(1, rect.width)) * SIZE,
      y: ((ev.clientY - rect.top) / Math.max(1, rect.height)) * SIZE
    };
  }

  function selectTool(tool) {
    activeTool = tool;
    updateToolButtons();
    NG.Audio.select();
  }

  function init(saveCb) {
    onSaveCallback = saveCb;
    canvas = document.getElementById('patternCanvas');
    ctx = canvas.getContext('2d');
    tilePreview = document.getElementById('patternTilePreview');
    nailPreview = document.getElementById('patternNailPreview');

    canvas.addEventListener('pointerdown', function (ev) {
      ev.preventDefault();
      canvas.setPointerCapture(ev.pointerId);
      isDrawing = true;
      var point = getCanvasPos(ev);
      lastPt = point;

      if (activeTool === 'brush' || activeTool === 'eraser') {
        strokeSegment(point, { x: point.x + 0.1, y: point.y + 0.1 });
      } else {
        stampAt(point.x, point.y, activeTool, drawColor, drawSize);
      }

      NG.Audio.paint();
      renderMainAndPreviews();
    });

    canvas.addEventListener('pointermove', function (ev) {
      if (!isDrawing) return;
      var point = getCanvasPos(ev);

      if (activeTool === 'brush' || activeTool === 'eraser') {
        strokeSegment(lastPt, point);
        lastPt = point;
        renderMainAndPreviews();
      } else if (Math.hypot(point.x - lastPt.x, point.y - lastPt.y) >= drawSize * (activeTool === 'dots' ? 1.25 : 1.55)) {
        stampAt(point.x, point.y, activeTool, drawColor, drawSize);
        lastPt = point;
        renderMainAndPreviews();
      }
    });

    function endDraw() {
      isDrawing = false;
      lastPt = null;
    }
    canvas.addEventListener('pointerup', endDraw);
    canvas.addEventListener('pointercancel', endDraw);

    document.getElementById('patBgTransparent').addEventListener('click', function () {
      bgTransparent = true;
      updateBackgroundButtons();
      NG.Audio.pop();
      renderMainAndPreviews();
    });

    document.getElementById('patBgColor').addEventListener('input', function (ev) {
      bgTransparent = false;
      bgColor = ev.target.value;
      updateBackgroundButtons();
      renderMainAndPreviews();
    });

    document.getElementById('patToolGrid').addEventListener('click', function (ev) {
      var button = ev.target.closest('[data-ptool]');
      if (!button) return;
      selectTool(button.getAttribute('data-ptool'));
    });

    document.getElementById('patDrawColor').addEventListener('input', function (ev) {
      drawColor = ev.target.value;
    });

    document.getElementById('patDrawSize').addEventListener('input', function (ev) {
      drawSize = Number(ev.target.value);
      document.getElementById('patSizeLabel').textContent = String(drawSize);
    });

    document.getElementById('patNailScale').addEventListener('input', function (ev) {
      var scale = Number(ev.target.value);
      document.getElementById('patNailScaleLabel').textContent = Math.round(scale * 100) + '%';
      renderMainAndPreviews();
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
      document.getElementById('patBgColor').value = bgColor;
      updateBackgroundButtons();

      var spots = [
        [52, 58, 42], [190, 46, 48], [285, 118, 36],
        [115, 148, 34], [220, 212, 46], [56, 252, 40], [160, 290, 30]
      ];
      spots.forEach(function (spot) {
        stampAt(spot[0], spot[1], 'cow', drawColor, spot[2]);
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

      var nameInput = document.getElementById('patNameInput');
      var name = (nameInput.value || '').trim() || 'Estampa Mágica';
      var pattern = {
        id: 'pat_custom_' + Date.now(),
        name: name,
        dataUrl: tileCanvas.toDataURL('image/png'),
        defaultScale: getNailPatternScale(),
        builtin: false
      };

      NG.State.addCustomPattern(pattern);
      NG.NailRenderer.getPatternImage(pattern);
      NG.Audio.magic();
      if (onSaveCallback) onSaveCallback(pattern);
      close();
    });
  }

  function open() {
    document.getElementById('patternModal').classList.remove('hidden');
    updateBackgroundButtons();
    updateToolButtons();
    document.getElementById('patSizeLabel').textContent = String(drawSize);
    document.getElementById('patNailScaleLabel').textContent = Math.round(getNailPatternScale() * 100) + '%';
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
