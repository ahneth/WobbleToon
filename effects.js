/* WobbleToon frame effects. Every effect works on one frame's pixels.
   No server, no AI upload: the cartoon look is posterised colour + ink edges. */
(function () {
  'use strict';

  var LIST = [
    { id: 'cartoon', name: 'Cartoon', smooth: true },
    { id: 'verse', name: 'Verse Pop', smooth: true },
    { id: 'halftone', name: 'Halftone Hero', smooth: false },
    { id: 'dimension', name: 'Dimension Glitch', smooth: false },
    { id: 'panels', name: 'Comic Panels', smooth: true },
    { id: 'comic', name: 'Comic Ink', smooth: true },
    { id: 'anime', name: 'Anime', smooth: true },
    { id: 'pop', name: 'Pop Art', smooth: true },
    { id: 'pixel', name: 'Pixel Game', smooth: false },
    { id: 'neon', name: 'Neon Glow', smooth: false },
    { id: 'sketch', name: 'Pencil Sketch', smooth: false },
    { id: 'thermal', name: 'Thermal', smooth: true },
    { id: 'glitch', name: 'Glitch', smooth: false },
    { id: 'oldfilm', name: 'Old Film', smooth: false },
    { id: 'ghost', name: 'Ghost Trail', smooth: true },
    { id: 'rainbow', name: 'Rainbow Trip', smooth: false },
    { id: 'kaleido', name: 'Kaleidoscope', smooth: false },
    { id: 'party', name: 'Party Mix', smooth: true },
    { id: 'none', name: 'Just 10 fps', smooth: false }
  ];

  function clamp(v) { return v < 0 ? 0 : v > 255 ? 255 : v; }

  function poster(v, levels) {
    var step = 255 / (levels - 1);
    return Math.round(Math.round(v / step) * step);
  }

  function saturate(r, g, b, amt) {
    var gray = 0.299 * r + 0.587 * g + 0.114 * b;
    return [gray + (r - gray) * amt, gray + (g - gray) * amt, gray + (b - gray) * amt];
  }

  /* Sobel edge strength per pixel, 0..~255 */
  function edges(data, w, h) {
    var gray = new Float32Array(w * h);
    for (var i = 0, p = 0; i < data.length; i += 4, p++) {
      gray[p] = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    }
    var out = new Float32Array(w * h);
    for (var y = 1; y < h - 1; y++) {
      for (var x = 1; x < w - 1; x++) {
        var p2 = y * w + x;
        var gx = -gray[p2 - w - 1] - 2 * gray[p2 - 1] - gray[p2 + w - 1]
                 + gray[p2 - w + 1] + 2 * gray[p2 + 1] + gray[p2 + w + 1];
        var gy = -gray[p2 - w - 1] - 2 * gray[p2 - w] - gray[p2 - w + 1]
                 + gray[p2 + w - 1] + 2 * gray[p2 + w] + gray[p2 + w + 1];
        out[p2] = Math.min(255, Math.sqrt(gx * gx + gy * gy) / 3.2);
      }
    }
    return { gray: gray, mag: out };
  }

  function ink(data, w, h, mag, threshold, r, g, b, strength) {
    for (var p = 0; p < w * h; p++) {
      var m = mag[p];
      if (m > threshold) {
        var a = Math.min(1, (m - threshold) / 90) * strength;
        var i = p * 4;
        data[i] += (r - data[i]) * a;
        data[i + 1] += (g - data[i + 1]) * a;
        data[i + 2] += (b - data[i + 2]) * a;
      }
    }
  }

  function hash(x, y, f) {
    var n = Math.sin(x * 127.1 + y * 311.7 + f * 74.7) * 43758.5453;
    return n - Math.floor(n);
  }

  var PARTY = ['verse', 'pop', 'dimension', 'neon', 'rainbow', 'comic', 'ghost', 'panels'];

  function apply(id, img, strength, frame, opts) {
    var s = Math.max(0, Math.min(100, strength == null ? 60 : strength)) / 100;
    var w = img.width, h = img.height, d = img.data;
    var i, p, x, y, c;
    opts = opts || {};

    if (id === 'party') {
      var partyId = opts.partyStyle || PARTY[Math.floor((frame || 0) / 10) % PARTY.length];
      return apply(partyId, img, strength, frame, opts);
    }

    if (id === 'ghost') {
      /* cartoon-ish base, then keep the brightest bits of the last painted
         frame, faded: moving things leave ghost copies behind */
      for (i = 0; i < d.length; i += 4) {
        c = saturate(poster(d[i], 7), poster(d[i + 1], 7), poster(d[i + 2], 7), 1.3);
        d[i] = clamp(c[0]); d[i + 1] = clamp(c[1]); d[i + 2] = clamp(c[2]);
      }
      if (opts.prev && opts.prev.length === d.length) {
        var decay = 0.72 + s * 0.2;
        for (i = 0; i < d.length; i += 4) {
          d[i] = Math.max(d[i], opts.prev[i] * decay);
          d[i + 1] = Math.max(d[i + 1], opts.prev[i + 1] * decay);
          d[i + 2] = Math.max(d[i + 2], opts.prev[i + 2] * decay);
        }
      }
      return img;
    }

    if (id === 'rainbow') {
      var ang = ((frame || 0) * (6 + s * 22)) * Math.PI / 180;
      var cosA = Math.cos(ang), sinA = Math.sin(ang);
      for (i = 0; i < d.length; i += 4) {
        var r0 = d[i], g0 = d[i + 1], b0 = d[i + 2];
        d[i] = clamp((0.299 + 0.701 * cosA + 0.168 * sinA) * r0 +
                     (0.587 - 0.587 * cosA + 0.330 * sinA) * g0 +
                     (0.114 - 0.114 * cosA - 0.500 * sinA) * b0);
        d[i + 1] = clamp((0.299 - 0.299 * cosA - 0.328 * sinA) * r0 +
                         (0.587 + 0.413 * cosA + 0.035 * sinA) * g0 +
                         (0.114 - 0.114 * cosA + 0.292 * sinA) * b0);
        d[i + 2] = clamp((0.299 - 0.300 * cosA + 1.250 * sinA) * r0 +
                         (0.587 - 0.588 * cosA - 1.050 * sinA) * g0 +
                         (0.114 + 0.886 * cosA - 0.203 * sinA) * b0);
        c = saturate(d[i], d[i + 1], d[i + 2], 1.25);
        d[i] = clamp(c[0]); d[i + 1] = clamp(c[1]); d[i + 2] = clamp(c[2]);
      }
      return img;
    }

    if (id === 'kaleido') {
      var srcK = new Uint8ClampedArray(d);
      for (y = 0; y < h; y++) {
        var sy = y;
        for (x = 0; x < w; x++) {
          var sx = Math.min(w - 1, Math.round(w / 2 + Math.abs(x - w / 2) * 0.75));
          var si2 = (sy * w + sx) * 4;
          i = (y * w + x) * 4;
          c = saturate(poster(srcK[si2], 8), poster(srcK[si2 + 1], 8), poster(srcK[si2 + 2], 8), 1.35);
          d[i] = clamp(c[0]); d[i + 1] = clamp(c[1]); d[i + 2] = clamp(c[2]);
        }
      }
      return img;
    }
    if (id === 'none') return img;

    if (id === 'verse' || id === 'dimension') {
      /* Spider-Verse-ish: colour layers split apart, Ben-Day dots, ink */
      var srcV = new Uint8ClampedArray(d);
      var shiftV = Math.round(2 + s * (id === 'dimension' ? 13 : 7));
      var frV = frame || 0;
      var spacingV = Math.max(5, Math.round(w / 95));
      for (y = 0; y < h; y++) {
        var bandV = Math.floor(y / Math.max(8, h / 18));
        var sliceV = 0;
        if (id === 'dimension' && hash(bandV, Math.floor(frV / 3), 4) > 0.68) {
          sliceV = Math.round((hash(bandV, Math.floor(frV / 3), 6) - 0.5) * 70 * (0.3 + s));
        }
        for (x = 0; x < w; x++) {
          i = (y * w + x) * 4;
          var xrV = Math.max(0, Math.min(w - 1, x + shiftV + sliceV));
          var xbV = Math.max(0, Math.min(w - 1, x - shiftV + sliceV));
          var xgV = Math.max(0, Math.min(w - 1, x + sliceV));
          var levelsV = id === 'dimension' ? 5 : 6;
          c = saturate(
            poster(srcV[(y * w + xrV) * 4], levelsV),
            poster(srcV[(y * w + xgV) * 4 + 1], levelsV),
            poster(srcV[(y * w + xbV) * 4 + 2], levelsV),
            1.35 + s * 0.35);
          var lumV = 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
          /* Ben-Day dots grow in the shadows */
          var gxV = ((x + spacingV / 2) % spacingV) - spacingV / 2;
          var gyV = ((y + spacingV / 2) % spacingV) - spacingV / 2;
          var darkV = Math.max(0, (185 - lumV) / 185);
          var radV = spacingV * 0.52 * darkV * (0.45 + s * 0.8);
          if (gxV * gxV + gyV * gyV < radV * radV) {
            var dotMix = id === 'dimension' ? 0.75 : 0.55;
            c[0] += (38 - c[0]) * dotMix;
            c[1] += (8 - c[1]) * dotMix;
            c[2] += (78 - c[2]) * dotMix;
          }
          d[i] = clamp(c[0]); d[i + 1] = clamp(c[1]); d[i + 2] = clamp(c[2]);
        }
      }
      if (id === 'dimension') {
        var lineX = Math.floor(hash(Math.floor(frV / 8), 11, 3) * w);
        for (y = 0; y < h; y++) {
          for (var lx = lineX; lx < Math.min(w, lineX + 3); lx++) {
            i = (y * w + lx) * 4;
            d[i] = 255; d[i + 1] = 255; d[i + 2] = 255;
          }
        }
      } else {
        var eV = edges(srcV, w, h);
        ink(d, w, h, eV.mag, 62 - s * 26, 16, 10, 34, 0.95);
      }
      return img;
    }

    if (id === 'halftone') {
      /* real CMYK dot printing on paper */
      var srcH = new Uint8ClampedArray(d);
      var spacingH = Math.max(6, Math.round(w / 78 - s * 2));
      var offsetsH = [[0, 0], [0.5, 0.5], [0.25, 0.75], [0.75, 0.25]];
      for (y = 0; y < h; y++) {
        for (x = 0; x < w; x++) {
          i = (y * w + x) * 4;
          var rH = srcH[i] / 255, gH = srcH[i + 1] / 255, bH = srcH[i + 2] / 255;
          var kH = 1 - Math.max(rH, gH, bH);
          var denomH = Math.max(0.001, 1 - kH);
          var inksH = [(1 - rH - kH) / denomH, (1 - gH - kH) / denomH, (1 - bH - kH) / denomH, kH];
          var dotH = [0, 0, 0, 0];
          for (var ch = 0; ch < 4; ch++) {
            var ox = offsetsH[ch][0] * spacingH, oy = offsetsH[ch][1] * spacingH;
            var lxH = ((x + ox) % spacingH) - spacingH / 2;
            var lyH = ((y + oy) % spacingH) - spacingH / 2;
            var radH = spacingH * 0.64 * Math.sqrt(Math.max(0, Math.min(1, inksH[ch])));
            dotH[ch] = (lxH * lxH + lyH * lyH < radH * radH) ? 1 : 0;
          }
          d[i] = 250 * (1 - dotH[0]) * (1 - dotH[3]);
          d[i + 1] = 246 * (1 - dotH[1]) * (1 - dotH[3]);
          d[i + 2] = 235 * (1 - dotH[2]) * (1 - dotH[3]);
        }
      }
      return img;
    }

    if (id === 'panels') {
      var srcP = new Uint8ClampedArray(d);
      var split1 = Math.round(w * 0.36), split2 = Math.round(w * 0.68);
      var gutter = Math.max(4, Math.round(w * 0.009));
      var spacingP = Math.max(6, Math.round(w / 85));
      for (y = 0; y < h; y++) {
        for (x = 0; x < w; x++) {
          i = (y * w + x) * 4;
          if (Math.abs(x - split1) < gutter || Math.abs(x - split2) < gutter ||
              x < gutter || y < gutter || x >= w - gutter || y >= h - gutter) {
            d[i] = 14; d[i + 1] = 10; d[i + 2] = 26;
            continue;
          }
          var panel = x < split1 ? 0 : x < split2 ? 1 : 2;
          /* each panel re-frames the middle of the scene, comic style */
          var px0 = panel === 0 ? 0 : panel === 1 ? split1 : split2;
          var px1 = panel === 0 ? split1 : panel === 1 ? split2 : w;
          var uP = (x - px0) / Math.max(1, px1 - px0);
          var sxP = Math.max(0, Math.min(w - 1, Math.round(w * (0.32 + 0.36 * uP))));
          var syP = Math.max(0, Math.min(h - 1, Math.round(h * (0.06 + 0.88 * y / h))));
          var siP = (syP * w + sxP) * 4;
          var lumP = (0.299 * srcP[siP] + 0.587 * srcP[siP + 1] + 0.114 * srcP[siP + 2]) / 255;
          if (panel === 1) {
            c = saturate(poster(srcP[siP], 6), poster(srcP[siP + 1], 6), poster(srcP[siP + 2], 6), 1.4);
          } else if (panel === 0) {
            c = [22 + lumP * 233, 28 + lumP * 62, 125 + lumP * 85];
          } else {
            c = [95 + lumP * 160, 8 + lumP * 205, 24 + lumP * 42];
          }
          if (panel !== 1) {
            var gxP = ((x + spacingP / 2) % spacingP) - spacingP / 2;
            var gyP = ((y + spacingP / 2) % spacingP) - spacingP / 2;
            var radP = spacingP * 0.42 * (1 - lumP) * (0.4 + s * 0.7);
            if (gxP * gxP + gyP * gyP < radP * radP) {
              c[0] *= 0.55; c[1] *= 0.55; c[2] *= 0.55;
            }
          }
          d[i] = clamp(c[0]); d[i + 1] = clamp(c[1]); d[i + 2] = clamp(c[2]);
        }
      }
      var eP = edges(new Uint8ClampedArray(d), w, h);
      ink(d, w, h, eP.mag, 85 - s * 30, 14, 10, 26, 0.7);
      return img;
    }

    if (id === 'pixel') {
      var src = new Uint8ClampedArray(d);
      var block = Math.max(4, Math.round(4 + s * 14));
      for (y = 0; y < h; y += block) {
        for (x = 0; x < w; x += block) {
          var cx = Math.min(w - 1, x + (block >> 1));
          var cy = Math.min(h - 1, y + (block >> 1));
          var si = (cy * w + cx) * 4;
          var pr = poster(src[si], 6), pg = poster(src[si + 1], 6), pb = poster(src[si + 2], 6);
          c = saturate(pr, pg, pb, 1.3);
          for (var yy = y; yy < Math.min(h, y + block); yy++) {
            for (var xx = x; xx < Math.min(w, x + block); xx++) {
              i = (yy * w + xx) * 4;
              d[i] = clamp(c[0]); d[i + 1] = clamp(c[1]); d[i + 2] = clamp(c[2]);
            }
          }
        }
      }
      return img;
    }

    if (id === 'glitch') {
      var srcG = new Uint8ClampedArray(d);
      var shift = Math.round(3 + s * 14);
      var f = frame || 0;
      for (y = 0; y < h; y++) {
        var band = Math.floor(y / 26);
        var slice = hash(band, f, 7) > 0.82 ? Math.round((hash(band, f, 9) - 0.5) * 60 * s) : 0;
        for (x = 0; x < w; x++) {
          i = (y * w + x) * 4;
          var xr = Math.max(0, Math.min(w - 1, x + shift + slice));
          var xb = Math.max(0, Math.min(w - 1, x - shift + slice));
          var xg = Math.max(0, Math.min(w - 1, x + slice));
          d[i] = srcG[(y * w + xr) * 4];
          d[i + 1] = srcG[(y * w + xg) * 4 + 1];
          d[i + 2] = srcG[(y * w + xb) * 4 + 2];
          if (y % 3 === 0) { d[i] *= 0.82; d[i + 1] *= 0.82; d[i + 2] *= 0.82; }
        }
      }
      return img;
    }

    var e = (id === 'thermal' || id === 'oldfilm') ? null : edges(d, w, h);

    if (id === 'cartoon' || id === 'comic' || id === 'anime') {
      var levels = id === 'comic' ? Math.max(3, Math.round(6 - s * 3))
                 : id === 'anime' ? Math.round(12 - s * 5)
                 : Math.max(3, Math.round(9 - s * 5));
      var sat = id === 'anime' ? 1.12 : 1.25 + s * 0.35;
      for (i = 0; i < d.length; i += 4) {
        var r = poster(d[i], levels), g = poster(d[i + 1], levels), b = poster(d[i + 2], levels);
        if (id === 'anime') { r += (255 - r) * 0.16; g += (255 - g) * 0.16; b += (255 - b) * 0.13; }
        if (id === 'comic') {
          var lum = (r + g + b) / 3;
          r = clamp((r - 128) * 1.15 + 128); g = clamp((g - 128) * 1.15 + 128); b = clamp((b - 128) * 1.15 + 128);
          p = i / 4; x = p % w; y = (p / w) | 0;
          if (lum < 150 && (x % 6 === 0) && (y % 6 === 0)) { r *= 0.55; g *= 0.55; b *= 0.55; }
        }
        c = saturate(r, g, b, sat);
        d[i] = clamp(c[0]); d[i + 1] = clamp(c[1]); d[i + 2] = clamp(c[2]);
      }
      var th = id === 'comic' ? 55 - s * 25 : id === 'anime' ? 95 - s * 35 : 80 - s * 40;
      if (id === 'anime') ink(d, w, h, e.mag, th, 70, 45, 40, 0.75);
      else ink(d, w, h, e.mag, th, 18, 16, 24, id === 'comic' ? 1 : 0.9);
      return img;
    }

    if (id === 'pop') {
      var palette = [[255, 45, 85], [255, 204, 0], [0, 199, 255], [255, 0, 200],
                     [0, 230, 140], [255, 110, 0], [120, 80, 255], [255, 255, 255]];
      for (i = 0; i < d.length; i += 4) {
        var mx = Math.max(d[i], d[i + 1], d[i + 2]);
        var mn = Math.min(d[i], d[i + 1], d[i + 2]);
        var lum2 = (mx + mn) / 2;
        var idx;
        if (mx - mn < 28) idx = lum2 > 170 ? 7 : lum2 > 85 ? 2 : 6;
        else if (mx === d[i]) idx = d[i + 1] > d[i + 2] ? 1 : 0;
        else if (mx === d[i + 1]) idx = d[i] > d[i + 2] ? 5 : 4;
        else idx = d[i] > d[i + 1] ? 3 : 2;
        var shade = lum2 > 175 ? 1 : lum2 > 95 ? 0.82 : 0.58;
        var col = palette[idx];
        d[i] = col[0] * shade; d[i + 1] = col[1] * shade; d[i + 2] = col[2] * shade;
      }
      ink(d, w, h, e.mag, 70 - s * 30, 10, 10, 20, 0.95);
      return img;
    }

    if (id === 'neon') {
      for (p = 0; p < w * h; p++) {
        i = p * 4; x = p % w;
        var m = e.mag[p];
        var t = x / Math.max(1, w);
        var glow = Math.min(1, m / (150 - s * 80));
        d[i] = clamp(d[i] * 0.14 + glow * (60 + 195 * t));
        d[i + 1] = clamp(d[i + 1] * 0.14 + glow * (230 - 160 * t));
        d[i + 2] = clamp(d[i + 2] * 0.2 + glow * 255);
      }
      return img;
    }

    if (id === 'sketch') {
      for (p = 0; p < w * h; p++) {
        i = p * 4;
        var shade2 = 245 - (255 - e.gray[p]) * 0.16;
        var line = Math.min(1, e.mag[p] / (120 - s * 60));
        var v = clamp(shade2 * (1 - line) + 35 * line);
        d[i] = v; d[i + 1] = v * 0.985; d[i + 2] = v * 0.95;
      }
      return img;
    }

    if (id === 'thermal') {
      var stops = [[0, 0, 0, 40], [0.25, 90, 0, 160], [0.5, 230, 30, 60],
                   [0.72, 255, 140, 0], [0.9, 255, 230, 60], [1, 255, 255, 255]];
      for (i = 0; i < d.length; i += 4) {
        var lum3 = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
        lum3 = Math.max(0, Math.min(1, (lum3 - 0.5) * (1 + s * 0.5) + 0.5));
        var k = 0;
        while (k < stops.length - 2 && lum3 > stops[k + 1][0]) k++;
        var a2 = stops[k], b2 = stops[k + 1];
        var tt = (lum3 - a2[0]) / Math.max(0.0001, b2[0] - a2[0]);
        d[i] = a2[1] + (b2[1] - a2[1]) * tt;
        d[i + 1] = a2[2] + (b2[2] - a2[2]) * tt;
        d[i + 2] = a2[3] + (b2[3] - a2[3]) * tt;
      }
      return img;
    }

    if (id === 'oldfilm') {
      var fr = frame || 0;
      var scratchX = Math.floor(hash(fr, 3, 1) * w);
      var scratchX2 = Math.floor(hash(fr, 8, 2) * w);
      for (p = 0; p < w * h; p++) {
        i = p * 4; x = p % w; y = (p / w) | 0;
        var r3 = d[i], g3 = d[i + 1], b3 = d[i + 2];
        var grain = (hash(x, y, fr) - 0.5) * (26 + s * 50);
        var dx = (x / w - 0.5) * 2, dy = (y / h - 0.5) * 2;
        var vig = 1 - Math.max(0, (dx * dx + dy * dy - 0.55)) * 0.55;
        var flicker = 0.96 + hash(fr, 1, 5) * 0.08;
        d[i] = clamp((r3 * 0.393 + g3 * 0.769 + b3 * 0.189 + grain) * vig * flicker);
        d[i + 1] = clamp((r3 * 0.349 + g3 * 0.686 + b3 * 0.168 + grain) * vig * flicker);
        d[i + 2] = clamp((r3 * 0.272 + g3 * 0.534 + b3 * 0.131 + grain) * vig * flicker);
        if (x === scratchX || x === scratchX2) {
          d[i] = clamp(d[i] + 70); d[i + 1] = clamp(d[i + 1] + 70); d[i + 2] = clamp(d[i + 2] + 60);
        }
      }
      return img;
    }

    return img;
  }

  function needsSmooth(id) {
    for (var i = 0; i < LIST.length; i++) if (LIST[i].id === id) return LIST[i].smooth;
    return false;
  }

  var api = { list: LIST, apply: apply, needsSmooth: needsSmooth };
  if (typeof window !== 'undefined') window.ToonEffects = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
