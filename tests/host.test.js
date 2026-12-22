// Runs host.jsx against a fake timeline (25 fps, one 10 s clip per track).
var assert = require("assert"), fs = require("fs"), path = require("path"), vm = require("vm");
var TICKS = 254016000000;

function run(opt) {
  var all = [];
  function track(name) {
    var items = [];
    function item(a, b, src) {
      var it = {
        start: { seconds: a }, end: { seconds: b }, src: src,
        remove: function (ripple) {
          if (opt.failRemove === name) throw new Error("remove failed");
          items.splice(items.indexOf(it), 1);
          var len = it.end.seconds - it.start.seconds;
          if (ripple) all.forEach(function (tr) {
            tr.items.forEach(function (x) {
              if (x.start.seconds >= it.end.seconds - 1e-6) { x.start.seconds -= len; x.end.seconds -= len; }
            });
          });
        }
      };
      return it;
    }
    items.push(item(0, 10, 0));
    var clips = new Proxy(items, { get: function (t, k) { return k === "numItems" ? t.length : t[k]; } });
    var tr = {
      items: items, clips: clips,
      razor: function (tc) {
        if (opt.failRazor === name) throw new Error("razor failed");
        var t = parseFloat(tc);
        items.slice().forEach(function (it) {
          if (t <= it.start.seconds || t >= it.end.seconds) return;
          items.splice(items.indexOf(it) + 1, 0, item(t, it.end.seconds, it.src + t - it.start.seconds));
          it.end.seconds = t;
        });
      }
    };
    all.push(tr);
    return tr;
  }
  var A = [track("A1")], V = [track("V1")];
  A.numTracks = V.numTracks = 1;
  var seq = { sequenceID: "seq-1", audioTracks: A, videoTracks: V, timebase: String(TICKS / 25), zeroPoint: "0", getSettings: function () { if (opt.failSettings) throw new Error("no settings"); return {}; } };
  var ctx = {
    app: { project: { activeSequence: seq }, enableQE: function () {} },
    qe: { project: { getActiveSequence: function () {
      return { getAudioTrackAt: function (i) { return A[i]; }, getVideoTrackAt: function (i) { return V[i]; } };
    } } },
    Time: function () { this.getFormatted = function () { return String(this.seconds); }; }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../host/host.jsx"), "utf8"), ctx);
  var gap = { s: opt.s === undefined ? 4 : opt.s, e: opt.e || 4.4, track: 0, ripple: opt.ripple !== false };
  var log = ctx.applyCuts(JSON.stringify({ seqId: opt.seqId || "seq-1", gaps: [gap], cutVideo: true }));
  function layout(tr) {
    return tr.items.map(function (i) { return [i.start.seconds, i.end.seconds, i.src].map(function (n) { return +n.toFixed(3); }); });
  }
  return { log: log, a: layout(A[0]), v: layout(V[0]) };
}

// ripple closes the hole on both tracks, plain delete leaves it open
var r = run({});
assert.ok(/^Cut 1 of 1/.test(r.log), r.log);
assert.deepStrictEqual(r.a, [[0, 4, 0], [4, 9.6, 4.4]]);
assert.deepStrictEqual(r.v, r.a);
r = run({ ripple: false });
assert.deepStrictEqual(r.a, [[0, 4, 0], [4.4, 10, 4.4]]);
assert.deepStrictEqual(r.v, r.a);

// a gap at the clip's own start or end leaves no sliver
r = run({ s: 0, e: 1 });
assert.deepStrictEqual([r.a, r.v], [[[0, 9, 1]], [[0, 9, 1]]]);
r = run({ s: 9, e: 10 });
assert.deepStrictEqual([r.a, r.v], [[[0, 9, 0]], [[0, 9, 0]]]);

// any failed step: reported, nothing ripples, both tracks still end at 10 s
[{ failRazor: "A1" }, { failRazor: "V1" }, { failRemove: "V1" }, { failRemove: "A1" }, { failSettings: true }].forEach(function (opt) {
  r = run(opt);
  assert.ok(/^Cut 0 of 1/.test(r.log) && /Skipped|failed/.test(r.log), r.log);
  assert.strictEqual(r.a[r.a.length - 1][1], 10);
  assert.strictEqual(r.v[r.v.length - 1][1], 10);
});

// another sequence became active: untouched
r = run({ seqId: "other" });
assert.ok(/active sequence changed/.test(r.log), r.log);
assert.deepStrictEqual([r.a, r.v], [[[0, 10, 0]], [[0, 10, 0]]]);

console.log("host tests passed");
