/* WobbleToon main flow:
   pick video -> grab frames at 10 fps -> paint each frame -> stitch back. */
(function () {
  'use strict';

  var FPS = 10;
  var MAX_SECONDS = 20;

  function el(id) { return document.getElementById(id); }
  function on(node, event, fn) { if (node) node.addEventListener(event, fn); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  var fileInput = el('file'), drop = el('drop'), fileInfo = el('fileInfo');
  var orig = el('orig'), worker = el('worker'), soundSrc = el('soundSrc');
  var styleCard = el('styleCard'), resultCard = el('resultCard');
  var tabsEl = el('tabs'), stageChip = el('stageChip');
  var panelStyle = el('panelStyle'), panelFace = el('panelFace'), panelMore = el('panelMore');
  var panelEmoji = el('panelEmoji');
  var preview = el('preview'), effectsBox = el('effects');
  var strength = el('strength'), strengthVal = el('strengthVal');
  var sizeSel = el('size'), keepSound = el('keepSound');
  var makeBtn = el('make'), progressWrap = el('progressWrap');
  var barFill = el('barFill'), status = el('status'), cancelBtn = el('cancel');
  var errorBox = el('error'), resultVideo = el('result');
  var resultInfo = el('resultInfo'), download = el('download'), againBtn = el('again');
  var surpriseBtn = el('surprise'), playgroundToggle = el('playgroundToggle');
  var boomerangToggle = el('boomerang'), comicBtn = el('comicBtn');
  var playgroundCard = el('playgroundCard'), playCanvas = el('playCanvas');
  var playPauseBtn = el('playPause'), frameLabel = el('frameLabel');
  var frameStrip = el('frameStrip'), brushColor = el('brushColor');
  var brushSize = el('brushSize'), stickerRow = el('stickerRow');
  var bubbleText = el('bubbleText'), repaintStyle = el('repaintStyle');
  var stitchBtn = el('stitch');
  var exprRow = el('exprRow'), faceStrength = el('faceStrength');
  var faceStrengthVal = el('faceStrengthVal'), faceSize = el('faceSize');
  var addDetailsBtn = el('addDetails');
  var findFacesBtn = el('findFaces'), placeFaceBtn = el('placeFace');
  var clearFacesBtn = el('clearFaces'), faceInfo = el('faceInfo');
  var trimWrap = el('trimWrap'), trim = el('trim'), trimVal = el('trimVal');
  var styleNameEl = el('styleName'), estimateEl = el('estimate');
  var catRow = el('catRow'), stickyBar = el('stickyBar');
  var stickyLabel = el('stickyLabel'), stickyMake = el('stickyMake');
  var shareBtn = el('shareBtn');
  var fxPrev = el('fxPrev'), fxNext = el('fxNext');
  var exprPrev = el('exprPrev'), exprNext = el('exprNext');
  var emojiFxRow = el('emojiFxRow'), emojiCatRow = el('emojiCatRow');
  var emojiGrid = el('emojiGrid'), emojiInfo = el('emojiInfo');
  var emojiClear = el('emojiClear'), emojiSize = el('emojiSize');
  var emojiSizeVal = el('emojiSizeVal'), emojiQty = el('emojiQty');
  var emojiQtyVal = el('emojiQtyVal');
  var photoWrap = el('photoWrap'), photoStrip = el('photoStrip');
  var photoLeft = el('photoLeft'), photoRight = el('photoRight');
  var photoRemove = el('photoRemove'), addPhotos = el('addPhotos');
  var secPerPhoto = el('secPerPhoto'), secPerPhotoVal = el('secPerPhotoVal');

  var state = {
    url: null, file: null, name: '', rawDuration: 0, duration: 0,
    width: 0, height: 0, effect: 'cartoon',
    busy: false, cancelled: false, resultUrl: null,
    thumbBase: null, previewBase: null,
    frames: [], rawFrames: [], dims: null, finalFrames: [],
    selFrame: 0, playing: false, playTimer: null,
    tool: 'draw', sticker: '⭐', undoStack: [], stripUrls: [],
    expr: 'off', manualFaces: [], manualIsAuto: false, placingFace: false, lastFaces: null,
    startAt: 0, resultBlob: null, resultExt: 'mp4', mode: 'upload', tab: 'style',
    emojiFx: 'off', emojiSel: ['⭐', '❤️', '😍'], emojiCat: 'faces',
    emojiPreviewT: 0, emojiTimer: null,
    sourceType: 'video', photos: [], selPhoto: 0, lastPhotoIdx: -1, addDetails: true
  };

  function showError(msg) {
    if (!errorBox) return;
    errorBox.textContent = msg;
    errorBox.hidden = !msg;
  }
  function setProgress(frac, text) {
    if (barFill) barFill.style.width = Math.round(Math.max(0, Math.min(1, frac)) * 100) + '%';
    if (status && text) status.textContent = text;
  }
  function stamp() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? '0' : '') + n; };
    return '_' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) +
      '_' + p(d.getHours()) + p(d.getMinutes());
  }

  function fmtSize(bytes) {
    if (bytes > 1048576) return (bytes / 1048576).toFixed(1) + ' MB';
    return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  }
  function effectName(id) {
    var list = window.ToonEffects.list;
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].name;
    return id;
  }

  /* ---------- remembered settings ---------- */
  var SETTINGS_KEY = 'wobbletoon-settings';
  function saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify({
        effect: state.effect, expr: state.expr,
        strength: strength ? strength.value : 60,
        faceStrength: faceStrength ? faceStrength.value : 70,
        size: sizeSel ? sizeSel.value : '720',
        keepSound: keepSound ? keepSound.checked : true,
        playground: playgroundToggle ? playgroundToggle.checked : true,
        boomerang: boomerangToggle ? boomerangToggle.checked : false,
        emojiFx: state.emojiFx, emojiSel: state.emojiSel,
        emojiSize: emojiSize ? emojiSize.value : 64,
        emojiQty: emojiQty ? emojiQty.value : 12,
        secPerPhoto: secPerPhoto ? secPerPhoto.value : 1,
        addDetails: state.addDetails
      }));
    } catch (err) { /* private mode, never mind */ }
  }
  function restoreSettings() {
    try {
      var saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || 'null');
      if (!saved) return;
      if (saved.effect) state.effect = saved.effect;
      if (saved.expr) state.expr = saved.expr;
      if (strength && saved.strength != null) {
        strength.value = saved.strength;
        if (strengthVal) strengthVal.textContent = saved.strength;
      }
      if (faceStrength && saved.faceStrength != null) {
        faceStrength.value = saved.faceStrength;
        if (faceStrengthVal) faceStrengthVal.textContent = saved.faceStrength;
      }
      if (sizeSel && saved.size) sizeSel.value = saved.size;
      if (keepSound && saved.keepSound != null) keepSound.checked = saved.keepSound;
      if (playgroundToggle && saved.playground != null) playgroundToggle.checked = saved.playground;
      if (boomerangToggle && saved.boomerang != null) boomerangToggle.checked = saved.boomerang;
      if (saved.emojiFx) state.emojiFx = saved.emojiFx;
      if (saved.emojiSel && saved.emojiSel.length) state.emojiSel = saved.emojiSel;
      if (emojiSize && saved.emojiSize != null) {
        emojiSize.value = saved.emojiSize;
        if (emojiSizeVal) emojiSizeVal.textContent = saved.emojiSize;
      }
      if (saved.addDetails != null) {
        state.addDetails = !!saved.addDetails;
        if (addDetailsBtn) {
          addDetailsBtn.classList.toggle('sel', state.addDetails);
          addDetailsBtn.setAttribute('aria-pressed', String(state.addDetails));
        }
      }
      if (secPerPhoto && saved.secPerPhoto != null) {
        secPerPhoto.value = saved.secPerPhoto;
        if (secPerPhotoVal) secPerPhotoVal.textContent = Number(saved.secPerPhoto).toFixed(1) + 's';
      }
      if (emojiQty && saved.emojiQty != null) {
        emojiQty.value = saved.emojiQty;
        if (emojiQtyVal) emojiQtyVal.textContent = saved.emojiQty;
      }
    } catch (err) { /* ignore */ }
  }

  function updateChrome() {
    var name = effectName(state.effect);
    if (styleNameEl) styleNameEl.textContent = name;
    var exprLabel = '';
    if (state.expr !== 'off' && window.ToonFace) {
      window.ToonFace.expressions.forEach(function (e) {
        if (e.id === state.expr) exprLabel = ' ' + e.emoji;
      });
    }
    if (stickyLabel) stickyLabel.textContent = name + exprLabel;
    if (estimateEl && state.duration) {
      estimateEl.textContent = state.sourceType === 'photos'
        ? state.photos.length + ' photos · ' + state.duration.toFixed(1) + 's'
        : Math.round(state.duration * FPS) + ' frames · ' +
          state.duration.toFixed(1) + 's' +
          (state.startAt > 0 ? ' · from ' + state.startAt.toFixed(1) + 's' : '');
    }
    saveSettings();
  }

  /* ---------- one-pager modes ---------- */
  function setMode(mode, tab) {
    state.mode = mode;
    if (tab) state.tab = tab;
    var edit = mode === 'edit';
    if (drop) drop.hidden = mode !== 'upload';
    if (preview) preview.hidden = !edit;
    if (playCanvas) playCanvas.hidden = mode !== 'play';
    if (resultVideo) resultVideo.hidden = mode !== 'result';
    if (tabsEl) tabsEl.hidden = !edit;
    if (styleCard) styleCard.hidden = mode === 'upload';
    if (panelStyle) panelStyle.hidden = !(edit && state.tab === 'style');
    if (panelFace) panelFace.hidden = !(edit && state.tab === 'face');
    if (panelEmoji) panelEmoji.hidden = !(edit && state.tab === 'emoji');
    if (panelMore) panelMore.hidden = !(edit && state.tab === 'more');
    if (playgroundCard) playgroundCard.hidden = mode !== 'play';
    if (resultCard) resultCard.hidden = mode !== 'result';
    if (stickyBar) stickyBar.hidden = !edit;
    if (stageChip) stageChip.hidden = !edit;
    if (edit && typeof updateFxArrows === 'function') setTimeout(updateFxArrows, 30);
    if (tabsEl) {
      Array.prototype.forEach.call(tabsEl.children, function (b) {
        b.setAttribute('aria-pressed', b.getAttribute('data-tab') === state.tab ? 'true' : 'false');
      });
    }
  }

  /* ---------- style picker ---------- */

  var fxButtons = {};
  function buildEffectButtons() {
    if (!effectsBox || effectsBox.children.length) return;
    window.ToonEffects.list.forEach(function (fx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fx';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', fx.id === state.effect ? 'true' : 'false');
      var cv = document.createElement('canvas');
      cv.width = 240; cv.height = 180;
      var label = document.createElement('span');
      label.textContent = fx.name;
      btn.appendChild(cv);
      btn.appendChild(label);
      btn.addEventListener('click', function () {
        state.effect = fx.id;
        Object.keys(fxButtons).forEach(function (k) {
          fxButtons[k].btn.setAttribute('aria-checked', k === fx.id ? 'true' : 'false');
        });
        updateChrome();
        if (effectsBox) {
          effectsBox.scrollTo({
            left: btn.offsetLeft - effectsBox.clientWidth / 2 + btn.clientWidth / 2,
            behavior: 'smooth'
          });
        }
        renderPreview();
      });
      btn.setAttribute('data-cat', CATEGORIES[fx.id] || 'classic');
      effectsBox.appendChild(btn);
      fxButtons[fx.id] = { btn: btn, canvas: cv };
    });
    buildCatChips();
  }

  var CATEGORIES = {
    cartoon: 'cartoon', comic: 'cartoon', anime: 'cartoon', pop: 'cartoon',
    verse: 'verse', halftone: 'verse', dimension: 'verse', panels: 'verse',
    ghost: 'silly', rainbow: 'silly', kaleido: 'silly', pixel: 'silly', party: 'silly',
    neon: 'classic', sketch: 'classic', thermal: 'classic', glitch: 'classic',
    oldfilm: 'classic', none: 'classic'
  };
  function buildCatChips() {
    if (!catRow || catRow.children.length) return;
    [['all', 'All'], ['cartoon', '🎨 Cartoon'], ['verse', '🕷 Verse'],
     ['silly', '🤪 Silly'], ['classic', '📼 Classic']].forEach(function (pair) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.textContent = pair[1];
      btn.setAttribute('aria-pressed', pair[0] === 'all' ? 'true' : 'false');
      btn.addEventListener('click', function () {
        Array.prototype.forEach.call(catRow.children, function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        Object.keys(fxButtons).forEach(function (k) {
          var show = pair[0] === 'all' || fxButtons[k].btn.getAttribute('data-cat') === pair[0];
          fxButtons[k].btn.style.display = show ? '' : 'none';
        });
        if (effectsBox) effectsBox.scrollLeft = 0;
        setTimeout(updateFxArrows, 30);
      });
      catRow.appendChild(btn);
    });
  }

  function paintedCopy(base, effectId, frame) {
    var copy = new ImageData(new Uint8ClampedArray(base.data), base.width, base.height);
    window.ToonEffects.apply(effectId, copy, Number(strength ? strength.value : 60), frame || 0);
    return copy;
  }

  function paintInto(canvas, base, effectId) {
    if (!canvas || !base) return;
    canvas.width = base.width;
    canvas.height = base.height;
    var ctx = canvas.getContext('2d');
    if (effectId === 'party') {
      /* 2x2 collage so the mix is obvious before you commit */
      var ids = ['cartoon', 'pop', 'neon', 'comic'];
      var tmp = document.createElement('canvas');
      tmp.width = base.width; tmp.height = base.height;
      var tctx = tmp.getContext('2d');
      ids.forEach(function (id, i) {
        tctx.putImageData(paintedCopy(base, id, 0), 0, 0);
        var dx = (i % 2) * base.width / 2;
        var dy = Math.floor(i / 2) * base.height / 2;
        ctx.drawImage(tmp,
          dx, dy, base.width / 2, base.height / 2,
          dx, dy, base.width / 2, base.height / 2);
      });
      return;
    }
    var frame = effectId === 'glitch' ? 5 : effectId === 'oldfilm' ? 3 : 0;
    ctx.putImageData(paintedCopy(base, effectId, frame), 0, 0);
  }

  function renderThumbs() {
    if (!state.thumbBase) return;
    window.ToonEffects.list.forEach(function (fx) {
      var entry = fxButtons[fx.id];
      if (entry) paintInto(entry.canvas, state.thumbBase, fx.id);
    });
  }
  function manualBoxes(w, h) {
    return state.manualFaces.map(function (f) {
      var fw = f.size * w, fh = fw * 1.28;
      return { x: f.cx * w - fw / 2, y: f.cy * h - fh / 2, w: fw, h: fh, angle: f.angle || 0 };
    });
  }

  function renderPreview() {
    if (!state.previewBase) return;
    var base = state.previewBase;
    if (state.expr !== 'off' && state.manualFaces.length && window.ToonFace) {
      var warped = new ImageData(new Uint8ClampedArray(base.data), base.width, base.height);
      window.ToonFace.warp(warped, manualBoxes(base.width, base.height),
        state.expr, Number(faceStrength ? faceStrength.value : 70));
      base = warped;
    }
    paintInto(preview, base, state.effect);
    if (state.addDetails && state.expr !== 'off' && state.manualFaces.length &&
        window.ToonFace && window.ToonFace.details && preview) {
      window.ToonFace.details(preview.getContext('2d'),
        manualBoxes(preview.width, preview.height), state.expr);
    }
    if (state.emojiFx !== 'off' && window.ToonEmoji && preview) {
      var inst = window.ToonEmoji.makeInstances(state.emojiSel,
        Number(emojiQty ? emojiQty.value : 12), 424242);
      window.ToonEmoji.draw(preview.getContext('2d'), preview.width, preview.height,
        state.emojiPreviewT, state.emojiFx, inst,
        Number(emojiSize ? emojiSize.value : 64));
    }
    if (state.manualFaces.length && preview) {
      var ctx = preview.getContext('2d');
      ctx.strokeStyle = '#ff5d8f';
      ctx.lineWidth = Math.max(2, preview.width * 0.006);
      ctx.setLineDash([8, 6]);
      manualBoxes(preview.width, preview.height).forEach(function (b) {
        ctx.beginPath();
        ctx.ellipse(b.x + b.w / 2, b.y + b.h / 2, b.w / 2, b.h / 2, b.angle || 0, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.setLineDash([]);
    }
  }

  /* ---------- Emoji tab ---------- */

  function emojiInfoUpdate() {
    if (emojiInfo) {
      emojiInfo.textContent = state.emojiSel.length
        ? state.emojiSel.join(' ') + ' · ' + state.emojiSel.length + ' picked'
        : 'Tap emojis to pick them.';
    }
  }

  function buildEmojiUI() {
    if (!window.ToonEmoji) return;
    if (emojiFxRow && !emojiFxRow.children.length) {
      window.ToonEmoji.effects.forEach(function (fx) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chip';
        btn.textContent = fx.name;
        btn.setAttribute('aria-pressed', state.emojiFx === fx.id ? 'true' : 'false');
        btn.addEventListener('click', function () {
          state.emojiFx = fx.id;
          Array.prototype.forEach.call(emojiFxRow.children, function (b) {
            b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
          });
          saveSettings();
          renderPreview();
        });
        emojiFxRow.appendChild(btn);
      });
    }
    if (emojiCatRow && !emojiCatRow.children.length) {
      window.ToonEmoji.categories.forEach(function (cat) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'chip';
        btn.textContent = cat.name;
        btn.setAttribute('aria-pressed', state.emojiCat === cat.id ? 'true' : 'false');
        btn.addEventListener('click', function () {
          state.emojiCat = cat.id;
          Array.prototype.forEach.call(emojiCatRow.children, function (b) {
            b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
          });
          renderEmojiGrid();
        });
        emojiCatRow.appendChild(btn);
      });
    }
    renderEmojiGrid();
    emojiInfoUpdate();
  }

  function renderEmojiGrid() {
    if (!emojiGrid || !window.ToonEmoji) return;
    emojiGrid.innerHTML = '';
    var cat = window.ToonEmoji.categories.filter(function (c) {
      return c.id === state.emojiCat;
    })[0] || window.ToonEmoji.categories[0];
    cat.list.forEach(function (emo) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = emo;
      btn.setAttribute('aria-pressed',
        state.emojiSel.indexOf(emo) >= 0 ? 'true' : 'false');
      btn.addEventListener('click', function () {
        var i = state.emojiSel.indexOf(emo);
        if (i >= 0) state.emojiSel.splice(i, 1);
        else state.emojiSel.push(emo);
        btn.setAttribute('aria-pressed', i >= 0 ? 'false' : 'true');
        emojiInfoUpdate();
        saveSettings();
        renderPreview();
      });
      emojiGrid.appendChild(btn);
    });
  }

  on(emojiClear, 'click', function () {
    state.emojiSel = [];
    emojiInfoUpdate();
    renderEmojiGrid();
    saveSettings();
    renderPreview();
  });
  on(emojiSize, 'input', function () {
    if (emojiSizeVal) emojiSizeVal.textContent = emojiSize.value;
    saveSettings();
    renderPreview();
  });
  on(emojiQty, 'input', function () {
    if (emojiQtyVal) emojiQtyVal.textContent = emojiQty.value;
    saveSettings();
    renderPreview();
  });

  /* animate the emoji layer in the preview while its tab is open */
  setInterval(function () {
    if (state.mode === 'edit' && state.tab === 'emoji' &&
        state.emojiFx !== 'off' && state.previewBase && !state.busy) {
      state.emojiPreviewT += 0.1;
      renderPreview();
    }
  }, 100);

  /* ---------- Face Fun ---------- */

  function setFaceInfo(text) { if (faceInfo) faceInfo.textContent = text; }

  function buildExprButtons() {
    if (!exprRow || exprRow.children.length || !window.ToonFace) return;
    var all = [{ id: 'off', emoji: '🚫', name: 'Off' }].concat(window.ToonFace.expressions);
    all.forEach(function (expr) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip expr-btn';
      btn.setAttribute('role', 'radio');
      btn.setAttribute('aria-checked', expr.id === state.expr ? 'true' : 'false');
      btn.innerHTML = expr.emoji + '<small>' + expr.name + '</small>';
      btn.addEventListener('click', function () {
        state.expr = expr.id;
        Array.prototype.forEach.call(exprRow.children, function (b) {
          b.setAttribute('aria-checked', b === btn ? 'true' : 'false');
        });
        if (expr.id === 'off') {
          setFaceInfo('Face Fun is off. Faces stay normal, boring hehe.');
        } else if (state.manualFaces.length) {
          setFaceInfo(expr.emoji + ' ' + expr.name + ' on ' + state.manualFaces.length +
            ' marked face(s). Watch the preview squish!');
        } else if (window.ToonFace.detectorSupported()) {
          setFaceInfo(expr.emoji + ' ' + expr.name + '! Tap Find faces, or just Make it and faces are found every frame.');
        } else {
          setFaceInfo(expr.emoji + ' ' + expr.name + '! This browser cannot find faces by itself, so tap Place face and tap each face in the preview.');
        }
        updateChrome();
        renderPreview();
      });
      exprRow.appendChild(btn);
    });
  }

  var faceTimer = null;
  on(faceStrength, 'input', function () {
    if (faceStrengthVal) faceStrengthVal.textContent = faceStrength.value;
    clearTimeout(faceTimer);
    faceTimer = setTimeout(renderPreview, 140);
  });
  on(faceSize, 'input', function () {
    var size = Number(faceSize.value) / 100;
    state.manualFaces.forEach(function (f) { f.size = size; });
    renderPreview();
  });

  on(addDetailsBtn, 'click', function () {
    state.addDetails = !state.addDetails;
    addDetailsBtn.classList.toggle('sel', state.addDetails);
    addDetailsBtn.setAttribute('aria-pressed', String(state.addDetails));
    saveSettings();
    renderPreview();
  });

  on(findFacesBtn, 'click', function () {
    if (!state.url || !window.ToonFace) return;
    setFaceInfo(window.ToonFace.detectorSupported()
      ? 'Looking for faces… 👀'
      : 'Loading the face finder… first time downloads a small model. Your video stays on this device.');
    (state.sourceType === 'photos'
      ? Promise.resolve()
      : window.ToonVideo.seekTo(worker, Math.min(state.startAt + state.duration / 2, Math.max(0, state.rawDuration - 0.1))))
      .then(function () {
        var cv = document.createElement('canvas');
        cv.width = state.previewBase ? state.previewBase.width : 480;
        cv.height = state.previewBase ? state.previewBase.height : 360;
        if (state.sourceType === 'photos') {
          var photo = state.photos[state.selPhoto] || state.photos[0];
          if (photo) drawCover(cv.getContext('2d'), photo.img, cv.width, cv.height);
        } else {
          cv.getContext('2d').drawImage(worker, 0, 0, cv.width, cv.height);
        }
        return window.ToonFace.detect(cv, true).then(function (found) {
          if (!found || !found.length) {
            setFaceInfo(found === null
              ? 'Face finder could not load (needs internet the first time). Tap Place face and mark them yourself.'
              : 'No faces found in the middle frame. Tap Place face and mark them yourself.');
            return;
          }
          state.manualIsAuto = true;
          state.manualFaces = found.map(function (b) {
            return {
              cx: (b.x + b.w / 2) / cv.width,
              cy: (b.y + b.h / 2) / cv.height,
              size: b.w / cv.width,
              angle: b.angle || 0
            };
          });
          setFaceInfo('Found ' + found.length + ' face(s)! Pick an expression and watch them squish. Faces are re-found every frame when you Make it.');
          renderPreview();
        });
      }).catch(function () {
        setFaceInfo('Face finding hiccupped. Tap Place face and mark them yourself.');
      });
  });

  on(placeFaceBtn, 'click', function () {
    state.placingFace = !state.placingFace;
    placeFaceBtn.setAttribute('aria-pressed', state.placingFace ? 'true' : 'false');
    setFaceInfo(state.placingFace
      ? 'Now tap each face in the big preview. Tap a marked face again to remove it.'
      : 'Face placing off.');
  });

  on(clearFacesBtn, 'click', function () {
    state.manualFaces = [];
    state.lastFaces = null;
    setFaceInfo('Face marks cleared.');
    renderPreview();
  });

  on(preview, 'click', function (ev) {
    if (!state.placingFace || !preview.width) return;
    var rect = preview.getBoundingClientRect();
    var scale = Math.min(rect.width / preview.width, rect.height / preview.height);
    var dispW = preview.width * scale, dispH = preview.height * scale;
    var cx = (ev.clientX - rect.left - (rect.width - dispW) / 2) / dispW;
    var cy = (ev.clientY - rect.top - (rect.height - dispH) / 2) / dispH;
    if (cx < 0 || cx > 1 || cy < 0 || cy > 1) return;
    var hit = -1;
    state.manualFaces.forEach(function (f, i) {
      if (Math.abs(f.cx - cx) < 0.09 && Math.abs(f.cy - cy) < 0.09) hit = i;
    });
    state.manualIsAuto = false;
    if (hit >= 0) state.manualFaces.splice(hit, 1);
    else state.manualFaces.push({ cx: cx, cy: cy, size: Number(faceSize ? faceSize.value : 28) / 100 });
    setFaceInfo(state.manualFaces.length + ' face(s) marked. Pick an expression!');
    renderPreview();
  });

  var strengthTimer = null;
  on(strength, 'input', function () {
    if (strengthVal) strengthVal.textContent = strength.value;
    clearTimeout(strengthTimer);
    strengthTimer = setTimeout(function () { renderThumbs(); renderPreview(); }, 160);
  });

  /* ---------- loading a video ---------- */

  function waitMetadata(video) {
    return new Promise(function (resolve, reject) {
      if (video.readyState >= 1 && video.videoWidth) { resolve(); return; }
      var timer = setTimeout(function () { reject(new Error('timeout')); }, 15000);
      video.addEventListener('loadedmetadata', function handler() {
        clearTimeout(timer);
        video.removeEventListener('loadedmetadata', handler);
        resolve();
      });
      video.addEventListener('error', function handler2() {
        clearTimeout(timer);
        video.removeEventListener('error', handler2);
        reject(new Error('decode'));
      });
    });
  }

  function fixDuration(video) {
    /* Some WebM files report Infinity until you seek way past the end. */
    if (isFinite(video.duration) && video.duration > 0) return Promise.resolve(video.duration);
    return new Promise(function (resolve) {
      var timer = setTimeout(function () { resolve(0); }, 4000);
      video.addEventListener('durationchange', function handler() {
        if (isFinite(video.duration) && video.duration > 0) {
          clearTimeout(timer);
          video.removeEventListener('durationchange', handler);
          resolve(video.duration);
        }
      });
      try { video.currentTime = 1e7; } catch (err) { clearTimeout(timer); resolve(0); }
    });
  }

  function grabBase(maxSide) {
    var scale = Math.min(1, maxSide / Math.max(state.width, state.height));
    var w = Math.max(2, Math.round(state.width * scale));
    var h = Math.max(2, Math.round(state.height * scale));
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    cv.getContext('2d').drawImage(worker, 0, 0, w, h);
    return cv.getContext('2d').getImageData(0, 0, w, h);
  }

  /* ---------- photo slideshow source ---------- */

  function drawCover(ctx, img, w, h) {
    var iw = img.width || img.naturalWidth, ih = img.height || img.naturalHeight;
    var scale = Math.max(w / iw, h / ih);
    var dw = iw * scale, dh = ih * scale;
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  }

  function grabPhotoBase(maxSide, photo) {
    var scale = Math.min(1, maxSide / Math.max(state.width, state.height));
    var w = Math.max(2, Math.round(state.width * scale));
    var h = Math.max(2, Math.round(state.height * scale));
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    drawCover(cv.getContext('2d'), photo.img, w, h);
    return cv.getContext('2d').getImageData(0, 0, w, h);
  }

  function photoDuration() {
    return state.photos.length * Number(secPerPhoto ? secPerPhoto.value : 1);
  }

  function refreshPhotoPreview() {
    var photo = state.photos[state.selPhoto] || state.photos[0];
    if (!photo) return;
    state.thumbBase = grabPhotoBase(240, photo);
    state.previewBase = grabPhotoBase(560, photo);
    renderThumbs();
    renderPreview();
  }

  function renderPhotoStrip() {
    if (!photoStrip) return;
    photoStrip.innerHTML = '';
    state.photos.forEach(function (photo, i) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'photo-thumb' + (i === state.selPhoto ? ' sel' : '');
      var img = document.createElement('img');
      img.src = photo.url;
      img.alt = 'Photo ' + (i + 1);
      var num = document.createElement('span');
      num.textContent = i + 1;
      btn.appendChild(img);
      btn.appendChild(num);
      btn.addEventListener('click', function () {
        state.selPhoto = i;
        renderPhotoStrip();
        refreshPhotoPreview();
      });
      photoStrip.appendChild(btn);
    });
    if (fileInfo && state.sourceType === 'photos') {
      fileInfo.textContent = state.photos.length + ' photos · ' +
        photoDuration().toFixed(1) + 's video · reorder in More tab';
    }
    state.duration = photoDuration();
    updateChrome();
  }

  function decodePhoto(file) {
    var url = URL.createObjectURL(file);
    var done = function (img) {
      return { img: img, url: url, name: file.name || 'photo',
               w: img.width || img.naturalWidth, h: img.height || img.naturalHeight };
    };
    if (typeof createImageBitmap !== 'undefined') {
      return createImageBitmap(file).then(done).catch(function () {
        return decodePhotoImg(file, url).then(done);
      });
    }
    return decodePhotoImg(file, url).then(done);
  }
  function decodePhotoImg(file, url) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { resolve(img); };
      img.onerror = reject;
      img.src = url;
    });
  }

  function loadPhotos(files, append) {
    if (!files.length || state.busy) return;
    showError('');
    Promise.all(files.map(decodePhoto)).then(function (loaded) {
      if (!append) {
        state.photos.forEach(function (p) { URL.revokeObjectURL(p.url); });
        state.photos = [];
        state.selPhoto = 0;
      }
      state.photos = state.photos.concat(loaded);
      state.sourceType = 'photos';
      state.url = 'photos';
      state.file = null;
      state.manualFaces = [];
      state.lastFaces = null;
      state.width = state.photos[0].w;
      state.height = state.photos[0].h;
      state.rawDuration = photoDuration();
      state.duration = photoDuration();
      state.startAt = 0;
      var stageEl = el('stage');
      if (stageEl) stageEl.style.setProperty('--ar', String(state.width / state.height));
      if (orig) orig.hidden = true;
      if (trimWrap) trimWrap.hidden = true;
      if (photoWrap) photoWrap.hidden = false;
      if (fileInfo) fileInfo.hidden = false;
      stopFlipbook();
      setMode('edit', append ? 'more' : 'style');
      renderPhotoStrip();
      refreshPhotoPreview();
      updateChrome();
    }).catch(function () {
      showError('Hmm, one of those photos would not load. Try JPG or PNG.');
    });
  }

  function loadFiles(files) {
    var list = Array.prototype.slice.call(files || []);
    if (!list.length) return;
    var images = list.filter(function (f) { return f.type && f.type.indexOf('image') === 0; });
    var video = list.filter(function (f) { return f.type && f.type.indexOf('video') === 0; })[0];
    if (images.length && !video) loadPhotos(images, false);
    else if (video) loadFile(video);
    else showError('Pick a video, or one or more photos, silly.');
  }

  on(photoLeft, 'click', function () {
    var i = state.selPhoto;
    if (i <= 0) return;
    var tmp = state.photos[i - 1];
    state.photos[i - 1] = state.photos[i];
    state.photos[i] = tmp;
    state.selPhoto = i - 1;
    renderPhotoStrip();
  });
  on(photoRight, 'click', function () {
    var i = state.selPhoto;
    if (i >= state.photos.length - 1) return;
    var tmp = state.photos[i + 1];
    state.photos[i + 1] = state.photos[i];
    state.photos[i] = tmp;
    state.selPhoto = i + 1;
    renderPhotoStrip();
  });
  on(photoRemove, 'click', function () {
    if (!state.photos.length) return;
    var gone = state.photos.splice(state.selPhoto, 1)[0];
    if (gone) URL.revokeObjectURL(gone.url);
    state.selPhoto = Math.max(0, Math.min(state.selPhoto, state.photos.length - 1));
    if (!state.photos.length) { setMode('upload'); return; }
    state.width = state.photos[0].w;
    state.height = state.photos[0].h;
    renderPhotoStrip();
    refreshPhotoPreview();
  });
  on(addPhotos, 'change', function () {
    if (addPhotos.files && addPhotos.files.length) {
      loadPhotos(Array.prototype.slice.call(addPhotos.files), true);
      addPhotos.value = '';
    }
  });
  on(secPerPhoto, 'input', function () {
    if (secPerPhotoVal) secPerPhotoVal.textContent = Number(secPerPhoto.value).toFixed(1) + 's';
    saveSettings();
    if (state.sourceType === 'photos') renderPhotoStrip();
  });

  function loadFile(file) {
    if (!file || state.busy) return;
    if (file.type && file.type.indexOf('video') !== 0) {
      showError('That is not a video file, silly. Pick a video.');
      return;
    }
    showError('');
    if (state.url && state.url !== 'photos') URL.revokeObjectURL(state.url);
    state.sourceType = 'video';
    if (photoWrap) photoWrap.hidden = true;
    state.file = file;
    state.manualFaces = [];
    state.lastFaces = null;
    state.url = URL.createObjectURL(file);
    state.name = file.name || 'video';
    [orig, worker, soundSrc].forEach(function (v) {
      if (!v) return;
      v.src = state.url;
      v.load();
    });
    if (fileInfo) { fileInfo.hidden = false; fileInfo.textContent = 'Loading ' + state.name + '…'; }

    waitMetadata(worker)
      .then(function () { return fixDuration(worker); })
      .then(function (dur) {
        if (!dur || !worker.videoWidth) throw new Error('decode');
        state.rawDuration = dur;
        state.startAt = 0;
        state.duration = Math.min(dur, MAX_SECONDS);
        if (trim) { trim.max = Math.max(0, dur - 1); trim.value = 0; }
        if (trimVal) trimVal.textContent = '0.0s';
        if (trimWrap) trimWrap.hidden = dur <= 3;
        state.width = worker.videoWidth;
        state.height = worker.videoHeight;
        var stageEl = el('stage');
        if (stageEl && state.width && state.height) {
          stageEl.style.setProperty('--ar', String(state.width / state.height));
        }
        if (fileInfo) {
          fileInfo.textContent = state.name + ' · ' + dur.toFixed(1) + 's · ' +
            state.width + '×' + state.height +
            (dur > MAX_SECONDS ? ' · using the first 20s' : '');
        }
        if (orig) orig.hidden = false;
        stopFlipbook();
        setMode('edit', 'style');
        updateChrome();
        buildEffectButtons();
        return window.ToonVideo.seekTo(worker, Math.min(state.startAt + state.duration / 2, Math.max(0, state.rawDuration - 0.1)));
      })
      .then(function () {
        state.thumbBase = grabBase(240);
        state.previewBase = grabBase(560);
        renderThumbs();
        renderPreview();
      })
      .catch(function () {
        showError('Hmm, this browser cannot read that video. MP4 (H.264) or WebM works best.');
          if (fileInfo) fileInfo.textContent = state.name;
      });
  }

  on(fileInput, 'change', function () {
    if (fileInput.files && fileInput.files.length) loadFiles(fileInput.files);
    fileInput.value = '';
  });
  ['dragenter', 'dragover'].forEach(function (ev) {
    on(drop, ev, function (e) { e.preventDefault(); drop.classList.add('over'); });
  });
  ['dragleave', 'drop'].forEach(function (ev) {
    on(drop, ev, function (e) { e.preventDefault(); drop.classList.remove('over'); });
  });
  on(drop, 'drop', function (e) {
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
      loadFiles(e.dataTransfer.files);
    }
  });

  /* ---------- making the video ---------- */

  function canvasBlob(canvas) {
    return new Promise(function (resolve, reject) {
      if (canvas.toBlob) {
        canvas.toBlob(function (b) { b ? resolve(b) : reject(new Error('frame')); }, 'image/jpeg', 0.88);
      } else {
        reject(new Error('frame'));
      }
    });
  }

  function outputDims() {
    var maxSide = Number(sizeSel ? sizeSel.value : 720);
    var scale = Math.min(1, maxSide / Math.max(state.width, state.height));
    var w = Math.max(2, Math.round(state.width * scale / 2) * 2);
    var h = Math.max(2, Math.round(state.height * scale / 2) * 2);
    return { w: w, h: h };
  }

  /* Party Mix beat brain: loudness per frame, style flips on spikes */
  function analyzeBeats(frameCount) {
    var fallback = { beat: {}, styleFor: null };
    if (!state.file || typeof AudioContext === 'undefined' && typeof webkitAudioContext === 'undefined') {
      return Promise.resolve(fallback);
    }
    return state.file.arrayBuffer().then(function (buf) {
      var AC = window.AudioContext || window.webkitAudioContext;
      var ctx = new AC();
      return ctx.decodeAudioData(buf).then(function (audio) {
        var data = audio.getChannelData(0);
        var perFrame = Math.floor(audio.sampleRate / FPS);
        var rms = [];
        for (var f = 0; f < frameCount; f++) {
          var sum = 0, start = (f + Math.round(state.startAt * FPS)) * perFrame, n = 0;
          for (var i = start; i < Math.min(data.length, start + perFrame); i += 16) {
            sum += data[i] * data[i]; n++;
          }
          rms.push(n ? Math.sqrt(sum / n) : 0);
        }
        var mean = rms.reduce(function (a, b) { return a + b; }, 0) / Math.max(1, rms.length);
        var sd = Math.sqrt(rms.reduce(function (a, b) { return a + (b - mean) * (b - mean); }, 0) / Math.max(1, rms.length));
        var beat = {}, lastBeat = -10;
        rms.forEach(function (v, idx) {
          if (idx > 0 && v > mean + sd * 0.9 && v > rms[idx - 1] * 1.25 && idx - lastBeat >= 3) {
            beat[idx] = true; lastBeat = idx;
          }
        });
        if (ctx.close) ctx.close();
        if (!Object.keys(beat).length) return fallback;
        var partyIds = ['verse', 'pop', 'dimension', 'neon', 'rainbow', 'comic', 'ghost', 'panels'];
        var styleFor = [], cur = 0;
        for (var k = 0; k < frameCount; k++) {
          if (beat[k] && k > 0) cur++;
          styleFor.push(partyIds[cur % partyIds.length]);
        }
        return { beat: beat, styleFor: styleFor };
      }).catch(function () { return fallback; });
    }).catch(function () { return fallback; });
  }

  function make() {
    if (state.busy || !state.url || !state.duration) return;
    state.busy = true;
    state.cancelled = false;
    showError('');
    if (resultCard) resultCard.hidden = true;
    if (playgroundCard) playgroundCard.hidden = true;
    if (stickyBar) stickyBar.hidden = true;
    stopFlipbook();
    if (makeBtn) makeBtn.disabled = true;
    if (progressWrap) progressWrap.hidden = false;
    if (orig) orig.pause();

    var dims = outputDims();
    state.dims = dims;
    var isPhotos = state.sourceType === 'photos';
    var framesPerPhoto = Math.max(1, Math.round(Number(secPerPhoto ? secPerPhoto.value : 1) * FPS));
    var frameCount = isPhotos
      ? Math.max(1, Math.min(600, state.photos.length * framesPerPhoto))
      : Math.max(1, Math.min(MAX_SECONDS * FPS, Math.round(state.duration * FPS)));
    var strengthValNum = Number(strength ? strength.value : 60);
    var smooth = window.ToonEffects.needsSmooth(state.effect);

    var work = document.createElement('canvas');
    work.width = dims.w; work.height = dims.h;
    var wctx = work.getContext('2d', { willReadFrequently: true });
    var small = document.createElement('canvas');
    small.width = Math.max(2, Math.round(dims.w / 2));
    small.height = Math.max(2, Math.round(dims.h / 2));
    var sctx = small.getContext('2d');

    if (preview) { preview.width = dims.w; preview.height = dims.h; }
    var pctx = preview ? preview.getContext('2d') : null;

    var frames = [], rawFrames = [], prevPainted = null;
    state.frames = frames; state.rawFrames = rawFrames;
    state.lastFaces = null;
    state.lastPhotoIdx = -1;
    var faceStrengthNum = Number(faceStrength ? faceStrength.value : 70);

    function squishFaces() {
      if (state.expr === 'off' || !window.ToonFace) return Promise.resolve();
      var applyWarp = function (boxes) {
        if (!boxes || !boxes.length) return;
        var img = wctx.getImageData(0, 0, dims.w, dims.h);
        window.ToonFace.warp(img, boxes, state.expr, faceStrengthNum);
        wctx.putImageData(img, 0, 0);
        if (state.addDetails && window.ToonFace.details) {
          window.ToonFace.details(wctx, boxes, state.expr);
        }
        if (status && state.paintLabel) {
          status.textContent = state.paintLabel + ' · ' + boxes.length +
            (boxes.length === 1 ? ' face' : ' faces') + ' squished 😩';
        }
      };
      if (state.manualFaces.length && !state.manualIsAuto) {
        applyWarp(manualBoxes(dims.w, dims.h));
        return Promise.resolve();
      }
      return window.ToonFace.detect(work).then(function (found) {
        if (found && found.length) {
          /* smooth each face toward its nearest previous box: less jitter */
          if (state.lastFaces && state.lastFaces.length) {
            found = found.map(function (b) {
              var best = null, bestD = Infinity;
              state.lastFaces.forEach(function (p) {
                var dx = (b.x + b.w / 2) - (p.x + p.w / 2);
                var dy = (b.y + b.h / 2) - (p.y + p.h / 2);
                var d = dx * dx + dy * dy;
                if (d < bestD) { bestD = d; best = p; }
              });
              if (best && bestD < Math.pow(dims.w * 0.35, 2)) {
                return {
                  x: b.x * 0.55 + best.x * 0.45,
                  y: b.y * 0.55 + best.y * 0.45,
                  w: b.w * 0.55 + best.w * 0.45,
                  h: b.h * 0.55 + best.h * 0.45,
                  angle: (b.angle || 0) * 0.55 + (best.angle || 0) * 0.45
                };
              }
              return b;
            });
          }
          state.lastFaces = found;
        }
        var boxes = found && found.length ? found
          : state.lastFaces || (state.manualFaces.length ? manualBoxes(dims.w, dims.h) : null);
        applyWarp(boxes);
      });
    }

    var emojiInstances = (state.emojiFx !== 'off' && window.ToonEmoji)
      ? window.ToonEmoji.makeInstances(state.emojiSel,
          Number(emojiQty ? emojiQty.value : 12),
          Math.floor(Math.random() * 1000000000))
      : [];
    var beatsReady = state.effect === 'party' && !isPhotos
      ? analyzeBeats(frameCount)
      : Promise.resolve({ beat: {}, styleFor: null });

    beatsReady.then(function (beats) {
      var chain = Promise.resolve();
      for (var i = 0; i < frameCount; i++) {
        (function (idx) {
          chain = chain.then(function () {
            if (state.cancelled) throw new Error('cancelled');
            state.paintLabel = 'Painting frame ' + (idx + 1) + ' of ' + frameCount +
              ' · ' + effectName(state.effect) + (beats.beat[idx] ? ' · beat! 🥁' : '');
            setProgress(0.7 * idx / frameCount, state.paintLabel);
            if (isPhotos) return null;
            return window.ToonVideo.seekTo(worker, Math.min(state.startAt + idx / FPS, Math.max(0, state.rawDuration - 0.05)));
          }).then(function () {
            if (state.cancelled) throw new Error('cancelled');
            var pulse = beats.beat[idx] ? 1.07 : 1;
            var sw = state.width / pulse, sh = state.height / pulse;
            var sx = (state.width - sw) / 2, sy = (state.height - sh) / 2;
            var photoIdx = isPhotos
              ? Math.min(state.photos.length - 1, Math.floor(idx / framesPerPhoto)) : -1;
            if (isPhotos && photoIdx !== state.lastPhotoIdx) {
              state.lastPhotoIdx = photoIdx;
              state.lastFaces = null;
            }
            if (isPhotos) {
              var photo = state.photos[photoIdx];
              if (smooth) {
                drawCover(sctx, photo.img, small.width, small.height);
                wctx.imageSmoothingEnabled = true;
                wctx.drawImage(small, 0, 0, dims.w, dims.h);
              } else {
                drawCover(wctx, photo.img, dims.w, dims.h);
              }
            } else if (smooth) {
              sctx.drawImage(worker, sx, sy, sw, sh, 0, 0, small.width, small.height);
              wctx.imageSmoothingEnabled = true;
              wctx.drawImage(small, 0, 0, dims.w, dims.h);
            } else {
              wctx.drawImage(worker, sx, sy, sw, sh, 0, 0, dims.w, dims.h);
            }
            return squishFaces().then(function () {
              return canvasBlob(work);
            }).then(function (rawBlob) {
              rawFrames.push(rawBlob);
              var img = wctx.getImageData(0, 0, dims.w, dims.h);
              window.ToonEffects.apply(state.effect, img, strengthValNum, idx, {
                prev: prevPainted,
                partyStyle: beats.styleFor ? beats.styleFor[idx] : null
              });
              prevPainted = new Uint8ClampedArray(img.data);
              wctx.putImageData(img, 0, 0);
              if (emojiInstances.length) {
                window.ToonEmoji.draw(wctx, dims.w, dims.h, idx / FPS,
                  state.emojiFx, emojiInstances,
                  Number(emojiSize ? emojiSize.value : 64));
              }
              if (pctx) pctx.drawImage(work, 0, 0);
              return canvasBlob(work);
            });
          }).then(function (blob) {
            frames.push(blob);
            if (idx % 4 === 3) return sleep(0);
          });
        })(i);
      }
      return chain;
    }).then(function () {
      if (state.cancelled) throw new Error('cancelled');
      state.busy = false;
      if (makeBtn) makeBtn.disabled = false;
      if (playgroundToggle && playgroundToggle.checked) {
        setProgress(0.72, 'Painted! Play in the Frame Playground, then stitch.');
        setTimeout(function () { if (progressWrap && !state.busy) progressWrap.hidden = true; }, 900);
        setupPlayground();
        return null;
      }
      return stitch();
    }).catch(function (err) {
      state.busy = false;
      if (makeBtn) makeBtn.disabled = false;
      if (err && err.message === 'cancelled') {
        setProgress(0, 'Stopped. No cartoon for you. Yet.');
      } else {
        showError(err && err.message ? err.message : 'Something broke. Try a shorter video or smaller size.');
        setProgress(0, 'Oops.');
      }
      if (state.url) setMode('edit');
      renderPreview();
      setTimeout(function () { if (progressWrap && !state.busy) progressWrap.hidden = true; }, 900);
    });
  }

  function stitch() {
    if (state.busy || !state.frames.length || !state.dims) return Promise.resolve();
    state.busy = true;
    state.cancelled = false;
    showError('');
    stopFlipbook();
    if (makeBtn) makeBtn.disabled = true;
    if (stitchBtn) stitchBtn.disabled = true;
    if (progressWrap) progressWrap.hidden = false;

    var dims = state.dims;
    var frames = state.frames.slice();
    state.finalFrames = frames.slice();
    var boomerang = !!(boomerangToggle && boomerangToggle.checked);
    if (boomerang && frames.length > 2) {
      frames = frames.concat(frames.slice(1, -1).reverse());
    }
    var exportDuration = frames.length / FPS;
    setProgress(0.74, 'Stitching frames back into a video…');
    var exportCanvas = document.createElement('canvas');
    exportCanvas.width = dims.w;
    exportCanvas.height = dims.h;
    var useAudio = state.sourceType !== 'photos' && !!(keepSound && keepSound.checked) && !boomerang;
    var ready = useAudio && soundSrc ? waitMetadata(soundSrc).catch(function () {}) : Promise.resolve();

    return ready.then(function () {
      return window.ToonVideo.assemble({
        canvas: exportCanvas,
        frames: frames,
        fps: FPS,
        duration: exportDuration,
        audioVideo: soundSrc,
        audioStart: state.startAt,
        useAudio: useAudio,
        isCancelled: function () { return state.cancelled; },
        onProgress: function (frac) {
          setProgress(0.74 + 0.26 * frac,
            'Stitching… ' + Math.round(frac * exportDuration) + 's of ' + exportDuration.toFixed(0) +
            's · keep this page open');
        }
      });
    }).then(function (out) {
      state.resultBlob = out.blob;
      state.resultExt = out.ext;
      if (shareBtn) {
        var canShare = false;
        try {
          canShare = !!(navigator.canShare && navigator.canShare({
            files: [new File([out.blob], 'wobbletoon.' + out.ext, { type: out.blob.type })]
          }));
        } catch (err) { canShare = false; }
        shareBtn.hidden = false;
      }
      if (state.resultUrl) URL.revokeObjectURL(state.resultUrl);
      state.resultUrl = URL.createObjectURL(out.blob);
      if (resultVideo) resultVideo.src = state.resultUrl;
      if (download) {
        download.href = state.resultUrl;
        download.download = 'wobbletoon-' + state.effect + stamp() + '.' + out.ext;
        download.textContent = 'Download video (' + out.ext.toUpperCase() + ')';
      }
      if (resultInfo) {
        resultInfo.textContent = effectName(state.effect) + ' · ' + frames.length + ' frames at ' + FPS +
          ' fps · ' + dims.w + '×' + dims.h + ' · ' + fmtSize(out.blob.size) +
          (boomerang ? ' · boomerang 🪃' : '') +
          (out.hadAudio ? ' · with original sound' : ' · silent');
      }
      setProgress(1, 'Done! 🎉');
      setMode('result');
      if (resultCard) {
        confetti();
      }
      if (resultVideo) {
        var p = resultVideo.play();
        if (p && p.catch) p.catch(function () { /* user can press play */ });
      }
    }).catch(function (err) {
      if (err && err.message === 'cancelled') {
        setProgress(0, 'Stopped. No cartoon for you. Yet.');
      } else {
        showError(err && err.message ? err.message : 'Stitching broke. Try again.');
        setProgress(0, 'Oops.');
      }
      if (state.mode !== 'result') {
        setMode(state.mode === 'play' ? 'play' : 'edit');
      }
    }).then(function () {
      state.busy = false;
      if (makeBtn) makeBtn.disabled = false;
      if (stitchBtn) stitchBtn.disabled = false;
      setTimeout(function () { if (progressWrap && !state.busy) progressWrap.hidden = true; }, 900);
    });
  }

  function confetti() {
    if (!resultCard) return;
    var colors = ['#ffcf3f', '#ff5d8f', '#5ed1ff', '#7CFC9A', '#c39bff'];
    for (var i = 0; i < 42; i++) {
      var piece = document.createElement('div');
      piece.className = 'confetti';
      piece.style.left = Math.random() * 100 + '%';
      piece.style.background = colors[i % colors.length];
      piece.style.animationDelay = (Math.random() * 0.5) + 's';
      resultCard.appendChild(piece);
      (function (node) { setTimeout(function () { node.remove(); }, 3400); })(piece);
    }
  }

  /* ---------- Frame Playground ---------- */

  function decodeBlob(blob) {
    if (typeof createImageBitmap !== 'undefined') return createImageBitmap(blob);
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(blob);
      var img = new Image();
      img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('decode')); };
      img.src = url;
    });
  }

  function buildStrip() {
    if (!frameStrip) return;
    state.stripUrls.forEach(function (u) { URL.revokeObjectURL(u); });
    state.stripUrls = [];
    frameStrip.innerHTML = '';
    state.frames.forEach(function (blob, idx) {
      var url = URL.createObjectURL(blob);
      state.stripUrls.push(url);
      var img = document.createElement('img');
      img.src = url;
      img.alt = 'Frame ' + (idx + 1);
      if (idx === state.selFrame) img.className = 'sel';
      img.addEventListener('click', function () { stopFlipbook(); selectFrame(idx); });
      frameStrip.appendChild(img);
    });
  }

  function refreshStripThumb(idx) {
    if (!frameStrip || !frameStrip.children[idx]) return;
    if (state.stripUrls[idx]) URL.revokeObjectURL(state.stripUrls[idx]);
    var url = URL.createObjectURL(state.frames[idx]);
    state.stripUrls[idx] = url;
    frameStrip.children[idx].src = url;
  }

  function drawFrame(idx) {
    if (!playCanvas || !state.frames[idx]) return Promise.resolve();
    return decodeBlob(state.frames[idx]).then(function (bmp) {
      playCanvas.width = state.dims.w;
      playCanvas.height = state.dims.h;
      playCanvas.getContext('2d').drawImage(bmp, 0, 0, state.dims.w, state.dims.h);
      if (bmp.close) bmp.close();
    }).catch(function () {});
  }

  function selectFrame(idx) {
    state.selFrame = Math.max(0, Math.min(state.frames.length - 1, idx));
    if (frameLabel) {
      frameLabel.textContent = 'Frame ' + (state.selFrame + 1) + ' of ' + state.frames.length;
    }
    if (frameStrip) {
      Array.prototype.forEach.call(frameStrip.children, function (node, i) {
        node.className = i === state.selFrame ? 'sel' : '';
      });
      var sel = frameStrip.children[state.selFrame];
      if (sel && sel.scrollIntoView) sel.scrollIntoView({ block: 'nearest', inline: 'center' });
    }
    return drawFrame(state.selFrame);
  }

  function stopFlipbook() {
    state.playing = false;
    if (state.playTimer) { clearInterval(state.playTimer); state.playTimer = null; }
    if (playPauseBtn) playPauseBtn.textContent = '▶ Play flipbook';
  }

  function setupPlayground() {
    if (!playgroundCard) return;
    state.selFrame = 0;
    state.undoStack = [];
    setMode('play');
    buildStrip();
    selectFrame(0);
  }

  function savePlayCanvas() {
    var idx = state.selFrame;
    return canvasBlob(playCanvas).then(function (blob) {
      state.undoStack.push({ idx: idx, blob: state.frames[idx] });
      if (state.undoStack.length > 30) state.undoStack.shift();
      state.frames[idx] = blob;
      refreshStripThumb(idx);
    });
  }

  function canvasPos(ev) {
    var rect = playCanvas.getBoundingClientRect();
    return {
      x: (ev.clientX - rect.left) * playCanvas.width / rect.width,
      y: (ev.clientY - rect.top) * playCanvas.height / rect.height
    };
  }

  var drawing = false, lastPos = null;
  function stampAt(pos) {
    var ctx = playCanvas.getContext('2d');
    var size = Math.round(playCanvas.width * 0.16);
    if (state.tool === 'sticker') {
      ctx.font = size + 'px serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(state.sticker, pos.x, pos.y);
    } else if (state.tool === 'bubble') {
      var text = (bubbleText && bubbleText.value.trim()) || 'WOW!';
      var fontSize = Math.max(20, Math.round(playCanvas.width * 0.055));
      ctx.font = '900 ' + fontSize + 'px system-ui, sans-serif';
      var tw = ctx.measureText(text).width;
      var bw = tw + fontSize * 1.2, bh = fontSize * 1.9;
      var bx = Math.max(6, Math.min(playCanvas.width - bw - 6, pos.x - bw / 2));
      var by = Math.max(6, Math.min(playCanvas.height - bh - 6, pos.y - bh / 2));
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#17102b';
      ctx.lineWidth = Math.max(3, fontSize * 0.12);
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx, by, bw, bh, bh / 2);
      else ctx.rect(bx, by, bw, bh);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(bx + bw * 0.35, by + bh - 2);
      ctx.lineTo(bx + bw * 0.45, by + bh + fontSize * 0.7);
      ctx.lineTo(bx + bw * 0.58, by + bh - 2);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#17102b';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, bx + bw / 2, by + bh / 2 + 1);
    }
    savePlayCanvas();
  }

  on(playCanvas, 'pointerdown', function (ev) {
    if (!state.frames.length || state.busy) return;
    stopFlipbook();
    ev.preventDefault();
    playCanvas.setPointerCapture(ev.pointerId);
    var pos = canvasPos(ev);
    if (state.tool === 'draw') {
      drawing = true; lastPos = pos;
      var ctx = playCanvas.getContext('2d');
      ctx.fillStyle = brushColor ? brushColor.value : '#ff2d55';
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, (brushSize ? Number(brushSize.value) : 10) / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      stampAt(pos);
    }
  });
  on(playCanvas, 'pointermove', function (ev) {
    if (!drawing || state.tool !== 'draw') return;
    var pos = canvasPos(ev);
    var ctx = playCanvas.getContext('2d');
    ctx.strokeStyle = brushColor ? brushColor.value : '#ff2d55';
    ctx.lineWidth = brushSize ? Number(brushSize.value) : 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(lastPos.x, lastPos.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    lastPos = pos;
  });
  ['pointerup', 'pointercancel'].forEach(function (evName) {
    on(playCanvas, evName, function () {
      if (drawing) { drawing = false; savePlayCanvas(); }
    });
  });

  document.querySelectorAll('.chip.tool').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.tool = btn.getAttribute('data-tool');
      document.querySelectorAll('.chip.tool').forEach(function (b) {
        b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      });
    });
  });

  var STICKERS = ['⭐', '❤️', '🔥', '💥', '😎', '🐱', '🌈', '👑', '🍩', '🚀'];
  if (stickerRow) {
    STICKERS.forEach(function (s) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip sticker-btn';
      btn.textContent = s;
      btn.setAttribute('aria-pressed', s === state.sticker ? 'true' : 'false');
      btn.addEventListener('click', function () {
        state.sticker = s;
        state.tool = 'sticker';
        document.querySelectorAll('.chip.tool').forEach(function (b) {
          b.setAttribute('aria-pressed', b.getAttribute('data-tool') === 'sticker' ? 'true' : 'false');
        });
        Array.prototype.forEach.call(stickerRow.children, function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
      });
      stickerRow.appendChild(btn);
    });
  }

  if (repaintStyle) {
    window.ToonEffects.list.forEach(function (fx) {
      var opt = document.createElement('option');
      opt.value = fx.id;
      opt.textContent = fx.name;
      repaintStyle.appendChild(opt);
    });
  }

  on(el('repaint'), 'click', function () {
    var idx = state.selFrame;
    var styleId = repaintStyle ? repaintStyle.value : 'cartoon';
    if (!state.rawFrames[idx] || state.busy) return;
    stopFlipbook();
    decodeBlob(state.rawFrames[idx]).then(function (bmp) {
      var dims = state.dims;
      var cv = document.createElement('canvas');
      cv.width = dims.w; cv.height = dims.h;
      var ctx = cv.getContext('2d', { willReadFrequently: true });
      if (window.ToonEffects.needsSmooth(styleId)) {
        var sm = document.createElement('canvas');
        sm.width = Math.max(2, Math.round(dims.w / 2));
        sm.height = Math.max(2, Math.round(dims.h / 2));
        sm.getContext('2d').drawImage(bmp, 0, 0, sm.width, sm.height);
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(sm, 0, 0, dims.w, dims.h);
      } else {
        ctx.drawImage(bmp, 0, 0, dims.w, dims.h);
      }
      if (bmp.close) bmp.close();
      var img = ctx.getImageData(0, 0, dims.w, dims.h);
      window.ToonEffects.apply(styleId, img, Number(strength ? strength.value : 60), idx);
      ctx.putImageData(img, 0, 0);
      playCanvas.width = dims.w; playCanvas.height = dims.h;
      playCanvas.getContext('2d').drawImage(cv, 0, 0);
      return savePlayCanvas();
    }).catch(function () {});
  });

  on(el('undoFrame'), 'click', function () {
    var last = state.undoStack.pop();
    if (!last) return;
    stopFlipbook();
    state.frames[last.idx] = last.blob;
    refreshStripThumb(last.idx);
    selectFrame(last.idx);
  });
  on(el('dupFrame'), 'click', function () {
    if (!state.frames.length) return;
    stopFlipbook();
    state.frames.splice(state.selFrame + 1, 0, state.frames[state.selFrame]);
    state.rawFrames.splice(state.selFrame + 1, 0, state.rawFrames[state.selFrame]);
    buildStrip();
    selectFrame(state.selFrame + 1);
  });
  on(el('delFrame'), 'click', function () {
    if (state.frames.length <= 1) return;
    stopFlipbook();
    state.frames.splice(state.selFrame, 1);
    state.rawFrames.splice(state.selFrame, 1);
    buildStrip();
    selectFrame(Math.min(state.selFrame, state.frames.length - 1));
  });

  on(playPauseBtn, 'click', function () {
    if (state.playing) { stopFlipbook(); return; }
    if (!state.frames.length) return;
    state.playing = true;
    playPauseBtn.textContent = '⏸ Pause';
    state.playTimer = setInterval(function () {
      selectFrame((state.selFrame + 1) % state.frames.length);
    }, 1000 / FPS);
  });

  on(stitchBtn, 'click', function () { stitch(); });

  /* ---------- comic strip ---------- */

  on(comicBtn, 'click', function () {
    var frames = state.finalFrames.length ? state.finalFrames : state.frames;
    if (!frames.length || !state.dims) return;
    var picks = [];
    for (var i = 0; i < 6; i++) {
      picks.push(frames[Math.min(frames.length - 1, Math.floor(i * frames.length / 6))]);
    }
    Promise.all(picks.map(decodeBlob)).then(function (bmps) {
      var cellW = 440, cellH = Math.round(cellW * state.dims.h / state.dims.w);
      cellH = Math.max(180, Math.min(560, cellH));
      var cv = document.createElement('canvas');
      cv.width = cellW * 2 + 36;
      cv.height = cellH * 3 + 110;
      var ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff7ed';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.fillStyle = '#17102b';
      ctx.font = '900 44px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('WobbleToon 📖', cv.width / 2, 58);
      bmps.forEach(function (bmp, idx) {
        var x = 12 + (idx % 2) * (cellW + 12);
        var y = 82 + Math.floor(idx / 2) * (cellH + 12);
        ctx.save();
        ctx.beginPath(); ctx.rect(x, y, cellW, cellH); ctx.clip();
        var scale = Math.max(cellW / bmp.width, cellH / bmp.height);
        var dw = bmp.width * scale, dh = bmp.height * scale;
        ctx.drawImage(bmp, x + (cellW - dw) / 2, y + (cellH - dh) / 2, dw, dh);
        ctx.restore();
        ctx.strokeStyle = '#17102b';
        ctx.lineWidth = 5;
        ctx.strokeRect(x, y, cellW, cellH);
        if (bmp.close) bmp.close();
      });
      cv.toBlob(function (blob) {
        if (!blob) return;
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'wobbletoon-comic' + stamp() + '.png';
        a.click();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      }, 'image/png');
    }).catch(function () {});
  });

  /* ---------- surprise + wiring ---------- */

  on(surpriseBtn, 'click', function () {
    var list = window.ToonEffects.list.filter(function (fx) { return fx.id !== state.effect; });
    var pick = list[Math.floor(Math.random() * list.length)];
    state.effect = pick.id;
    Object.keys(fxButtons).forEach(function (k) {
      fxButtons[k].btn.setAttribute('aria-checked', k === pick.id ? 'true' : 'false');
    });
    if (strength) {
      strength.value = 35 + Math.floor(Math.random() * 61);
      if (strengthVal) strengthVal.textContent = strength.value;
    }
    renderThumbs();
    updateChrome();
    renderPreview();
    if (surpriseBtn) surpriseBtn.textContent = '🎲 ' + pick.name + '! Again?';
  });

  on(makeBtn, 'click', make);
  on(cancelBtn, 'click', function () { state.cancelled = true; });
  on(againBtn, 'click', function () {
    setMode('edit', 'style');
    renderPreview();
  });

  /* ---------- filter scroller arrows ---------- */
  function updateFxArrows() {
    if (!effectsBox) return;
    var max = effectsBox.scrollWidth - effectsBox.clientWidth;
    if (fxPrev) fxPrev.disabled = effectsBox.scrollLeft <= 4;
    if (fxNext) fxNext.disabled = effectsBox.scrollLeft >= max - 4;
  }
  on(fxPrev, 'click', function () {
    if (effectsBox) effectsBox.scrollBy({ left: -270, behavior: 'smooth' });
  });
  on(fxNext, 'click', function () {
    if (effectsBox) effectsBox.scrollBy({ left: 270, behavior: 'smooth' });
  });
  on(effectsBox, 'scroll', updateFxArrows);
  function updateExprArrows() {
    if (!exprRow) return;
    var max = exprRow.scrollWidth - exprRow.clientWidth;
    if (exprPrev) exprPrev.disabled = exprRow.scrollLeft <= 4;
    if (exprNext) exprNext.disabled = exprRow.scrollLeft >= max - 4;
  }
  on(exprPrev, 'click', function () {
    if (exprRow) exprRow.scrollBy({ left: -240, behavior: 'smooth' });
  });
  on(exprNext, 'click', function () {
    if (exprRow) exprRow.scrollBy({ left: 240, behavior: 'smooth' });
  });
  on(exprRow, 'scroll', updateExprArrows);
  window.addEventListener('resize', updateFxArrows);

  /* ---------- UX wiring ---------- */

  var trimTimer = null;
  on(trim, 'input', function () {
    state.startAt = Number(trim.value);
    state.duration = Math.min(MAX_SECONDS, Math.max(0.5, state.rawDuration - state.startAt));
    if (trimVal) trimVal.textContent = state.startAt.toFixed(1) + 's';
    if (fileInfo && state.name) {
      fileInfo.textContent = state.name + ' · ' + state.rawDuration.toFixed(1) + 's · ' +
        state.width + '×' + state.height + ' · using ' + state.startAt.toFixed(1) +
        's to ' + (state.startAt + state.duration).toFixed(1) + 's';
    }
    updateChrome();
    clearTimeout(trimTimer);
    trimTimer = setTimeout(function () {
      if (!state.url) return;
      window.ToonVideo.seekTo(worker,
        Math.min(state.startAt + state.duration / 2, Math.max(0, state.rawDuration - 0.1)))
        .then(function () {
          state.thumbBase = grabBase(240);
          state.previewBase = grabBase(560);
          renderThumbs();
          renderPreview();
        });
    }, 350);
  });

  /* hold preview to peek at the original */
  var holding = false;
  on(preview, 'pointerdown', function () {
    if (state.placingFace || !state.previewBase) return;
    holding = true;
    paintInto(preview, state.previewBase, 'none');
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (evName) {
    on(preview, evName, function () {
      if (holding) { holding = false; renderPreview(); }
    });
  });
  on(preview, 'contextmenu', function (ev) { ev.preventDefault(); });

  document.addEventListener('paste', function (ev) {
    var items = ev.clipboardData && ev.clipboardData.files;
    if (items && items.length) loadFiles(items);
  });

  on(stickyMake, 'click', make);

  on(shareBtn, 'click', function () {
    if (!state.resultBlob) return;
    var name = 'wobbletoon-' + state.effect + stamp() + '.' + state.resultExt;
    var fallback = function () {
      var a = document.createElement('a');
      a.href = state.resultUrl || URL.createObjectURL(state.resultBlob);
      a.download = name;
      a.click();
      if (shareBtn) {
        var old = shareBtn.textContent;
        shareBtn.textContent = "Sharing isn't allowed here — downloaded instead 📥";
        setTimeout(function () { shareBtn.textContent = old; }, 3500);
      }
    };
    if (!navigator.share) { fallback(); return; }
    var file = new File([state.resultBlob], name, { type: state.resultBlob.type });
    if (navigator.canShare && !navigator.canShare({ files: [file] })) { fallback(); return; }
    navigator.share({ files: [file], title: 'WobbleToon' }).catch(function (err) {
      if (err && err.name === 'AbortError') return; /* user cancelled */
      fallback();
    });
  });

  [strength, faceStrength, sizeSel, keepSound, playgroundToggle, boomerangToggle]
    .forEach(function (node) { on(node, 'change', saveSettings); });

  if (tabsEl) {
    Array.prototype.forEach.call(tabsEl.children, function (btn) {
      btn.addEventListener('click', function () {
        setMode('edit', btn.getAttribute('data-tab'));
      });
    });
  }

  /* auto-update: check for a new release on launch and when returning */
  if ('serviceWorker' in navigator &&
      (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
      .then(function (reg) {
        reg.update();
        document.addEventListener('visibilitychange', function () {
          if (!document.hidden) reg.update();
        });
      }).catch(function () { /* offline or unsupported: app still works */ });
    var reloadedForUpdate = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (reloadedForUpdate) return;
      reloadedForUpdate = true;
      location.reload();
    });
  }

  restoreSettings();
  buildEffectButtons();
  buildExprButtons();
  buildEmojiUI();
  updateChrome();
  setTimeout(updateFxArrows, 60);
})();
