WobbleToon v1.11.0 — Wobble your face. Toon your video.
============================

Pick a short video (under 20 seconds is best; longer videos use the
first 20 seconds). WobbleToon grabs 10 frames every second, paints each
frame in the style you picked, then stitches the frames back into a
new video you can download.

Styles (19): Cartoon, Verse Pop (halftone dots + colour splitting,
Spider-Verse inspired), Halftone Hero (CMYK dot printing),
Dimension Glitch, Comic Panels, Comic Ink, Anime, Pop Art,
Pixel Game, Neon Glow, Pencil Sketch, Thermal, Glitch, Old Film,
Ghost Trail, Rainbow Trip, Kaleidoscope, Party Mix (style flips on
the music beat, with a zoom pulse), or Just 10 fps with no paint.
Hit Surprise me for a random style and strength.

Face Fun: pick an expression emoji (weary, surprised, love, wink,
zany, angry, cry, scream, woozy, sleepy, cool, disguise, flushed, confounded) and the real faces in the
video get pinched and stretched into that expression — no emoji
sticker on top. Faces are found every frame with the browser's
built-in face detector when available; otherwise tap the preview to
mark each face yourself. Squish strength is adjustable.

Frame Playground: after painting, play the flipbook, tap any frame,
doodle on it, stamp stickers or a speech bubble, repaint just that
frame in another style, hold/copy/delete frames, undo, then stitch.
Boomerang loop plays forward then backward (no sound). The result
can also be downloaded as a 6-panel comic strip PNG.

Face squishing during Make: with an expression on and auto faces,
detection runs on every frame and ALL faces found are squished,
smoothed between frames to reduce jitter. Tap-placed faces are
static marks. Find faces only previews the middle frame.

Filters: horizontal side-scrolling row with arrow buttons at both
ends; strength is a horizontal bar below the filters.

Updates: sw.js is a service worker. When online it always fetches
the newest release and refreshes the installed app automatically;
offline it serves the cached copy. Bump VERSION in sw.js together
with the ?v= strings in index.html on every release.

Photos: pick many photos instead of a video. In the More tab,
reorder them (tap one, then Move), remove or add more, and set
seconds per photo (0.3-3s). Styles, Face Fun and Emoji effects
apply; the slideshow video is silent.

Add details (Face tab, on by default): after the squish, draws the
emoji bits on each face - tear streams, heart eyes, blue shade (soft faded edge) and
red angry face, tongue, spirals, Zzz and more.

Find faces: browsers with a built-in face finder use it; others
(Chrome on Android) download a small MediaPipe face model once from
a CDN and run it on-device. Frames are never uploaded. Tap-to-place
always works as a fallback.

One-pager layout: preview stage on top, Style / Face / More tabs
below, scrolling filter grid with a vertical intensity bar, and the
Make bar pinned at the bottom. The page itself never scrolls.

Nice touches: sticky Make bar, style category filters, hold the
preview to compare with the original, Start-at trim to pick any
20-second window, paste a video with Ctrl/Cmd+V, settings are
remembered, and a Share button when the browser supports it.

Everything runs on the device in the browser. The video is never
uploaded anywhere. The cartoon look is flat colour + ink outlines
drawn per frame, not an AI redraw.

Original sound is kept when the browser allows recording it.
Output is MP4 where supported, otherwise WebM.

Files are flat on purpose: upload them all to one folder on a web
server and open index.html. Filenames stay the same every release,
so new versions overwrite the old ones.
