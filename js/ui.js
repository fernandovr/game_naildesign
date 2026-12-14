(function (NG) {
  'use strict';

  var confirmCallback = null;
  var historyTransactions = Object.create(null);

  function beginHistoryTransaction(key) {
    if (historyTransactions[key]) return;
    NG.State.pushHistory();
    historyTransactions[key] = true;
    syncUndoRedoButtons();
  }

  function endHistoryTransaction(key) {
    if (!historyTransactions[key]) return;
    historyTransactions[key] = false;
    syncUndoRedoButtons();
  }

  function wireHistoryTransaction(element, key) {
    if (!element) return;
    // O primeiro input acontece antes do handler que altera o estado do jogo.
    // Assim registramos apenas alterações reais, sem criar Undo ao tocar sem mudar.
    element.addEventListener('input', function () {
      beginHistoryTransaction(key);
    });
    element.addEventListener('keydown', function (ev) {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown', ' ', 'Enter'].indexOf(ev.key) >= 0) {
        beginHistoryTransaction(key);
      }
    });
    element.addEventListener('change', function () {
      endHistoryTransaction(key);
    });
    element.addEventListener('blur', function () {
      endHistoryTransaction(key);
    });
  }

  var TOOL_HELP = {
    shape: [
      ['Formato', 'Mude o desenho da unha.'],
      ['Comprimento', 'Escolha unhas curtas ou compridas.'],
      ['Acabamento', 'Deixe a unha brilhante, fosca ou perolada.']
    ],
    colors: [
      ['Paleta', 'Toque em uma cor para pintar a unha.'],
      ['Cor livre', 'Escolha qualquer cor e toque em Aplicar Cor.'],
      ['Aplicar em todas', 'Use a opção no topo para pintar as cinco unhas de uma vez.']
    ],
    gradient: [
      ['Mapa de cores', 'As cores ficam em uma faixa horizontal, na ordem em que aparecem no degradê.'],
      ['Dividir o degradê', 'Arraste as bolinhas diretamente na faixa. Cada cor mantém sua identidade e não cruza outra.'],
      ['Direção na unha', 'Vertical, horizontal, diagonal ou redondo. A direção não altera o mapa de cores.'],
      ['Degradês salvos', 'Dê um nome e salve suas misturas para reutilizar quando quiser.']
    ],
    french: [
      ['Estilo da ponta', 'Escolha o desenho da francesinha.'],
      ['Preenchimento', 'Use cor, glitter ou uma estampa na ponta.'],
      ['Linha de brilho', 'Adicione uma linha brilhante entre as partes.']
    ],
    patterns: [
      ['Estampas', 'Escolha uma estampa para decorar a unha.'],
      ['Ajustes', 'Mude o tamanho, a rotação e a transparência.'],
      ['Criar estampa', 'Desenhe uma estampa própria e salve para usar.']
    ],
    brushes: [
      ['Pincéis', 'Escolha um pincel e pinte diretamente na unha.'],
      ['Zoom', 'Aproxime o dedo para desenhar com mais precisão.'],
      ['Ajustes', 'Mude a cor, o tamanho e a quantidade de brilho.']
    ],
    stickers: [
      ['Adesivos', 'Toque em um adesivo para colar na unha.'],
      ['Mover e editar', 'No zoom, arraste para mover. Depois mude o tamanho ou gire.'],
      ['Criar adesivo', 'Desenhe seu próprio formato e escolha cores e efeitos.']
    ],
    hand: [
      ['Tom de pele', 'Escolha a cor da mão.'],
      ['Fundo', 'Mude o cenário atrás da mão.']
    ]
  };

  function openToolCategory(tabId, selectedButton) {
    var buttons = Array.prototype.slice.call(document.querySelectorAll('#toolTabs [data-tab]'));
    var button = selectedButton || buttons.find(function (item) {
      return item.getAttribute('data-tab') === tabId;
    });
    if (!button) return;

    NG.State.data.activeTab = tabId;
    buttons.forEach(function (item) {
      var selected = item === button;
      item.classList.toggle('active', selected);
      if (selected) item.setAttribute('aria-current', 'page');
      else item.removeAttribute('aria-current');
    });

    document.querySelectorAll('.tab-pane').forEach(function (pane) {
      pane.classList.toggle('active', pane.id === 'tab-' + tabId);
    });

    var icon = button.querySelector('.kit-card-icon');
    var label = button.querySelector('.kit-card-label');
    var currentIcon = document.getElementById('toolCurrentIcon');
    currentIcon.innerHTML = '';
    if (icon) {
      var svg = icon.querySelector('svg');
      if (svg) currentIcon.appendChild(svg.cloneNode(true));
      else currentIcon.textContent = icon.textContent;
    }
    document.getElementById('toolCurrentTitle').textContent = label ? label.textContent : 'Ferramenta';
    document.getElementById('kitHome').classList.add('hidden');
    document.getElementById('toolView').classList.remove('hidden');
    document.getElementById('toolView').setAttribute('data-tool', tabId);
    syncViewButtons();
  }

  function backToKit() {
    var view = document.getElementById('toolView');
    if (!view || view.classList.contains('hidden')) return;
    view.classList.add('hidden');
    document.getElementById('kitHome').classList.remove('hidden');
    var buttons = document.querySelectorAll('#toolTabs [data-tab]');
    buttons.forEach(function (button) {
      if (button.getAttribute('data-tab') === NG.State.data.activeTab) button.focus();
    });
  }

  function showToolHelp() {
    var tabId = NG.State.data.activeTab;
    var button = document.querySelector('#toolTabs [data-tab="' + tabId + '"]');
    var label = button && button.querySelector('.kit-card-label');
    var title = document.getElementById('toolHelpTitle');
    var content = document.getElementById('toolHelpContent');
    title.textContent = 'Ajuda: ' + (label ? label.textContent : 'Ferramenta');
    content.innerHTML = '';

    var entries = TOOL_HELP[tabId] || [];
    entries.forEach(function (entry) {
      var item = document.createElement('div');
      item.className = 'tool-help-item';
      var heading = document.createElement('strong');
      heading.textContent = entry[0];
      var description = document.createElement('p');
      description.textContent = entry[1];
      item.appendChild(heading);
      item.appendChild(description);
      content.appendChild(item);
    });
    document.getElementById('toolHelpModal').classList.remove('hidden');
  }

  function showToast(msg) {
    var container = document.getElementById('toastContainer');
    var el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 2700);
  }

  function showConfirm(title, message, onYes) {
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmMessage').textContent = message;
    confirmCallback = onYes;
    document.getElementById('confirmModal').classList.remove('hidden');
  }

  function hideConfirm() {
    document.getElementById('confirmModal').classList.add('hidden');
    confirmCallback = null;
  }

  function getTargetIndices(applyAllCheckboxId) {
    var chk = applyAllCheckboxId ? document.getElementById(applyAllCheckboxId) : null;
    if (chk && chk.checked) return [0, 1, 2, 3, 4];
    return [NG.State.data.selectedFinger];
  }

  function currentNail() {
    return NG.State.data.nails[NG.State.data.selectedFinger];
  }

  function syncUndoRedoButtons() {
    document.getElementById('btnUndo').disabled = NG.State.data.undoStack.length === 0;
    document.getElementById('btnRedo').disabled = NG.State.data.redoStack.length === 0;
  }

  function syncViewButtons() {
    var mode = NG.State.data.viewMode;
    document.querySelectorAll('.view-btn').forEach(function (b) {
      var selected = b.getAttribute('data-view') === mode;
      b.classList.toggle('active', selected);
      b.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });
    document.getElementById('zoomNav').classList.toggle('hidden', mode !== 'zoom');

    var ctaZoom = document.getElementById('btnToggleZoomQuick');
    var ctaAlbum = document.getElementById('btnSaveToAlbum');
    var hint = document.getElementById('stageHint');

    if (mode === 'open') {
      hint.textContent = NG.State.data.editBothHands
        ? 'As duas mãos estão conectadas: cada mudança vale para ambas.'
        : 'Escolha qualquer unha em uma das mãos para personalizar.';
      ctaZoom.textContent = '🔍 Pintar este Dedo de Perto';
      ctaZoom.classList.remove('hidden');
      ctaAlbum.classList.remove('hidden');
    } else {
      var handName = NG.State.data.activeHand === 0 ? 'esquerda' : 'direita';
      var fname = NG.State.FINGER_NAMES[NG.State.data.selectedFinger];
      document.getElementById('zoomFingerTitle').textContent = fname + ' • mão ' + handName;
      hint.textContent = NG.State.data.activeTab === 'brushes'
        ? 'Arraste sobre a unha para pintar ou aplicar glitter!'
        : 'Personalize esta unha de perto. Use os botões para trocar de dedo.';
      ctaZoom.textContent = '✋ Voltar para as Duas Mãos';
      ctaZoom.classList.remove('hidden');
      ctaAlbum.classList.add('hidden');
    }
  }

  function syncHandButtons() {
    var active = NG.State.data.activeHand;
    document.querySelectorAll('#handSwitch [data-hand]').forEach(function (btn) {
      var selected = Number(btn.getAttribute('data-hand')) === active;
      btn.classList.toggle('active', selected);
      btn.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });

    var both = document.getElementById('btnMirrorHands');
    both.classList.toggle('active', !!NG.State.data.editBothHands);
    both.setAttribute('aria-pressed', NG.State.data.editBothHands ? 'true' : 'false');
    both.textContent = NG.State.data.editBothHands ? '🔗 Editando as duas' : '🔗 Editar as duas';
    both.title = NG.State.data.editBothHands
      ? 'As alterações estão sendo aplicadas nas duas mãos. Clique para editar separadamente.'
      : 'Copiar a mão atual para a outra e manter as duas sincronizadas.';
    var copyBtn = document.getElementById('btnCopyHand');
    copyBtn.textContent = active === 0 ? '📋 Copiar para direita' : '📋 Copiar para esquerda';
  }

  function syncFingerPills() {
    var sel = NG.State.data.selectedFinger;
    document.querySelectorAll('#fingerPills .finger-pill').forEach(function (b) {
      var selected = Number(b.getAttribute('data-finger')) === sel;
      b.classList.toggle('active', selected);
      b.setAttribute('aria-selected', selected ? 'true' : 'false');
      b.setAttribute('tabindex', selected ? '0' : '-1');
    });
    var handName = NG.State.data.activeHand === 0 ? 'esquerda' : 'direita';
    document.getElementById('zoomFingerTitle').textContent = NG.State.FINGER_NAMES[sel] + ' • mão ' + handName;
  }

  function renderShapeTab() {
    var grid = document.getElementById('shapeGrid');
    var nail = currentNail();
    grid.innerHTML = '';

    NG.Shapes.NAIL_SHAPES.forEach(function (shp) {
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'shape-card' + (nail.shape === shp.id ? ' active' : '');
      card.title = shp.desc;

      var c = document.createElement('canvas');
      c.width = 48;
      c.height = 56;
      var ctx = c.getContext('2d');
      ctx.translate(24, 48);
      ctx.scale(0.18, 0.18);
      ctx.translate(-NG.Shapes.NAIL_CANVAS.cx, -NG.Shapes.NAIL_CANVAS.baseY);
      NG.Shapes.traceNailPath(ctx, shp.id, 'media', 0);
      ctx.fillStyle = nail.shape === shp.id ? '#ff85c0' : '#fbcfe8';
      ctx.fill();
      ctx.strokeStyle = '#6b21a8';
      ctx.lineWidth = 7;
      ctx.stroke();

      var label = document.createElement('span');
      label.textContent = shp.name;
      card.appendChild(c);
      card.appendChild(label);

      card.addEventListener('click', function () {
        NG.State.pushHistory();
        getTargetIndices('chkShapeAll').forEach(function (idx) {
          NG.State.data.nails[idx].shape = shp.id;
          NG.State.markNailDirty(idx);
        });
        NG.Audio.select();
        syncAllControls();
      });
      grid.appendChild(card);
    });

    document.querySelectorAll('#lengthRow [data-length]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-length') === nail.length);
    });
    document.querySelectorAll('#finishRow [data-finish]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-finish') === nail.finish);
    });
  }

  function renderColorTab() {
    var wrap = document.getElementById('colorCategories');
    var nail = currentNail();
    wrap.innerHTML = '';
    var freePicker = document.getElementById('freeColorPicker');
    var applyFreeColor = document.getElementById('btnApplyFreeColor');
    if (nail.baseType === 'solid') freePicker.value = nail.solidColor;
    applyFreeColor.style.backgroundColor = freePicker.value;
    applyFreeColor.style.color = '#33223f';

    NG.State.COLOR_CATEGORIES.forEach(function (cat) {
      var title = document.createElement('div');
      title.className = 'color-cat-title';
      title.textContent = cat.title;
      wrap.appendChild(title);

      var grid = document.createElement('div');
      grid.className = 'color-swatches-grid';
      cat.colors.forEach(function (hex) {
        var sw = document.createElement('button');
        sw.type = 'button';
        sw.className = 'color-swatch' + (nail.baseType === 'solid' && nail.solidColor.toLowerCase() === hex.toLowerCase() ? ' active' : '');
        sw.style.background = hex;
        sw.title = hex;
        sw.addEventListener('click', function () {
          applySolidColor(hex);
        });
        grid.appendChild(sw);
      });
      wrap.appendChild(grid);
    });
  }

  function applySolidColor(hex) {
    NG.State.pushHistory();
    getTargetIndices('chkColorAll').forEach(function (idx) {
      NG.State.data.nails[idx].baseType = 'solid';
      NG.State.data.nails[idx].solidColor = hex;
      NG.State.markNailDirty(idx);
    });
    document.getElementById('freeColorPicker').value = hex;
    NG.Audio.pop();
    syncAllControls();
  }

  function gradientStopsCss(gradient) {
    var stops = (gradient.stops || []).slice().sort(function (a, b) { return a.pos - b.pos; });
    return stops.map(function (stop) {
      var position = Math.max(0, Math.min(100, Math.round(Number(stop.pos) * 100)));
      return stop.color + ' ' + position + '%';
    }).join(', ');
  }

  function gradientCssBackground(gradient) {
    // O mapa representa sempre a sequência horizontal de cores.
    // A direção escolhida é aplicada apenas pelo renderizador da unha.
    return 'linear-gradient(90deg, ' + gradientStopsCss(gradient) + ')';
  }

  function renderGradientPreviews(gradient) {
    var bar = document.getElementById('gradPreviewBar');
    bar.style.background = gradientCssBackground(gradient);

    var canvas = document.getElementById('gradNailPreview');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var nail = currentNail();
    var metrics = NG.Shapes.getNailMetrics(nail.shape, nail.length);
    var scale = Math.min(
      (canvas.width - 24) / (metrics.hw * 2.65),
      (canvas.height - 28) / (metrics.bodyH + 58)
    );

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.translate(canvas.width / 2, canvas.height - 12);
    ctx.scale(scale, scale);
    ctx.translate(-metrics.cx, -metrics.baseY);

    NG.Shapes.traceNailPath(ctx, nail.shape, nail.length, 0);
    ctx.save();
    ctx.clip();
    NG.NailRenderer.applyGradientFill(ctx, gradient, metrics);
    ctx.fillRect(0, 0, NG.Shapes.NAIL_CANVAS.w, NG.Shapes.NAIL_CANVAS.h);
    ctx.restore();

    NG.Shapes.traceNailPath(ctx, nail.shape, nail.length, 0);
    ctx.strokeStyle = NG.State.getSkinTone().line;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();

    var descriptions = {
      'linear-v': 'As cores descem do topo até a base.',
      'linear-h': 'As cores passam de um lado ao outro.',
      diagonal: 'As cores atravessam a unha na diagonal.',
      radial: 'A mistura começa no centro e se espalha.'
    };
    document.getElementById('gradPreviewDescription').textContent =
      descriptions[gradient.type] || descriptions['linear-v'];
  }

  function interpolateGradientColor(a, b, amount) {
    function toRgb(hex) {
      var value = String(hex || '#000000').replace('#', '');
      if (value.length === 3) value = value.split('').map(function (c) { return c + c; }).join('');
      var number = parseInt(value, 16);
      return [(number >> 16) & 255, (number >> 8) & 255, number & 255];
    }
    var ca = toRgb(a);
    var cb = toRgb(b);
    var rgb = ca.map(function (value, index) {
      return Math.round(value + (cb[index] - value) * amount);
    });
    return '#' + rgb.map(function (value) {
      return value.toString(16).padStart(2, '0');
    }).join('');
  }

  function normalizeGradientStops(gradient) {
    if (!gradient || !Array.isArray(gradient.stops)) return;
    gradient.stops.forEach(function (stop) {
      stop.pos = Math.max(0, Math.min(1, Number(stop.pos) || 0));
    });
    gradient.stops.sort(function (a, b) { return a.pos - b.pos; });
    var minGap = 0.025;
    for (var i = 1; i < gradient.stops.length; i++) {
      gradient.stops[i].pos = Math.max(gradient.stops[i].pos, gradient.stops[i - 1].pos + minGap);
    }
    var overflow = gradient.stops[gradient.stops.length - 1].pos - 1;
    if (overflow > 0) {
      for (var j = 0; j < gradient.stops.length; j++) {
        gradient.stops[j].pos = Math.max(0, gradient.stops[j].pos - overflow);
      }
    }
  }

  function updateGradientMapVisuals(gradient) {
    var spectrum = document.getElementById('gradMapSpectrum');
    if (spectrum) spectrum.style.background = gradientCssBackground(gradient);
    var handles = document.getElementById('gradMapHandles');
    if (!handles) return;

    Array.prototype.forEach.call(handles.querySelectorAll('[data-grad-index]'), function (marker) {
      var index = Number(marker.getAttribute('data-grad-index'));
      var stop = gradient.stops[index];
      if (!stop) return;
      marker.style.left = (stop.pos * 100) + '%';
      marker.setAttribute('aria-valuenow', String(Math.round(stop.pos * 100 + 0.000001)));
      marker.setAttribute('aria-label', 'Cor ' + (index + 1) + ', ' + Math.round(stop.pos * 100 + 0.000001) + ' por cento');
      marker.title = 'Cor ' + (index + 1) + ' · ' + Math.round(stop.pos * 100 + 0.000001) + '%';
      var dot = marker.querySelector('.gradient-map-handle-color');
      if (dot) dot.style.background = stop.color;
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-grad-position]'), function (output) {
      var stop = gradient.stops[Number(output.getAttribute('data-grad-position'))];
      if (stop) output.textContent = Math.round(stop.pos * 100 + 0.000001) + '%';
    });
  }

  function setGradientStopPosition(gradient, index, clientX) {
    var track = document.getElementById('gradMapTrack');
    if (!track || !gradient.stops[index]) return;
    var rect = track.getBoundingClientRect();
    if (!rect.width) return;

    var requested = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    var minGap = 0.035;
    var min = index === 0 ? 0 : gradient.stops[index - 1].pos + minGap;
    var max = index === gradient.stops.length - 1 ? 1 : gradient.stops[index + 1].pos - minGap;
    var nextPosition = Math.round(Math.max(min, Math.min(max, requested)) * 1000) / 1000;
    if (nextPosition === gradient.stops[index].pos) return;

    gradient.stops[index].pos = nextPosition;
    updateGradientMapVisuals(gradient);
    applyCurrentGradient(false);
  }

  function addBalancedGradientStop() {
    var gradient = currentNail().gradient;
    normalizeGradientStops(gradient);
    var stops = gradient.stops;
    if (stops.length >= 5) return false;

    var bestIndex = -1;
    var bestGap = 0;
    for (var i = 0; i < stops.length - 1; i++) {
      var gap = stops[i + 1].pos - stops[i].pos;
      if (gap > bestGap) {
        bestGap = gap;
        bestIndex = i;
      }
    }
    if (bestIndex < 0 || bestGap < 0.07) return false;

    var left = stops[bestIndex];
    var right = stops[bestIndex + 1];
    var position = Math.round(((left.pos + right.pos) / 2) * 1000) / 1000;
    var color = interpolateGradientColor(left.color, right.color, 0.5);
    NG.State.pushHistory();
    stops.splice(bestIndex + 1, 0, { color: color, pos: position });
    return true;
  }

  function applyGradientToTargets(sourceGradient) {
    NG.State.pushHistory();
    getTargetIndices('chkGradAll').forEach(function (idx) {
      var target = NG.State.data.nails[idx];
      target.baseType = 'gradient';
      target.gradient = NG.State.cloneData(sourceGradient);
      NG.State.markNailDirty(idx);
    });
    NG.Audio.magic();
    syncAllControls();
  }

  function renderSavedGradients() {
    var grid = document.getElementById('savedGradientsGrid');
    if (!grid) return;
    grid.innerHTML = '';
    var saved = NG.State.getCustomGradients();

    if (!saved.length) {
      var empty = document.createElement('p');
      empty.className = 'gradient-saved-empty';
      empty.textContent = 'Seus degradês salvos aparecerão aqui.';
      grid.appendChild(empty);
      return;
    }

    saved.forEach(function (item) {
      var card = document.createElement('div');
      card.className = 'gradient-saved-card';

      var apply = document.createElement('button');
      apply.type = 'button';
      apply.className = 'gradient-saved-apply';
      apply.title = 'Usar o degradê ' + item.name;

      var chip = document.createElement('span');
      chip.className = 'gradient-saved-chip';
      chip.style.background = gradientCssBackground(item);

      var name = document.createElement('strong');
      name.textContent = item.name;
      apply.appendChild(chip);
      apply.appendChild(name);
      apply.addEventListener('click', function () {
        applyGradientToTargets(item);
      });

      var remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'gradient-saved-delete';
      remove.textContent = '×';
      remove.title = 'Excluir ' + item.name;
      remove.setAttribute('aria-label', 'Excluir degradê ' + item.name);
      remove.addEventListener('click', function () {
        NG.State.deleteCustomGradient(item.id);
        renderSavedGradients();
        showToast('Degradê removido da coleção.');
      });

      card.appendChild(apply);
      card.appendChild(remove);
      grid.appendChild(card);
    });
  }

  function renderGradientTab() {
    var nail = currentNail();
    var grad = nail.gradient;
    if (!grad || !Array.isArray(grad.stops) || grad.stops.length < 2) {
      nail.gradient = {
        type: 'linear-v',
        stops: [{ color: '#ff85c0', pos: 0 }, { color: '#93c5fd', pos: 1 }]
      };
      grad = nail.gradient;
    }
    normalizeGradientStops(grad);
    document.getElementById('gradCountLabel').textContent = grad.stops.length + ' / 5';
    document.getElementById('btnAddGradStop').disabled = grad.stops.length >= 5;
    renderGradientPreviews(grad);

    var mapHandles = document.getElementById('gradMapHandles');
    mapHandles.innerHTML = '';
    var colorList = document.getElementById('gradColorsList');
    colorList.innerHTML = '';

    grad.stops.forEach(function (stop, index) {
      var marker = document.createElement('button');
      marker.type = 'button';
      marker.className = 'gradient-map-handle';
      marker.setAttribute('data-grad-index', String(index));
      marker.style.left = (stop.pos * 100) + '%';
      marker.setAttribute('aria-valuemin', '0');
      marker.setAttribute('aria-valuemax', '100');
      marker.setAttribute('aria-valuenow', String(Math.round(stop.pos * 100 + 0.000001)));
      marker.setAttribute('aria-label', 'Cor ' + (index + 1) + ', ' + Math.round(stop.pos * 100 + 0.000001) + ' por cento');
      marker.title = 'Cor ' + (index + 1) + ' · ' + Math.round(stop.pos * 100 + 0.000001) + '%';

      var markerColor = document.createElement('span');
      markerColor.className = 'gradient-map-handle-color';
      markerColor.style.background = stop.color;
      marker.appendChild(markerColor);

      marker.addEventListener('pointerdown', function (ev) {
        ev.preventDefault();
        NG.State.pushHistory();
        syncUndoRedoButtons();
        marker.setPointerCapture(ev.pointerId);
        marker.dataset.dragging = 'true';
      });
      marker.addEventListener('pointermove', function (ev) {
        if (marker.dataset.dragging !== 'true') return;
        setGradientStopPosition(grad, index, ev.clientX);
      });
      function finishGradientDrag() {
        marker.dataset.dragging = 'false';
      }
      marker.addEventListener('pointerup', finishGradientDrag);
      marker.addEventListener('pointercancel', finishGradientDrag);
      marker.addEventListener('lostpointercapture', finishGradientDrag);
      mapHandles.appendChild(marker);

      var row = document.createElement('div');
      row.className = 'gradient-color-row';

      var number = document.createElement('span');
      number.className = 'gradient-color-number';
      number.textContent = String(index + 1).padStart(2, '0');

      var color = document.createElement('input');
      color.type = 'color';
      color.className = 'gradient-stop-color';
      color.value = stop.color;
      color.setAttribute('aria-label', 'Escolher a Cor ' + (index + 1));
      wireHistoryTransaction(color, 'gradient-color-' + index);
      color.addEventListener('input', function () {
        stop.color = color.value;
        applyCurrentGradient(false);
      });

      var colorName = document.createElement('span');
      colorName.className = 'gradient-color-name';
      colorName.textContent = 'Cor ' + (index + 1);

      var positionLabel = document.createElement('output');
      positionLabel.className = 'gradient-color-position';
      positionLabel.setAttribute('data-grad-position', String(index));
      positionLabel.textContent = Math.round(stop.pos * 100 + 0.000001) + '%';

      var deleteButton = document.createElement('button');
      deleteButton.type = 'button';
      deleteButton.className = 'gradient-stop-delete';
      deleteButton.textContent = '×';
      deleteButton.disabled = grad.stops.length <= 2;
      deleteButton.title = 'Remover Cor ' + (index + 1);
      deleteButton.setAttribute('aria-label', 'Remover Cor ' + (index + 1));
      deleteButton.addEventListener('click', function () {
        if (grad.stops.length <= 2) return;
        NG.State.pushHistory();
        grad.stops.splice(index, 1);
        applyCurrentGradient(false);
        renderGradientTab();
        NG.Audio.pop();
      });

      row.appendChild(number);
      row.appendChild(color);
      row.appendChild(colorName);
      row.appendChild(positionLabel);
      row.appendChild(deleteButton);
      colorList.appendChild(row);
    });

    updateGradientMapVisuals(grad);

    document.querySelectorAll('#gradTypeRow [data-gtype]').forEach(function (button) {
      var selected = button.getAttribute('data-gtype') === grad.type;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', selected ? 'true' : 'false');
    });

    var presetGrid = document.getElementById('gradPresetsGrid');
    presetGrid.innerHTML = '';
    NG.State.GRADIENT_PRESETS.forEach(function (preset) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'grad-preset-btn';

      var chip = document.createElement('div');
      chip.className = 'grad-preset-chip';
      chip.style.background = gradientCssBackground(preset);

      var name = document.createElement('span');
      name.textContent = preset.name;
      button.appendChild(chip);
      button.appendChild(name);
      button.addEventListener('click', function () {
        applyGradientToTargets(preset);
      });
      presetGrid.appendChild(button);
    });

    renderSavedGradients();
  }

  function applyCurrentGradient(recordHistory) {
    if (recordHistory) NG.State.pushHistory();
    var sourceGradient = NG.State.cloneData(currentNail().gradient);

    getTargetIndices('chkGradAll').forEach(function (idx) {
      var nail = NG.State.data.nails[idx];
      nail.baseType = 'gradient';
      // Preserva o objeto em edição para manter as referências dos marcadores e seletores.
      if (idx !== NG.State.data.selectedFinger) {
        nail.gradient = NG.State.cloneData(sourceGradient);
      }
      NG.State.markNailDirty(idx);
    });

    updateGradientMapVisuals(sourceGradient);
    renderGradientPreviews(sourceGradient);
    syncUndoRedoButtons();
  }

  function renderFrenchTab() {
    var nail = currentNail();
    var fr = nail.french;

    document.querySelectorAll('#frenchStyleGrid [data-fstyle]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-fstyle') === fr.style);
    });
    document.querySelectorAll('#frenchFillRow [data-ffill]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-ffill') === fr.fillType);
    });

    document.getElementById('frenchColorSection').classList.toggle('hidden', fr.fillType === 'pattern');
    document.getElementById('frenchPatternSection').classList.toggle('hidden', fr.fillType !== 'pattern');
    document.getElementById('frenchColorPicker').value = fr.color;
    document.getElementById('chkFrenchGlitterLine').checked = !!fr.glitterBorder;

    var fSw = document.getElementById('frenchSwatches');
    fSw.innerHTML = '';
    ['#ffffff', '#fce7f3', '#ff4fa3', '#f4c430', '#cbd5e1', '#1e1b4b', '#4a2511'].forEach(function (col) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'mini-swatch' + (fr.color.toLowerCase() === col ? ' active' : '');
      b.style.background = col;
      b.addEventListener('click', function () {
        NG.State.pushHistory();
        getTargetIndices('chkFrenchAll').forEach(function (idx) {
          NG.State.data.nails[idx].french.color = col;
          if (NG.State.data.nails[idx].french.style === 'nenhuma') {
            NG.State.data.nails[idx].french.style = 'classica';
          }
          NG.State.markNailDirty(idx);
        });
        NG.Audio.pop();
        syncAllControls();
      });
      fSw.appendChild(b);
    });

    var bSw = document.getElementById('frenchBorderSwatches');
    bSw.innerHTML = '';
    ['#f4c430', '#cbd5e1', '#ff5ca8', '#ffffff', '#38bdf8'].forEach(function (col) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'mini-swatch' + (fr.borderColor.toLowerCase() === col ? ' active' : '');
      b.style.background = col;
      b.addEventListener('click', function () {
        NG.State.pushHistory();
        getTargetIndices('chkFrenchAll').forEach(function (idx) {
          NG.State.data.nails[idx].french.borderColor = col;
          NG.State.data.nails[idx].french.glitterBorder = true;
          NG.State.markNailDirty(idx);
        });
        NG.Audio.sparkle();
        syncAllControls();
      });
      bSw.appendChild(b);
    });

    var pRow = document.getElementById('frenchPatternList');
    pRow.innerHTML = '';
    NG.State.getAllPatterns().forEach(function (pat) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mini-pat-btn' + (fr.patternId === pat.id ? ' active' : '');
      var img = document.createElement('img');
      img.src = pat.dataUrl;
      img.width = 36;
      img.height = 36;
      img.alt = pat.name;
      img.style.borderRadius = '6px';
      img.style.display = 'block';
      btn.appendChild(img);
      btn.addEventListener('click', function () {
        NG.State.pushHistory();
        getTargetIndices('chkFrenchAll').forEach(function (idx) {
          NG.State.data.nails[idx].french.patternId = pat.id;
          NG.State.data.nails[idx].french.fillType = 'pattern';
          if (NG.State.data.nails[idx].french.style === 'nenhuma') {
            NG.State.data.nails[idx].french.style = 'classica';
          }
          NG.State.markNailDirty(idx);
        });
        NG.Audio.pop();
        syncAllControls();
      });
      pRow.appendChild(btn);
    });
  }

  function renderPatternTab() {
    var nail = currentNail();
    var gal = document.getElementById('patternGallery');
    gal.innerHTML = '';

    NG.State.getAllPatterns().forEach(function (pat) {
      var card = document.createElement('button');
      card.type = 'button';
      var isAct = nail.patternLayer.enabled && nail.patternLayer.patternId === pat.id;
      card.className = 'gallery-card' + (isAct ? ' active' : '');

      var c = document.createElement('canvas');
      c.width = 58;
      c.height = 58;
      var cCtx = c.getContext('2d');
      var img = NG.NailRenderer.getPatternImage(pat, function (loadedImg) {
        cCtx.clearRect(0, 0, 58, 58);
        cCtx.drawImage(loadedImg, 0, 0, 58, 58);
      });
      if (img) cCtx.drawImage(img, 0, 0, 58, 58);

      var nm = document.createElement('span');
      nm.textContent = pat.name;
      card.appendChild(c);
      card.appendChild(nm);

      card.addEventListener('click', function () {
        NG.State.pushHistory();
        getTargetIndices('chkPatternAll').forEach(function (idx) {
          NG.State.data.nails[idx].patternLayer.enabled = true;
          NG.State.data.nails[idx].patternLayer.patternId = pat.id;
          NG.State.markNailDirty(idx);
        });
        NG.Audio.pop();
        syncAllControls();
      });
      gal.appendChild(card);
    });

    document.getElementById('patScale').value = String(nail.patternLayer.scale);
    document.getElementById('patRotation').value = String(nail.patternLayer.rotation);
    document.getElementById('patOpacity').value = String(nail.patternLayer.opacity);
  }

  function renderBrushTab() {
    var br = NG.State.data.brush;
    document.querySelectorAll('#brushGrid [data-brush]').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-brush') === br.type);
    });
    document.getElementById('brushColorPicker').value = br.color;
    document.getElementById('brushSize').value = String(br.size);
    document.getElementById('brushSizeVal').textContent = String(br.size);
    document.getElementById('brushDensity').value = String(br.density);

    var sw = document.getElementById('brushSwatches');
    sw.innerHTML = '';
    ['#ffd700', '#ffffff', '#ff3e8a', '#a855f7', '#38bdf8', '#22c55e', '#4a2511', '#111827'].forEach(function (col) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'mini-swatch' + (br.color.toLowerCase() === col ? ' active' : '');
      btn.style.background = col;
      btn.addEventListener('click', function () {
        br.color = col;
        document.getElementById('brushColorPicker').value = col;
        NG.Audio.select();
        renderBrushTab();
      });
      sw.appendChild(btn);
    });
  }

  function renderStickerTab() {
    var gal = document.getElementById('stickerGallery');
    gal.innerHTML = '';
    var selDefId = NG.State.data.selectedStickerDefId;

    NG.State.getAllStickers().forEach(function (def) {
      var card = document.createElement('button');
      card.type = 'button';
      card.className = 'gallery-card' + (selDefId === def.id ? ' active' : '');

      var c = document.createElement('canvas');
      c.width = 58;
      c.height = 58;
      var cCtx = c.getContext('2d');
      cCtx.translate(29, 29);
      NG.NailRenderer.renderStickerGraphic(cCtx, def, 20, 0);

      var nm = document.createElement('span');
      nm.textContent = def.name;
      card.appendChild(c);
      card.appendChild(nm);

      card.addEventListener('click', function () {
        NG.State.data.selectedStickerDefId = def.id;
        placeStickerOnCurrentNail(def.id);
        renderStickerTab();
      });
      gal.appendChild(card);
    });
  }

  function placeStickerOnCurrentNail(defId, nx, ny) {
    NG.State.pushHistory();
    var idx = NG.State.data.selectedFinger;
    var nail = NG.State.data.nails[idx];
    var m = NG.Shapes.getNailMetrics(nail.shape, nail.length);
    var placed = {
      id: 'pl_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      stickerDefId: defId,
      x: nx != null ? nx : m.cx,
      y: ny != null ? ny : (m.topY + m.baseY) * 0.52,
      scale: 0.56,
      rotation: 0,
      flipX: false
    };
    nail.stickers.push(placed);
    NG.State.data.selectedPlacedStickerId = placed.id;
    NG.State.markNailDirty(idx);
    NG.Audio.sticker();
    syncStickerInspector();
    syncUndoRedoButtons();
  }

  function syncStickerInspector() {
    var box = document.getElementById('stickerInspector');
    var selId = NG.State.data.selectedPlacedStickerId;
    var nail = currentNail();
    var found = null;
    if (selId) {
      for (var i = 0; i < nail.stickers.length; i++) {
        if (nail.stickers[i].id === selId) { found = nail.stickers[i]; break; }
      }
    }
    if (!found) {
      box.classList.add('hidden');
      return;
    }
    box.classList.remove('hidden');
    document.getElementById('selStickerScale').value = String(found.scale || 0.55);
    document.getElementById('selStickerRot').value = String(found.rotation || 0);
  }

  function renderHandTab() {
    var skinRow = document.getElementById('skinToneRow');
    skinRow.innerHTML = '';
    NG.State.SKIN_TONES.forEach(function (sk) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'skin-btn' + (NG.State.data.skinToneId === sk.id ? ' active' : '');
      btn.style.background = 'linear-gradient(135deg, ' + sk.highlight + ', ' + sk.base + ', ' + sk.shadow + ')';
      btn.title = sk.name;
      btn.addEventListener('click', function () {
        NG.State.pushHistory();
        NG.State.data.skinToneId = sk.id;
        NG.State.markAllDirty();
        NG.Audio.pop();
        syncAllControls();
      });
      skinRow.appendChild(btn);
    });

    var bdGrid = document.getElementById('backdropGrid');
    bdGrid.innerHTML = '';
    NG.State.BACKDROPS.forEach(function (bd) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'backdrop-btn' + (NG.State.data.backdropId === bd.id ? ' active' : '');
      btn.style.background = 'linear-gradient(135deg, ' + bd.c1 + ', ' + bd.c2 + ')';
      if (bd.dark) btn.style.color = '#ffffff';
      btn.textContent = bd.name;
      btn.addEventListener('click', function () {
        NG.State.pushHistory();
        NG.State.data.backdropId = bd.id;
        NG.Audio.pop();
        renderHandTab();
        syncUndoRedoButtons();
      });
      bdGrid.appendChild(btn);
    });
  }

  function renderAlbumModal() {
    var grid = document.getElementById('albumGrid');
    grid.innerHTML = '';
    var album = NG.State.data.album;
    if (!album.length) {
      grid.innerHTML = '<p class="helper-text">Nenhuma criação salva ainda. Clique em "Salvar criação atual"!</p>';
      return;
    }
    album.forEach(function (item) {
      var card = document.createElement('div');
      card.className = 'album-card';
      var img = document.createElement('img');
      img.src = item.thumb;
      img.alt = item.name;
      var title = document.createElement('strong');
      title.style.fontSize = '0.78rem';
      title.textContent = item.name;

      var ops = document.createElement('div');
      ops.className = 'album-card-actions';

      var loadBtn = document.createElement('button');
      loadBtn.type = 'button';
      loadBtn.className = 'mini-btn primary-soft';
      loadBtn.textContent = 'Abrir';
      loadBtn.addEventListener('click', function () {
        NG.State.pushHistory();
        if (item.hands && item.hands.length === 2) {
          NG.State.data.hands = NG.State.cloneData(item.hands);
        } else {
          var legacyDesign = Array.isArray(item.nails)
            ? NG.State.cloneData(item.nails)
            : [0, 1, 2, 3, 4].map(function (idx) { return NG.State.createDefaultNail(idx); });
          NG.State.data.hands[0].nails = NG.State.cloneData(legacyDesign);
          NG.State.data.hands[1].nails = NG.State.cloneData(legacyDesign);
        }
        NG.State.data.activeHand = 0;
        NG.State.data.viewMode = 'open';
        NG.State.data.editBothHands = false;
        NG.State.data.skinToneId = item.skinToneId || 'pessego';
        NG.State.data.backdropId = item.backdropId || 'salon_pink';
        NG.State.markAllDirty();
        NG.Audio.magic();
        syncAllControls();
        document.getElementById('albumModal').classList.add('hidden');
        showToast('Visual carregado do álbum!');
      });

      var delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'mini-btn danger-soft';
      delBtn.textContent = '🗑️';
      delBtn.addEventListener('click', function () {
        showConfirm('Excluir do Álbum', 'Deseja apagar "' + item.name + '" do álbum?', function () {
          NG.State.deleteAlbumEntry(item.id);
          renderAlbumModal();
          showToast('Item removido do álbum.');
        });
      });

      ops.appendChild(loadBtn);
      ops.appendChild(delBtn);
      card.appendChild(img);
      card.appendChild(title);
      card.appendChild(ops);
      grid.appendChild(card);
    });
  }

  function applySurpriseIdea() {
    NG.State.pushHistory();
    var shapesPool = ['squoval', 'amendoada', 'bailarina', 'stiletto', 'oval', 'redonda'];
    var pickShape = shapesPool[Math.floor(Math.random() * shapesPool.length)];
    var pickLen = ['media', 'longa'][Math.floor(Math.random() * 2)];
    var theme = Math.floor(Math.random() * 3);

    for (var i = 0; i < 5; i++) {
      var n = NG.State.data.nails[i];
      n.shape = pickShape;
      n.length = pickLen;
      n.finish = 'brilhante';
      n.strokes = [];
      n.stickers = [];

      if (theme === 0) {
        // Tema Vaquinha + Glitter Dourado (homenagem à imagem de referência!)
        n.patternLayer.enabled = false;
        if (i === 0 || i === 4) {
          n.baseType = 'solid';
          n.solidColor = '#ffffff';
          n.patternLayer = { enabled: true, patternId: 'pat_vaquinha', scale: 0.95, rotation: 0, opacity: 1 };
          n.french.style = 'nenhuma';
        } else if (i === 2) {
          n.baseType = 'solid';
          n.solidColor = '#d97706';
          n.french = { style: 'nenhuma', fillType: 'solid', color: '#ffffff', patternId: 'pat_vaquinha', glitterBorder: false, borderColor: '#f4c430' };
          n.strokes.push({ type: 'glitter_chunky', color: '#fde047', size: 30, density: 1, seed: 77, points: [{ x: 200, y: 310 }, { x: 200, y: 365 }, { x: 200, y: 255 }] });
        } else {
          n.baseType = 'solid';
          n.solidColor = '#ebc7b7';
          n.french = { style: 'classica', fillType: 'pattern', color: '#ffffff', patternId: 'pat_vaquinha', glitterBorder: true, borderColor: '#f4c430' };
        }
      } else if (theme === 1) {
        // Tema Arco-Íris Unicórnio com Degradê + Estrelas
        n.baseType = 'gradient';
        n.gradient = NG.State.cloneData(NG.State.GRADIENT_PRESETS[(i + 1) % NG.State.GRADIENT_PRESETS.length]);
        n.patternLayer.enabled = i % 2 === 0;
        n.patternLayer.patternId = 'pat_estrelas';
        n.french.style = 'nenhuma';
        if (i === 2 || i === 3) {
          n.stickers.push({ id: 'sur_' + i, stickerDefId: i === 2 ? 'stk_butterfly' : 'stk_star_gold', x: 200, y: 315, scale: 0.6, rotation: 0, flipX: false });
        }
      } else {
        // Tema Nude Chique com Corações e Strass
        n.baseType = 'solid';
        n.solidColor = i % 2 === 0 ? '#f7e4da' : '#ffc2d9';
        n.patternLayer.enabled = false;
        n.french = { style: i === 1 || i === 3 ? 'coracao_ponta' : 'classica', fillType: 'solid', color: '#ff3e8a', patternId: 'pat_poa', glitterBorder: true, borderColor: '#ffffff' };
        if (i === 0 || i === 2) {
          n.stickers.push({ id: 'sur_' + i, stickerDefId: 'stk_diamond', x: 200, y: 365, scale: 0.52, rotation: 0, flipX: false });
        }
      }
    }
    NG.State.data.selectedPlacedStickerId = null;
    NG.State.markAllDirty();
    NG.Audio.magic();
    syncAllControls();
    showToast(NG.State.data.editBothHands ? '✨ Ideia mágica aplicada nas duas mãos!' : '✨ Ideia mágica aplicada nas cinco unhas desta mão!');
  }

  function syncAllControls() {
    syncHandButtons();
    syncFingerPills();
    syncViewButtons();
    syncUndoRedoButtons();
    syncStickerInspector();
    renderShapeTab();
    renderColorTab();
    renderGradientTab();
    renderFrenchTab();
    renderPatternTab();
    renderBrushTab();
    renderStickerTab();
    renderHandTab();
  }

  function init(captureCanvasFn) {
    // Fechar modais por botão, clique no fundo ou tecla Escape.
    document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        document.getElementById(btn.getAttribute('data-close-modal')).classList.add('hidden');
      });
    });

    document.querySelectorAll('.modal-backdrop').forEach(function (backdrop) {
      backdrop.addEventListener('click', function (ev) {
        if (ev.target !== backdrop) return;
        if (backdrop.id === 'confirmModal') hideConfirm();
        else backdrop.classList.add('hidden');
      });
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      var openModals = Array.prototype.slice.call(document.querySelectorAll('.modal-backdrop:not(.hidden)'));
      if (!openModals.length) {
        backToKit();
        return;
      }
      var currentModal = openModals[openModals.length - 1];
      if (currentModal.id === 'confirmModal') hideConfirm();
      else currentModal.classList.add('hidden');
      ev.preventDefault();
    });

    document.getElementById('confirmCloseBtn').addEventListener('click', hideConfirm);
    document.getElementById('confirmCancelBtn').addEventListener('click', hideConfirm);
    document.getElementById('confirmOkBtn').addEventListener('click', function () {
      var cb = confirmCallback;
      hideConfirm();
      if (cb) cb();
    });

    // Kit principal: ao escolher uma categoria, a própria sidebar vira a ferramenta.
    document.getElementById('toolTabs').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-tab]');
      if (!btn) return;
      openToolCategory(btn.getAttribute('data-tab'), btn);
      NG.Audio.select();
    });

    document.getElementById('btnBackToKit').addEventListener('click', backToKit);
    document.getElementById('btnToolHelp').addEventListener('click', showToolHelp);

    document.getElementById('toolTabs').addEventListener('keydown', function (ev) {
      var current = ev.target.closest('[data-tab]');
      if (!current) return;
      var buttons = Array.prototype.slice.call(document.querySelectorAll('#toolTabs [data-tab]'));
      var index = buttons.indexOf(current);
      var next = index;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') next = (index + 1) % buttons.length;
      else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') next = (index + buttons.length - 1) % buttons.length;
      else if (ev.key === 'Home') next = 0;
      else if (ev.key === 'End') next = buttons.length - 1;
      else return;
      ev.preventDefault();
      buttons[next].focus();
    });

    // Visões da mão
    document.querySelectorAll('.view-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        NG.State.data.viewMode = btn.getAttribute('data-view');
        NG.State.data.selectedPlacedStickerId = null;
        NG.Audio.pop();
        syncViewButtons();
        syncStickerInspector();
      });
    });

    document.getElementById('btnToggleZoomQuick').addEventListener('click', function () {
      NG.State.data.viewMode = NG.State.data.viewMode === 'zoom' ? 'open' : 'zoom';
      NG.Audio.pop();
      syncViewButtons();
      syncStickerInspector();
    });

    document.getElementById('btnZoomForBrush').addEventListener('click', function () {
      NG.State.data.viewMode = 'zoom';
      NG.Audio.pop();
      syncViewButtons();
    });

    // Seleção e sincronização das duas mãos
    document.getElementById('handSwitch').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-hand]');
      if (!btn) return;
      NG.State.data.activeHand = Number(btn.getAttribute('data-hand'));
      NG.State.data.selectedPlacedStickerId = null;
      NG.Audio.select();
      syncAllControls();
    });

    document.getElementById('btnCopyHand').addEventListener('click', function () {
      var source = NG.State.data.activeHand;
      var target = 1 - source;
      var sourceName = source === 0 ? 'esquerda' : 'direita';
      var targetName = target === 0 ? 'esquerda' : 'direita';
      showConfirm('Copiar mão', 'Copiar os cinco designs da mão ' + sourceName + ' para a mão ' + targetName + '?', function () {
        NG.State.pushHistory();
        NG.State.copyHand(source, target);
        NG.Audio.magic();
        syncAllControls();
        showToast('Os cinco designs foram copiados para a outra mão!');
      });
    });

    document.getElementById('btnMirrorHands').addEventListener('click', function () {
      if (NG.State.data.editBothHands) {
        NG.State.data.editBothHands = false;
        NG.Audio.select();
        syncAllControls();
        showToast('Edição separada ativada.');
        return;
      }
      NG.State.pushHistory();
      NG.State.copyHand(NG.State.data.activeHand, 1 - NG.State.data.activeHand);
      NG.State.data.editBothHands = true;
      NG.Audio.magic();
      syncAllControls();
      showToast('As mãos estão iguais e serão editadas juntas!');
    });

    document.getElementById('btnCopyFingerOther').addEventListener('click', function () {
      var sourceHand = NG.State.data.activeHand;
      var targetHand = 1 - sourceHand;
      var idx = NG.State.data.selectedFinger;
      NG.State.pushHistory();
      NG.State.hands[targetHand].nails[idx] = NG.State.cloneData(NG.State.hands[sourceHand].nails[idx]);
      NG.State.hands[targetHand].nails[idx].index = idx;
      NG.State.markNailDirty(idx, targetHand);
      NG.Audio.magic();
      syncAllControls();
      showToast('O dedo foi copiado para a outra mão!');
    });

    // Dedos
    document.getElementById('fingerPills').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-finger]');
      if (!btn) return;
      NG.State.data.selectedFinger = Number(btn.getAttribute('data-finger'));
      NG.State.data.selectedPlacedStickerId = null;
      NG.Audio.select();
      syncAllControls();
    });

    document.getElementById('fingerPills').addEventListener('keydown', function (ev) {
      var current = ev.target.closest('[data-finger]');
      if (!current) return;
      var buttons = Array.prototype.slice.call(document.querySelectorAll('#fingerPills .finger-pill'));
      var index = buttons.indexOf(current);
      var next = index;
      if (ev.key === 'ArrowRight' || ev.key === 'ArrowDown') next = (index + 1) % buttons.length;
      else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowUp') next = (index + buttons.length - 1) % buttons.length;
      else if (ev.key === 'Home') next = 0;
      else if (ev.key === 'End') next = buttons.length - 1;
      else return;
      ev.preventDefault();
      buttons[next].focus();
      buttons[next].click();
    });

    document.getElementById('btnPrevFinger').addEventListener('click', function () {
      NG.State.data.selectedFinger = (NG.State.data.selectedFinger + 4) % 5;
      NG.State.data.selectedPlacedStickerId = null;
      NG.Audio.select();
      syncAllControls();
    });

    document.getElementById('btnNextFinger').addEventListener('click', function () {
      NG.State.data.selectedFinger = (NG.State.data.selectedFinger + 1) % 5;
      NG.State.data.selectedPlacedStickerId = null;
      NG.Audio.select();
      syncAllControls();
    });

    // Operações rápidas nas unhas
    document.getElementById('btnApplyAll').addEventListener('click', function () {
      NG.State.pushHistory();
      var src = NG.State.cloneData(currentNail());
      for (var i = 0; i < 5; i++) {
        NG.State.data.nails[i] = NG.State.cloneData(src);
        NG.State.data.nails[i].index = i;
      }
      NG.State.markAllDirty();
      NG.Audio.magic();
      syncAllControls();
      showToast(NG.State.data.editBothHands ? '✨ Os cinco dedos das duas mãos ficaram iguais!' : '✨ Os cinco dedos desta mão ficaram iguais!');
    });

    document.getElementById('btnCopyFinger').addEventListener('click', function () {
      var srcIdx = NG.State.data.selectedFinger;
      document.getElementById('copySourceName').textContent = NG.State.FINGER_NAMES[srcIdx];
      var box = document.getElementById('copyTargets');
      box.innerHTML = '';
      NG.State.FINGER_NAMES.forEach(function (nm, idx) {
        if (idx === srcIdx) return;
        var lbl = document.createElement('label');
        lbl.className = 'copy-check';
        var chk = document.createElement('input');
        chk.type = 'checkbox';
        chk.value = String(idx);
        chk.checked = true;
        lbl.appendChild(chk);
        lbl.appendChild(document.createTextNode(nm));
        box.appendChild(lbl);
      });
      document.getElementById('copyModal').classList.remove('hidden');
    });

    document.getElementById('btnConfirmCopy').addEventListener('click', function () {
      var checks = document.querySelectorAll('#copyTargets input:checked');
      NG.State.pushHistory();
      var src = NG.State.cloneData(currentNail());
      checks.forEach(function (c) {
        var idx = Number(c.value);
        NG.State.data.nails[idx] = NG.State.cloneData(src);
        NG.State.data.nails[idx].index = idx;
        NG.State.markNailDirty(idx);
      });
      document.getElementById('copyModal').classList.add('hidden');
      NG.Audio.magic();
      syncAllControls();
      showToast('Unha copiada com sucesso!');
    });

    document.getElementById('btnClearNail').addEventListener('click', function () {
      var fname = NG.State.FINGER_NAMES[NG.State.data.selectedFinger];
      showConfirm('Limpar Unha', 'Deseja limpar toda a pintura e adesivos do dedo ' + fname + '?', function () {
        NG.State.pushHistory();
        var idx = NG.State.data.selectedFinger;
        var keepShape = NG.State.data.nails[idx].shape;
        var keepLen = NG.State.data.nails[idx].length;
        NG.State.data.nails[idx] = NG.State.createDefaultNail(idx);
        NG.State.data.nails[idx].shape = keepShape;
        NG.State.data.nails[idx].length = keepLen;
        NG.State.data.selectedPlacedStickerId = null;
        NG.State.markNailDirty(idx);
        NG.Audio.pop();
        syncAllControls();
        showToast('Unha limpinha!');
      });
    });

    document.getElementById('btnResetAll').addEventListener('click', function () {
      var resetBoth = NG.State.data.editBothHands;
      showConfirm(
        resetBoth ? 'Recomeçar as duas mãos' : 'Recomeçar esta mão',
        resetBoth ? 'Quer limpar as dez unhas das duas mãos?' : 'Quer limpar as cinco unhas desta mão?',
        function () {
        NG.State.pushHistory();
        for (var i = 0; i < 5; i++) {
          NG.State.data.nails[i] = NG.State.createDefaultNail(i);
        }
        NG.State.data.selectedPlacedStickerId = null;
        NG.State.markAllDirty();
        NG.Audio.pop();
        syncAllControls();
        showToast(resetBoth ? 'As duas mãos estão prontas para um novo design!' : 'Esta mão está pronta para um novo design!');
        }
      );
    });

    // Undo / Redo / Som / Ideia Mágica
    document.getElementById('btnUndo').addEventListener('click', function () {
      if (NG.State.undo()) {
        NG.Audio.pop();
        syncAllControls();
      }
    });
    document.getElementById('btnRedo').addEventListener('click', function () {
      if (NG.State.redo()) {
        NG.Audio.pop();
        syncAllControls();
      }
    });
    document.getElementById('btnSound').addEventListener('click', function () {
      var on = NG.Audio.toggle();
      document.getElementById('soundIcon').textContent = on ? '🔊' : '🔇';
      document.getElementById('btnSound').setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.getElementById('btnSurprise').addEventListener('click', applySurpriseIdea);

    // Aba Formato: comprimento e acabamento
    document.getElementById('lengthRow').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-length]');
      if (!btn) return;
      NG.State.pushHistory();
      var len = btn.getAttribute('data-length');
      getTargetIndices('chkShapeAll').forEach(function (idx) {
        NG.State.data.nails[idx].length = len;
        NG.State.markNailDirty(idx);
      });
      NG.Audio.select();
      syncAllControls();
    });

    document.getElementById('finishRow').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-finish]');
      if (!btn) return;
      NG.State.pushHistory();
      var fin = btn.getAttribute('data-finish');
      getTargetIndices('chkShapeAll').forEach(function (idx) {
        NG.State.data.nails[idx].finish = fin;
        NG.State.markNailDirty(idx);
      });
      NG.Audio.select();
      syncAllControls();
    });

    // Aba Cores: cor livre
    document.getElementById('btnApplyFreeColor').addEventListener('click', function () {
      applySolidColor(document.getElementById('freeColorPicker').value);
    });
    document.getElementById('freeColorPicker').addEventListener('input', function (ev) {
      // A cor escolhida aparece no botão como prévia; só é aplicada ao tocar em Aplicar Cor.
      var applyBtn = document.getElementById('btnApplyFreeColor');
      applyBtn.style.backgroundColor = ev.target.value;
      applyBtn.style.color = '#33223f';
    });

    // Aba Degradê
    document.getElementById('btnAddGradStop').addEventListener('click', function () {
      if (currentNail().gradient.stops.length >= 5) return;
      if (!addBalancedGradientStop()) return;
      applyCurrentGradient(false);
      renderGradientTab();
      NG.Audio.pop();
    });

    document.getElementById('btnInvertGrad').addEventListener('click', function () {
      NG.State.pushHistory();
      var gradient = currentNail().gradient;
      gradient.stops.reverse().forEach(function (stop) {
        stop.pos = Math.round((1 - stop.pos) * 1000) / 1000;
      });
      applyCurrentGradient(false);
      renderGradientTab();
      NG.Audio.pop();
    });

    document.getElementById('gradTypeRow').addEventListener('click', function (ev) {
      var button = ev.target.closest('[data-gtype]');
      if (!button) return;
      NG.State.pushHistory();
      currentNail().gradient.type = button.getAttribute('data-gtype');
      applyCurrentGradient(false);
      renderGradientTab();
      NG.Audio.select();
    });

    document.getElementById('btnSaveGradient').addEventListener('click', function () {
      var nameInput = document.getElementById('gradSaveName');
      var name = nameInput.value.trim();
      if (!name) {
        showToast('Digite um nome para salvar este degradê.');
        nameInput.focus();
        return;
      }
      var gradient = currentNail().gradient;
      var saved = NG.State.addCustomGradient({
        name: name,
        type: gradient.type,
        stops: gradient.stops
      });
      nameInput.value = '';
      renderSavedGradients();
      NG.Audio.magic();
      showToast('Degradê "' + saved.name + '" salvo na sua coleção!');
    });

    document.getElementById('gradSaveName').addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') document.getElementById('btnSaveGradient').click();
    });

    // Aba Francesinha
    document.getElementById('frenchStyleGrid').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-fstyle]');
      if (!btn) return;
      NG.State.pushHistory();
      var sty = btn.getAttribute('data-fstyle');
      getTargetIndices('chkFrenchAll').forEach(function (idx) {
        NG.State.data.nails[idx].french.style = sty;
        NG.State.markNailDirty(idx);
      });
      NG.Audio.pop();
      syncAllControls();
    });

    document.getElementById('frenchFillRow').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-ffill]');
      if (!btn) return;
      NG.State.pushHistory();
      var ft = btn.getAttribute('data-ffill');
      getTargetIndices('chkFrenchAll').forEach(function (idx) {
        NG.State.data.nails[idx].french.fillType = ft;
        if (NG.State.data.nails[idx].french.style === 'nenhuma') {
          NG.State.data.nails[idx].french.style = 'classica';
        }
        NG.State.markNailDirty(idx);
      });
      NG.Audio.select();
      syncAllControls();
    });

    wireHistoryTransaction(document.getElementById('frenchColorPicker'), 'french-color');
    document.getElementById('frenchColorPicker').addEventListener('input', function (ev) {
      getTargetIndices('chkFrenchAll').forEach(function (idx) {
        NG.State.data.nails[idx].french.color = ev.target.value;
        if (NG.State.data.nails[idx].french.style === 'nenhuma') {
          NG.State.data.nails[idx].french.style = 'classica';
        }
        NG.State.markNailDirty(idx);
      });
    });

    document.getElementById('chkFrenchGlitterLine').addEventListener('change', function (ev) {
      NG.State.pushHistory();
      getTargetIndices('chkFrenchAll').forEach(function (idx) {
        NG.State.data.nails[idx].french.glitterBorder = ev.target.checked;
        if (ev.target.checked && NG.State.data.nails[idx].french.style === 'nenhuma') {
          NG.State.data.nails[idx].french.style = 'classica';
        }
        NG.State.markNailDirty(idx);
      });
      if (ev.target.checked) NG.Audio.sparkle();
      syncAllControls();
    });

    // Aba Estampas
    document.getElementById('btnOpenPatternStudio').addEventListener('click', function () {
      NG.PatternStudio.open();
    });

    document.getElementById('btnRemovePattern').addEventListener('click', function () {
      NG.State.pushHistory();
      getTargetIndices('chkPatternAll').forEach(function (idx) {
        NG.State.data.nails[idx].patternLayer.enabled = false;
        NG.State.markNailDirty(idx);
      });
      NG.Audio.pop();
      syncAllControls();
    });

    ['patScale', 'patRotation', 'patOpacity'].forEach(function (id) {
      wireHistoryTransaction(document.getElementById(id), 'pattern-' + id);
      document.getElementById(id).addEventListener('input', function (ev) {
        var val = Number(ev.target.value);
        getTargetIndices('chkPatternAll').forEach(function (idx) {
          var pl = NG.State.data.nails[idx].patternLayer;
          if (id === 'patScale') pl.scale = val;
          if (id === 'patRotation') pl.rotation = val;
          if (id === 'patOpacity') pl.opacity = val;
          NG.State.markNailDirty(idx);
        });
      });
    });

    // Aba Pincéis
    document.getElementById('brushGrid').addEventListener('click', function (ev) {
      var btn = ev.target.closest('[data-brush]');
      if (!btn) return;
      NG.State.data.brush.type = btn.getAttribute('data-brush');
      NG.Audio.select();
      renderBrushTab();
    });

    document.getElementById('brushColorPicker').addEventListener('input', function (ev) {
      NG.State.data.brush.color = ev.target.value;
    });

    document.getElementById('brushSize').addEventListener('input', function (ev) {
      NG.State.data.brush.size = Number(ev.target.value);
      document.getElementById('brushSizeVal').textContent = String(NG.State.data.brush.size);
    });

    document.getElementById('brushDensity').addEventListener('input', function (ev) {
      NG.State.data.brush.density = Number(ev.target.value);
    });

    document.getElementById('btnClearStrokes').addEventListener('click', function () {
      NG.State.pushHistory();
      var idx = NG.State.data.selectedFinger;
      NG.State.data.nails[idx].strokes = [];
      NG.State.markNailDirty(idx);
      NG.Audio.pop();
      syncUndoRedoButtons();
      showToast('Pintura de pincel removida desta unha!');
    });

    // Aba Adesivos & Inspetor
    document.getElementById('btnOpenStickerStudio').addEventListener('click', function () {
      NG.StickerStudio.open();
    });

    function withSelectedSticker(fn) {
      var selId = NG.State.data.selectedPlacedStickerId;
      var idx = NG.State.data.selectedFinger;
      var nail = NG.State.data.nails[idx];
      for (var i = 0; i < nail.stickers.length; i++) {
        if (nail.stickers[i].id === selId) {
          fn(nail.stickers[i], i, nail);
          NG.State.markNailDirty(idx);
          return;
        }
      }
    }

    wireHistoryTransaction(document.getElementById('selStickerScale'), 'sticker-scale');
    wireHistoryTransaction(document.getElementById('selStickerRot'), 'sticker-rotation');
    document.getElementById('selStickerScale').addEventListener('input', function (ev) {
      withSelectedSticker(function (st) { st.scale = Number(ev.target.value); });
    });
    document.getElementById('selStickerRot').addEventListener('input', function (ev) {
      withSelectedSticker(function (st) { st.rotation = Number(ev.target.value); });
    });
    document.getElementById('btnSelStickerFlip').addEventListener('click', function () {
      NG.State.pushHistory();
      withSelectedSticker(function (st) { st.flipX = !st.flipX; });
      NG.Audio.pop();
      syncUndoRedoButtons();
    });
    document.getElementById('btnSelStickerDup').addEventListener('click', function () {
      NG.State.pushHistory();
      withSelectedSticker(function (st, i, nail) {
        var copy = NG.State.cloneData(st);
        copy.id = 'pl_' + Date.now();
        copy.x = Math.min(265, st.x + 18);
        copy.y = Math.max(190, st.y - 18);
        nail.stickers.push(copy);
        NG.State.data.selectedPlacedStickerId = copy.id;
      });
      NG.Audio.sticker();
      syncStickerInspector();
      syncUndoRedoButtons();
    });
    document.getElementById('btnSelStickerDel').addEventListener('click', function () {
      NG.State.pushHistory();
      withSelectedSticker(function (st, i, nail) {
        nail.stickers.splice(i, 1);
        NG.State.data.selectedPlacedStickerId = null;
      });
      NG.Audio.pop();
      syncStickerInspector();
      syncUndoRedoButtons();
    });

    // Foto Polaroid PNG
    function takePhoto() {
      var dataUrl = captureCanvasFn();
      document.getElementById('photoPreviewImg').src = dataUrl;
      document.getElementById('btnDownloadPng').href = dataUrl;
      NG.Audio.camera();
      document.getElementById('photoModal').classList.remove('hidden');
    }
    document.getElementById('btnPhoto').addEventListener('click', takePhoto);

    // Álbum
    function saveCurrentToAlbum() {
      if (NG.State.data.album.length >= 18) {
        showToast('Seu álbum está cheio. Apague uma criação antes de salvar outra.');
        return;
      }
      var thumb = captureCanvasFn(true);
      var entry = {
        id: 'alb_' + Date.now(),
        name: 'Design #' + (NG.State.data.album.length + 1),
        thumb: thumb,
        hands: NG.State.cloneData(NG.State.data.hands),
        skinToneId: NG.State.data.skinToneId,
        backdropId: NG.State.data.backdropId
      };
      if (!NG.State.saveAlbumEntry(entry)) {
        showToast('Seu álbum está cheio. Apague uma criação antes de salvar outra.');
        return;
      }
      NG.Audio.magic();
      renderAlbumModal();
      showToast('📸 Design salvo no seu Álbum!');
    }

    document.getElementById('btnAlbum').addEventListener('click', function () {
      renderAlbumModal();
      document.getElementById('albumModal').classList.remove('hidden');
    });
    document.getElementById('btnSaveCurrentAlbum').addEventListener('click', saveCurrentToAlbum);
    document.getElementById('btnSaveToAlbum').addEventListener('click', saveCurrentToAlbum);

    // Inicializa estúdios criativos
    NG.PatternStudio.init(function (newPat) {
      NG.State.pushHistory();
      getTargetIndices('chkPatternAll').forEach(function (idx) {
        var layer = NG.State.data.nails[idx].patternLayer;
        layer.enabled = true;
        layer.patternId = newPat.id;
        layer.scale = Number(newPat.defaultScale) || 0.45;
        layer.rotation = 0;
        layer.opacity = 1;
        NG.State.markNailDirty(idx);
      });
      syncAllControls();
      showToast('🎨 Estampa "' + newPat.name + '" salva e aplicada!');
    });

    NG.StickerStudio.init(function (newStk) {
      NG.State.data.selectedStickerDefId = newStk.id;
      placeStickerOnCurrentNail(newStk.id);
      syncAllControls();
      showToast('⭐ Adesivo "' + newStk.name + '" salvo e colado na unha!');
    });

    syncAllControls();
  }

  NG.UI = {
    init: init,
    showToast: showToast,
    showConfirm: showConfirm,
    syncAllControls: syncAllControls,
    syncStickerInspector: syncStickerInspector,
    syncUndoRedoButtons: syncUndoRedoButtons,
    placeStickerOnCurrentNail: placeStickerOnCurrentNail
  };
})(window.NailGame = window.NailGame || {});
