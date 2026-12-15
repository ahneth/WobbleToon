/* WobbleToon Face Fun: pinch and stretch real faces into emoji expressions.
   Squish first, then optional emoji details drawn on top. Each expression is a set of warp ops on
   estimated feature points (eyes, brows, mouth, chin...) inside the face
   box. Detection uses the browser's built-in FaceDetector when it exists;
   otherwise the user taps where the faces are. All on-device. */
(function () {
  'use strict';

  /* feature points inside a face box, as fractions of width/height */
  var FEATURES = {
    eyeL: [0.30, 0.42], eyeR: [0.70, 0.42],
    browL: [0.31, 0.31], browR: [0.69, 0.31],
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
    { id: 'angry', emoji: '😡', name: 'Angry', ops: [
      ['browL', 'moveY', 0.13, 0.17], ['browR', 'moveY', 0.13, 0.17],
      ['browL', 'moveX', 0.08, 0.16], ['browR', 'moveX', -0.08, 0.16],
      ['eyeL', 'scale', 0.63, 0.14], ['eyeR', 'scale', 0.63, 0.14],
      ['forehead', 'moveY', 0.08, 0.32],
      ['mouthL', 'moveY', 0.08, 0.16], ['mouthR', 'moveY', 0.08, 0.16],
      ['mouth', 'scale', 0.49, 0.15]
    ]},
    { id: 'cry', emoji: '😭', name: 'Cry', ops: [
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
    ]},
    { id: 'cool', emoji: '😎', name: 'Cool', ops: [
      ['browL', 'moveY', 0.05, 0.16], ['browR', 'moveY', 0.05, 0.16],
      ['cheekL', 'moveY', -0.06, 0.20], ['cheekR', 'moveY', -0.06, 0.20],
      ['mouthR', 'moveY', -0.09, 0.16], ['mouthL', 'moveY', 0.03, 0.16],
      ['mouth', 'moveX', 0.04, 0.20], ['chin', 'moveY', -0.04, 0.30]
    ]},
    { id: 'disguise', emoji: '🥸', name: 'Disguise', ops: [
      ['nose', 'scale', -0.70, 0.18],
      ['browL', 'moveY', -0.08, 0.16], ['browR', 'moveY', -0.08, 0.16],
      ['eyeL', 'scale', -0.35, 0.15], ['eyeR', 'scale', -0.35, 0.15],
      ['mouth', 'scale', 0.63, 0.15],
      ['cheekL', 'moveX', -0.05, 0.20], ['cheekR', 'moveX', 0.05, 0.20]
    ]},
    { id: 'flushed', emoji: '😳', name: 'Flushed', ops: [
      ['eyeL', 'scale', -0.70, 0.17], ['eyeR', 'scale', -0.70, 0.17],
      ['browL', 'moveY', -0.09, 0.16], ['browR', 'moveY', -0.09, 0.16],
      ['mouth', 'scale', 0.84, 0.13],
      ['cheekL', 'moveY', -0.05, 0.20], ['cheekR', 'moveY', -0.05, 0.20],
      ['chin', 'moveY', -0.05, 0.30]
    ]},
    { id: 'confounded', emoji: '😖', name: 'Confounded', ops: [
      ['eyeL', 'scale', 1.19, 0.14], ['eyeR', 'scale', 1.19, 0.14],
      ['browL', 'moveY', 0.11, 0.16], ['browR', 'moveY', 0.11, 0.16],
      ['browL', 'moveX', 0.07, 0.15], ['browR', 'moveX', -0.07, 0.15],
      ['cheekL', 'moveX', 0.08, 0.20], ['cheekR', 'moveX', -0.08, 0.20],
      ['mouth', 'wave', 0.07, 0.50],
      ['mouthL', 'moveY', 0.07, 0.16], ['mouthR', 'moveY', 0.07, 0.16],
      ['forehead', 'moveY', 0.07, 0.30]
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
      var ang = Math.max(-0.9, Math.min(0.9, face.angle || 0));
      var cosA = Math.cos(ang), sinA = Math.sin(ang);
      var fcx = face.x + fw / 2, fcy = face.y + fh / 2;
      regions.push({
        x0: Math.max(0, Math.floor(face.x - fw * 0.45)),
        y0: Math.max(0, Math.floor(face.y - fh * 0.35)),
        x1: Math.min(W - 1, Math.ceil(face.x + fw * 1.45)),
        y1: Math.min(H - 1, Math.ceil(face.y + fh * 1.35))
      });
      expr.ops.forEach(function (op) {
        var f = FEATURES[op[0]];
        if (!f) return;
        var lx = (f[0] - 0.5) * fw, ly = (f[1] - 0.5) * fh;
        ops.push({
          cx: fcx + lx * cosA - ly * sinA,
          cy: fcy + lx * sinA + ly * cosA,
          kind: op[1],
          amount: op[2] * s,
          sigma: Math.max(4, op[3] * fw),
          fw: fw, fh: fh, cosA: cosA, sinA: sinA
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
              sx -= op.amount * op.fw * weight * op.cosA;
              sy -= op.amount * op.fw * weight * op.sinA;
            } else if (op.kind === 'moveY') {
              sx += op.amount * op.fh * weight * op.sinA;
              sy -= op.amount * op.fh * weight * op.cosA;
            } else if (op.kind === 'wave') {
              var localY = -dx * op.sinA + dy * op.cosA;
              var waveAmt = Math.sin(localY / Math.max(6, op.fh * 0.16)) *
                    op.amount * op.fw * weight;
              sx += waveAmt * op.cosA;
              sy += waveAmt * op.sinA;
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
        var angle = 0;
        var kp = d.keypoints || [];
        if (kp.length >= 2) { /* BlazeFace: right eye, left eye, nose... */
          var dx = (kp[1].x - kp[0].x) * cv.width;
          var dy = (kp[1].y - kp[0].y) * cv.height;
          if (dx || dy) angle = Math.atan2(dy, dx);
        }
        return {
          x: b.originX / scale, y: b.originY / scale,
          w: b.width / scale, h: b.height / scale,
          angle: Math.max(-0.9, Math.min(0.9, angle))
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
        var angle = 0;
        var eyes = (f.landmarks || []).filter(function (l) { return l.type === 'eye'; });
        if (eyes.length >= 2 && eyes[0].locations && eyes[1].locations) {
          var p = eyes[0].locations[0], q = eyes[1].locations[0];
          if (p && q) angle = Math.atan2(q.y - p.y, q.x - p.x);
        }
        return { x: b.x, y: b.y, w: b.width, h: b.height,
          angle: Math.max(-0.9, Math.min(0.9, angle)) };
      });
    }).catch(function () { return detectMediaPipe(source); });
  }


  /* ---------- emoji details drawn on the warped face ---------- */

  function heart(ctx, cx, cy, s, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.85);
    ctx.bezierCurveTo(cx - s * 1.3, cy + s * 0.1, cx - s * 0.75, cy - s * 0.95, cx, cy - s * 0.3);
    ctx.bezierCurveTo(cx + s * 0.75, cy - s * 0.95, cx + s * 1.3, cy + s * 0.1, cx, cy + s * 0.85);
    ctx.fill();
    ctx.restore();
  }

  function drop(ctx, cx, cy, s, color, angle) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle || 0);
    ctx.translate(-cx, -cy);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy - s);
    ctx.bezierCurveTo(cx + s * 0.75, cy + s * 0.25, cx + s * 0.6, cy + s, cx, cy + s);
    ctx.bezierCurveTo(cx - s * 0.6, cy + s, cx - s * 0.75, cy + s * 0.25, cx, cy - s);
    ctx.fill();
    ctx.restore();
  }

  function hand(ctx, cx, cy, w, flip) {
    /* simple cartoon hand pressed on a cheek: palm + four fingers */
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(flip, 1);
    ctx.rotate(0.35);
    ctx.fillStyle = '#ffcf9e';
    ctx.strokeStyle = 'rgba(146,84,32,.55)';
    ctx.lineWidth = Math.max(1.5, w * 0.03);
    for (var i = 0; i < 4; i++) {
      var fx = -w * 0.30 + i * w * 0.20;
      ctx.beginPath();
      ctx.ellipse(fx, -w * 0.52, w * 0.085, w * 0.30, (i - 1.5) * 0.10, 0, Math.PI * 2);
      ctx.fill(); ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(0, 0, w * 0.42, w * 0.52, 0, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.beginPath(); /* thumb */
    ctx.ellipse(w * 0.42, w * 0.05, w * 0.10, w * 0.26, -0.7, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function spiral(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, r * 0.22);
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (var a = 0; a < Math.PI * 5; a += 0.25) {
      var rr = r * a / (Math.PI * 5);
      var x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      if (a === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  function star(ctx, cx, cy, r, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + i * Math.PI / 5;
      var rr = i % 2 ? r * 0.45 : r;
      var x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function details(ctx, boxes, exprId) {
    if (!ctx || !boxes || !boxes.length) return;
    boxes.forEach(function (b) {
      var w = b.w, h = b.h;
      var P = function (name) {
        var f = FEATURES[name];
        return [b.x + f[0] * w, b.y + f[1] * h];
      };
      var eyeL = P('eyeL'), eyeR = P('eyeR'), mouth = P('mouth');
      var cheekL = P('cheekL'), cheekR = P('cheekR');
      ctx.save();
      if (b.angle) { /* details follow the head tilt */
        var ccx = b.x + w / 2, ccy = b.y + h / 2;
        ctx.translate(ccx, ccy);
        ctx.rotate(Math.max(-0.9, Math.min(0.9, b.angle)));
        ctx.translate(-ccx, -ccy);
      }
      if (exprId === 'cry') {
        [eyeL, eyeR].forEach(function (eye, side) {
          var dir = side === 0 ? -1 : 1;
          var topY = eye[1] + h * 0.02;
          var botY = b.y + h * 1.14;
          var halfW = w * 0.085;
          var cxAt = function (t) {
            return eye[0] + dir * w * 0.10 * t + Math.sin(t * Math.PI * 3.2 + side * 1.7) * w * 0.018;
          };
          var edge = function (sign) {
            var pts = [];
            for (var i = 0; i <= 24; i++) {
              var t = i / 24;
              var widen = halfW * (0.75 + 0.45 * t) *
                (1 + 0.22 * Math.sin(t * Math.PI * 5 + side * 2.1));
              pts.push([cxAt(t) + sign * widen, topY + (botY - topY) * t]);
            }
            return pts;
          };
          var left = edge(-1), right = edge(1);
          var grad = ctx.createLinearGradient(eye[0] - halfW * 1.6, 0, eye[0] + halfW * 1.6, 0);
          grad.addColorStop(0, 'rgba(30,110,230,.88)');
          grad.addColorStop(0.35, 'rgba(90,180,255,.92)');
          grad.addColorStop(0.55, 'rgba(190,235,255,.95)');
          grad.addColorStop(0.75, 'rgba(90,180,255,.92)');
          grad.addColorStop(1, 'rgba(30,110,230,.88)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(left[0][0], left[0][1]);
          left.forEach(function (p) { ctx.lineTo(p[0], p[1]); });
          /* rounded bottom */
          ctx.quadraticCurveTo(cxAt(1), botY + h * 0.05, right[24][0], right[24][1]);
          for (var i = 24; i >= 0; i--) ctx.lineTo(right[i][0], right[i][1]);
          ctx.closePath();
          ctx.fill();
          /* bright water highlight stripe */
          ctx.strokeStyle = 'rgba(255,255,255,.75)';
          ctx.lineWidth = w * 0.028;
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (var j = 2; j <= 22; j++) {
            var t2 = j / 24;
            var hx = cxAt(t2) - halfW * 0.35;
            var hy = topY + (botY - topY) * t2;
            if (j === 2) ctx.moveTo(hx, hy); else ctx.lineTo(hx, hy);
          }
          ctx.stroke();
          drop(ctx, cxAt(1) + dir * w * 0.10, botY + h * 0.06, w * 0.05, 'rgba(120,200,255,.95)');
          drop(ctx, cxAt(0.55) + dir * w * 0.16, topY + (botY - topY) * 0.62, w * 0.04, 'rgba(150,215,255,.9)');
        });
      } else if (exprId === 'love') {
        heart(ctx, eyeL[0], eyeL[1] - h * 0.045, w * 0.20, '#ff2e63');
        heart(ctx, eyeR[0], eyeR[1] - h * 0.045, w * 0.20, '#ff2e63');
        ctx.fillStyle = 'rgba(255,120,160,.45)';
        [cheekL, cheekR].forEach(function (c) {
          ctx.beginPath();
          ctx.ellipse(c[0], c[1], w * 0.16, h * 0.08, 0, 0, Math.PI * 2);
          ctx.fill();
        });
        heart(ctx, b.x + w * 1.02, b.y + h * 0.18, w * 0.07, 'rgba(255,46,99,.85)');
      } else if (exprId === 'scream') {
        /* blue shade over upper face, edges fade out softly */
        var grad = ctx.createRadialGradient(
          b.x + w / 2, b.y + h * 0.16, w * 0.08,
          b.x + w / 2, b.y + h * 0.30, w * 0.62);
        grad.addColorStop(0, 'rgba(70,110,255,.50)');
        grad.addColorStop(0.55, 'rgba(70,110,255,.34)');
        grad.addColorStop(0.85, 'rgba(70,110,255,.12)');
        grad.addColorStop(1, 'rgba(70,110,255,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(b.x + w / 2, b.y + h * 0.30, w * 0.62, h * 0.44, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (exprId === 'angry') {
        ctx.fillStyle = 'rgba(255,45,30,.42)';
        ctx.beginPath();
        ctx.ellipse(b.x + w / 2, b.y + h / 2, w * 0.54, h * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
        /* 💢 vein on forehead */
        ctx.strokeStyle = '#d90429';
        ctx.lineWidth = w * 0.05;
        ctx.lineCap = 'round';
        var vx = b.x + w * 0.78, vy = b.y + h * 0.16, vr = w * 0.09;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {
          ctx.beginPath();
          ctx.moveTo(vx + q[0] * vr * 0.25, vy + q[1] * vr * 0.25);
          ctx.quadraticCurveTo(vx + q[0] * vr * 1.1, vy + q[1] * vr * 0.35,
                               vx + q[0] * vr * 0.95, vy + q[1] * vr * 1.05);
          ctx.stroke();
        });
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        [[-0.08, 0.02], [1.08, 0.02]].forEach(function (s) {
          ctx.beginPath();
          ctx.arc(b.x + w * s[0], b.y + h * s[1], w * 0.09, 0, Math.PI * 2);
          ctx.arc(b.x + w * (s[0] + (s[0] < 0.5 ? -0.07 : 0.07)), b.y - h * 0.05, w * 0.07, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (exprId === 'weary') {
        ctx.fillStyle = 'rgba(120,80,200,.35)';
        [eyeL, eyeR].forEach(function (eye) {
          ctx.beginPath();
          ctx.ellipse(eye[0], eye[1] + h * 0.10, w * 0.13, h * 0.055, 0, 0, Math.PI * 2);
          ctx.fill();
        });
        drop(ctx, b.x - w * 0.06, b.y + h * 0.20, w * 0.065, 'rgba(120,200,255,.95)', 2.25);
        drop(ctx, b.x + w * 1.06, b.y + h * 0.28, w * 0.055, 'rgba(120,200,255,.9)', -2.25);
      } else if (exprId === 'surprised') {
        drop(ctx, b.x - w * 0.07, b.y + h * 0.18, w * 0.065, 'rgba(120,200,255,.95)', 2.25);
        drop(ctx, b.x + w * 1.07, b.y + h * 0.24, w * 0.055, 'rgba(120,200,255,.9)', -2.25);
        ctx.fillStyle = '#ffb703';
        ctx.font = '900 ' + Math.round(w * 0.30) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', b.x - w * 0.14, b.y + h * 0.34);
        ctx.fillText('!', b.x + w * 1.14, b.y + h * 0.34);
      } else if (exprId === 'wink' || exprId === 'zany') {
        ctx.fillStyle = '#ff6b9d'; /* tongue: flat top, rounded bottom */
        ctx.strokeStyle = 'rgba(190,40,90,.6)';
        ctx.lineWidth = w * 0.022;
        var tx = mouth[0] + w * 0.04, ty = mouth[1] + h * 0.015;
        var tw = w * 0.15, th = h * 0.24;
        ctx.save();
        ctx.translate(tx, ty);
        ctx.rotate(0.12);
        ctx.beginPath();
        ctx.moveTo(-tw, 0);
        ctx.lineTo(tw, 0);                       /* flat top at the mouth */
        ctx.bezierCurveTo(tw, th * 0.55, tw * 0.72, th, 0, th);
        ctx.bezierCurveTo(-tw * 0.72, th, -tw, th * 0.55, -tw, 0);
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.beginPath();                          /* centre groove */
        ctx.moveTo(0, th * 0.16);
        ctx.quadraticCurveTo(w * 0.012, th * 0.55, 0, th * 0.86);
        ctx.stroke();
        ctx.restore();
        if (exprId === 'zany') {
          star(ctx, b.x - w * 0.06, b.y + h * 0.14, w * 0.09, '#ffd166');
          star(ctx, b.x + w * 1.06, b.y + h * 0.22, w * 0.07, '#ffd166');
        }
      } else if (exprId === 'woozy') {
        spiral(ctx, eyeL[0], eyeL[1], w * 0.145, '#5a189a');
        spiral(ctx, eyeR[0], eyeR[1], w * 0.145, '#5a189a');
        ctx.strokeStyle = 'rgba(120,200,255,.9)';
        ctx.lineWidth = w * 0.03;
        [[-0.08, 0.10, 0.06], [1.08, 0.02, 0.08], [1.14, 0.20, 0.05]].forEach(function (s) {
          ctx.beginPath();
          ctx.arc(b.x + w * s[0], b.y + h * s[1], w * s[2], 0, Math.PI * 2);
          ctx.stroke();
        });
      } else if (exprId === 'sleepy') {
        ctx.fillStyle = '#4361ee';
        ctx.textAlign = 'left';
        [['Z', 0.92, 0.30, 0.16], ['Z', 1.06, 0.16, 0.22], ['Z', 1.24, -0.02, 0.30]]
          .forEach(function (z) {
            ctx.font = '900 ' + Math.round(w * z[3]) + 'px system-ui, sans-serif';
            ctx.fillText(z[0], b.x + w * z[1], b.y + h * z[2]);
          });
        ctx.strokeStyle = 'rgba(150,210,255,.95)'; /* snot bubble */
        ctx.fillStyle = 'rgba(180,225,255,.35)';
        ctx.lineWidth = w * 0.03;
        ctx.beginPath();
        ctx.arc(b.x + w * 0.60, b.y + h * 0.62, w * 0.09, 0, Math.PI * 2);
        ctx.fill(); ctx.stroke();
      } else if (exprId === 'cool') {
        var lensW = w * 0.34, lensH = h * 0.20, lensY = eyeL[1] - lensH * 0.52;
        ctx.strokeStyle = '#111';
        ctx.lineWidth = w * 0.045;
        ctx.lineCap = 'round';
        ctx.beginPath(); /* arms to face edges */
        ctx.moveTo(eyeL[0] - lensW / 2, lensY + lensH * 0.3);
        ctx.lineTo(b.x - w * 0.04, lensY + lensH * 0.12);
        ctx.moveTo(eyeR[0] + lensW / 2, lensY + lensH * 0.3);
        ctx.lineTo(b.x + w * 1.04, lensY + lensH * 0.12);
        ctx.stroke();
        [eyeL, eyeR].forEach(function (eye) {
          var x = eye[0] - lensW / 2, r = lensH * 0.42;
          var grad = ctx.createLinearGradient(x, lensY, x, lensY + lensH);
          grad.addColorStop(0, '#3a3a4a'); grad.addColorStop(0.5, '#101018');
          grad.addColorStop(1, '#000');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(x + r, lensY);
          ctx.lineTo(x + lensW - r, lensY);
          ctx.quadraticCurveTo(x + lensW, lensY, x + lensW, lensY + r);
          ctx.lineTo(x + lensW, lensY + lensH - r);
          ctx.quadraticCurveTo(x + lensW, lensY + lensH, x + lensW - r, lensY + lensH);
          ctx.lineTo(x + r, lensY + lensH);
          ctx.quadraticCurveTo(x, lensY + lensH, x, lensY + lensH - r);
          ctx.lineTo(x, lensY + r);
          ctx.quadraticCurveTo(x, lensY, x + r, lensY);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,.85)'; /* shine */
          ctx.lineWidth = w * 0.035;
          ctx.beginPath();
          ctx.moveTo(x + lensW * 0.22, lensY + lensH * 0.78);
          ctx.lineTo(x + lensW * 0.48, lensY + lensH * 0.22);
          ctx.stroke();
          ctx.lineWidth = w * 0.02;
          ctx.beginPath();
          ctx.moveTo(x + lensW * 0.55, lensY + lensH * 0.78);
          ctx.lineTo(x + lensW * 0.72, lensY + lensH * 0.40);
          ctx.stroke();
        });
        ctx.strokeStyle = '#111'; /* bridge */
        ctx.lineWidth = w * 0.05;
        ctx.beginPath();
        ctx.moveTo(eyeL[0] + lensW / 2, lensY + lensH * 0.32);
        ctx.quadraticCurveTo(b.x + w * 0.5, lensY + lensH * 0.05,
          eyeR[0] - lensW / 2, lensY + lensH * 0.32);
        ctx.stroke();
        star(ctx, b.x + w * 1.02, b.y + h * 0.18, w * 0.09, '#ffd60a');
      } else if (exprId === 'disguise') {
        var nose = P('nose');
        ctx.strokeStyle = '#222';
        ctx.lineWidth = w * 0.035;
        [eyeL, eyeR].forEach(function (eye) { /* round glasses */
          ctx.beginPath();
          ctx.arc(eye[0], eye[1], w * 0.165, 0, Math.PI * 2);
          ctx.stroke();
        });
        ctx.beginPath();
        ctx.moveTo(eyeL[0] + w * 0.165, eyeL[1]);
        ctx.lineTo(eyeR[0] - w * 0.165, eyeR[1]);
        ctx.moveTo(eyeL[0] - w * 0.165, eyeL[1]);
        ctx.lineTo(b.x - w * 0.03, eyeL[1] - h * 0.03);
        ctx.moveTo(eyeR[0] + w * 0.165, eyeR[1]);
        ctx.lineTo(b.x + w * 1.03, eyeR[1] - h * 0.03);
        ctx.stroke();
        /* bushy brows */
        ctx.strokeStyle = '#5b3a1e';
        ctx.lineWidth = w * 0.075;
        ctx.lineCap = 'round';
        [P('browL'), P('browR')].forEach(function (brow) {
          ctx.beginPath();
          ctx.moveTo(brow[0] - w * 0.14, brow[1] + h * 0.01);
          ctx.quadraticCurveTo(brow[0], brow[1] - h * 0.05, brow[0] + w * 0.14, brow[1] + h * 0.01);
          ctx.stroke();
        });
        /* big nose */
        var ng = ctx.createRadialGradient(nose[0] - w * 0.05, nose[1] - h * 0.05, w * 0.02,
          nose[0], nose[1], w * 0.17);
        ng.addColorStop(0, '#ffc4b2'); ng.addColorStop(1, '#f08a6b');
        ctx.fillStyle = ng;
        ctx.beginPath();
        ctx.ellipse(nose[0], nose[1] + h * 0.02, w * 0.135, h * 0.13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.8)';
        ctx.beginPath();
        ctx.ellipse(nose[0] - w * 0.05, nose[1] - h * 0.04, w * 0.035, h * 0.03, -0.5, 0, Math.PI * 2);
        ctx.fill();
        /* bushy moustache */
        ctx.fillStyle = '#5b3a1e';
        [-1, 1].forEach(function (dir) {
          ctx.beginPath();
          ctx.moveTo(nose[0], nose[1] + h * 0.13);
          ctx.quadraticCurveTo(nose[0] + dir * w * 0.20, nose[1] + h * 0.08,
            nose[0] + dir * w * 0.30, nose[1] + h * 0.17);
          ctx.quadraticCurveTo(nose[0] + dir * w * 0.18, nose[1] + h * 0.24,
            nose[0], nose[1] + h * 0.20);
          ctx.closePath(); ctx.fill();
        });
      } else if (exprId === 'flushed') {
        [cheekL, cheekR, P('nose')].forEach(function (c, i) {
          var r = w * (i === 2 ? 0.20 : 0.24);
          var bg = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], r);
          bg.addColorStop(0, 'rgba(255,90,130,.75)');
          bg.addColorStop(0.6, 'rgba(255,110,150,.45)');
          bg.addColorStop(1, 'rgba(255,110,150,0)');
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.ellipse(c[0], c[1], r, r * 0.72, 0, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.strokeStyle = 'rgba(160,50,70,.9)'; /* tiny o mouth */
        ctx.lineWidth = w * 0.03;
        ctx.beginPath();
        ctx.ellipse(mouth[0], mouth[1], w * 0.045, h * 0.04, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (exprId === 'confounded') {
        ctx.strokeStyle = '#3a2503';
        ctx.lineWidth = w * 0.055;
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        /* > < scrunched eyes */
        ctx.beginPath();
        ctx.moveTo(eyeL[0] - w * 0.11, eyeL[1] - h * 0.07);
        ctx.lineTo(eyeL[0] + w * 0.09, eyeL[1]);
        ctx.lineTo(eyeL[0] - w * 0.11, eyeL[1] + h * 0.07);
        ctx.moveTo(eyeR[0] + w * 0.11, eyeR[1] - h * 0.07);
        ctx.lineTo(eyeR[0] - w * 0.09, eyeR[1]);
        ctx.lineTo(eyeR[0] + w * 0.11, eyeR[1] + h * 0.07);
        ctx.stroke();
        /* forehead wrinkle */
        ctx.lineWidth = w * 0.035;
        ctx.beginPath();
        ctx.moveTo(b.x + w * 0.36, b.y + h * 0.20);
        ctx.quadraticCurveTo(b.x + w * 0.5, b.y + h * 0.16, b.x + w * 0.64, b.y + h * 0.20);
        ctx.stroke();
        /* wavy mouth */
        ctx.lineWidth = w * 0.045;
        ctx.beginPath();
        for (var i = 0; i <= 20; i++) {
          var t = i / 20;
          var mx = mouth[0] + (t - 0.5) * w * 0.42;
          var my = mouth[1] + Math.sin(t * Math.PI * 4) * h * 0.028;
          if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
        }
        ctx.stroke();
      }
      ctx.restore();
    });
  }

  var api = {
    expressions: EXPRESSIONS,
    warp: warp,
    details: details,
    detect: detect,
    detectorSupported: detectorSupported
  };
  if (typeof window !== 'undefined') window.ToonFace = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
