// Pure helpers, no Premiere/ffmpeg access. Exported for tests/silence-logic.test.js.

function parseSilences(text) {
  var out = [], cur = null, lines = text.split(/\r?\n/);
  for (var i = 0; i < lines.length; i++) {
    var m = /silence_start:\s*(-?[\d.]+)/.exec(lines[i]);
    if (m) { cur = parseFloat(m[1]); continue; }
    m = /silence_end:\s*(-?[\d.]+)/.exec(lines[i]);
    if (m && cur !== null) { out.push({ s: cur, e: parseFloat(m[1]) }); cur = null; }
  }
  if (cur !== null) out.push({ s: cur, e: 1e9 }); // silence runs to end of file
  return out;
}

// Audio streams in the input file, from ffmpeg's own log
function countAudioStreams(text) {
  return (text.split("Output #0")[0].match(/Stream #.*Audio:/g) || []).length;
}

// Source-file silence times -> sequence times, trimmed to what is actually on the timeline
function buildGaps(clip, silences, o) {
  var gaps = [];
  silences.forEach(function (sil) {
    var ss = Math.max(sil.s, clip.inPt);
    var ee = Math.min(sil.e, clip.outPt);
    var len = ee - ss;
    if (len < o.minSil) return;
    // no padding where the silence reaches the clip's own edge (within about a frame):
    // there is no speech to protect, and padding would leave a tiny silent clip behind
    var s = ss - clip.inPt < 0.04 ? clip.start : clip.start + (ss - clip.inPt) + o.pad;
    var e = clip.outPt - ee < 0.04 ? clip.start + (clip.outPt - clip.inPt) : clip.start + (ee - clip.inPt) - o.pad;
    if (e - s < 0.04) return;
    gaps.push({ s: s, e: e, track: clip.track, ripple: len < o.bigGap });
  });
  return gaps;
}

if (typeof module !== "undefined") module.exports = { parseSilences: parseSilences, countAudioStreams: countAudioStreams, buildGaps: buildGaps };
