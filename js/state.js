(function (NG) {
  'use strict';

  var STORAGE_PATTERNS = 'nail_studio_custom_patterns_v1';
  var STORAGE_STICKERS = 'nail_studio_custom_stickers_v1';
  var STORAGE_ALBUM    = 'nail_studio_album_v1';
  var STORAGE_GRADIENTS = 'nail_studio_custom_gradients_v1';
  var memoryFallback = {};

  function safeGet(key, fallbackVal) {
    try {
      var raw = window.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallbackVal;
    } catch (e) {
      return memoryFallback[key] || fallbackVal;
    }
  }

  function safeSet(key, val) {
    memoryFallback[key] = val;
    try {
      window.localStorage.setItem(key, JSON.stringify(val));
    } catch (e) {
      // Ambiente offline com restrição de localStorage usa memória local sem erro
    }
  }

  var FINGER_NAMES = ['Dedão', 'Indicador', 'Médio', 'Anelar', 'Mindinho'];

  var SKIN_TONES = [
    { id: 'porcelana', name: 'Clarinho',  base: '#fbd6c6', shadow: '#ebb09b', deepShadow: '#d48b73', highlight: '#ffede5', blush: 'rgba(244, 143, 157, 0.20)', line: '#613328', fold: '#b56e59' },
    { id: 'pessego',   name: 'Pêssego',   base: '#f4be9f', shadow: '#df9572', deepShadow: '#c1724e', highlight: '#ffdcc7', blush: 'rgba(235, 120, 120, 0.18)', line: '#542a20', fold: '#a85f40' },
    { id: 'dourado',   name: 'Dourado',   base: '#dea079', shadow: '#c27950', deepShadow: '#9e5834', highlight: '#f3c19e', blush: 'rgba(218, 102, 92, 0.15)',  line: '#492418', fold: '#8f4c2c' },
    { id: 'caramelo',  name: 'Caramelo',  base: '#bd7c55', shadow: '#9c5b37', deepShadow: '#7b4021', highlight: '#d69b75', blush: 'rgba(192, 82, 74, 0.14)',   line: '#3a1a10', fold: '#72381c' },
    { id: 'chocolate', name: 'Chocolate', base: '#8c5339', shadow: '#6c3923', deepShadow: '#4f2514', highlight: '#a97054', blush: 'rgba(165, 72, 68, 0.12)',   line: '#2a120a', fold: '#4b2212' },
    { id: 'ebano',     name: 'Ébano',     base: '#5d3423', shadow: '#412013', deepShadow: '#2b1209', highlight: '#7c4c38', blush: 'rgba(130, 58, 56, 0.12)',   line: '#1c0a04', fold: '#2e1309' }
  ];

  var COLOR_CATEGORIES = [
    {
      title: '🤍 Neutros, Nudes & Clássicos',
      colors: [
        '#ffffff', '#fff5f7', '#f7e4da', '#ebc7b7', '#dfae98', '#c89b84',
        '#e8dcd3', '#d6c3b6', '#b89f93', '#8c7268', '#523a34', '#221c22'
      ]
    },
    {
      title: '🍬 Pastéis Doces',
      colors: [
        '#ffc2d9', '#ffd8be', '#fff1a8', '#c8f7d4', '#bde6ff', '#dcc7ff'
      ]
    },
    {
      title: '🌈 Vibrantes & Divertidas',
      colors: [
        '#ff3e8a', '#ff6b4a', '#ffbe0b', '#2ec4b6', '#3a86ff', '#8338ec'
      ]
    },
    {
      title: '💎 Luxo, Metálicos & Neon',
      colors: [
        '#f4c430', '#cbd5e1', '#e879f9', '#38bdf8', '#a3e635', '#be123c'
      ]
    }
  ];

  var GRADIENT_PRESETS = [
    { name: 'Algodão Doce',    type: 'linear-v', stops: [{ color: '#ff85c0', pos: 0 }, { color: '#93c5fd', pos: 1 }] },
    { name: 'Pôr do Sol',      type: 'linear-v', stops: [{ color: '#ff4d6d', pos: 0 }, { color: '#ffb703', pos: 0.5 }, { color: '#fff3b0', pos: 1 }] },
    { name: 'Sereia Mágica',   type: 'diagonal', stops: [{ color: '#2dd4bf', pos: 0 }, { color: '#60a5fa', pos: 0.5 }, { color: '#c084fc', pos: 1 }] },
    { name: 'Unicórnio 4 Cores', type: 'linear-v', stops: [{ color: '#ff66b2', pos: 0 }, { color: '#facc15', pos: 0.35 }, { color: '#5eead4', pos: 0.68 }, { color: '#a855f7', pos: 1 }] },
    { name: 'Baby Boomer Nude', type: 'linear-v', stops: [{ color: '#ffffff', pos: 0 }, { color: '#f9d8cf', pos: 0.48 }, { color: '#ebb6a5', pos: 1 }] },
    { name: 'Aura Mágica',     type: 'radial',   stops: [{ color: '#ff4fa3', pos: 0 }, { color: '#fbcfe8', pos: 0.6 }, { color: '#ffffff', pos: 1 }] }
  ];

  var BACKDROPS = [
    { id: 'salon_pink', name: 'Salão Rosa',       c1: '#ffe4f2', c2: '#f3e8ff', accent: '#f9a8d4' },
    { id: 'cloud_sky',  name: 'Nuvens Azuis',     c1: '#e0f2fe', c2: '#f0fdf4', accent: '#7dd3fc' },
    { id: 'star_night', name: 'Noite Estrelada',  c1: '#311042', c2: '#1e1b4b', accent: '#fde047', dark: true },
    { id: 'marble',     name: 'Mármore Chic',     c1: '#faf8f7', c2: '#ece7e4', accent: '#d6ccc2' },
    { id: 'mint_pop',   name: 'Menta Doce',       c1: '#dcfce7', c2: '#fef9c3', accent: '#6ee7b7' },
    { id: 'glam_gold',  name: 'Festa Dourada',    c1: '#fff7ed', c2: '#fef3c7', accent: '#fbbf24' }
  ];

  /**
   * Gera estampas iniciais em DataURL (100% offline procedural em canvas)
   */
  function createBuiltinPatterns() {
    var list = [];

    function makeTile(id, name, drawFn) {
      var c = document.createElement('canvas');
      c.width = 160;
      c.height = 160;
      var ctx = c.getContext('2d');
      drawFn(ctx, 160);
      list.push({ id: id, name: name, dataUrl: c.toDataURL('image/png'), builtin: true });
    }

    // 1. Vaquinha (inspirada na referência image.webp!)
    makeTile('pat_vaquinha', 'Vaquinha', function (ctx, s) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = '#4a2511';
      var blobs = [
        [24, 28, 22, 16, 0.3], [115, 22, 26, 17, -0.4], [74, 68, 18, 13, 0.7],
        [20, 118, 24, 18, -0.2], [126, 116, 22, 16, 0.4], [76, 142, 14, 10, 0],
        [152, 65, 16, 12, 0.2], [-8, 65, 16, 12, 0.2]
      ];
      blobs.forEach(function (b) {
        ctx.save();
        ctx.translate(b[0], b[1]);
        ctx.rotate(b[4]);
        ctx.beginPath();
        ctx.ellipse(0, 0, b[2], b[3], 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    });

    // 2. Poá Branco (transparente para sobrepor cores)
    makeTile('pat_poa', 'Bolinhas Poá', function (ctx, s) {
      ctx.fillStyle = '#ffffff';
      for (var y = 20; y < s; y += 40) {
        for (var x = 20; x < s; x += 40) {
          var ox = ((y / 40) % 2 === 1) ? 20 : 0;
          ctx.beginPath();
          ctx.arc((x + ox) % s, y, 8, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });

    // 3. Xadrez Pastel
    makeTile('pat_xadrez', 'Xadrez Doce', function (ctx, s) {
      ctx.fillStyle = '#fff5fa';
      ctx.fillRect(0, 0, s, s);
      ctx.fillStyle = 'rgba(255, 133, 192, 0.45)';
      ctx.fillRect(0, 0, s, 40);
      ctx.fillRect(0, 80, s, 40);
      ctx.fillStyle = 'rgba(168, 85, 247, 0.28)';
      ctx.fillRect(0, 0, 40, s);
      ctx.fillRect(80, 0, 40, s);
    });

    // 4. Estrelinhas Douradas (fundo transparente)
    makeTile('pat_estrelas', 'Céu Estrelado', function (ctx, s) {
      ctx.fillStyle = '#fde047';
      var pts = [[30, 30, 14], [110, 26, 11], [72, 82, 16], [28, 130, 10], [126, 122, 13]];
      pts.forEach(function (p) {
        ctx.save();
        ctx.translate(p[0], p[1]);
        NG.Shapes.traceStickerShape(ctx, 'estrela5', p[2]);
        ctx.fill();
        ctx.restore();
      });
    });

    // 5. Florzinhas
    makeTile('pat_flores', 'Florzinhas', function (ctx) {
      var flowers = [[35, 36, '#ff66b2'], [115, 42, '#a855f7'], [75, 115, '#38bdf8'], [140, 130, '#fb7185']];
      flowers.forEach(function (f) {
        ctx.save();
        ctx.translate(f[0], f[1]);
        ctx.fillStyle = f[2];
        NG.Shapes.traceStickerShape(ctx, 'flor', 20);
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    });

    // 6. Corações Fofos
    makeTile('pat_coracoes', 'Corações', function (ctx) {
      var hearts = [[36, 36, '#ff3e8a'], [114, 40, '#ff85c0'], [76, 105, '#e11d74'], [26, 132, '#c084fc']];
      hearts.forEach(function (h) {
        ctx.save();
        ctx.translate(h[0], h[1]);
        ctx.fillStyle = h[2];
        NG.Shapes.traceStickerShape(ctx, 'coracao', 16);
        ctx.fill();
        ctx.restore();
      });
    });

    // 7. Oncinha Chic
    makeTile('pat_oncinha', 'Oncinha', function (ctx, s) {
      ctx.fillStyle = '#f8d5a3';
      ctx.fillRect(0, 0, s, s);
      var spots = [[32, 34], [112, 30], [74, 82], [30, 128], [125, 125]];
      spots.forEach(function (sp) {
        ctx.fillStyle = '#c97b3e';
        ctx.beginPath();
        ctx.ellipse(sp[0], sp[1], 14, 11, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#4a2511';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(sp[0], sp[1], 16, 0.2, 2.5);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sp[0], sp[1], 16, 3.3, 5.6);
        ctx.stroke();
      });
    });

    // 8. Listras Arco-Íris
    makeTile('pat_arcoiris', 'Arco-Íris', function (ctx, s) {
      var cols = ['#ff85c0', '#fdba74', '#fde047', '#86efac', '#93c5fd', '#d8b4fe'];
      var stripeH = s / cols.length;
      cols.forEach(function (col, idx) {
        ctx.fillStyle = col;
        ctx.fillRect(0, idx * stripeH, s, stripeH + 1);
      });
    });

    return list;
  }

  function createBuiltinStickers() {
    return [
      { id: 'stk_heart_pink',  name: 'Coração Rosa',    shape: 'coracao',   fillType: 'solid',    color1: '#ff3e8a', color2: '#ffc2d9', border: 'white', glitter: 'none', builtin: true },
      { id: 'stk_heart_glit',  name: 'Coração Glitter', shape: 'coracao',   fillType: 'gradient', color1: '#ff4fa3', color2: '#a855f7', border: 'gold',  glitter: 'fine', builtin: true },
      { id: 'stk_star_gold',   name: 'Estrela Ouro',    shape: 'estrela5',  fillType: 'gradient', color1: '#fde047', color2: '#f59e0b', border: 'white', glitter: 'fine', builtin: true },
      { id: 'stk_sparkle',     name: 'Brilho Mágico',   shape: 'estrela4',  fillType: 'solid',    color1: '#fff7ae', color2: '#fde047', border: 'gold',  glitter: 'chunky', builtin: true },
      { id: 'stk_diamond',     name: 'Losango Strass',  shape: 'losango',   fillType: 'holo',     color1: '#38bdf8', color2: '#e879f9', border: 'gold',  glitter: 'gem', builtin: true },
      { id: 'stk_moon',        name: 'Lua Encantada',   shape: 'lua',       fillType: 'gradient', color1: '#fef08a', color2: '#c084fc', border: 'white', glitter: 'fine', builtin: true },
      { id: 'stk_flower',      name: 'Florzinha',       shape: 'flor',      fillType: 'dots',     color1: '#ff70a6', color2: '#ffffff', border: 'white', glitter: 'none', builtin: true },
      { id: 'stk_butterfly',   name: 'Borboleta Holo',  shape: 'borboleta', fillType: 'holo',     color1: '#a855f7', color2: '#2dd4bf', border: 'white', glitter: 'chunky', builtin: true },
      { id: 'stk_bow',         name: 'Laço Fofo',       shape: 'laco',      fillType: 'stripes',  color1: '#ff4fa3', color2: '#ffffff', border: 'dark',  glitter: 'none', builtin: true },
      { id: 'stk_crown',       name: 'Coroa Real',      shape: 'coroa',     fillType: 'gradient', color1: '#fcd34d', color2: '#d97706', border: 'dark',  glitter: 'gem', builtin: true },
      { id: 'stk_pearl',       name: 'Pérola Luxo',     shape: 'circulo',   fillType: 'gradient', color1: '#ffffff', color2: '#f3e8ff', border: 'none',  glitter: 'gem', builtin: true },
      { id: 'stk_cloud',       name: 'Nuvem Doce',      shape: 'nuvem',     fillType: 'solid',    color1: '#e0f2fe', color2: '#ffffff', border: 'dark',  glitter: 'none', builtin: true }
    ];
  }

  function createDefaultNail(index) {
    return {
      index: index,
      shape: 'squoval',
      length: 'media',
      finish: 'brilhante',
      baseType: 'solid',
      solidColor: '#f7c5cc',
      gradient: {
        type: 'linear-v',
        stops: [
          { color: '#ff85c0', pos: 0 },
          { color: '#fde047', pos: 0.5 },
          { color: '#60a5fa', pos: 1 }
        ]
      },
      patternLayer: {
        enabled: false,
        patternId: 'pat_vaquinha',
        scale: 0.45,
        rotation: 0,
        opacity: 1
      },
      french: {
        style: 'nenhuma',
        fillType: 'solid',
        color: '#ffffff',
        patternId: 'pat_vaquinha',
        glitterBorder: false,
        borderColor: '#f4c430'
      },
      strokes: [],
      stickers: []
    };
  }

  function cloneData(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function createDefaultHandNails() {
    return [0, 1, 2, 3, 4].map(createDefaultNail);
  }

  var state = {
    viewMode: 'open', // 'open' | 'zoom'
    activeHand: 0, // 0 = esquerda, 1 = direita
    editBothHands: false,
    selectedFinger: 1, // Começa no Indicador (0 = Dedão)
    activeTab: 'shape',
    skinToneId: 'pessego',
    backdropId: 'salon_pink',
    jewelry: {
      ring_heart: false,
      ring_star: false,
      ring_gem: false,
      bracelet: false
    },
    hands: [
      { id: 'left', name: 'Mão esquerda', nails: createDefaultHandNails() },
      { id: 'right', name: 'Mão direita', nails: createDefaultHandNails() }
    ],
    brush: {
      type: 'smooth',
      color: '#ffd700',
      size: 14,
      density: 0.7
    },
    selectedStickerDefId: 'stk_heart_glit',
    selectedPlacedStickerId: null,
    dirtyNails: [
      [true, true, true, true, true],
      [true, true, true, true, true]
    ],
    builtinPatterns: createBuiltinPatterns(),
    customPatterns: safeGet(STORAGE_PATTERNS, []),
    customGradients: Array.isArray(safeGet(STORAGE_GRADIENTS, [])) ? safeGet(STORAGE_GRADIENTS, []) : [],
    builtinStickers: createBuiltinStickers(),
    customStickers: safeGet(STORAGE_STICKERS, []),
    album: safeGet(STORAGE_ALBUM, []),
    undoStack: [],
    redoStack: []
  };

  function resolveNailPath(handIdx, path) {
    var value = state.hands[handIdx].nails;
    for (var i = 0; i < path.length; i++) value = value[path[i]];
    return value;
  }

  // Proxy de edição: quando "Editar as duas mãos juntas" está ligado,
  // qualquer alteração feita em uma unha também é copiada para a outra mão.
  function createNailsProxy(handIdx, path) {
    var target = resolveNailPath(handIdx, path);
    if (!target || typeof target !== 'object') return target;

    return new Proxy(target, {
      get: function (obj, prop, receiver) {
        var value = Reflect.get(obj, prop, receiver);
        if (value && typeof value === 'object') {
          return createNailsProxy(handIdx, path.concat([prop]));
        }
        return value;
      },
      set: function (obj, prop, value) {
        obj[prop] = value;
        if (state.editBothHands) {
          var other = resolveNailPath(1 - handIdx, path);
          other[prop] = value && typeof value === 'object' ? cloneData(value) : value;
        }
        var nailIdx = Number(path.length ? path[0] : NaN);
        if (Number.isInteger(nailIdx) && nailIdx >= 0 && nailIdx < 5) {
          markNailDirty(nailIdx, handIdx);
          if (state.editBothHands) markNailDirty(nailIdx, 1 - handIdx);
        } else {
          markAllDirty();
        }
        return true;
      },
      deleteProperty: function (obj, prop) {
        delete obj[prop];
        if (state.editBothHands) delete resolveNailPath(1 - handIdx, path)[prop];
        var nailIdx = Number(path.length ? path[0] : NaN);
        if (Number.isInteger(nailIdx) && nailIdx >= 0 && nailIdx < 5) {
          markNailDirty(nailIdx, handIdx);
          if (state.editBothHands) markNailDirty(nailIdx, 1 - handIdx);
        }
        return true;
      }
    });
  }

  // Mantém a API antiga (data.nails) como atalho para a mão selecionada.
  // Isso evita quebrar os recursos existentes enquanto o estado real passa a guardar duas mãos.
  Object.defineProperty(state, 'nails', {
    enumerable: true,
    configurable: false,
    get: function () {
      return state.editBothHands ? createNailsProxy(state.activeHand, []) : state.hands[state.activeHand].nails;
    },
    set: function (value) {
      var next = cloneData(value);
      state.hands[state.activeHand].nails = next;
      if (state.editBothHands) state.hands[1 - state.activeHand].nails = cloneData(next);
      markAllDirty();
    }
  });

  function getSnapshot() {
    return cloneData({
      hands: state.hands,
      skinToneId: state.skinToneId,
      backdropId: state.backdropId,
      jewelry: state.jewelry
    });
  }

  function restoreSnapshot(snap) {
    if (snap.hands && snap.hands.length) {
      state.hands = cloneData(snap.hands);
      while (state.hands.length < 2) {
        state.hands.push({
          id: state.hands.length === 0 ? 'left' : 'right',
          name: state.hands.length === 0 ? 'Mão esquerda' : 'Mão direita',
          nails: createDefaultHandNails()
        });
      }
    } else if (snap.nails) {
      // Compatibilidade com criações antigas que guardavam apenas uma mão.
      var legacyNails = cloneData(snap.nails);
      state.hands[0].nails = cloneData(legacyNails);
      state.hands[1].nails = cloneData(legacyNails);
    }
    state.skinToneId = snap.skinToneId;
    state.backdropId = snap.backdropId;
    state.jewelry = cloneData(snap.jewelry || state.jewelry);
    state.selectedPlacedStickerId = null;
    markAllDirty();
  }

  function pushHistory() {
    state.undoStack.push(getSnapshot());
    if (state.undoStack.length > 25) state.undoStack.shift();
    state.redoStack = [];
  }

  function undo() {
    if (!state.undoStack.length) return false;
    state.redoStack.push(getSnapshot());
    var prev = state.undoStack.pop();
    restoreSnapshot(prev);
    return true;
  }

  function redo() {
    if (!state.redoStack.length) return false;
    state.undoStack.push(getSnapshot());
    var next = state.redoStack.pop();
    restoreSnapshot(next);
    return true;
  }

  function getNail(idx, handIdx) {
    var hand = handIdx == null ? state.activeHand : handIdx;
    return state.hands[hand].nails[idx];
  }

  function getNails(handIdx) {
    var hand = handIdx == null ? state.activeHand : handIdx;
    return state.hands[hand].nails;
  }

  function getEditHandIndices() {
    return state.editBothHands ? [0, 1] : [state.activeHand];
  }

  function copyHand(sourceHand, targetHand) {
    var source = state.hands[sourceHand == null ? state.activeHand : sourceHand];
    var targetIdx = targetHand == null ? 1 - (sourceHand == null ? state.activeHand : sourceHand) : targetHand;
    state.hands[targetIdx].nails = cloneData(source.nails);
    markAllDirtyForHand(targetIdx);
  }

  function markAllDirtyForHand(handIdx) {
    state.dirtyNails[handIdx] = [true, true, true, true, true];
  }

  function markNailDirty(idx, handIdx) {
    if (idx < 0 || idx >= 5) return;
    if (handIdx != null) {
      if (!state.dirtyNails[handIdx]) state.dirtyNails[handIdx] = [true, true, true, true, true];
      state.dirtyNails[handIdx][idx] = true;
      return;
    }
    getEditHandIndices().forEach(function (h) {
      if (!state.dirtyNails[h]) state.dirtyNails[h] = [true, true, true, true, true];
      state.dirtyNails[h][idx] = true;
    });
  }

  function markAllDirty() {
    markAllDirtyForHand(0);
    markAllDirtyForHand(1);
  }

  function getAllPatterns() {
    return state.customPatterns.concat(state.builtinPatterns);
  }

  function getPatternById(id) {
    var all = getAllPatterns();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === id) return all[i];
    }
    return all[0] || null;
  }

  function addCustomPattern(patObj) {
    state.customPatterns.unshift(patObj);
    safeSet(STORAGE_PATTERNS, state.customPatterns);
  }

  function getCustomGradients() {
    return state.customGradients;
  }

  function addCustomGradient(gradientObj) {
    var entry = {
      id: 'grad_' + Date.now() + '_' + Math.floor(Math.random() * 100000),
      name: String(gradientObj.name || 'Meu degradê').trim().slice(0, 32),
      type: gradientObj.type || 'linear-v',
      stops: cloneData(gradientObj.stops || [])
    };
    state.customGradients.unshift(entry);
    state.customGradients = state.customGradients.slice(0, 30);
    safeSet(STORAGE_GRADIENTS, state.customGradients);
    return entry;
  }

  function deleteCustomGradient(id) {
    state.customGradients = state.customGradients.filter(function (item) {
      return item.id !== id;
    });
    safeSet(STORAGE_GRADIENTS, state.customGradients);
  }

  function getAllStickers() {
    return state.customStickers.concat(state.builtinStickers);
  }

  function getStickerById(id) {
    var all = getAllStickers();
    for (var i = 0; i < all.length; i++) {
      if (all[i].id === id) return all[i];
    }
    return all[0] || null;
  }

  function addCustomSticker(stkObj) {
    state.customStickers.unshift(stkObj);
    safeSet(STORAGE_STICKERS, state.customStickers);
  }

  function saveAlbumEntry(entry) {
    if (state.album.length >= 18) return false;
    state.album.unshift(entry);
    safeSet(STORAGE_ALBUM, state.album);
    return true;
  }

  function deleteAlbumEntry(id) {
    state.album = state.album.filter(function (a) { return a.id !== id; });
    safeSet(STORAGE_ALBUM, state.album);
  }

  function getSkinTone() {
    for (var i = 0; i < SKIN_TONES.length; i++) {
      if (SKIN_TONES[i].id === state.skinToneId) return SKIN_TONES[i];
    }
    return SKIN_TONES[1];
  }

  function getBackdrop() {
    for (var i = 0; i < BACKDROPS.length; i++) {
      if (BACKDROPS[i].id === state.backdropId) return BACKDROPS[i];
    }
    return BACKDROPS[0];
  }

  NG.State = {
    data: state,
    FINGER_NAMES: FINGER_NAMES,
    SKIN_TONES: SKIN_TONES,
    COLOR_CATEGORIES: COLOR_CATEGORIES,
    GRADIENT_PRESETS: GRADIENT_PRESETS,
    BACKDROPS: BACKDROPS,
    createDefaultNail: createDefaultNail,
    cloneData: cloneData,
    pushHistory: pushHistory,
    undo: undo,
    redo: redo,
    markNailDirty: markNailDirty,
    markAllDirty: markAllDirty,
    markAllDirtyForHand: markAllDirtyForHand,
    getNail: getNail,
    getNails: getNails,
    getEditHandIndices: getEditHandIndices,
    copyHand: copyHand,
    getAllPatterns: getAllPatterns,
    getPatternById: getPatternById,
    addCustomPattern: addCustomPattern,
    getCustomGradients: getCustomGradients,
    addCustomGradient: addCustomGradient,
    deleteCustomGradient: deleteCustomGradient,
    getAllStickers: getAllStickers,
    getStickerById: getStickerById,
    addCustomSticker: addCustomSticker,
    saveAlbumEntry: saveAlbumEntry,
    deleteAlbumEntry: deleteAlbumEntry,
    getSkinTone: getSkinTone,
    getBackdrop: getBackdrop
  };
})(window.NailGame = window.NailGame || {});
