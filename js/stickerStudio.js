(function (NG) {
  'use strict';

  var SIZE = 300;
  var canvas = null;
  var ctx = null;
  var onSaveCallback = null;

  var draft = {
    mode: 'preset', // 'preset' | 'draw'
    shape: 'coracao',
    customPoints: [],
    mirrorDraw: true,
    fillType: 'gradient',
    color1: '#ff4fa3',
    color2: '#ffd166',
    patternId: 'pat_vaquinha',
    border: 'white',
    glitter: 'fine'
  };

  var rawStrokePts = [];
  var isDrawingShape = false;

  function renderShapeButtons() {
    var grid = document.getElementById('stkShapeGrid');
    grid.innerHTML = '';
    NG.Shapes.STICKER_SHAPES.forEach(function (shp) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shape-mini-btn' + (draft.shape === shp.id && draft.mode === 'preset' ? ' active' : '');
      var c = document.createElement('canvas');
      c.width = 34;
      c.height = 34;
      var cCtx = c.getContext('2d');
      cCtx.translate(17, 17);
      cCtx.fillStyle = '#ff66b2';
      cCtx.strokeStyle = '#6b21a8';
      cCtx.lineWidth = 1.5;
      NG.Shapes.traceStickerShape(cCtx, shp.id, 12);
      cCtx.fill();
      cCtx.stroke();

      var label = document.createElement('span');
      label.textContent = shp.name;
      btn.appendChild(c);
      btn.appendChild(label);
      btn.addEventListener('click', function () {
        draft.mode = 'preset';
        draft.shape = shp.id;
        syncUIState();
        NG.Audio.select();
        renderPreview();
      });
      grid.appendChild(btn);
    });
  }

  function renderPatternChoices() {
    var row = document.getElementById('stkPatternRow');
    row.innerHTML = '';
    NG.State.getAllPatterns().forEach(function (pat) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mini-pat-btn' + (draft.patternId === pat.id ? ' active' : '');
      btn.title = pat.name;
      var img = document.createElement('img');
      img.src = pat.dataUrl;
      img.width = 36;
      img.height = 36;
      img.alt = pat.name;
      img.style.borderRadius = '6px';
      img.style.display = 'block';
      btn.appendChild(img);
      btn.addEventListener('click', function () {
        draft.patternId = pat.id;
        renderPatternChoices();
        NG.Audio.select();
        renderPreview();
      });
      row.appendChild(btn);
    });
  }

  function buildCustomPolygonFromStroke(pts) {
    if (pts.length < 3) return [];
    var half = SIZE / 2;
    var norm = pts.map(function (p) {
      return { x: (p.x - half) / 110, y: (p.y - half) / 110 };
    });

    if (draft.mirrorDraw) {
      // Combina traço principal com sua versão espelhada no eixo X para formar uma figura fechada simétrica
      var mirrored = norm.slice().reverse().map(function (p) {
        return { x: -p.x, y: p.y };
      });
      return norm.concat(mirrored);
    }
    return norm;
  }

  function renderPreview() {
    if (!ctx) return;
    ctx.clearRect(0, 0, SIZE, SIZE);

    // Guia visual de simetria quando estiver no modo Desenhar Meu Formato
    if (draft.mode === 'draw') {
      ctx.save();
      if (draft.mirrorDraw) {
        ctx.strokeStyle = 'rgba(219, 39, 119, 0.32)';
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(SIZE / 2, 16);
        ctx.lineTo(SIZE / 2, SIZE - 16);
        ctx.stroke();
      }
      ctx.restore();
    }

    var defForDraw = {
      shape: draft.mode === 'draw' ? 'custom' : draft.shape,
      customPoints: draft.customPoints,
      fillType: draft.fillType,
      color1: draft.color1,
      color2: draft.color2,
      patternId: draft.patternId,
      border: draft.border,
      glitter: draft.glitter
    };

    if (draft.mode === 'draw' && (!draft.customPoints || draft.customPoints.length < 3)) {
      ctx.save();
      ctx.fillStyle = 'rgba(107, 33, 168, 0.55)';
      ctx.font = '700 15px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Desenhe o contorno aqui!', SIZE / 2, SIZE / 2 - 8);
      ctx.font = '600 12px "Segoe UI", sans-serif';
      ctx.fillText(draft.mirrorDraw ? 'Desenhe metade que o espelho completa!' : 'Feche o desenho do seu adesivo', SIZE / 2, SIZE / 2 + 16);
      ctx.restore();
      return;
    }

    ctx.save();
    ctx.translate(SIZE / 2, SIZE / 2);
    NG.NailRenderer.renderStickerGraphic(ctx, defForDraw, 108, 0);
    ctx.restore();
  }

  function syncUIState() {
    document.querySelectorAll('#stkModeRow [data-smode]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-smode') === draft.mode);
    });
    document.getElementById('stkShapeGrid').classList.toggle('hidden', draft.mode === 'draw');
    document.getElementById('stickerDrawControls').classList.toggle('hidden', draft.mode !== 'draw');
    document.getElementById('stickerCanvasHint').textContent = draft.mode === 'draw'
      ? 'Arraste no quadro acima para desenhar o formato do seu adesivo!'
      : 'Preview em tempo real do seu adesivo!';

    renderShapeButtons();

    document.querySelectorAll('#stkFillTypeRow [data-sfill]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-sfill') === draft.fillType);
    });
    document.getElementById('stkColorsRow').classList.toggle('hidden', draft.fillType === 'holo' || draft.fillType === 'pattern');
    document.getElementById('stkColor2Wrap').classList.toggle('hidden', draft.fillType === 'solid');
    document.getElementById('stkPatternRow').classList.toggle('hidden', draft.fillType !== 'pattern');

    document.querySelectorAll('#stkBorderRow [data-sborder]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-sborder') === draft.border);
    });
    document.querySelectorAll('#stkGlitterRow [data-sglitter]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-sglitter') === draft.glitter);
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
    canvas = document.getElementById('stickerStudioCanvas');
    ctx = canvas.getContext('2d');

    canvas.addEventListener('pointerdown', function (ev) {
      if (draft.mode !== 'draw') return;
      ev.preventDefault();
      canvas.setPointerCapture(ev.pointerId);
      isDrawingShape = true;
      rawStrokePts = [getCanvasPos(ev)];
      draft.customPoints = [];
      renderPreview();
    });

    canvas.addEventListener('pointermove', function (ev) {
      if (!isDrawingShape || draft.mode !== 'draw') return;
      var pt = getCanvasPos(ev);
      var last = rawStrokePts[rawStrokePts.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 8) {
        rawStrokePts.push(pt);
        draft.customPoints = buildCustomPolygonFromStroke(rawStrokePts);
        renderPreview();
      }
    });

    function finishStroke() {
      if (!isDrawingShape) return;
      isDrawingShape = false;
      if (rawStrokePts.length >= 3) {
        draft.customPoints = buildCustomPolygonFromStroke(rawStrokePts);
        NG.Audio.sticker();
      }
      renderPreview();
    }
    canvas.addEventListener('pointerup', finishStroke);
    canvas.addEventListener('pointercancel', finishStroke);

    document.getElementById('stkModeRow').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-smode]');
      if (!btn) return;
      draft.mode = btn.getAttribute('data-smode');
      NG.Audio.select();
      syncUIState();
      renderPreview();
    });

    document.getElementById('stkMirrorToggle').addEventListener('change', function (ev) {
      draft.mirrorDraw = ev.target.checked;
      if (rawStrokePts.length >= 3) {
        draft.customPoints = buildCustomPolygonFromStroke(rawStrokePts);
      }
      renderPreview();
    });

    document.getElementById('stkClearCustomShape').addEventListener('click', function () {
      rawStrokePts = [];
      draft.customPoints = [];
      NG.Audio.pop();
      renderPreview();
    });

    document.getElementById('stkFillTypeRow').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-sfill]');
      if (!btn) return;
      draft.fillType = btn.getAttribute('data-sfill');
      if (draft.fillType === 'pattern') renderPatternChoices();
      NG.Audio.select();
      syncUIState();
      renderPreview();
    });

    document.getElementById('stkColor1').addEventListener('input', function (ev) {
      draft.color1 = ev.target.value;
      renderPreview();
    });
    document.getElementById('stkColor2').addEventListener('input', function (ev) {
      draft.color2 = ev.target.value;
      renderPreview();
    });

    document.getElementById('stkBorderRow').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-sborder]');
      if (!btn) return;
      draft.border = btn.getAttribute('data-sborder');
      NG.Audio.select();
      syncUIState();
      renderPreview();
    });

    document.getElementById('stkGlitterRow').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-sglitter]');
      if (!btn) return;
      draft.glitter = btn.getAttribute('data-sglitter');
      if (draft.glitter !== 'none') NG.Audio.sparkle();
      else NG.Audio.select();
      syncUIState();
      renderPreview();
    });

    document.getElementById('stkSaveBtn').addEventListener('click', function () {
      if (draft.mode === 'draw' && (!draft.customPoints || draft.customPoints.length < 3)) {
        NG.UI.showToast('Desenhe o formato do adesivo antes de salvar!');
        return;
      }
      var nameEl = document.getElementById('stkNameInput');
      var name = (nameEl.value || '').trim() || 'Adesivo Mágico';
      var stkObj = {
        id: 'stk_custom_' + Date.now(),
        name: name,
        shape: draft.mode === 'draw' ? 'custom' : draft.shape,
        customPoints: draft.mode === 'draw' ? draft.customPoints.slice() : null,
        fillType: draft.fillType,
        color1: draft.color1,
        color2: draft.color2,
        patternId: draft.patternId,
        border: draft.border,
        glitter: draft.glitter,
        builtin: false
      };
      NG.State.addCustomSticker(stkObj);
      NG.Audio.magic();
      if (onSaveCallback) onSaveCallback(stkObj);
      close();
    });

    syncUIState();
  }

  function open() {
    renderPatternChoices();
    syncUIState();
    document.getElementById('stickerModal').classList.remove('hidden');
    renderPreview();
  }

  function close() {
    document.getElementById('stickerModal').classList.add('hidden');
  }

  NG.StickerStudio = {
    init: init,
    open: open,
    close: close
  };
})(window.NailGame = window.NailGame || {});
