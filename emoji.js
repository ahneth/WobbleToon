/* WobbleToon emoji layer: categories + motion effects drawn per frame. */
(function () {
  'use strict';

  var CATEGORIES = [
    { id: 'faces', name: '😀 Faces', emojis: '😀😁😂🤣😊😍😘😎🤩🥳😜🤪😝🤑🤗🤔🤨😐😑🙄😏😣😥😮🤐😯😪😫🥱😴😌😛😋😎😲😳🥺😦😧😨😰😱🥵🥶😭😤😡🤬😈👿💀👻👽🤖🎃😺😸😹😻😼🙀' },
    { id: 'animals', name: '🐶 Animals', emojis: '🐶🐱🐭🐹🐰🦊🐻🐼🐨🐯🦁🐮🐷🐸🐵🙈🙉🙊🐒🐔🐧🐦🐤🦆🦅🦉🦇🐺🐗🐴🦄🐝🐛🦋🐌🐞🐜🦟🦗🕷🦂🐢🐍🦎🐙🦑🦐🦞🦀🐡🐠🐟🐬🐳🐋🦈🐊🐅🐆🦓🦍🦧🐘🦛🦏🐪🐫🦒🦘🐃🐂🐄🐎🐖🐏🐑🦙🐐🦌🐕🐩🦮🐈🐓🦃🦚🦜🦢🦩🕊🐇🦝🦨🦦🦥🐁🐀🐿🦔' },
    { id: 'food', name: '🍔 Food', emojis: '🍏🍎🍐🍊🍋🍌🍉🍇🍓🫐🍈🍒🍑🥭🍍🥥🥝🍅🍆🥑🥦🥬🥒🌶🫑🌽🥕🫒🧄🧅🥔🍠🥐🥯🍞🥖🥨🧀🥚🍳🧈🥞🧇🥓🥩🍗🍖🦴🌭🍔🍟🍕🫓🥪🥙🧆🌮🌯🫔🥗🥘🫕🥫🍝🍜🍲🍛🍣🍱🥟🦪🍤🍙🍚🍘🍥🥠🥮🍢🍡🍧🍨🍦🥧🧁🍰🎂🍮🍭🍬🍫🍿🍩🍪🌰🥜🍯🥛🍼☕🫖🍵🧃🥤🧋🍶🍺🍻🥂🍷🥃🍸🍹🧉🍾' },
    { id: 'nature', name: '🌸 Nature', emojis: '🌸💮🏵🌹🥀🌺🌻🌼🌷🌱🪴🌲🌳🌴🌵🌾🌿☘🍀🍁🍂🍃🪹🪺🍄🌰🦀🌍🌎🌏🌐🗺🧭🏔⛰🌋🗻🏕🏖🏜🏝🏞🌅🌄🌠🎇🎆🌇🌆🏙🌃🌌🌉🌁⭐🌟💫✨⚡☄💥🔥🌪🌈☀🌤⛅🌦🌧⛈🌩🌨❄☃⛄🌬💨💧💦☔☂🌊🌫' },
    { id: 'play', name: '⚽ Play', emojis: '⚽🏀🏈⚾🥎🎾🏐🏉🥏🎱🪀🏓🏸🏒🏑🥍🏏🪃🥅⛳🪁🏹🎣🤿🥊🥋🎽🛹🛼🛷⛸🥌🎿⛷🏂🪂🏋🤼🤸⛹🤾🏌🏇🧘🏄🏊🚣🧗🚵🚴🏆🥇🥈🥉🏅🎖🏵🎗🎫🎟🎪🤹🎭🩰🎨🎬🎤🎧🎼🎹🥁🪘🎷🎺🪗🎸🪕🎻🎲♟🎯🎳🎮🎰🧩🚗🚕🚙🚌🚎🏎🚓🚑🚒🚐🛻🚚🚛🚜🏍🛵🚲🛴🛹🚏🛣🛤🛢⛽🚨🚥🚦🛑🚧⚓⛵🛶🚤🛳⛴🛥🚢✈🛩🛫🛬🪂💺🚁🚟🚠🚡🛰🚀🛸🛎🧳⌛⏳⌚⏰⏱⏲🕰' },
    { id: 'symbols', name: '❤️ Symbols', emojis: '❤️🧡💛💚💙💜🖤🤍🤎💔❣️💕💞💓💗💖💘💝💟☮️✝️☪️🕉️☸️✡️🔯🕎☯️☦️🛐⛎♈♉♊♋♌♍♎♏♐♑♒♓🆔⚛️🉑☢️☣️📴📳🈶🈚🈸🈺🈷️✴️🆚💮🉐㊙️㊗️🈴🈵🈹🈲🅰️🅱️🆎🆑🅾️🆘❌⭕🛑⛔📛🚫💯💢♨️🚷🚯🚳🚱🔞📵🚭❗❕❓❔‼️⁉️🔅🔆〽️⚠️🚸🔱⚜️🔰♻️✅🈯💹❇️✳️❎🌐💠Ⓜ️🌀💤🏧🚾♿🅿️🛗🈳🈂️🛂🛃🛄🛅🚹🚺🚼⚧️🚻🚮🎦📶🈁🔣ℹ️🔤🔡🔠🆖🆗🆙🆒🆕🆓0️⃣1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣8️⃣9️⃣🔟🔢#️⃣*️⃣⏏️▶️⏸️⏯️⏹️⏺️⏭️⏮️⏩⏪⏫⏬◀️🔼🔽➡️⬅️⬆️⬇️↗️↘️↙️↖️↕️↔️↪️↩️⤴️⤵️🔀🔁🔂🔄🔃🎵🎶➕➖➗✖️♾️💲💱™️©️®️〰️➰➿🔚🔙🔛🔝🔜✔️☑️🔘🔴🟠🟡🟢🔵🟣🟤⚫⚪🟥🟧🟨🟩🟦🟪🟫⬛⬜◼️◻️◾◽▪️▫️🔶🔷🔸🔹🔺🔻💠🔘🔳🔲' }
  ];

  /* split a string into grapheme-ish emoji units */
  function splitEmojis(str) {
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      var seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
      return Array.from(seg.segment(str), function (s) { return s.segment; });
    }
    return Array.from(str);
  }
  CATEGORIES.forEach(function (c) { c.list = splitEmojis(c.emojis); });

  var EFFECTS = [
    { id: 'off', name: 'Off' },
    { id: 'popping', name: '🫧 Popping' },
    { id: 'bouncing', name: '🏀 Bouncing' },
    { id: 'dribbling', name: '⚽ Dribbling' },
    { id: 'running', name: '🏃 Running' }
  ];

  /* deterministic PRNG so a Make run is smooth frame to frame */
  function mulberry(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeInstances(selected, quantity, seed) {
    var rand = mulberry(seed || 1234567);
    var out = [];
    if (!selected || !selected.length) return out;
    for (var i = 0; i < quantity; i++) {
      out.push({
        emoji: selected[Math.floor(rand() * selected.length)],
        r1: rand(), r2: rand(), r3: rand(), r4: rand(), r5: rand(),
        sizeMul: 0.65 + rand() * 0.7
      });
    }
    return out;
  }

  function tri(x) { /* triangle wave 0..1..0 */
    var f = x - Math.floor(x);
    return f < 0.5 ? f * 2 : 2 - f * 2;
  }

  /* Draw the emoji layer for time t (seconds) onto ctx sized w x h.
     sizePx is the base emoji size at 720p height. */
  function draw(ctx, w, h, t, effect, instances, sizePx) {
    if (!instances || !instances.length || effect === 'off') return;
    var base = sizePx * (h / 720);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    instances.forEach(function (inst) {
      var size = base * inst.sizeMul;
      var x = 0, y = 0, scale = 1, alpha = 1, rot = 0, squashY = 1;
      if (effect === 'popping') {
        var cycle = 2.2 + inst.r3 * 2.4;
        var ph = ((t / cycle) + inst.r4) % 1;
        x = (0.08 + inst.r1 * 0.84) * w + Math.sin(t * 2 + inst.r2 * 6.28) * w * 0.02;
        y = h * (1.05 - ph * (0.75 + inst.r2 * 0.3));
        scale = 0.55 + ph * 0.65;
        if (ph > 0.92) { /* pop! */
          var pop = (ph - 0.92) / 0.08;
          scale *= 1 + pop * 0.9;
          alpha = 1 - pop;
        }
        rot = Math.sin(t * 1.5 + inst.r5 * 6.28) * 0.18;
      } else if (effect === 'bouncing') {
        var vx = 0.10 + inst.r3 * 0.16, vy = 0.14 + inst.r4 * 0.20;
        x = (0.06 + tri(t * vx + inst.r1) * 0.88) * w;
        var by = tri(t * vy + inst.r2);
        y = (0.08 + by * 0.84) * h;
        if (by > 0.96) squashY = 0.72;
        rot = Math.sin(t * 3 + inst.r5 * 6.28) * 0.35;
      } else if (effect === 'dribbling') {
        var dir = inst.r5 > 0.5 ? 1 : -1;
        var speed = 0.10 + inst.r3 * 0.12;
        var px = ((inst.r1 + dir * t * speed) % 1.2 + 1.2) % 1.2 - 0.1;
        x = px * w;
        var bounce = Math.abs(Math.sin(t * (3.2 + inst.r4 * 2.4) + inst.r2 * 6.28));
        var floor = h * (0.88 + inst.r2 * 0.06);
        y = floor - bounce * h * (0.16 + inst.r4 * 0.14);
        if (bounce < 0.12) squashY = 0.74;
        rot = dir * (1 - bounce) * 0.25;
      } else if (effect === 'running') {
        var rdir = inst.r5 > 0.5 ? 1 : -1;
        var rspeed = 0.28 + inst.r3 * 0.30;
        var rx = ((inst.r1 + rdir * t * rspeed) % 1.3 + 1.3) % 1.3 - 0.15;
        x = rx * w;
        y = (0.12 + inst.r2 * 0.76) * h + Math.abs(Math.sin(t * 9 + inst.r4 * 6.28)) * -h * 0.025;
        rot = rdir * 0.16 + Math.sin(t * 9 + inst.r4 * 6.28) * 0.10;
        scale = 0.9 + inst.r4 * 0.3;
      }
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(scale, scale * squashY);
      ctx.font = Math.round(size) + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
      ctx.fillText(inst.emoji, 0, 0);
      ctx.restore();
    });
    ctx.restore();
  }

  var api = {
    categories: CATEGORIES,
    effects: EFFECTS,
    makeInstances: makeInstances,
    draw: draw
  };
  if (typeof window !== 'undefined') window.ToonEmoji = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
