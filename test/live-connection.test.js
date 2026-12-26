const test = require("node:test");
const assert = require("node:assert/strict");
const { canStartRealLive, isValidRtmpUrl, maskKeyLastFour } = require("../live-connection.js");

test("RTMP URL hanya menerima rtmp:// atau rtmps:// URL tanpa kredensial/query", () => {
  assert.equal(isValidRtmpUrl("rtmp://stream.example.com/live"), true);
  assert.equal(isValidRtmpUrl("rtmps://stream.example.com/live"), true);
  assert.equal(isValidRtmpUrl("https://stream.example.com/live"), false);
  assert.equal(isValidRtmpUrl("rtmp:///live"), false);
  assert.equal(isValidRtmpUrl("rtmp://user:pass@stream.example.com/live"), false);
  assert.equal(isValidRtmpUrl("rtmp://stream.example.com/live?key=secret"), false);
});

test("stream key hanya ditampilkan sebagai empat karakter terakhir", () => {
  assert.equal(maskKeyLastFour("sensitive-key-1234"), "•••• 1234");
  assert.equal(maskKeyLastFour("abc"), "•••• abc");
  assert.equal(maskKeyLastFour(""), "");
});

test("tombol Live Nyata hanya siap untuk akun, relay, dan sambungan terpilih yang siap", () => {
  const ready = {
    authenticated: true,
    relayAvailable: true,
    connections: { youtube: { status: "Siap Live" }, facebook: { status: "Tersimpan" } },
    selected: ["youtube"]
  };
  assert.equal(canStartRealLive(ready), true);
  assert.equal(canStartRealLive({ ...ready, authenticated: false }), false);
  assert.equal(canStartRealLive({ ...ready, relayAvailable: false }), false);
  assert.equal(canStartRealLive({ ...ready, demoActive: true }), false);
  assert.equal(canStartRealLive({ ...ready, realActive: true }), false);
  assert.equal(canStartRealLive({ ...ready, selected: ["facebook"] }), false);
  assert.equal(canStartRealLive({ ...ready, selected: ["tiktok"] }), false);
});
