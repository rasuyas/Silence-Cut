(function () {
  var nodeRequire = (typeof require !== "undefined") ? require : (window.cep_node && window.cep_node.require);
  var cp = nodeRequire("child_process");
  var fs = nodeRequire("fs");
  // apps opened from Finder get a bare PATH without Homebrew, where ffmpeg lives
  if (process.platform === "darwin") process.env.PATH = "/opt/homebrew/bin:/usr/local/bin:" + process.env.PATH;
  var logEl = document.getElementById("log");
  var btnPreview = document.getElementById("btnPreview");
  var btnCut = document.getElementById("btnCut");
  var busy = false;
  var scans = {}; // finished ffmpeg scans, so Cut does not repeat the one Preview did

  function log(m) { logEl.textContent += m + "\n"; logEl.scrollTop = logEl.scrollHeight; }
  function num(id) { return parseFloat(document.getElementById(id).value); }

  function evalScript(script) {
    return new Promise(function (resolve) { window.__adobe_cep__.evalScript(script, resolve); });
  }

  function runSilenceDetect(ffmpeg, file, stream, noiseDb, minDur) {
    return new Promise(function (resolve, reject) {
      var args = ["-hide_banner", "-nostats", "-i", file, "-map", "0:a:" + (stream - 1),
                  "-af", "silencedetect=noise=" + noiseDb + "dB:d=" + minDur, "-f", "null", "-"];
      var p;
      try { p = cp.spawn(ffmpeg, args); } catch (e) { reject(e); return; }
      var err = "";
      p.stderr.on("data", function (d) { err += d.toString(); });
      p.on("error", function (e) { reject(new Error("Could not start ffmpeg: " + e.message)); });
      p.on("close", function (code) {
        if (code !== 0) { reject(new Error("ffmpeg failed on " + file + " (exit code " + code + "):\n" + err.trim().slice(-300))); return; }
        resolve({ silences: parseSilences(err), streams: countAudioStreams(err) });
      });
    });
  }

  function scan(clip, o) {
    // the modified time is in the key, so a re-exported file is scanned again
    var key = [clip.path, fs.statSync(clip.path).mtime.getTime(), o.stream, o.noise, o.minSil].join("|");
    if (!scans[key]) {
      log("Analyzing: " + clip.name);
      scans[key] = runSilenceDetect(o.ffmpeg, clip.path, o.stream, o.noise, o.minSil);
      scans[key].catch(function () { delete scans[key]; });
    }
    return scans[key];
  }

  function run(doCut) {
    if (busy) return;
    busy = true;
    btnPreview.disabled = true;
    btnCut.disabled = true;
    logEl.textContent = "";
    var seqId;
    var o = {
      ffmpeg: document.getElementById("ffmpeg").value || "ffmpeg",
      stream: num("stream"), noise: num("noise"), minSil: num("minSil"), bigGap: num("bigGap"), pad: num("pad"),
      cutVideo: document.getElementById("cutVideo").checked
    };
    return Promise.resolve().then(function () {
      if (!(o.stream >= 1) || o.stream % 1) throw new Error("Audio stream must be 1, 2, 3...");
      if (!isFinite(o.noise) || o.noise >= 0) throw new Error("Silence threshold must be a negative dB number, e.g. -28.");
      if (!isFinite(o.minSil) || !isFinite(o.bigGap) || !isFinite(o.pad)) throw new Error("Min silence, big gap and padding must be numbers.");
      if (o.pad < 0) throw new Error("Padding cannot be negative.");
      log("Reading selected clips...");
      return evalScript("getSelectedAudioClips()");
    }).then(function (res) {
      var data;
      try { data = JSON.parse(res); } catch (e) { throw new Error(res); }
      if (data.error) throw new Error(data.error);
      if (!data.clips.length) throw new Error("Select the audio clip(s) on the timeline first.");
      if (data.clips.some(function (c) { return c.track !== data.clips[0].track; })) throw new Error("Select clips on one audio track only (Alt+click picks one half of a linked clip).");
      data.clips.forEach(function (c) {
        if (Math.abs(c.speed - 1) > 1e-4) throw new Error("Speed changes are not supported: " + c.name);
      });
      seqId = data.seqId;
      var gaps = [], warned = {}, chain = Promise.resolve();
      data.clips.forEach(function (clip) {
        chain = chain.then(function () {
          if (!clip.path) throw new Error("No media path for clip: " + clip.name);
          return scan(clip, o).then(function (r) {
            if (r.streams > 1 && !warned[clip.path]) {
              warned[clip.path] = true;
              log("WARNING: " + clip.name + " has " + r.streams + " audio streams. Checked stream " + o.stream + ". If your clip uses another one, change Audio stream.");
            }
            gaps = gaps.concat(buildGaps(clip, r.silences, o));
          });
        });
      });
      return chain.then(function () { return gaps; });
    }).then(function (gaps) {
      gaps.sort(function (a, b) { return b.s - a.s; }); // last gap first, so earlier times never shift
      var small = 0, big = 0, removed = 0;
      gaps.forEach(function (g) { if (g.ripple) small++; else big++; removed += (g.e - g.s); });
      log("Found " + small + " small gaps (ripple) and " + big + " big gaps (no ripple).");
      log("Silence to remove: " + removed.toFixed(1) + " s");
      if (!doCut) {
        gaps.slice().reverse().slice(0, 40).forEach(function (g) {
          log((g.ripple ? "small " : "BIG   ") + g.s.toFixed(2) + " -> " + g.e.toFixed(2));
        });
        return;
      }
      if (!gaps.length) { log("Nothing to cut."); return; }
      if (!window.confirm("Cut " + gaps.length + " gaps? Duplicate sequence first.")) {
        log("Cancelled");
        return;
      }
      log("Cutting...");
      var payload = JSON.stringify({ seqId: seqId, gaps: gaps, cutVideo: o.cutVideo });
      return evalScript("applyCuts(" + JSON.stringify(payload) + ")").then(function (r) { log(r); });
    }).catch(function (e) { log("ERROR: " + (e.message || e)); })
      .then(function () { busy = false; btnPreview.disabled = false; btnCut.disabled = false; });
  }

  btnPreview.onclick = function () { run(false); };
  btnCut.onclick = function () { run(true); };
})();
