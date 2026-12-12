/* WobbleToon: seek helper + stitching processed frames back into a video.
   Frames are stored as JPEG blobs (small). During export we decode a few
   frames ahead, draw them at exactly 10 fps, and record the canvas.
   Original sound is mixed in when the browser allows it. */
(function () {
  'use strict';

  var sharedCtx = null;
  var sharedDest = null;

  function seekTo(video, time) {
    return new Promise(function (resolve) {
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        video.removeEventListener('seeked', finish);
        resolve();
      }
      if (Math.abs(video.currentTime - time) < 0.02 && video.readyState >= 2 && !video.seeking) {
        requestAnimationFrame(finish);
        return;
      }
      video.addEventListener('seeked', finish);
      try { video.currentTime = time; } catch (err) { finish(); return; }
      setTimeout(finish, 2500); /* never hang forever on a stubborn seek */
    });
  }

  function pickMime(withAudio) {
    if (typeof MediaRecorder === 'undefined') return null;
    var tries = withAudio
      ? ['video/mp4;codecs="avc1.640028,mp4a.40.2"', 'video/mp4',
         'video/webm;codecs="vp9,opus"', 'video/webm;codecs="vp8,opus"', 'video/webm']
      : ['video/mp4;codecs="avc1.640028"', 'video/mp4',
         'video/webm;codecs="vp9"', 'video/webm;codecs="vp8"', 'video/webm'];
    for (var i = 0; i < tries.length; i++) {
      try { if (MediaRecorder.isTypeSupported(tries[i])) return tries[i]; } catch (err) { /* keep trying */ }
    }
    return '';
  }

  function extFor(mime) {
    return mime && mime.indexOf('mp4') >= 0 ? 'mp4' : 'webm';
  }

  /* opts: canvas, frames[Blob], fps, duration, audioVideo (element or null),
     useAudio, onProgress(fraction), isCancelled() */
  function assemble(opts) {
    return new Promise(function (resolve, reject) {
      var canvas = opts.canvas;
      var ctx = canvas.getContext('2d');
      var frames = opts.frames;
      var fps = opts.fps || 10;
      var duration = opts.duration;

      if (!canvas.captureStream || typeof MediaRecorder === 'undefined') {
        reject(new Error('This browser cannot record video yet. Try updating it, or use Chrome or Edge.'));
        return;
      }

      var stream = canvas.captureStream(fps);
      var audioVideo = opts.audioVideo || null;
      var wantAudio = !!(opts.useAudio && audioVideo);

      if (wantAudio) {
        try {
          /* One shared AudioContext for the page: a media element can only
             ever be wired into a single context, so never close it. */
          if (!sharedCtx) {
            var AC = window.AudioContext || window.webkitAudioContext;
            sharedCtx = new AC();
            sharedDest = sharedCtx.createMediaStreamDestination();
          }
          if (!audioVideo._toonSource) {
            audioVideo._toonSource = sharedCtx.createMediaElementSource(audioVideo);
          }
          try { audioVideo._toonSource.disconnect(); } catch (err) { /* first time */ }
          audioVideo._toonSource.connect(sharedDest);
          var tracks = sharedDest.stream.getAudioTracks();
          for (var ti = 0; ti < tracks.length; ti++) stream.addTrack(tracks[ti]);
          if (!tracks.length) wantAudio = false;
        } catch (err) {
          wantAudio = false; /* silent video is better than no video */
        }
      }

      var mime = pickMime(wantAudio);
      if (mime === null) {
        reject(new Error('This browser cannot record video yet. Try updating it, or use Chrome or Edge.'));
        return;
      }
      var recorder;
      try {
        recorder = new MediaRecorder(stream, mime
          ? { mimeType: mime, videoBitsPerSecond: 6000000 }
          : { videoBitsPerSecond: 6000000 });
      } catch (err) {
        try { recorder = new MediaRecorder(stream); }
        catch (err2) { reject(new Error('Video recording failed to start.')); return; }
      }
      var actualMime = recorder.mimeType || mime || 'video/webm';

      /* decode-ahead cache, at most ~8 bitmaps alive */
      var bitmaps = {};
      var decoding = {};
      function decodeFrame(blob) {
        if (typeof createImageBitmap !== 'undefined') return createImageBitmap(blob);
        return new Promise(function (resolve, reject) {
          var url = URL.createObjectURL(blob);
          var img = new Image();
          img.onload = function () { URL.revokeObjectURL(url); resolve(img); };
          img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('decode')); };
          img.src = url;
        });
      }
      function ensure(idx) {
        if (idx < 0 || idx >= frames.length || bitmaps[idx] || decoding[idx]) return;
        decoding[idx] = decodeFrame(frames[idx]).then(function (bmp) {
          bitmaps[idx] = bmp;
          delete decoding[idx];
        }).catch(function () { delete decoding[idx]; });
      }
      function dropBefore(idx) {
        Object.keys(bitmaps).forEach(function (k) {
          if (Number(k) < idx - 1) {
            if (bitmaps[k].close) bitmaps[k].close();
            delete bitmaps[k];
          }
        });
      }

      var chunks = [];
      recorder.ondataavailable = function (ev) {
        if (ev.data && ev.data.size) chunks.push(ev.data);
      };

      var finished = false;
      function cleanup() {
        Object.keys(bitmaps).forEach(function (k) {
          if (bitmaps[k].close) bitmaps[k].close();
        });
        bitmaps = {};
        if (audioVideo) { try { audioVideo.pause(); } catch (err) { /* ok */ } }
      }

      recorder.onstop = function () {
        if (finished) return;
        finished = true;
        cleanup();
        resolve({ blob: new Blob(chunks, { type: actualMime }), mime: actualMime, ext: extFor(actualMime), hadAudio: wantAudio });
      };
      recorder.onerror = function () {
        if (finished) return;
        finished = true;
        cleanup();
        reject(new Error('Video recording hit a snag.'));
      };

      ensure(0);
      var startWait = Date.now();
      (function waitFirst() {
        if (bitmaps[0] || Date.now() - startWait > 3000) begin();
        else setTimeout(waitFirst, 30);
      })();

      function begin() {
        if (bitmaps[0]) ctx.drawImage(bitmaps[0], 0, 0, canvas.width, canvas.height);
        for (var k = 1; k < 8; k++) ensure(k);
        if (wantAudio && audioVideo) {
          /* Start the sound first and only roll the recorder once it is
             actually playing, so picture and sound stay in sync. */
          var rolled = false;
          var roll = function () {
            if (rolled) return;
            rolled = true;
            audioVideo.removeEventListener('playing', roll);
            startRecording(true);
          };
          audioVideo.addEventListener('playing', roll);
          audioVideo.currentTime = opts.audioStart || 0;
          audioVideo.muted = false;
          audioVideo.volume = 1;
          if (sharedCtx && sharedCtx.state === 'suspended') sharedCtx.resume();
          var playPromise = audioVideo.play();
          if (playPromise && playPromise.catch) {
            playPromise.catch(function () { roll(); });
          }
          setTimeout(roll, 1200); /* never wait forever */
        } else {
          startRecording(false);
        }
      }

      function startRecording(audioStarted) {
        if (finished) return;
        if (opts.isCancelled && opts.isCancelled()) {
          finished = true;
          cleanup();
          reject(new Error('cancelled'));
          return;
        }
        recorder.start(250);
        var t0 = performance.now();

        var lastIdx = -1;
        function tick() {
          if (finished) return;
          if (opts.isCancelled && opts.isCancelled()) {
            finished = true;
            try { recorder.stop(); } catch (err) { /* ok */ }
            cleanup();
            reject(new Error('cancelled'));
            return;
          }
          var t;
          var timerT = (performance.now() - t0) / 1000;
          if (audioStarted && audioVideo && !audioVideo.paused && audioVideo.currentTime > 0) {
            t = audioVideo.currentTime - (opts.audioStart || 0);
          } else {
            t = timerT;
          }
          if (timerT > duration + 6) t = duration; /* stalled sound cannot hang us */
          var idx = Math.min(frames.length - 1, Math.floor(t * fps));
          if (idx !== lastIdx) {
            lastIdx = idx;
            if (bitmaps[idx]) ctx.drawImage(bitmaps[idx], 0, 0, canvas.width, canvas.height);
            for (var k2 = idx + 1; k2 < idx + 9; k2++) ensure(k2);
            dropBefore(idx);
          }
          if (opts.onProgress) opts.onProgress(Math.min(1, t / duration));
          if (t >= duration) {
            /* hold the last frame a beat, then stop */
            if (bitmaps[frames.length - 1]) {
              ctx.drawImage(bitmaps[frames.length - 1], 0, 0, canvas.width, canvas.height);
            }
            setTimeout(function () {
              try { recorder.stop(); } catch (err) { /* onstop still fires */ }
            }, 120);
            return;
          }
          requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      }
    });
  }

  window.ToonVideo = { seekTo: seekTo, pickMime: pickMime, assemble: assemble };
})();
