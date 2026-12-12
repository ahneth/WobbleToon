/* WobbleToon Face Fun: pinch and stretch real faces into emoji expressions.
   No emoji is drawn on the face. Each expression is a set of warp ops on
   estimated feature points (eyes, brows, mouth, chin...) inside the face
   box. Detection uses the browser's built-in FaceDetector when it exists;
   otherwise the user taps where the faces are. All on-device. */
(function () {
  'use strict';

  /* feature points inside a face box, as fractions of width/height */
  var FEATURES = {
    eyeL: [0.35, 0.42], eyeR: [0.65, 0.42],
    browL: [0.35, 0.31], browR: [0.65, 0.31],
    nose: [0.50, 0.58],
    mouth: [0.50, 0.74], mouthL: [0.35, 0.74], mouthR: [0.65, 0.74],
    cheekL: [0.24, 0.62], cheekR: [0.76, 0.62],
    chin: [0.50, 0.97], forehead: [0.50, 0.14],
    faceL: [0.08, 0.55], faceR: [0.92, 0.55]
  };

  /* op: [feature, kind, amount, radius]  kind: 'scale' (negative magnifies,
     positive pinches), 'moveX'/'moveY' (fraction of face width/height),
     'wave' (wavy sideways warp, amount = amplitude fraction) */
  var EXPRESSIONS = [
    { id: 'weary', emoji: '😩', name: 'Weary', ops: [
      ['eyeL', 'scale', 0.77, 0.15], ['eyeR', 'scale', 0.77, 0.15],
      ['browL', 'moveY', 0.07, 0.16], ['browR', 'moveY', 0.07, 0.16],
      ['mouthL', 'moveY', 0.10, 0.17], ['mouthR', 'moveY', 0.10, 0.17],
      ['mouth', 'moveY', 0.06, 0.16], ['chin', 'moveY', 0.07, 0.30],
      ['mouth', 'wave', 0.05, 0.55]
    ]},
    { id: 'surprised', emoji: '😲', name: 'Surprised', ops: [
      ['eyeL', 'scale', -0.63, 0.16], ['eyeR', 'scale', -0.63, 0.16],
      ['browL', 'moveY', -0.10, 0.16], ['browR', 'moveY', -0.10, 0.16],
      ['mouth', 'scale', -0.84, 0.15],
      ['chin', 'moveY', 0.14, 0.34], ['forehead', 'moveY', -0.07, 0.30]
    ]},
    { id: 'love', emoji: '😍', name: 'Love', ops: [
      ['eyeL', 'scale', -0.77, 0.18], ['eyeR', 'scale', -0.77, 0.18],
      ['cheekL', 'moveY', -0.08, 0.20], ['cheekR', 'moveY', -0.08, 0.20],
      ['mouthL', 'moveY', -0.10, 0.17], ['mouthR', 'moveY', -0.10, 0.17],
      ['mouth', 'scale', -0.35, 0.16]
    ]},
    { id: 'wink', emoji: '😜', name: 'Wink', ops: [
      ['eyeL', 'scale', 1.15, 0.14], ['eyeR', 'scale', -0.35, 0.16],
      ['browL', 'moveY', 0.07, 0.15],
      ['mouthL', 'moveY', 0.06, 0.16], ['mouthR', 'moveY', -0.13, 0.17],
      ['cheekR', 'moveY', -0.10, 0.20], ['mouth', 'moveX', 0.06, 0.22]
    ]},
    { id: 'zany', emoji: '🤪', name: 'Zany', ops: [
      ['eyeL', 'scale', -0.70, 0.17], ['eyeR', 'scale', 0.84, 0.14],
      ['mouthL', 'moveY', -0.11, 0.16], ['mouthR', 'moveY', 0.11, 0.16],
      ['nose', 'moveX', 0.08, 0.18],
      ['mouth', 'wave', 0.04, 0.55]
    ]},
    { id: 'angry', emoji: '😠', name: 'Angry', ops: [
      ['browL', 'moveY', 0.13, 0.17], ['browR', 'moveY', 0.13, 0.17],
      ['browL', 'moveX', 0.08, 0.16], ['browR', 'moveX', -0.08, 0.16],
      ['eyeL', 'scale', 0.63, 0.14], ['eyeR', 'scale', 0.63, 0.14],
      ['forehead', 'moveY', 0.08, 0.32],
      ['mouthL', 'moveY', 0.08, 0.16], ['mouthR', 'moveY', 0.08, 0.16],
      ['mouth', 'scale', 0.49, 0.15]
    ]},
    { id: 'cry', emoji: '😢', name: 'Cry', ops: [
      ['browL', 'moveY', -0.07, 0.15], ['browR', 'moveY', -0.07, 0.15],
      ['browL', 'moveX', 0.07, 0.15], ['browR', 'moveX', -0.07, 0.15],
      ['eyeL', 'moveY', 0.06, 0.15], ['eyeR', 'moveY', 0.06, 0.15],
      ['mouthL', 'moveY', 0.14, 0.17], ['mouthR', 'moveY', 0.14, 0.17],
      ['chin', 'moveY', -0.06, 0.30]
    ]},
    { id: 'scream', emoji: '😱', name: 'Scream', ops: [
      ['eyeL', 'scale', -0.77, 0.17], ['eyeR', 'scale', -0.77, 0.17],
      ['mouth', 'scale', -1.15, 0.18],
      ['chin', 'moveY', 0.22, 0.38], ['forehead', 'moveY', -0.11, 0.32],
      ['cheekL', 'moveX', 0.10, 0.22], ['cheekR', 'moveX', -0.10, 0.22],
      ['faceL', 'moveX', 0.07, 0.30], ['faceR', 'moveX', -0.07, 0.30]
    ]},
    { id: 'woozy', emoji: '🥴', name: 'Woozy', ops: [
      ['eyeL', 'scale', 0.56, 0.14], ['eyeR', 'scale', -0.49, 0.16],
      ['mouthL', 'moveY', 0.08, 0.16], ['mouthR', 'moveY', -0.07, 0.16],
      ['nose', 'wave', 0.08, 0.85],
      ['chin', 'moveX', 0.07, 0.32]
    ]},
    { id: 'sleepy', emoji: '😴', name: 'Sleepy', ops: [
      ['eyeL', 'scale', 1.12, 0.13], ['eyeR', 'scale', 1.12, 0.13],
      ['browL', 'moveY', 0.06, 0.15], ['browR', 'moveY', 0.06, 0.15],
      ['mouth', 'scale', 0.77, 0.13],
      ['chin', 'moveY', 0.08, 0.32], ['forehead', 'moveY', 0.06, 0.30]
    ]}
  ];

  function byId(id) {
    for (var i = 0; i < EXPRESSIONS.length; i++) {
      if (EXPRESSIONS[i].id === id) return EXPRESSIONS[i];
    }
    return null;
  }

  /* faces: [{x,y,w,h}] in image pixels. strength 0..100. Mutates img. */
  function warp(img, faces, exprId, strength) {
    var expr = byId(exprId);
    if (!expr || !faces || !faces.length) return img;
    var s = Math.max(0, Math.min(100, strength == null ? 70 : strength)) / 100;
    if (s <= 0) return img;
    var W = img.width, H = img.height, d = img.data;
    var src = new Uint8ClampedArray(d);

    /* build absolute control ops from every face */
    var ops = [];
    var regions = [];
    faces.forEach(function (face) {
      var fw = face.w, fh = face.h;
      regions.push({
        x0: Math.max(0, Math.floor(face.x - fw * 0.45)),
        y0: Math.max(0, Math.floor(face.y - fh * 0.35)),
        x1: Math.min(W - 1, Math.ceil(face.x + fw * 1.45)),
        y1: Math.min(H - 1, Math.ceil(face.y + fh * 1.35))
      });
      expr.ops.forEach(function (op) {
        var f = FEATURES[op[0]];
        if (!f) return;
        ops.push({
          cx: face.x + f[0] * fw,
          cy: face.y + f[1] * fh,
          kind: op[1],
          amount: op[2] * s,
          sigma: Math.max(4, op[3] * fw),
          fw: fw, fh: fh
        });
      });
    });

    regions.forEach(function (reg) {
      for (var y = reg.y0; y <= reg.y1; y++) {
        for (var x = reg.x0; x <= reg.x1; x++) {
          var sx = x, sy = y;
          for (var o = 0; o < ops.length; o++) {
            var op = ops[o];
            var dx = x - op.cx, dy = y - op.cy;
            var dist2 = dx * dx + dy * dy;
            var reach = op.sigma * 3;
            if (dist2 > reach * reach) continue;
            var weight = Math.exp(-dist2 / (2 * op.sigma * op.sigma));
            if (op.kind === 'scale') {
              sx += dx * op.amount * weight;
              sy += dy * op.amount * weight;
            } else if (op.kind === 'moveX') {
              sx -= op.amount * op.fw * weight;
            } else if (op.kind === 'moveY') {
              sy -= op.amount * op.fh * weight;
            } else if (op.kind === 'wave') {
              sx += Math.sin((y - op.cy) / Math.max(6, op.fh * 0.16)) *
                    op.amount * op.fw * weight;
            }
          }
          /* bilinear sample */
          sx = Math.max(0, Math.min(W - 1.001, sx));
          sy = Math.max(0, Math.min(H - 1.001, sy));
          var x0 = Math.floor(sx), y0 = Math.floor(sy);
          var fx = sx - x0, fy = sy - y0;
          var i00 = (y0 * W + x0) * 4;
          var i10 = i00 + 4, i01 = i00 + W * 4, i11 = i01 + 4;
          var di = (y * W + x) * 4;
          for (var ch = 0; ch < 3; ch++) {
            d[di + ch] =
              src[i00 + ch] * (1 - fx) * (1 - fy) +
              src[i10 + ch] * fx * (1 - fy) +
              src[i01 + ch] * (1 - fx) * fy +
              src[i11 + ch] * fx * fy;
          }
        }
      }
    });
    return img;
  }

  var detector = null;
  function detectorSupported() {
    return typeof window !== 'undefined' && 'FaceDetector' in window;
  }

  /* MediaPipe fallback for browsers without a built-in face finder
     (Chrome on Android, for example). The model downloads once from a
     CDN; frames are analysed on this device and never uploaded. */
  var mpPromise = null, mpFailed = false;
  function loadMediaPipe() {
    if (mpPromise) return mpPromise;
    mpPromise = import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs')
      .then(function (vision) {
        return vision.FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        ).then(function (fileset) {
          var opts = function (delegate) {
            return {
              baseOptions: {
                modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite',
                delegate: delegate
              },
              runningMode: 'IMAGE',
              minDetectionConfidence: 0.5
            };
          };
          return vision.FaceDetector.createFromOptions(fileset, opts('GPU'))
            .catch(function () {
              return vision.FaceDetector.createFromOptions(fileset, opts('CPU'));
            });
        });
      })
      .catch(function (err) { mpFailed = true; mpPromise = null; throw err; });
    return mpPromise;
  }

  function detectMediaPipe(source) {
    if (mpFailed) return Promise.resolve(null);
    var sw = source.width || source.videoWidth || 0;
    var sh = source.height || source.videoHeight || 0;
    if (!sw || !sh) return Promise.resolve(null);
    var scale = Math.min(1, 480 / sw);
    var cv = document.createElement('canvas');
    cv.width = Math.max(2, Math.round(sw * scale));
    cv.height = Math.max(2, Math.round(sh * scale));
    cv.getContext('2d').drawImage(source, 0, 0, cv.width, cv.height);
    return loadMediaPipe().then(function (mp) {
      var out = mp.detect(cv);
      return (out.detections || []).map(function (d) {
        var b = d.boundingBox;
        return {
          x: b.originX / scale, y: b.originY / scale,
          w: b.width / scale, h: b.height / scale
        };
      });
    }).catch(function () { return null; });
  }

  /* source: canvas / video / bitmap. Resolves [{x,y,w,h}] in source
     pixels, or null when no detector could run. Pass retry=true from an
     explicit user tap to re-try a failed model download. */
  function detect(source, retry) {
    if (retry) mpFailed = false;
    if (!detectorSupported()) return detectMediaPipe(source);
    try {
      if (!detector) detector = new window.FaceDetector({ fastMode: true, maxDetectedFaces: 6 });
    } catch (err) {
      return detectMediaPipe(source);
    }
    return detector.detect(source).then(function (found) {
      return (found || []).map(function (f) {
        var b = f.boundingBox;
        return { x: b.x, y: b.y, w: b.width, h: b.height };
      });
    }).catch(function () { return detectMediaPipe(source); });
  }

  var api = {
    expressions: EXPRESSIONS,
    warp: warp,
    detect: detect,
    detectorSupported: detectorSupported
  };
  if (typeof window !== 'undefined') window.ToonFace = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
