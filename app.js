const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const dialog = $("#app-dialog");
const toast = $("#toast");
const profile = { name: "Kang Sudirman", username: "slidepulse", bio: "Owner & Founder SlidePulse Studio · Bandung, Indonesia" };
let installPrompt;
let cameraStream;
let cameraRequestId = 0;
let cameraRequestPending = false;
let toastTimer;
let slideTimer;
let activeSlide = 0;
let previewPlaying = false;
let currentFile;
let projectSlides = [];
let mediaUrls = new Set();
let activeAudioUrl = "";
let recordingBlob;
let recordingStream;
let recordingRecorder;
let recordingChunks = [];
let recordingStartedAt = 0;
let recordingVersion = "id";
const versionAudioUrls = { id: "", en: "", su: "" };
const versionRecordings = { id: null, en: null, su: null };
const versionAudioDurations = { id: 0, en: 0, su: 0 };
let recordingTimer;
let generatedVideoBlob;
let translations = { id: [], en: [], su: [] };
let visitorMode = false;
let brandLogoData = "";
let liveTimer;
let liveViewersTimer;
let liveScheduleTimer;
let liveScheduleTimestamp = null;
let liveScheduleMessage = "";
let microphoneStream;
let microphoneContext;
let microphoneFrame;
let microphoneRequestId = 0;
let thumbnailUrl;
let thumbnailRequestId = 0;
const SHARE_QUEUE_KEY = "slidepulse-share-queue";
const LIVE_STATE_KEY = "slidepulse-live-studio";
const LIVE_SESSION_HISTORY_KEY = "slidepulse-live-session-history";
const LIVE_SCHEDULE_KEY = "slidepulse-live-schedule";
let shareQueue;
let liveSessionHistory = [];
let liveSessionFeedback = "";
const liveConnectionState = {
  apiAvailable: false,
  authenticated: false,
  relayAvailable: false,
  connections: {
    youtube: { configured: false, lastFour: "", status: "Belum disambungkan" },
    facebook: { configured: false, lastFour: "", status: "Belum disambungkan" }
  }
};
let realLiveSession;
let realLivePeer;
let realLiveStream;
let realLiveWhipResource;
let realLiveStarting = false;
const livePlatforms = [
  ["youtube", "YouTube", "https://studio.youtube.com/"],
  ["tiktok", "TikTok", "https://www.tiktok.com/live/creator-center"],
  ["facebook", "Facebook", "https://www.facebook.com/live/producer/"],
  ["instagram", "Instagram", "https://www.instagram.com/"]
];
const liveDemoComments = ["Semangat live-nya! ✨", "Salam dari Bandung 👋", "Kontennya bermanfaat!", "Suaranya jelas 👍"];
let liveState = {
  selected: livePlatforms.map(([id]) => id),
  statuses: {},
  queue: livePlatforms.map(([id]) => ({ id, status: "Belum Dibuka" })),
  startedAt: 0,
  elapsed: 0,
  title: "",
  description: "",
  activeTitle: "",
  activePlatforms: []
};
let liveQueueMessage = "";

const platforms = [
  ["youtube", "YouTube Shorts & Video", "▶", "Buat Shorts atau video panjang", "https://studio.youtube.com/"],
  ["tiktok", "TikTok", "♪", "Video pendek", "https://www.tiktok.com/upload"],
  ["instagram", "Instagram Reels", "◎", "Reels dan video", "https://www.instagram.com/"],
  ["facebook", "Facebook Reels & Video", "f", "Reels dan video", "https://www.facebook.com/reels/create/"],
  ["threads", "Threads", "@", "Teks dan media", "https://www.threads.net/"],
  ["shopee", "Shopee Video", "S", "Buka situs/aplikasi resmi", "https://shopee.co.id/"],
  ["snackvideo", "SnackVideo", "s", "Buka situs/aplikasi resmi", "https://www.snackvideo.com/"]
];

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function setTab(tab) {
  $$(".page").forEach(page => page.classList.toggle("active", page.id === tab));
  $$(".nav-item").forEach(item => item.classList.toggle("active", item.dataset.tab === tab));
  $$(".top-nav-item").forEach(item => {
    const active = item.dataset.tab === tab;
    item.classList.toggle("active", active);
    if (active) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });
  if (tab !== "live") stopMicrophoneTest();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderPlatforms() {
  $("#platform-list").innerHTML = platforms.map(([id, name, icon, subtitle], index) => `
    <article class="platform-card">
      <span class="platform-logo" aria-hidden="true">${icon}</span>
      <div class="platform-details"><b>${name}</b><small>${subtitle} · OAuth belum tersedia</small></div>
      <button class="platform-action" type="button" data-platform="${index}" aria-label="Buka opsi manual ${name}">Opsi manual</button>
    </article>`).join("");
  $("#share-platform-options").innerHTML = platforms.map(([id, name]) => `
    <label class="share-platform-option"><input type="checkbox" value="${id}" checked><span>${name}</span></label>`).join("");
}

function saveLiveState() {
  try {
    const savedState = {
      selected: liveState.selected,
      statuses: liveState.statuses,
      queue: liveState.queue,
      startedAt: liveState.startedAt,
      elapsed: liveState.elapsed,
      title: liveState.title,
      description: liveState.description,
      activeTitle: liveState.activeTitle,
      activePlatforms: liveState.activePlatforms
    };
    localStorage.setItem(LIVE_STATE_KEY, JSON.stringify(savedState));
    return true;
  } catch (error) {
    liveQueueMessage = "Pilihan atau status live tidak dapat disimpan di perangkat ini.";
    console.warn("Status live gagal disimpan:", error);
    return false;
  }
}

function restoreLiveState() {
  try {
    const saved = localStorage.getItem(LIVE_STATE_KEY);
    if (!saved) return;
    const parsed = JSON.parse(saved);
    const validIds = new Set(livePlatforms.map(([id]) => id));
    const validStatuses = new Set(["Belum Live", "Live (demo)", "Belum Mulai", "Demo Berjalan", "Selesai"]);
    const validQueueStatuses = new Set(["Belum Dibuka", "Sedang Dibuka", "Selesai", "Dilewati"]);
    if (!Array.isArray(parsed.selected) || !parsed.statuses || typeof parsed.statuses !== "object" || !Array.isArray(parsed.queue)) {
      throw new Error("Format status live tidak valid");
    }
    const selected = [...new Set(parsed.selected.filter(id => validIds.has(id)))];
    const restoredRunning = Number.isFinite(parsed.startedAt) && parsed.startedAt > 0;
    const statuses = {};
    for (const [id] of livePlatforms) {
      const status = parsed.statuses[id];
      statuses[id] = restoredRunning && validStatuses.has(status) && ["Demo Berjalan", "Live (demo)"].includes(status) ? "Live (demo)" : "Belum Live";
    }
    const queue = parsed.queue
      .filter(item => item && validIds.has(item.id) && selected.includes(item.id) && validQueueStatuses.has(item.status))
      .map(item => ({ id: item.id, status: item.status }));
    liveState = {
      selected,
      statuses,
      queue,
      startedAt: Number.isFinite(parsed.startedAt) ? parsed.startedAt : 0,
      elapsed: Number.isFinite(parsed.elapsed) && parsed.elapsed >= 0 ? parsed.elapsed : 0,
      title: typeof parsed.title === "string" ? parsed.title.slice(0, 100) : "",
      description: typeof parsed.description === "string" ? parsed.description.slice(0, 500) : "",
      activeTitle: typeof parsed.activeTitle === "string" ? parsed.activeTitle.slice(0, 100) : (restoredRunning ? (typeof parsed.title === "string" ? parsed.title.slice(0, 100) : "") : ""),
      activePlatforms: Array.isArray(parsed.activePlatforms)
        ? [...new Set(parsed.activePlatforms.filter(id => validIds.has(id)))]
        : (restoredRunning ? selected : [])
    };
  } catch (error) {
    liveQueueMessage = "Status live tersimpan tidak dapat dibaca. Pilihan bawaan dipulihkan.";
    console.warn("Status live tersimpan tidak valid:", error);
  }
}

function restoreLiveSessionHistory() {
  try {
    const saved = localStorage.getItem(LIVE_SESSION_HISTORY_KEY);
    if (!saved) return;
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) throw new Error("Format riwayat sesi tidak valid");
    const validIds = new Set(livePlatforms.map(([id]) => id));
    liveSessionHistory = parsed
      .filter(session => session && typeof session.title === "string" && Array.isArray(session.platforms)
        && Number.isFinite(session.duration) && session.duration >= 0
        && Number.isFinite(session.stoppedAt) && session.stoppedAt > 0)
      .map(session => ({
        title: session.title.slice(0, 100),
        platforms: [...new Set(session.platforms.filter(id => validIds.has(id)))],
        duration: Math.floor(session.duration),
        stoppedAt: session.stoppedAt
      }))
      .slice(0, 5);
  } catch (error) {
    liveSessionFeedback = "Riwayat sesi tersimpan tidak dapat dibaca.";
    console.warn("Riwayat sesi live tidak valid:", error);
  }
}

function saveLiveSessionHistory() {
  try {
    localStorage.setItem(LIVE_SESSION_HISTORY_KEY, JSON.stringify(liveSessionHistory));
    liveSessionFeedback = "";
    return true;
  } catch (error) {
    liveSessionFeedback = "Riwayat sesi tidak dapat disimpan di perangkat ini.";
    console.warn("Riwayat sesi live gagal disimpan:", error);
    return false;
  }
}

function renderLiveSessionHistory() {
  const list = $("#live-session-list");
  list.replaceChildren();
  $("#clear-live-session-history").disabled = liveSessionHistory.length === 0;
  $("#live-session-feedback").textContent = liveSessionFeedback;
  if (!liveSessionHistory.length) {
    const empty = document.createElement("p");
    empty.className = "live-session-empty";
    empty.textContent = "Belum ada sesi live demo";
    list.append(empty);
    return;
  }
  for (const session of liveSessionHistory) {
    const card = document.createElement("article");
    card.className = "live-session-card";
    const title = document.createElement("h3");
    title.textContent = session.title;
    card.append(title);
    const platformNames = session.platforms
      .map(id => livePlatforms.find(([platformId]) => platformId === id)?.[1])
      .filter(Boolean);
    const details = [
      `Platform: ${platformNames.join(", ") || "Tidak tersedia"}`,
      `Durasi: ${String(Math.floor(session.duration / 60)).padStart(2, "0")}:${String(session.duration % 60).padStart(2, "0")}`,
      `Berhenti: ${new Date(session.stoppedAt).toLocaleString("id-ID")}`
    ];
    for (const text of details) {
      const line = document.createElement("p");
      line.textContent = text;
      card.append(line);
    }
    list.append(card);
  }
}

function restoreLiveSchedule() {
  try {
    const saved = localStorage.getItem(LIVE_SCHEDULE_KEY);
    if (!saved) return;
    const timestamp = Date.parse(saved);
    if (!Number.isFinite(timestamp)) throw new Error("Format jadwal live tidak valid");
    liveScheduleTimestamp = timestamp;
    const localDate = new Date(timestamp - new Date(timestamp).getTimezoneOffset() * 60000);
    $("#live-schedule-input").value = localDate.toISOString().slice(0, 16);
  } catch (error) {
    console.warn("Jadwal live tersimpan tidak valid:", error);
    liveScheduleMessage = "Jadwal tersimpan tidak dapat dibaca.";
  }
}

function updateLiveScheduleCountdown() {
  const countdown = $("#live-schedule-countdown");
  $("#delete-live-schedule").hidden = liveScheduleTimestamp === null;
  $("#copy-live-announcement").disabled = liveScheduleTimestamp === null;
  $("#live-announcement-hint").hidden = liveScheduleTimestamp !== null;
  if (liveScheduleTimestamp === null) {
    countdown.textContent = liveScheduleMessage || "Belum ada jadwal live.";
    return;
  }
  const totalSeconds = Math.ceil((liveScheduleTimestamp - Date.now()) / 1000);
  if (totalSeconds <= 0) {
    countdown.textContent = "Waktunya Live!";
    clearInterval(liveScheduleTimer);
    liveScheduleTimer = undefined;
    return;
  }
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  countdown.textContent = `Live dalam ${days} hari ${hours} jam ${minutes} menit ${seconds} detik`;
}

function startLiveScheduleCountdown() {
  clearInterval(liveScheduleTimer);
  updateLiveScheduleCountdown();
  if (liveScheduleTimestamp !== null && liveScheduleTimestamp > Date.now()) {
    liveScheduleTimer = setInterval(updateLiveScheduleCountdown, 1000);
  }
}

function saveLiveSchedule() {
  const input = $("#live-schedule-input");
  if (!input.value || !Number.isFinite(new Date(input.value).getTime())) {
    input.reportValidity();
    return;
  }
  const timestamp = new Date(input.value).getTime();
  try {
    localStorage.setItem(LIVE_SCHEDULE_KEY, new Date(timestamp).toISOString());
  } catch (error) {
    console.warn("Jadwal live gagal disimpan:", error);
    showToast("Jadwal live tidak dapat disimpan di perangkat ini");
    return;
  }
  liveScheduleTimestamp = timestamp;
  liveScheduleMessage = "";
  startLiveScheduleCountdown();
  showToast("Jadwal live disimpan");
}

function deleteLiveSchedule() {
  if (liveScheduleTimestamp === null || !window.confirm("Hapus jadwal live ini?")) return;
  try {
    localStorage.removeItem(LIVE_SCHEDULE_KEY);
  } catch (error) {
    console.warn("Jadwal live gagal dihapus:", error);
    showToast("Jadwal live tidak dapat dihapus dari perangkat ini");
    return;
  }
  liveScheduleTimestamp = null;
  liveScheduleMessage = "";
  $("#live-schedule-input").value = "";
  startLiveScheduleCountdown();
  showToast("Jadwal live dihapus");
}

async function copyLiveAnnouncement() {
  if (liveScheduleTimestamp === null) {
    showToast("Simpan jadwal dulu");
    return;
  }
  if (!navigator.clipboard?.writeText) {
    showToast("Clipboard tidak tersedia. Pengumuman tidak dapat disalin.");
    return;
  }

  const scheduledAt = new Date(liveScheduleTimestamp);
  const date = `${String(scheduledAt.getDate()).padStart(2, "0")}/${String(scheduledAt.getMonth() + 1).padStart(2, "0")}/${scheduledAt.getFullYear()}`;
  const time = `${String(scheduledAt.getHours()).padStart(2, "0")}.${String(scheduledAt.getMinutes()).padStart(2, "0")}`;
  const selectedPlatforms = liveState.selected
    .map(id => livePlatforms.find(([platformId]) => platformId === id)?.[1])
    .filter(Boolean);
  const announcement = [
    "Halo, saya akan live!",
    `Judul: ${$("#live-title").value.trim()}`,
    `Deskripsi: ${$("#live-description").value.trim()}`,
    `Jadwal: ${date} ${time}`,
    `Platform: ${selectedPlatforms.join(", ") || "Belum dipilih"}`
  ].join("\n");

  try {
    await navigator.clipboard.writeText(announcement);
    showToast("Pengumuman tersalin");
  } catch (error) {
    console.warn("Pengumuman live gagal disalin:", error);
    showToast("Pengumuman tidak dapat disalin otomatis");
  }
}

function renderLiveStudio() {
  const active = liveState.startedAt > 0;
  const comments = $("#live-comments");
  comments.replaceChildren();
  for (const text of new Set(liveDemoComments)) {
    if (comments.children.length === 4) break;
    const item = document.createElement("li");
    item.textContent = text;
    comments.append(item);
  }
  $("#live-platform-options").innerHTML = livePlatforms.map(([id, name]) => `
    <label class="live-platform-option"><input type="checkbox" value="${id}" ${liveState.selected.includes(id) ? "checked" : ""} ${active ? "disabled" : ""}><span>${name}</span></label>`).join("");
  $$("[data-action='select-all-live-platforms'], [data-action='clear-live-platforms']").forEach(button => button.disabled = active);
  $("#live-platform-status-list").innerHTML = livePlatforms
    .filter(([id]) => liveState.selected.includes(id))
    .map(([id, name]) => `<li class="live-platform-status"><b>${name}</b><span class="live-status-badge ${liveState.statuses[id] === "Live (demo)" ? "is-running" : ""}">${liveState.statuses[id] || "Belum Live"}</span></li>`)
    .join("") || '<li class="field-note">Pilih minimal satu platform untuk memulai.</li>';
  const activeQueueItem = liveState.queue.find(item => item.status === "Sedang Dibuka");
  const next = liveState.queue.find(item => item.status === "Belum Dibuka");
  $("#live-open-queue-list").innerHTML = liveState.queue.map((item, index) => {
    const platform = livePlatforms.find(([id]) => id === item.id);
    return `<li class="queue-item${item.status === "Sedang Dibuka" ? " is-active" : ""}"><span class="queue-number">${index + 1}</span><b>${platform[1]}</b><span class="queue-status status-${item.status === "Belum Dibuka" ? "pending" : item.status === "Sedang Dibuka" ? "active" : item.status === "Selesai" ? "done" : "skipped"}">${item.status}</span></li>`;
  }).join("");
  $("#open-next-live-platform").textContent = next ? `Buka Live Berikutnya: ${livePlatforms.find(([id]) => id === next.id)[1]}` : "Semua platform diproses";
  $("#open-next-live-platform").disabled = !next || Boolean(activeQueueItem);
  $("#complete-current-live-platform").disabled = !activeQueueItem;
  $("#skip-current-live-platform").disabled = !activeQueueItem;
  $("#live-queue-feedback").textContent = liveQueueMessage || (activeQueueItem
    ? "Tandai selesai atau lewati halaman live yang sedang dibuka."
    : next ? "Salin judul dan deskripsi, lalu buka halaman live resmi berikutnya." : "Semua platform dalam antrean sudah diproses.");
  $("#live-start").disabled = active;
  $("#live-stop").disabled = !active;
  $("#live-start").disabled = active || Boolean(realLiveSession) || realLiveStarting;
  $("#live-real-stop").disabled = realLiveStarting || !realLiveSession;
  $("#demo-live-monitor").hidden = Boolean(realLiveSession);
  $("#live-status").innerHTML = active
    ? '<span class="status-dot is-live"></span>Live (demo)'
    : '<span class="status-dot"></span>Belum Live (demo)';
  renderLiveSessionHistory();
  showLiveDuration();
  renderRealLiveControls();
}

function renderRealLiveControls() {
  const selected = liveState.selected.filter(id => ["youtube", "facebook"].includes(id));
  const ready = LiveConnectionRules.canStartRealLive({
    authenticated: liveConnectionState.authenticated,
    relayAvailable: liveConnectionState.relayAvailable,
    connections: liveConnectionState.connections,
    selected,
    demoActive: Boolean(liveState.startedAt),
    realActive: Boolean(realLiveSession) || realLiveStarting
  });
  $("#live-real-start").disabled = !ready || Boolean(liveState.startedAt) || Boolean(realLiveSession) || realLiveStarting;
  if (realLiveSession && !realLiveStarting) {
    $("#real-live-status").textContent = "Live nyata sedang berjalan melalui relay. Tidak ada komentar atau penonton demo yang ditampilkan.";
  } else if (realLiveStarting) {
    $("#real-live-status").textContent = "Menyambungkan kamera dan mikrofon ke relay...";
  } else if (!liveConnectionState.apiAvailable) {
    $("#real-live-status").textContent = "Live nyata belum siap: API akun dan relay belum tersedia.";
  } else if (!liveConnectionState.authenticated) {
    $("#real-live-status").textContent = "Live nyata belum siap: masuk ke akun terlebih dahulu.";
  } else if (!selected.length) {
    $("#real-live-status").textContent = "Pilih YouTube atau Facebook untuk live nyata.";
  } else if (!ready) {
    $("#real-live-status").textContent = "Live nyata belum siap: tes sambungan platform dan tunggu relay server siap.";
  } else if (liveState.startedAt) {
    $("#real-live-status").textContent = "Hentikan Live Demo sebelum memulai Live Nyata.";
  } else {
    $("#real-live-status").textContent = "Relay dan sambungan terpilih siap. Kamera dan mikrofon akan dikirim saat Live Nyata dimulai.";
  }
}

function setConnectionStatus(provider, status, message = "") {
  if (!["youtube", "facebook"].includes(provider)) return;
  const item = liveConnectionState.connections[provider];
  item.status = status;
  $(`#${provider}-connection-status`).textContent = item.configured && item.lastFour
    ? `${status} · key berakhir ${LiveConnectionRules.maskKeyLastFour(item.lastFour)}`
    : status;
  $(`#${provider}-connection-message`).textContent = message;
}

function renderConnectionActions() {
  for (const provider of ["youtube", "facebook"]) {
    const connection = liveConnectionState.connections[provider];
    const enabled = liveConnectionState.apiAvailable && liveConnectionState.authenticated;
    $(`[data-action="save-live-connection"][data-provider="${provider}"]`).disabled = !enabled;
    $(`[data-action="delete-live-connection"][data-provider="${provider}"]`).disabled = !enabled || !connection.configured;
    $(`[data-action="test-live-connection"][data-provider="${provider}"]`).disabled = !enabled || !connection.configured;
    setConnectionStatus(provider, connection.status);
  }
  renderRealLiveControls();
}

function connectionErrorMessage(code, status) {
  const messages = {
    UNAUTHENTICATED: "Masuk ke akun terlebih dahulu. Stream key hanya dapat dikelola oleh pemilik akun.",
    INVALID_RTMP_URL: "URL tidak valid. Gunakan alamat server rtmp:// atau rtmps:// tanpa key pada URL.",
    RATE_LIMITED: "Terlalu banyak permintaan. Tunggu sebentar lalu coba lagi.",
    RELAY_UNAVAILABLE: "Server relay belum siap. Belum ada siaran yang dikirim.",
    PROVIDER_REJECTED: "Platform menolak sambungan. Periksa RTMP Server URL dan stream key di dasbor platform.",
    NOT_FOUND: "Sambungan tidak ditemukan pada akun ini.",
    FORBIDDEN: "Akses ditolak. Sambungan ini bukan milik akun yang sedang masuk.",
    SERVER_UNAVAILABLE: "Server sambungan belum aktif. Tidak ada data yang disimpan."
  };
  if (messages[code]) return messages[code];
  if (status === 401) return messages.UNAUTHENTICATED;
  if (status === 403) return messages.FORBIDDEN;
  if (status === 404 || status === 503) return messages.SERVER_UNAVAILABLE;
  if (status === 429) return messages.RATE_LIMITED;
  return "Permintaan gagal. Coba lagi nanti; stream key tidak ditampilkan kembali.";
}

function csrfHeaders() {
  const token = $('meta[name="csrf-token"]')?.content;
  return token ? { "X-CSRF-Token": token } : {};
}

async function requestLiveApi(path, options = {}) {
  const response = await fetch(`/api/live${path}`, {
    ...options,
    credentials: "same-origin",
    cache: "no-store",
    headers: {
      Accept: "application/json",
      ...csrfHeaders(),
      ...options.headers
    }
  });
  let payload = {};
  try {
    payload = await response.json();
  } catch {
    // Error details from an API are intentionally not logged or rendered.
  }
  return { response, payload };
}

async function refreshLiveConnections() {
  try {
    const { response, payload } = await requestLiveApi("/connections");
    if (!response.ok || typeof payload.authenticated !== "boolean" || !payload.connections) {
      throw new Error("api-unavailable");
    }
    liveConnectionState.apiAvailable = true;
    liveConnectionState.authenticated = payload.authenticated;
    liveConnectionState.relayAvailable = payload.relayAvailable === true;
    for (const provider of ["youtube", "facebook"]) {
      if (!liveConnectionState.authenticated) {
        liveConnectionState.connections[provider] = { configured: false, lastFour: "", status: "Belum disambungkan" };
        setConnectionStatus(provider, "Belum disambungkan");
        continue;
      }
      const data = payload.connections[provider] || {};
      const item = liveConnectionState.connections[provider];
      item.configured = data.configured === true;
      item.lastFour = typeof data.keyLast4 === "string" ? data.keyLast4.slice(-4) : "";
      item.status = ["Tersimpan", "Siap Live", "Gagal"].includes(data.status)
        ? data.status
        : "Belum disambungkan";
      const serverMessage = data.errorCode ? connectionErrorMessage(data.errorCode) : "";
      setConnectionStatus(provider, item.status, serverMessage);
    }
    $("#connection-api-notice").textContent = payload.authenticated
      ? (liveConnectionState.relayAvailable
        ? "Server akun aktif. Stream key hanya ditampilkan sebagai empat karakter terakhir."
        : "Server akun aktif, tetapi relay belum siap. Live nyata tetap dinonaktifkan.")
      : "Silakan masuk ke akun. Stream key hanya dapat disimpan atau dihapus oleh pemilik akun.";
    renderConnectionActions();
  } catch {
    liveConnectionState.apiAvailable = false;
    liveConnectionState.authenticated = false;
    liveConnectionState.relayAvailable = false;
    $("#connection-api-notice").textContent = "Penyimpanan server belum aktif. Tidak ada stream key yang dikirim atau disimpan. Tombol sambungan akan tersedia setelah backend akun dan relay dipasang.";
    renderConnectionActions();
  }
}

async function saveLiveConnection(provider) {
  const urlInput = $(`#${provider}-rtmp-url`);
  const keyInput = $(`#${provider}-stream-key`);
  const rtmpUrl = urlInput.value.trim();
  const streamKey = keyInput.value;
  if (streamKey.length >= 8 && rtmpUrl.includes(streamKey)) {
    setConnectionStatus(provider, "Gagal", "Jangan masukkan stream key ke URL server. Isi key hanya pada kolom Stream Key.");
    keyInput.focus();
    return;
  }
  if (!LiveConnectionRules.isValidRtmpUrl(rtmpUrl)) {
    setConnectionStatus(provider, "Gagal", "URL tidak valid. Hanya rtmp:// atau rtmps://; jangan masukkan stream key ke URL.");
    urlInput.focus();
    return;
  }
  if (!streamKey.trim()) {
    setConnectionStatus(provider, "Gagal", "Masukkan stream key dari dasbor resmi platform.");
    keyInput.focus();
    return;
  }
  try {
    const { response, payload } = await requestLiveApi(`/connections/${provider}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rtmpUrl, streamKey })
    });
    if (!response.ok) {
      setConnectionStatus(provider, "Gagal", connectionErrorMessage(payload.errorCode, response.status));
      return;
    }
    if (payload.configured !== true || typeof payload.keyLast4 !== "string" || payload.keyLast4.length > 4) {
      setConnectionStatus(provider, "Gagal", "Respons penyimpanan server tidak sesuai kontrak. Periksa status sambungan sebelum mencoba lagi.");
      return;
    }
    const connection = liveConnectionState.connections[provider];
    connection.configured = payload.configured === true;
    connection.lastFour = payload.keyLast4;
    connection.status = "Tersimpan";
    setConnectionStatus(provider, "Tersimpan", "Key disimpan server. Nilai utuh tidak dikirim kembali ke browser.");
    renderConnectionActions();
  } catch {
    setConnectionStatus(provider, "Gagal", connectionErrorMessage("SERVER_UNAVAILABLE"));
  } finally {
    keyInput.value = "";
  }
}

async function deleteLiveConnection(provider) {
  try {
    const { response, payload } = await requestLiveApi(`/connections/${provider}`, { method: "DELETE" });
    if (!response.ok) {
      setConnectionStatus(provider, "Gagal", connectionErrorMessage(payload.errorCode, response.status));
      return;
    }
    const urlInput = $(`#${provider}-rtmp-url`);
    urlInput.value = "";
    liveConnectionState.connections[provider] = { configured: false, lastFour: "", status: "Belum disambungkan" };
    setConnectionStatus(provider, "Belum disambungkan", "Sambungan dihapus dari akun ini.");
    renderConnectionActions();
  } catch {
    setConnectionStatus(provider, "Gagal", connectionErrorMessage("SERVER_UNAVAILABLE"));
  }
}

async function testLiveConnection(provider) {
  try {
    const { response, payload } = await requestLiveApi(`/connections/${provider}/test`, { method: "POST" });
    if (!response.ok) {
      setConnectionStatus(provider, "Gagal", connectionErrorMessage(payload.errorCode, response.status));
      return;
    }
    if (payload.status === "Siap Live" && payload.relayAvailable === true) {
      liveConnectionState.connections[provider].status = "Siap Live";
      setConnectionStatus(provider, "Siap Live", "Sambungan dan relay siap. Tes ini tidak memulai siaran.");
    } else if (payload.status === "Gagal") {
      liveConnectionState.connections[provider].status = "Gagal";
      setConnectionStatus(provider, "Gagal", connectionErrorMessage(payload.errorCode));
    } else {
      liveConnectionState.connections[provider].status = "Tersimpan";
      setConnectionStatus(provider, "Tersimpan", "Key tersimpan, tetapi relay belum mengonfirmasi kesiapan. Tidak ada siaran yang dimulai.");
    }
    liveConnectionState.relayAvailable = payload.relayAvailable === true;
    renderConnectionActions();
  } catch {
    setConnectionStatus(provider, "Gagal", connectionErrorMessage("SERVER_UNAVAILABLE"));
  }
}

function waitForIceGathering(peer) {
  if (peer.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      peer.removeEventListener("icegatheringstatechange", onStateChange);
      reject(new Error("ice-timeout"));
    }, 10000);
    const onStateChange = () => {
      if (peer.iceGatheringState !== "complete") return;
      clearTimeout(timeout);
      peer.removeEventListener("icegatheringstatechange", onStateChange);
      resolve();
    };
    peer.addEventListener("icegatheringstatechange", onStateChange);
  });
}

async function startRealLive() {
  const selected = liveState.selected.filter(id => ["youtube", "facebook"].includes(id));
  if (!LiveConnectionRules.canStartRealLive({
    authenticated: liveConnectionState.authenticated,
    relayAvailable: liveConnectionState.relayAvailable,
    connections: liveConnectionState.connections,
    selected,
    demoActive: Boolean(liveState.startedAt),
    realActive: Boolean(realLiveSession) || realLiveStarting
  }) || liveState.startedAt || realLiveSession || realLiveStarting) return;
  if (!$("#live-title").value.trim()) {
    $("#real-live-status").textContent = "Isi judul live sebelum memulai siaran nyata.";
    $("#live-title").focus();
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia || !window.RTCPeerConnection) {
    $("#real-live-status").textContent = "Browser ini tidak mendukung kamera, mikrofon, atau WebRTC untuk live.";
    return;
  }
  realLiveStarting = true;
  renderRealLiveControls();
  try {
    realLiveStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    const { response, payload } = await requestLiveApi("/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: $("#live-title").value.trim(),
        description: $("#live-description").value.trim(),
        platforms: selected
      })
    });
    if (!response.ok || typeof payload.sessionId !== "string" || typeof payload.whipUrl !== "string") {
      throw new Error(connectionErrorMessage(payload.errorCode, response.status));
    }
    realLiveSession = { id: payload.sessionId };
    realLivePeer = new RTCPeerConnection({
      iceServers: Array.isArray(payload.iceServers) ? payload.iceServers : []
    });
    for (const track of realLiveStream.getTracks()) realLivePeer.addTrack(track, realLiveStream);
    const offer = await realLivePeer.createOffer();
    await realLivePeer.setLocalDescription(offer);
    await waitForIceGathering(realLivePeer);
    const whipResponse = await fetch(payload.whipUrl, {
      method: "POST",
      credentials: "omit",
      headers: { "Content-Type": "application/sdp", Accept: "application/sdp" },
      body: realLivePeer.localDescription.sdp
    });
    if (!whipResponse.ok) throw new Error("Relay menolak sambungan WHIP. Belum ada siaran yang dimulai.");
    const answer = await whipResponse.text();
    if (!answer || !whipResponse.headers.get("content-type")?.includes("application/sdp")) {
      throw new Error("Jawaban WHIP dari relay tidak valid. Belum ada siaran yang dimulai.");
    }
    const location = whipResponse.headers.get("Location");
    realLiveWhipResource = location ? new URL(location, payload.whipUrl).href : payload.whipUrl;
    await realLivePeer.setRemoteDescription({ type: "answer", sdp: answer });
    realLiveStarting = false;
    renderLiveStudio();
  } catch (error) {
    realLiveStarting = false;
    realLivePeer?.close();
    realLivePeer = undefined;
    realLiveStream?.getTracks().forEach(track => track.stop());
    realLiveStream = undefined;
    if (realLiveSession?.id) {
      try {
        await requestLiveApi(`/sessions/${encodeURIComponent(realLiveSession.id)}`, { method: "DELETE" });
      } catch {
        // The relay session is also bounded by its server-side lease.
      }
    }
    realLiveSession = undefined;
    realLiveWhipResource = undefined;
    $("#real-live-status").textContent = error.message === "ice-timeout"
      ? "Relay tidak menyelesaikan negosiasi WebRTC dalam waktu yang ditentukan."
      : (error.message || "Sambungan live nyata gagal. Periksa izin kamera/mikrofon dan kesiapan relay.");
    renderRealLiveControls();
  }
}

async function stopRealLive() {
  if (!realLiveSession) return;
  const sessionId = realLiveSession.id;
  const whipResource = realLiveWhipResource;
  realLivePeer?.close();
  realLivePeer = undefined;
  realLiveStream?.getTracks().forEach(track => track.stop());
  realLiveStream = undefined;
  realLiveSession = undefined;
  realLiveWhipResource = undefined;
  let stopped = true;
  try {
    if (whipResource) {
      const response = await fetch(whipResource, { method: "DELETE", credentials: "omit" });
      stopped = response.ok;
    }
    const { response } = await requestLiveApi(`/sessions/${encodeURIComponent(sessionId)}`, { method: "DELETE" });
    stopped = stopped && response.ok;
  } catch {
    stopped = false;
  }
  $("#real-live-status").textContent = stopped
    ? "Live nyata dihentikan di relay."
    : "Live lokal berhenti, tetapi server belum mengonfirmasi penghentian. Periksa sesi relay di dasbor server.";
  renderLiveStudio();
}

function selectLivePlatforms(ids) {
  if (liveState.startedAt) return;
  liveState.selected = ids;
  for (const [id] of livePlatforms) {
    liveState.statuses[id] = "Belum Live";
  }
  liveState.queue = ids.map(id => ({ id, status: "Belum Dibuka" }));
  liveQueueMessage = "";
  saveLiveState();
  renderLiveStudio();
}

function getShareText() {
  const caption = $("#caption-input").value.trim();
  const tags = $("#hashtag-input").value.trim();
  return { caption, tags, text: [caption, tags].filter(Boolean).join("\n\n") };
}

function saveShareQueue() {
  try {
    localStorage.setItem(SHARE_QUEUE_KEY, JSON.stringify(shareQueue));
    return true;
  } catch (error) {
    $("#queue-feedback").textContent = "Status antrean tidak dapat disimpan di perangkat ini. Pastikan penyimpanan browser diizinkan.";
    console.warn("Status antrean berbagi gagal disimpan:", error);
    return false;
  }
}

function restoreShareQueue() {
  try {
    const saved = localStorage.getItem(SHARE_QUEUE_KEY);
    if (!saved) return;
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed.items) || typeof parsed.title !== "string" || typeof parsed.text !== "string") {
      throw new Error("Format antrean tidak valid");
    }
    const validIds = new Set(platforms.map(([id]) => id));
    const validStatuses = new Set(["Belum", "Sedang Dibuka", "Selesai", "Dilewati"]);
    const items = parsed.items.filter(item => validIds.has(item.id) && validStatuses.has(item.status));
    if (!items.length) throw new Error("Antrean tidak berisi platform yang valid");
    shareQueue = { title: parsed.title, text: parsed.text, items };
    renderShareQueue();
  } catch (error) {
    $("#queue-feedback").textContent = "Antrean tersimpan tidak dapat dibaca. Buat antrean baru untuk melanjutkan.";
    console.warn("Antrean berbagi tersimpan tidak valid:", error);
  }
}

function renderShareQueue() {
  const queue = $("#share-queue");
  if (!shareQueue) {
    queue.hidden = true;
    return;
  }
  queue.hidden = false;
  const active = shareQueue.items.find(item => item.status === "Sedang Dibuka");
  const next = shareQueue.items.find(item => item.status === "Belum");
  $("#share-queue-list").innerHTML = shareQueue.items.map((item, index) => {
    const platform = platforms.find(([id]) => id === item.id);
    return `<li class="queue-item${item.status === "Sedang Dibuka" ? " is-active" : ""}"><span class="queue-number">${index + 1}</span><b>${platform[1]}</b><span class="queue-status status-${item.status === "Belum" ? "pending" : item.status === "Sedang Dibuka" ? "active" : item.status === "Selesai" ? "done" : "skipped"}">${item.status}</span></li>`;
  }).join("");
  $("#open-next-platform").textContent = next ? `Buka Berikutnya: ${platforms.find(([id]) => id === next.id)[1]}` : "Antrean Selesai";
  $("#open-next-platform").disabled = !next || Boolean(active);
  $("#complete-current-platform").disabled = !active;
  $("#skip-current-platform").disabled = !active;
  if (!$("#queue-feedback").textContent) {
    $("#queue-feedback").textContent = active
      ? "Selesaikan atau lewati platform yang sedang dibuka sebelum lanjut."
      : next ? "Caption dan tagar disalin otomatis saat membuka platform berikutnya." : "Semua platform dalam antrean sudah diproses.";
  }
}

function copyQueueCaption() {
  if (!navigator.clipboard?.writeText) {
    $("#queue-feedback").textContent = "Clipboard tidak tersedia. Salin caption dari Paket Konten secara manual.";
    return;
  }
  navigator.clipboard.writeText(shareQueue.text).then(() => {
    $("#queue-feedback").textContent = "Caption dan tagar disalin. Tempelkan ke kolom posting platform.";
  }).catch(error => {
    $("#queue-feedback").textContent = "Caption tidak dapat disalin otomatis. Salin dari Paket Konten sebelum posting.";
    console.warn("Caption gagal disalin ke clipboard:", error);
  });
}

function startShareQueue() {
  const { caption, tags, text } = getShareText();
  if (!caption) {
    $("#queue-feedback").textContent = "Caption masih kosong. Isi kolom Caption di Paket Konten sebelum membuat antrean.";
    $("#caption-input").setAttribute("aria-invalid", "true");
    $("#caption-input").scrollIntoView({ behavior: "smooth", block: "center" });
    $("#caption-input").focus({ preventScroll: true });
    showToast("Isi caption terlebih dahulu");
    return;
  }
  $("#caption-input").removeAttribute("aria-invalid");
  const selectedIds = $$("#share-platform-options input:checked").map(input => input.value);
  if (!selectedIds.length) {
    $("#queue-feedback").textContent = "Pilih minimal satu platform untuk membuat antrean.";
    showToast("Belum ada platform yang dipilih");
    return;
  }
  const title = $("#content-title-input").value.trim() || $("#video-title").textContent.replace(/\s+/g, " ").trim();
  shareQueue = { title, text: [caption, tags].filter(Boolean).join("\n\n"), items: selectedIds.map(id => ({ id, status: "Belum" })) };
  const saved = saveShareQueue();
  $("#queue-feedback").textContent = saved
    ? "Antrean tersimpan di perangkat ini."
    : "Antrean aktif untuk sesi ini, tetapi statusnya tidak dapat disimpan. Izinkan penyimpanan browser.";
  renderShareQueue();
  if (currentFile && /^(image|video)\//.test(currentFile.type) && navigator.canShare && navigator.share) {
    try {
      if (navigator.canShare({ files: [currentFile] })) {
        navigator.share({ files: [currentFile], title, text: shareQueue.text }).then(
          () => { $("#queue-feedback").textContent = "Panel berbagi perangkat ditutup. Antrean tetap tersimpan; tandai platform sesuai tindakanmu."; },
          error => {
            if (error.name === "AbortError") {
              $("#queue-feedback").textContent = "Panel berbagi ditutup. Antrean tetap tersimpan untuk dilanjutkan manual.";
            } else {
              $("#queue-feedback").textContent = "Panel berbagi file gagal dibuka. Gunakan antrean unggah manual di bawah.";
              console.warn("Berbagi file perangkat gagal:", error);
            }
          }
        );
      }
    } catch (error) {
      console.warn("File ini tidak dapat dibagikan melalui panel perangkat:", error);
    }
  }
  copyQueueCaption();
  renderShareQueue();
  $("#share-queue").scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function openNextPlatform() {
  if (shareQueue.items.some(item => item.status === "Sedang Dibuka")) return;
  const next = shareQueue.items.find(item => item.status === "Belum");
  if (!next) return;
  const platform = platforms.find(([id]) => id === next.id);
  const opened = window.open(platform[4], "_blank");
  if (!opened) {
    $("#queue-feedback").textContent = "Browser memblokir tab baru. Izinkan pop-up untuk membuka halaman resmi platform.";
    copyQueueCaption();
    return;
  }
  opened.opener = null;
  next.status = "Sedang Dibuka";
  const saved = saveShareQueue();
  $("#queue-feedback").textContent = saved
    ? `${platform[1]} sedang dibuka. Caption disalin; konfirmasi posting langsung di aplikasi resmi.`
    : `${platform[1]} sedang dibuka, tetapi status antrean tidak dapat disimpan.`;
  copyQueueCaption();
  renderShareQueue();
}

function finishCurrentPlatform(status) {
  const active = shareQueue?.items.find(item => item.status === "Sedang Dibuka");
  if (!active) return;
  active.status = status;
  const saved = saveShareQueue();
  $("#queue-feedback").textContent = !saved
    ? "Status berubah untuk sesi ini, tetapi tidak dapat disimpan di perangkat."
    : status === "Selesai"
    ? "Platform ditandai selesai. Buka platform berikutnya untuk melanjutkan."
    : "Platform dilewati. Buka platform berikutnya untuk melanjutkan.";
  renderShareQueue();
}

function retryShareQueue() {
  if (!shareQueue) return;
  shareQueue.items.forEach(item => item.status = "Belum");
  const saved = saveShareQueue();
  $("#queue-feedback").textContent = saved
    ? "Antrean diulang. Buka platform pertama untuk mulai lagi."
    : "Antrean diulang untuk sesi ini, tetapi statusnya tidak dapat disimpan di perangkat.";
  renderShareQueue();
  copyQueueCaption();
}

function openDialog(title, content, actions = [{ label: "Tutup", action: "close-dialog", style: "button-outline" }]) {
  $("#dialog-title").textContent = title;
  $("#dialog-content").innerHTML = content;
  $("#dialog-actions").innerHTML = actions.map(item => `<button class="button ${item.style || "button-primary"}" data-action="${item.action}">${item.label}</button>`).join("");
  if (!dialog.open) dialog.showModal();
}

function stopCamera() {
  cameraRequestId += 1;
  cameraRequestPending = false;
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = undefined;
  }
}

function closeDialog() {
  stopCamera();
  if (dialog.open) dialog.close();
}

function appPublicUrl() {
  const url = new URL(location.href);
  url.hash = "";
  url.search = "";
  return url.href;
}

function shareAppDialog() {
  const url = appPublicUrl();
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=192x192&data=${encodeURIComponent(url)}`;
  openDialog("Bagikan SlidePulse Studio", `<p>Salin tautan publik atau bagikan melalui WhatsApp.</p>
    <p><a href="${escapeHtml(qrUrl)}" target="_blank" rel="noopener"><img class="app-qr" src="${escapeHtml(qrUrl)}" alt="QR Code untuk membuka SlidePulse Studio"></a></p>
    <p class="app-public-link">${escapeHtml(url)}</p>`,
    [{ label: "WhatsApp", action: "share-app-whatsapp", style: "button-primary" }, { label: "Salin Link", action: "copy-app-link", style: "button-lime" }, { label: "Tutup", action: "close-dialog", style: "button-outline" }]);
}

async function copyAppLink() {
  try {
    await navigator.clipboard.writeText(appPublicUrl());
    showToast("Link aplikasi disalin");
  } catch (error) {
    showToast(`Link tidak dapat disalin: ${error.message}`);
  }
}

function setInstalledState(installed) {
  if (!installed) return;
  $$('[data-action="install"]').forEach(button => {
    button.textContent = "Aplikasi Sudah Terinstall";
    button.disabled = true;
  });
}

function createDialog() {
  openDialog("Mulai konten baru", `<p>Tulis naskah atau pilih jenis media yang ingin ditambahkan. Berkas tetap diproses di perangkat ini.</p>
    <label class="field-label">Naskah<textarea id="dialog-script" rows="4" placeholder="Judul, lalu satu kalimat di setiap baris"></textarea></label>`,
    [{ label: "Buat Preview", action: "make-preview", style: "button-lime" }]);
}

function updatePreview(script) {
  const lines = script.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const title = lines.shift() || "Menyampaikan informasi\ndengan jelas.";
  $("#video-title").textContent = title;
  $("#mini-title").textContent = title;
  const bullets = lines.length ? lines : ["Mulai dari satu gagasan utama", "Susun informasi secara berurutan", "Akhiri dengan kesimpulan"];
  $("#video-bullets").innerHTML = bullets.map((line, index) => `<li${index === 0 ? ' class="visible"' : ""}>${escapeHtml(line)}</li>`).join("");
  translations = { id: bullets, en: [], su: [] };
  projectSlides = bullets.map(text => ({ type: "text", text }));
  activeSlide = 0;
  renderSlideThumbnails();
  renderSlide(0);
  renderVersionTexts();
  $("#slide-counter").textContent = `1/${projectSlides.length}`;
  $("#slide-progress").value = 0;
  refreshSubtitle();
  $("#recent-title").textContent = title.replace(/\n/g, " ");
  $("#recent-description").textContent = "Naskah diperbarui. Materi diproses di perangkat ini.";
  setTab("preview");
  showToast("Preview diperbarui");
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

function playPreview() {
  if (!projectSlides.length) updatePreview($("#script-input").value);
  const language = $("#content-version").value;
  if ((language === "en" || language === "su") && projectSlides.some((slide, index) => slide.text && !translations[language]?.[index]?.trim())) {
    $("#recording-status").textContent = language === "en"
      ? "Terjemahkan dan periksa semua slide Inggris sebelum memutarnya."
      : "Isi subtitle Sunda untuk semua slide sebelum memutarnya.";
    return;
  }
  if (previewPlaying) {
    previewPlaying = false;
    clearTimeout(slideTimer);
    slideTimer = undefined;
    window.speechSynthesis?.cancel();
    $("#voice-audio").pause();
    $("#play-button").textContent = "▶";
    return;
  }
  previewPlaying = true;
  activeSlide = 0;
  $("#play-button").textContent = "Ⅱ";
  playCurrentSlide();
}

function slideDuration(slide, language = $("#content-version").value) {
  const mediaDuration = versionAudioDurations[language] || (language === $("#content-version").value ? Number($("#voice-audio").duration) : 0);
  if (versionAudioUrls[language] && Number.isFinite(mediaDuration) && mediaDuration > 0) {
    const wordCounts = projectSlides.map(item => Math.max(1, (item.text || "").trim().split(/\s+/).length));
    const totalWords = wordCounts.reduce((sum, count) => sum + count, 0);
    return Math.max(500, mediaDuration * 1000 * (Math.max(1, (slide.text || "").trim().split(/\s+/).length) / totalWords));
  }
  const words = Math.max(1, (slide.text || "").trim().split(/\s+/).length);
  const speed = { slow: 0.43, normal: 0.32, fast: 0.23 }[$("#slide-speed").value] || 0.43;
  return Math.max(1800, words * speed * 1000);
}

function preferredTtsVoice(language) {
  const voices = speechSynthesis.getVoices().filter(voice => voice.lang.toLowerCase().startsWith(language.toLowerCase()));
  const gender = $("#voice-select").value;
  const names = gender === "female" ? /female|woman|zira|samantha|susan|karen|aria/i : /male|man|david|mark|guy|alex/i;
  return voices.find(voice => names.test(voice.name)) || voices[0];
}

function playCurrentSlide() {
  if (!previewPlaying) return;
  if (activeSlide >= projectSlides.length) {
    previewPlaying = false;
    slideTimer = undefined;
    $("#play-button").textContent = "▶";
    return;
  }
  renderSlide(activeSlide);
  const slide = projectSlides[activeSlide];
  const selectedVersion = $("#content-version").value;
  const voiceLine = translations[selectedVersion]?.[activeSlide] || slide.text || "";
  $("#karaoke").textContent = voiceLine || `Slide ${activeSlide + 1}`;
  refreshSubtitle(voiceLine);
  const duration = slideDuration(slide);
  if (selectedVersion === "en" && voiceLine && "speechSynthesis" in window) {
    $("#voice-audio").pause();
    const utterance = new SpeechSynthesisUtterance(voiceLine);
    utterance.lang = "en-US";
    utterance.rate = 0.9;
    const voice = preferredTtsVoice("en-US");
    if (voice) utterance.voice = voice;
    else $("#recording-status").textContent = "Voice English US belum terdaftar; browser akan memakai suara sistem.";
    speechSynthesis.cancel();
    utterance.onend = () => {
      if (!previewPlaying) return;
      if (activeSlide < projectSlides.length) slideTimer = setTimeout(playCurrentSlide, 700);
      else { previewPlaying = false; slideTimer = undefined; $("#play-button").textContent = "▶"; }
    };
    speechSynthesis.speak(utterance);
  } else if (activeAudioUrl) {
    const audio = $("#voice-audio");
    if (activeSlide === 1) {
      audio.currentTime = 0;
      audio.play().catch(error => $("#recording-status").textContent = `Audio tidak dapat diputar: ${error.message}`);
    }
  }
  $("#slide-counter").textContent = `${activeSlide + 1}/${projectSlides.length}`;
  $("#slide-progress").value = ((activeSlide + 1) / projectSlides.length) * 100;
  activeSlide += 1;
  if (selectedVersion !== "en" || !slide.text || !("speechSynthesis" in window)) {
    slideTimer = setTimeout(() => { slideTimer = setTimeout(playCurrentSlide, 700); }, duration);
  }
}

function renderSlide(index) {
  const slide = projectSlides[index];
  if (!slide) return;
  $("#video-bullets").innerHTML = slide.type === "text" ? `<li class="visible">${escapeHtml(slide.text)}</li>` : "";
  const image = $("#preview-image");
  const video = $("#preview-video");
  const content = $(".slide-content");
  image.hidden = slide.type !== "image";
  video.hidden = slide.type !== "video";
  content.hidden = slide.type === "image" || slide.type === "video";
  [image, video, content].forEach(element => {
    element.classList.remove("slide-fade");
    if (!element.hidden) requestAnimationFrame(() => element.classList.add("slide-fade"));
  });
  if (slide.type === "image") image.src = slide.src;
  if (slide.type === "video") {
    if (video.src !== slide.src) video.src = slide.src;
  } else video.pause();
}

function renderSlideThumbnails() {
  $("#slide-thumbnails").replaceChildren(...projectSlides.map((slide, index) => {
    const card = document.createElement("article");
    card.className = "slide-thumb";
    card.dataset.action = "select-slide";
    card.dataset.index = String(index);
    const preview = slide.type === "video" ? document.createElement("video") : slide.type === "image" ? document.createElement("img") : document.createElement("span");
    if (slide.type !== "text") preview.src = slide.src;
    else preview.textContent = slide.text;
    preview.alt = slide.type === "text" ? "" : `Slide ${index + 1}`;
    card.append(preview);
    const label = document.createElement("small");
    label.textContent = `${index + 1}. ${slide.text || slide.type}`;
    card.append(label);
    const replace = document.createElement("button");
    replace.type = "button";
    replace.className = "text-button";
    replace.textContent = "Ganti";
    replace.dataset.action = "replace-slide";
    replace.dataset.index = String(index);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "text-button";
    remove.textContent = "Hapus";
    remove.dataset.action = "delete-slide";
    remove.dataset.index = String(index);
    card.append(replace, remove);
    return card;
  }));
}

function activateSlides(slides, scriptText) {
  projectSlides = slides;
  translations.id = slides.map(slide => slide.text || "");
  if (scriptText !== undefined) $("#script-input").value = scriptText;
  renderSlideThumbnails();
  activeSlide = Math.max(0, slides.length - 1);
  renderSlide(activeSlide);
  renderVersionTexts();
  $("#slide-counter").textContent = slides.length ? `${activeSlide + 1}/${slides.length}` : "0/0";
  $("#upload-error").textContent = "";
  setTab("preview");
  showToast(`${slides.length} slide berhasil dimuat`);
}

function saveTextFile(filename, text) {
  saveBlob(filename, new Blob([text], { type: "text/plain;charset=utf-8" }));
}

function preparePack() {
  const title = $("#content-title-input").value.trim() || $("#video-title").textContent.replace(/\s+/g, " ").trim();
  const caption = $("#caption-input").value.trim();
  const tags = $("#hashtag-input").value.trim();
  const affiliate = $("#affiliate-link").value.trim();
  if (affiliate && !/^https?:\/\//i.test(affiliate)) {
    showToast("Tautan harus diawali http:// atau https://");
    $("#affiliate-link").focus();
    return;
  }
  const pack = `SLIDEPULSE STUDIO — PAKET KONTEN\n\nJudul:\n${title}\n\nCaption:\n${caption}\n\nTagar:\n${tags}${affiliate ? `\n\nLink produk:\n${affiliate}` : ""}\n\nStatus: disiapkan untuk dibagikan manual. Belum dipublikasikan ke platform.\n`;
  saveTextFile("slidepulse-paket-konten.txt", `\uFEFF${pack}`);
  $("#status-log").textContent = `Paket caption dibuat pada ${new Date().toLocaleTimeString("id-ID")}. Belum dipublikasikan.`;
  showToast("Paket konten diunduh");
}

function liveDialog() {
  openDialog("Pratinjau Live", `<p>Kamera hanya dipratinjau di HP ini. SlidePulse belum mengirim siaran ke media sosial. Beri izin kamera saat diminta.</p><div id="camera-box" class="camera-box"><button class="button button-outline" data-action="start-camera">Aktifkan kamera</button></div><p id="camera-status" aria-live="polite">Belum tersambung ke siaran platform.</p>`,
    [{ label: "Tutup Kamera", action: "close-dialog", style: "button-outline" }]);
  const box = $("#camera-box");
  box.style.cssText = "min-height:180px;background:#050b18;border-radius:14px;display:grid;place-items:center;overflow:hidden";
}

async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) {
    showToast("Kamera tidak tersedia. Buka lewat HTTPS di browser HP.");
    return;
  }
  if (cameraRequestPending || cameraStream) return;
  const requestId = ++cameraRequestId;
  cameraRequestPending = true;
  const button = $('[data-action="start-camera"]');
  if (button) button.disabled = true;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
    if (requestId !== cameraRequestId || !dialog.open || !$("#camera-box")) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    cameraStream = stream;
    const video = document.createElement("video");
    video.autoplay = true;
    video.muted = true;
    video.playsInline = true;
    video.srcObject = cameraStream;
    video.style.cssText = "width:100%;height:100%;max-height:300px;object-fit:cover";
    $("#camera-box").replaceChildren(video);
    $("#camera-status").textContent = "Kamera aktif untuk pratinjau lokal. Belum ada penonton atau siaran internet.";
  } catch (error) {
    if (requestId !== cameraRequestId) return;
    const message = error.name === "NotAllowedError" ? "Izin kamera ditolak. Ubah izin kamera di pengaturan browser." : "Kamera gagal dibuka. Pastikan kamera tidak dipakai aplikasi lain.";
    $("#camera-status").textContent = message;
  } finally {
    if (requestId === cameraRequestId) {
      cameraRequestPending = false;
      const currentButton = $('[data-action="start-camera"]');
      if (currentButton) currentButton.disabled = false;
    }
  }
}

function editProfile() {
  openDialog("Edit Profil", `<label class="field-label">Nama<input id="edit-name" value="${escapeHtml(profile.name)}"></label>
    <label class="field-label">Username<input id="edit-username" value="${escapeHtml(profile.username)}"></label>
    <label class="field-label">Bio (maks. 150 karakter)<textarea id="edit-bio" maxlength="150">${escapeHtml(profile.bio)}</textarea><small id="bio-count"></small></label>
    <p id="profile-error" role="alert"></p>`,
    [{ label: "Batal", action: "close-dialog", style: "button-outline" }, { label: "Simpan", action: "save-profile", style: "button-lime" }]);
  const bio = $("#edit-bio");
  const count = $("#bio-count");
  const updateCount = () => count.textContent = `${bio.value.length}/150 karakter`;
  bio.addEventListener("input", updateCount);
  updateCount();
}

function showSecurity() {
  openDialog("Pusat Keamanan", `<div class="notice notice-blue"><b>Akun demo</b><span>Fitur keamanan sisi server belum dikonfigurasi. Jangan gunakan data penting atau kata sandi utama.</span></div>
    <ul><li>Gunakan kata sandi unik pada setiap layanan.</li><li>Jangan pernah membagikan OTP, PIN, atau kode pemulihan.</li><li>Aktifkan verifikasi dua langkah pada akun media sosialmu.</li></ul><p>Skor keamanan belum dinilai karena login dan verifikasi server belum tersedia.</p>`);
}

function showVerification() {
  openDialog("Checklist Profil", `<p>Belum terverifikasi. Tidak ada badge verifikasi resmi pada aplikasi demo ini.</p><ul><li>Foto diri milik sendiri dan jelas</li><li>Nama sesuai identitas</li><li>Username tersedia</li><li>Nomor HP dan email aktif</li><li>Bio tidak memuat klaim menyesatkan</li></ul><p>Pengajuan verifikasi belum tersedia sampai pemeriksaan identitas yang aman disiapkan.</p>`);
}

function showTerms(kind = "Kebijakan Privasi") {
  openDialog(kind, `<p>Versi demo SlidePulse Studio menyimpan perubahan profil dan preferensi hanya selama halaman ini terbuka. Berkas pilihan tidak diunggah ke server.</p><p>Jangan masukkan informasi pembayaran, dokumen identitas, kata sandi, atau data sensitif. Fitur produksi membutuhkan kebijakan resmi, persetujuan yang sah, pengamanan server, dan proses pengaduan.</p><p>Kontak bantuan produksi belum tersedia.</p>`);
}

function refreshSubtitle(text = $("#video-bullets li.visible")?.textContent || $("#video-title").textContent) {
  const subtitle = $("#preview-subtitle");
  subtitle.textContent = text;
  subtitle.hidden = !$("#subtitle-toggle").checked || !text;
  const preview = $("#video-preview");
  preview.classList.toggle("subtitle-small", $("#subtitle-size").value === "small");
  preview.classList.toggle("subtitle-large", $("#subtitle-size").value === "large");
  preview.classList.toggle("subtitle-center", $("#subtitle-position").value === "center");
}

function applyBrand(brand = {}) {
  const color = /^#[\da-f]{6}$/i.test(brand.color || "") ? brand.color : "#1768f5";
  const font = ["modern", "elegant", "bold"].includes(brand.font) ? brand.font : "modern";
  const watermark = typeof brand.watermark === "string" ? brand.watermark.slice(0, 40) : "";
  document.documentElement.style.setProperty("--brand-accent", color);
  $("#brand-color").value = color;
  $("#brand-font").value = font;
  $("#brand-preview").classList.remove("font-modern", "font-elegant", "font-bold");
  $("#brand-preview").classList.add(`font-${font}`);
  $("#brand-preview").style.setProperty("--brand-accent", color);
  $("#watermark-toggle").checked = Boolean(brand.watermarkEnabled);
  $("#watermark-text").value = watermark;
  const previewWatermark = $("#preview-watermark");
  previewWatermark.textContent = watermark;
  previewWatermark.hidden = !brand.watermarkEnabled || !watermark;
  brandLogoData = typeof brand.logo === "string" && brand.logo.startsWith("data:image/") ? brand.logo : "";
  $("#brand-logo-preview").src = brandLogoData;
  $("#brand-logo-preview").hidden = !brandLogoData;
  $("#brand-logo-placeholder").hidden = Boolean(brandLogoData);
  $(".preview-brand").style.setProperty("--brand-accent", color);
  if (brandLogoData) {
    $(".preview-brand").classList.add("has-brand-logo");
    $(".preview-brand").style.setProperty("--brand-logo-image", `url("${brandLogoData}")`);
  } else {
    $(".preview-brand").classList.remove("has-brand-logo");
    $(".preview-brand").style.removeProperty("--brand-logo-image");
  }
}

function readBrandSettings() {
  try {
    const saved = localStorage.getItem("slidepulse-brand");
    if (saved) {
      const brand = JSON.parse(saved);
      if (!brand || typeof brand !== "object" || Array.isArray(brand)) throw new TypeError("Format pengaturan brand tidak valid");
      applyBrand(brand);
    }
  } catch (error) {
    console.warn("Brand lokal tidak dapat dibaca:", error);
    showToast("Pengaturan brand lokal tidak dapat dibaca");
  }
}

function saveBrandSettings() {
  const brand = {
    color: $("#brand-color").value,
    font: $("#brand-font").value,
    watermarkEnabled: $("#watermark-toggle").checked,
    watermark: $("#watermark-text").value.trim(),
    logo: brandLogoData
  };
  try {
    localStorage.setItem("slidepulse-brand", JSON.stringify(brand));
  } catch (error) {
    console.warn("Brand tidak dapat disimpan di perangkat:", error);
    showToast("Penyimpanan lokal penuh atau tidak tersedia; brand belum disimpan");
    return;
  }
  applyBrand(brand);
  showToast("Brand disimpan di perangkat ini");
}

function validWalletAmount(value) {
  const amount = Number(value);
  return Number.isSafeInteger(amount) && amount >= 10000 && amount <= 10000000 && amount % 1000 === 0;
}

function demoTopUp() {
  if (!$("#wallet-method").value) {
    showToast("Pilih metode pembayaran demo terlebih dahulu");
    $("#wallet-method").focus();
    return;
  }
  if (!validWalletAmount($("#wallet-amount").value)) {
    showToast("Masukkan nominal demo Rp10.000–Rp10.000.000");
    $("#wallet-amount").focus();
    return;
  }
  showToast("Demo saja — tidak ada pembayaran atau transaksi yang dibuat");
}

function requestDemoWithdrawal() {
  openDialog("Tarik Dana (demo)", `<p>Penarikan belum tersedia. Tidak ada saldo atau dana sungguhan di wallet ini.</p>
    <label class="field-label" for="withdraw-amount">Nominal (Rp)<input id="withdraw-amount" type="number" min="10000" max="10000000" step="1000" placeholder="Minimal Rp10.000"></label>
    <p id="withdraw-status" role="status"></p>`,
    [{ label: "Batal", action: "close-dialog", style: "button-outline" }, { label: "Periksa (demo)", action: "submit-withdrawal", style: "button-primary" }]);
}

function submitDemoWithdrawal() {
  if (!validWalletAmount($("#withdraw-amount").value)) {
    $("#withdraw-status").textContent = "Nominal demo harus antara Rp10.000 dan Rp10.000.000.";
    $("#withdraw-amount").focus();
    return;
  }
  $("#withdraw-status").textContent = "Demo saja — tidak ada penarikan atau transaksi yang dibuat.";
}

function showLiveDuration() {
  const total = liveState.elapsed + (liveState.startedAt ? Math.floor((Date.now() - liveState.startedAt) / 1000) : 0);
  $("#live-duration").textContent = `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function startDemoLive() {
  if (realLiveSession || realLiveStarting) {
    showToast("Hentikan Live Nyata sebelum memulai demo.");
    return;
  }
  const title = $("#live-title").value.trim();
  if (!title) {
    const message = "Judul live wajib diisi sebelum simulasi dimulai.";
    $("#live-validation-message").textContent = message;
    showToast(message);
    $("#live-title").focus();
    return;
  }
  if (!liveState.selected.length) {
    const message = "Pilih minimal satu platform sebelum simulasi dimulai.";
    $("#live-validation-message").textContent = message;
    showToast(message);
    $("#live-platform-options input")?.focus();
    return;
  }
  if (liveState.startedAt) return;
  $("#live-validation-message").textContent = "";
  liveState.title = title;
  liveState.description = $("#live-description").value;
  liveState.elapsed = 0;
  liveState.startedAt = Date.now();
  liveState.activeTitle = title;
  liveState.activePlatforms = [...liveState.selected];
  for (const [id] of livePlatforms) {
    liveState.statuses[id] = liveState.selected.includes(id) ? "Live (demo)" : "Belum Live";
  }
  liveState.queue = liveState.selected.map(id => ({ id, status: "Belum Dibuka" }));
  liveQueueMessage = "Simulasi berjalan. Buka setiap halaman resmi secara manual bila diperlukan.";
  saveLiveState();
  renderLiveStudio();
  showLiveDuration();
  clearInterval(liveTimer);
  liveTimer = setInterval(showLiveDuration, 1000);
  clearInterval(liveViewersTimer);
  let viewers = 12;
  liveViewersTimer = setInterval(() => {
    viewers = Math.max(0, viewers + Math.round(Math.random() * 6) - 2);
    $("#live-viewers").textContent = String(viewers);
  }, 4000);
  showToast("Simulasi live dimulai — tidak ada siaran yang dikirim");
}

function stopDemoLive() {
  if (liveState.startedAt) {
    liveState.elapsed += Math.floor((Date.now() - liveState.startedAt) / 1000);
    liveSessionHistory.unshift({
      title: liveState.activeTitle || liveState.title,
      platforms: [...liveState.activePlatforms],
      duration: liveState.elapsed,
      stoppedAt: Date.now()
    });
    liveSessionHistory = liveSessionHistory.slice(0, 5);
    saveLiveSessionHistory();
    liveState.startedAt = 0;
    liveState.activeTitle = "";
    liveState.activePlatforms = [];
    for (const [id] of livePlatforms) liveState.statuses[id] = "Belum Live";
    liveQueueMessage = "Simulasi dihentikan untuk semua platform terpilih.";
  }
  liveState.elapsed = 0;
  clearInterval(liveTimer);
  clearInterval(liveViewersTimer);
  liveTimer = undefined;
  liveViewersTimer = undefined;
  saveLiveState();
  renderLiveStudio();
  $("#live-viewers").textContent = "0";
  showLiveDuration();
  stopMicrophoneTest();
}

async function copyLiveDetails() {
  const text = [$("#live-title").value.trim(), $("#live-description").value.trim()].filter(Boolean).join("\n\n");
  if (!text) {
    liveQueueMessage = "Isi judul atau deskripsi sebelum menyalinnya.";
    renderLiveStudio();
    return;
  }
  if (!navigator.clipboard?.writeText) {
    liveQueueMessage = "Clipboard tidak tersedia. Salin judul dan deskripsi secara manual.";
    renderLiveStudio();
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    liveQueueMessage = "Judul dan deskripsi disalin ke clipboard.";
  } catch (error) {
    liveQueueMessage = "Judul dan deskripsi tidak dapat disalin otomatis.";
    console.warn("Detail live gagal disalin:", error);
  }
  renderLiveStudio();
}

function openNextLivePlatform() {
  if (liveState.queue.some(item => item.status === "Sedang Dibuka")) return;
  const next = liveState.queue.find(item => item.status === "Belum Dibuka");
  if (!next) return;
  const platform = livePlatforms.find(([id]) => id === next.id);
  const opened = window.open(platform[2], "_blank");
  if (!opened) {
    liveQueueMessage = "Browser memblokir tab baru. Izinkan pop-up untuk membuka halaman resmi.";
    renderLiveStudio();
    return;
  }
  opened.opener = null;
  next.status = "Sedang Dibuka";
  liveQueueMessage = `${platform[1]} dibuka. Masuk dan mulai siaran secara manual di halaman resmi.`;
  saveLiveState();
  renderLiveStudio();
}

function finishCurrentLivePlatform(status) {
  const active = liveState.queue.find(item => item.status === "Sedang Dibuka");
  if (!active) return;
  active.status = status;
  liveQueueMessage = status === "Selesai" ? "Platform ditandai selesai." : "Platform dilewati.";
  saveLiveState();
  renderLiveStudio();
}

function stopMicrophoneTest() {
  microphoneRequestId += 1;
  if (microphoneFrame) cancelAnimationFrame(microphoneFrame);
  microphoneFrame = undefined;
  microphoneStream?.getTracks().forEach(track => track.stop());
  microphoneStream = undefined;
  if (microphoneContext && microphoneContext.state !== "closed") microphoneContext.close();
  microphoneContext = undefined;
  $("#microphone-meter").style.width = "0%";
  $(".meter-track").setAttribute("aria-valuenow", "0");
}

async function testMicrophone() {
  if (!navigator.mediaDevices?.getUserMedia) {
    showToast("Tes mikrofon memerlukan browser HTTPS yang mendukung audio");
    return;
  }
  stopMicrophoneTest();
  const requestId = microphoneRequestId;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    if (requestId !== microphoneRequestId || $("#live").classList.contains("active") === false) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    microphoneStream = stream;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      stopMicrophoneTest();
      showToast("Analisis level audio tidak didukung browser ini");
      return;
    }
    microphoneContext = new AudioContextClass();
    await microphoneContext.resume();
    if (requestId !== microphoneRequestId) return;
    const analyser = microphoneContext.createAnalyser();
    analyser.fftSize = 256;
    microphoneContext.createMediaStreamSource(microphoneStream).connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    const drawLevel = () => {
      analyser.getByteTimeDomainData(samples);
      const level = Math.min(100, Math.round(samples.reduce((sum, sample) => sum + Math.abs(sample - 128), 0) / samples.length * 2.2));
      $("#microphone-meter").style.width = `${level}%`;
      $(".meter-track").setAttribute("aria-valuenow", String(level));
      microphoneFrame = requestAnimationFrame(drawLevel);
    };
    drawLevel();
  } catch (error) {
    if (requestId !== microphoneRequestId) return;
    stopMicrophoneTest();
    showToast(error.name === "NotAllowedError" ? "Izin mikrofon tidak diberikan" : "Mikrofon tidak dapat diakses");
  }
}

function setMute(button, mutedLabel, unmutedLabel) {
  const muted = button.getAttribute("aria-pressed") !== "true";
  button.setAttribute("aria-pressed", String(muted));
  button.textContent = muted ? mutedLabel : unmutedLabel;
  showToast(muted ? "Audio dibisukan (demo)" : "Audio aktif (demo)");
}

function setVisitorMode() {
  visitorMode = !visitorMode;
  if (visitorMode) {
    $("#profile-badge").textContent = "TAMPILAN PENGUNJUNG";
    showToast("Mode pengunjung aktif — data sensitif tidak ditampilkan");
  } else {
    $("#profile-badge").textContent = "PROFIL KREATOR";
    showToast("Kembali ke tampilan pemilik");
  }
}

async function installApp() {
  const installed = window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  if (installed) {
    setInstalledState(true);
    return;
  }
  if (installPrompt) {
    installPrompt.prompt();
    const result = await installPrompt.userChoice;
    if (result.outcome === "accepted") {
      setInstalledState(true);
      showToast("Aplikasi ditambahkan ke layar utama");
    } else showToast("Pemasangan dibatalkan");
    installPrompt = undefined;
  } else {
    openDialog("Pasang SlidePulse", `<p>Untuk memasang dari Chrome Android:</p><ol><li>Buka menu titik tiga Chrome.</li><li>Pilih <b>Tambahkan ke Layar Utama</b> atau <b>Install aplikasi</b>.</li><li>Konfirmasi pemasangan.</li></ol><p>Jika opsi belum muncul, buka tautan publik lewat HTTPS dan muat ulang halaman.</p>`);
  }
}

document.addEventListener("click", async event => {
  if (!(event.target instanceof Element)) return;
  const tabButton = event.target.closest("[data-tab]");
  if (tabButton) {
    setTab(tabButton.dataset.tab);
    return;
  }
  const platformButton = event.target.closest("[data-platform]");
  if (platformButton) {
    const index = Number(platformButton.dataset.platform);
    const platform = platforms[index];
    if (!platform) return;
    const [id, name, , , url] = platform;
    openDialog(`Opsi manual ${name}`, `<p>SlidePulse tidak terhubung ke akun ${name}. Buka halaman resmi untuk melanjutkan unggah atau berbagi secara manual.</p><p>Publikasi otomatis penuh memerlukan OAuth resmi dan backend aman. Jangan masukkan kata sandi, OTP, token, cookie, stream key, atau kredensial apa pun.</p>`,
      [{ label: "Unduh Paket Konten", action: "prepare-pack", style: "button-lime" }, { label: `Buka ${name}`, action: `open-platform-${id}`, style: "button-primary" }, { label: "Tutup", action: "close-dialog", style: "button-outline" }]);
    return;
  }
  const button = event.target.closest("[data-action]");
  if (!button) return;
  switch (button.dataset.action) {
    case "profile": setTab("profile"); break;
    case "notifications": openDialog("Notifikasi", "<p>Belum ada notifikasi baru.</p>"); break;
    case "create": createDialog(); break;
    case "upload-media": $("#media-input").click(); break;
    case "upload-document": $("#document-input").click(); break;
    case "make-preview": {
      const input = $("#dialog-script")?.value || $("#script-input").value;
      if (input.trim()) $("#script-input").value = input;
      closeDialog();
      updatePreview(input);
      break;
    }
    case "update-preview": updatePreview($("#script-input").value); break;
    case "play": playPreview(); break;
    case "prepare-pack": preparePack(); break;
    case "download-video": await exportVideo($("#content-version").value); break;
    case "download-indonesian": await exportVideo("id"); break;
    case "download-english": await exportVideo("en"); break;
    case "download-sundanese": await exportVideo("su"); break;
    case "start-recording": await startVoiceRecording(); break;
    case "stop-recording": stopVoiceRecording(); break;
    case "play-recording": $("#voice-audio").currentTime = 0; await $("#voice-audio").play(); break;
    case "redo-recording": clearVoiceRecording(); await startVoiceRecording(); break;
    case "delete-recording": clearVoiceRecording(); break;
    case "make-english": await translateEnglish(); break;
    case "play-english": playEnglishVoice(); break;
    case "replace-slide": $("#media-input").dataset.replaceIndex = button.dataset.index; $("#media-input").click(); break;
    case "delete-slide": deleteSlide(Number(button.dataset.index)); break;
    case "select-slide": activeSlide = Number(button.dataset.index); renderSlide(activeSlide); refreshSubtitle(projectSlides[activeSlide]?.text || ""); $("#slide-counter").textContent = `${activeSlide + 1}/${projectSlides.length}`; break;
    case "select-all-platforms": $$("#share-platform-options input").forEach(input => input.checked = true); break;
    case "clear-platforms": $$("#share-platform-options input").forEach(input => input.checked = false); break;
    case "select-all-live-platforms": selectLivePlatforms(livePlatforms.map(([id]) => id)); break;
    case "clear-live-platforms": selectLivePlatforms([]); break;
    case "save-live-schedule": saveLiveSchedule(); break;
    case "delete-live-schedule": deleteLiveSchedule(); break;
    case "copy-live-announcement": await copyLiveAnnouncement(); break;
    case "start-share-queue": startShareQueue(); break;
    case "open-next-platform": openNextPlatform(); break;
    case "complete-current-platform": finishCurrentPlatform("Selesai"); break;
    case "skip-current-platform": finishCurrentPlatform("Dilewati"); break;
    case "retry-share-queue": retryShareQueue(); break;
    case "copy-live-details": await copyLiveDetails(); break;
    case "open-next-live-platform": openNextLivePlatform(); break;
    case "complete-current-live-platform": finishCurrentLivePlatform("Selesai"); break;
    case "skip-current-live-platform": finishCurrentLivePlatform("Dilewati"); break;
    case "clear-live-session-history":
      if (liveSessionHistory.length && window.confirm("Hapus semua riwayat sesi live?")) {
        const previousHistory = liveSessionHistory;
        liveSessionHistory = [];
        if (saveLiveSessionHistory()) showToast("Riwayat sesi live dihapus");
        else liveSessionHistory = previousHistory;
        renderLiveSessionHistory();
      }
      break;
    case "open-platform-youtube":
    case "open-platform-tiktok":
    case "open-platform-instagram":
    case "open-platform-facebook":
    case "open-platform-threads":
    case "open-platform-shopee":
    case "open-platform-snackvideo": {
      const id = button.dataset.action.replace("open-platform-", "");
      const platform = platforms.find(item => item[0] === id);
      if (!platform) break;
      const opened = window.open(platform[4], "_blank");
      if (opened) {
        opened.opener = null;
        closeDialog();
      } else {
        showToast("Browser memblokir tab baru. Izinkan pop-up untuk membuka situs resmi.");
      }
      break;
    }
    case "live": liveDialog(); break;
    case "start-camera": await startCamera(); break;
    case "close-dialog": closeDialog(); break;
    case "edit-profile": editProfile(); break;
    case "save-profile": {
      const name = $("#edit-name").value.trim();
      const username = $("#edit-username").value.trim();
      const bio = $("#edit-bio").value.trim();
      const error = $("#profile-error");
      if (name.length < 3) error.textContent = "Nama minimal 3 karakter.";
      else if (!/^[a-z0-9._]{3,30}$/.test(username)) error.textContent = "Username 3–30 karakter: huruf kecil, angka, titik, atau garis bawah.";
      else if (bio.length > 150) error.textContent = "Bio maksimal 150 karakter.";
      else {
        profile.name = name;
        profile.username = username;
        profile.bio = bio;
        $("#profile-name").textContent = name;
        $("#profile-handle").textContent = `@${username}`;
        $("#profile-bio").textContent = bio;
        $$(".avatar").forEach(avatar => avatar.textContent = name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase());
        closeDialog();
        showToast("Profil diperbarui di tampilan ini");
      }
      break;
    }
    case "view-profile":
      setVisitorMode();
      openDialog(visitorMode ? "Tampilan Pengunjung" : "Tampilan Pemilik", `<p>${escapeHtml(profile.name)} · @${escapeHtml(profile.username)}</p><p>${escapeHtml(profile.bio)}</p><p>Data pembayaran dan kontak pribadi tidak ditampilkan ke publik.</p>`);
      break;
    case "verification": showVerification(); break;
    case "security": showSecurity(); break;
    case "privacy": showTerms(); break;
    case "save-brand": saveBrandSettings(); break;
    case "wallet-topup": demoTopUp(); break;
    case "wallet-withdraw": requestDemoWithdrawal(); break;
    case "submit-withdrawal": submitDemoWithdrawal(); break;
    case "start-live": startDemoLive(); break;
    case "stop-live": stopDemoLive(); break;
    case "toggle-stream-key": {
      const input = $(`#${button.dataset.provider}-stream-key`);
      if (!input) break;
      const visible = input.type === "password";
      input.type = visible ? "text" : "password";
      button.textContent = visible ? "Sembunyikan" : "Tampilkan";
      button.setAttribute("aria-pressed", String(visible));
      break;
    }
    case "save-live-connection": await saveLiveConnection(button.dataset.provider); break;
    case "delete-live-connection": await deleteLiveConnection(button.dataset.provider); break;
    case "test-live-connection": await testLiveConnection(button.dataset.provider); break;
    case "start-real-live": await startRealLive(); break;
    case "stop-real-live": await stopRealLive(); break;
    case "test-microphone": await testMicrophone(); break;
    case "mute-audio": setMute(button, "Unmute audio", "Mute audio"); break;
    case "mute-live": setMute(button, "Unmute audio live", "Mute audio live"); break;
    case "download-brand": saveTextFile("slidepulse-brand-kit.txt", "SlidePulse Studio\nBiru elektrik #0066FF\nBiru terang #00A3FF\nLime #C6FF00\nNavy #08122B"); showToast("Panduan warna diunduh"); break;
    case "install": await installApp(); break;
    case "share-app": shareAppDialog(); break;
    case "share-app-whatsapp": {
      const text = `SlidePulse Studio: ${appPublicUrl()}`;
      const opened = window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
      if (opened) opened.opener = null;
      else showToast("WhatsApp tidak dapat dibuka dari browser ini.");
      break;
    }
    case "copy-app-link": await copyAppLink(); break;
  }
});

async function handleMediaUpload(event) {
  const file = event.target.files?.[0];
  const replaceIndex = event.target.dataset.replaceIndex;
  delete event.target.dataset.replaceIndex;
  event.target.value = "";
  if (!file) return;
  try {
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) throw new Error("Pilih berkas foto atau video yang didukung.");
    const url = URL.createObjectURL(file);
    mediaUrls.add(url);
    if (file.type.startsWith("image/")) {
      const image = new Image();
      image.src = url;
      try { await image.decode(); } catch { throw new Error("Foto tidak dapat dibuka. Pastikan berkas JPG, PNG, atau WebP tidak rusak."); }
    }
    const slide = { type: file.type.startsWith("video/") ? "video" : "image", src: url, file, text: "" };
    if (replaceIndex !== undefined) {
      const replaced = projectSlides.splice(Number(replaceIndex), 1, slide)[0];
      if (replaced?.src && mediaUrls.has(replaced.src)) { URL.revokeObjectURL(replaced.src); mediaUrls.delete(replaced.src); }
      activeSlide = Number(replaceIndex);
    }
    else projectSlides.push(slide);
    currentFile = file;
    activateSlides(projectSlides);
  } catch (error) {
    $("#upload-error").textContent = error.message || "Berkas media gagal dimuat.";
  }
}

async function handleDocumentUpload(event) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  const name = file.name.toLowerCase();
  try {
    if (name.endsWith(".txt") || file.type === "text/plain") {
      const text = await file.text();
      if (!text.trim()) throw new Error("File teks kosong.");
      $("#script-input").value = text;
      currentFile = file;
      updatePreview(text);
      return;
    }
    if (name.endsWith(".pdf") || file.type === "application/pdf") {
      const { renderPdfPages } = await import("./pdf-thumbnail.js");
      const pages = await renderPdfPages(file);
      activateSlides(pages.map((src, index) => ({ type: "image", src, text: `Halaman ${index + 1}` })));
      currentFile = file;
      return;
    }
    if (name.endsWith(".pptx")) {
      const slides = await readPptxSlides(file);
      if (!slides.length) throw new Error("PPTX tidak berisi slide yang dapat dibaca.");
      activateSlides(slides);
      currentFile = file;
      return;
    }
    throw new Error("Format ini belum didukung. Pilih PDF, PPTX, atau TXT. File PPT lama (.ppt) perlu disimpan ulang sebagai .pptx.");
  } catch (error) {
    $("#upload-error").textContent = error.message || "Dokumen gagal diproses.";
  }
}

async function readPptxSlides(file) {
  const buffer = await file.arrayBuffer();
  const view = new DataView(buffer);
  let end = -1;
  for (let offset = Math.max(0, buffer.byteLength - 65557); offset <= buffer.byteLength - 22; offset += 1) {
    if (view.getUint32(offset, true) === 0x06054b50) end = offset;
  }
  if (end < 0) throw new Error("File PPTX tidak memiliki arsip ZIP yang valid.");
  const count = view.getUint16(end + 10, true);
  let cursor = view.getUint32(end + 16, true);
  const entries = new Map();
  for (let index = 0; index < count; index += 1) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error("Struktur PPTX tidak valid.");
    const method = view.getUint16(cursor + 10, true);
    const size = view.getUint32(cursor + 20, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const path = new TextDecoder().decode(new Uint8Array(buffer, cursor + 46, nameLength));
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = new Uint8Array(buffer, dataStart, size);
    let data;
    if (method === 0) data = compressed;
    else if (method === 8 && "DecompressionStream" in window) {
      data = new Uint8Array(await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
    } else throw new Error("Perangkat tidak mendukung kompresi PPTX ini.");
    entries.set(path, data);
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  const decoder = new TextDecoder();
  const slideNames = [...entries.keys()].filter(path => /^ppt\/slides\/slide\d+\.xml$/.test(path)).sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
  const output = [];
  for (const path of slideNames) {
    const xml = new DOMParser().parseFromString(decoder.decode(entries.get(path)), "application/xml");
    const text = [...xml.getElementsByTagNameNS("*", "t")].map(node => node.textContent.trim()).filter(Boolean).join(" ");
    const number = path.match(/slide(\d+)/)[1];
    output.push({ type: "text", text: text || `Slide ${number}` });
    const relPath = path.replace("slides/", "slides/_rels/") + ".rels";
    if (!entries.has(relPath)) continue;
    const rels = new DOMParser().parseFromString(decoder.decode(entries.get(relPath)), "application/xml");
    for (const rel of rels.getElementsByTagName("Relationship")) {
      if (!rel.getAttribute("Type")?.endsWith("/image")) continue;
      const imagePath = new URL(rel.getAttribute("Target"), "http://ppt/ppt/slides/").pathname.replace(/^\/+/, "");
      const imageData = entries.get(imagePath) || entries.get(`ppt/${imagePath}`);
      if (!imageData) continue;
      const extension = imagePath.split(".").pop().toLowerCase();
      const mime = ({ png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" })[extension];
      if (!mime) continue;
      const src = URL.createObjectURL(new Blob([imageData], { type: mime }));
      mediaUrls.add(src);
      output.push({ type: "image", src, text: text || `Slide ${number}` });
    }
  }
  return output;
}

function deleteSlide(index) {
  if (!Number.isInteger(index) || index < 0 || index >= projectSlides.length) return;
  const [removed] = projectSlides.splice(index, 1);
  if (removed.src && mediaUrls.has(removed.src)) {
    URL.revokeObjectURL(removed.src);
    mediaUrls.delete(removed.src);
  }
  renderSlideThumbnails();
  renderSlide(Math.min(index, projectSlides.length - 1));
  $("#slide-counter").textContent = projectSlides.length ? `${Math.min(index + 1, projectSlides.length)}/${projectSlides.length}` : "0/0";
}

async function startVoiceRecording() {
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    $("#recording-status").textContent = "Perekaman tidak tersedia. Buka aplikasi melalui HTTPS pada browser yang mendukung MediaRecorder.";
    return;
  }
  try {
    recordingStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    recordingChunks = [];
    recordingRecorder = new MediaRecorder(recordingStream);
    recordingRecorder.addEventListener("dataavailable", event => { if (event.data.size) recordingChunks.push(event.data); });
    recordingRecorder.addEventListener("stop", () => {
      recordingBlob = new Blob(recordingChunks, { type: recordingRecorder.mimeType || "audio/webm" });
      versionRecordings[recordingVersion] = recordingBlob;
      setVersionAudio(recordingVersion, URL.createObjectURL(recordingBlob));
      recordingStream?.getTracks().forEach(track => track.stop());
      recordingStream = undefined;
      $("#recording-status").textContent = `Rekaman siap · ${formatDuration(Date.now() - recordingStartedAt)}`;
      setRecordingButtons(false, true);
    }, { once: true });
    recordingStartedAt = Date.now();
    recordingVersion = $("#content-version").value;
    recordingRecorder.start();
    setRecordingButtons(true, false);
    $("#recording-status").textContent = "Merekam · 00:00";
    recordingTimer = setInterval(() => $("#recording-status").textContent = `Merekam · ${formatDuration(Date.now() - recordingStartedAt)}`, 500);
  } catch (error) {
    $("#recording-status").textContent = error.name === "NotAllowedError" || error.name === "PermissionDeniedError"
      ? "Izin mikrofon ditolak. Izinkan mikrofon di pengaturan situs, lalu coba lagi."
      : `Mikrofon tidak dapat digunakan: ${error.message}`;
  }
}

function setRecordingButtons(recording, available) {
  $('[data-action="start-recording"]').disabled = recording;
  $('[data-action="stop-recording"]').disabled = !recording;
  $('[data-action="play-recording"]').disabled = !available;
  $('[data-action="redo-recording"]').disabled = recording;
  $('[data-action="delete-recording"]').disabled = !available;
  $("#content-version").disabled = recording;
}

function stopVoiceRecording() {
  if (recordingRecorder?.state === "recording") recordingRecorder.stop();
  clearInterval(recordingTimer);
}

function clearVoiceRecording() {
  stopVoiceRecording();
  recordingBlob = undefined;
  const language = $("#content-version").value;
  versionRecordings[language] = null;
  setVersionAudio(language, "");
  $("#recording-status").textContent = "Belum ada rekaman.";
  setRecordingButtons(false, false);
}

function setActiveAudio(url) {
  setVersionAudio($("#content-version").value, url);
}

function setVersionAudio(language, url) {
  const previous = versionAudioUrls[language];
  if (previous && previous !== url) {
    URL.revokeObjectURL(previous);
    mediaUrls.delete(previous);
  }
  if (previous !== url) versionAudioDurations[language] = 0;
  versionAudioUrls[language] = url;
  if (url) mediaUrls.add(url);
  if ($("#content-version").value === language) activateVersionAudio(language);
}

function activateVersionAudio(language) {
  activeAudioUrl = versionAudioUrls[language] || "";
  const audio = $("#voice-audio");
  audio.pause();
  audio.src = activeAudioUrl;
  audio.hidden = !activeAudioUrl;
  setRecordingButtons(false, Boolean(versionRecordings[language]));
  $("#recording-status").textContent = versionRecordings[language]
    ? `Rekaman ${language.toUpperCase()} siap.`
    : activeAudioUrl ? `Audio aktif untuk versi ${language.toUpperCase()}.` : `Belum ada audio untuk versi ${language.toUpperCase()}.`;
}

function formatDuration(milliseconds) {
  const seconds = Math.floor(milliseconds / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function renderVersionTexts() {
  const root = $("#version-texts");
  const language = $("#content-version").value;
  const values = projectSlides.map((_, index) => translations[language]?.[index] || "");
  root.replaceChildren(...values.map((text, index) => {
    const label = document.createElement("label");
    label.className = "field-label";
    label.textContent = `${language === "en" ? "English" : language === "su" ? "Sunda" : "Indonesia"} · Slide ${index + 1}`;
    const input = document.createElement("textarea");
    input.rows = 2;
    input.value = text;
    input.dataset.version = language;
    input.dataset.index = String(index);
    label.append(input);
    return label;
  }));
}

async function translateEnglish() {
  if (!window.Translator?.create) {
    $("#recording-status").textContent = "Terjemahan AI belum tersedia di browser ini. Naskah Inggris tidak dibuat agar terjemahan tidak keliru.";
    return;
  }
  try {
    $("#recording-status").textContent = "Memeriksa ketersediaan penerjemah AI di perangkat…";
    if (window.Translator.availability) {
      const availability = await window.Translator.availability({ sourceLanguage: "id", targetLanguage: "en" });
      if (availability === "unavailable") throw new Error("Model terjemahan Indonesia–Inggris tidak tersedia di browser ini.");
      if (availability === "downloadable") $("#recording-status").textContent = "Mengunduh model penerjemah di perangkat. Tunggu hingga selesai…";
    } else $("#recording-status").textContent = "Menyiapkan penerjemah AI…";
    const translator = await window.Translator.create({ sourceLanguage: "id", targetLanguage: "en" });
    translations.en = await Promise.all(projectSlides.map(async slide => {
      const text = slide.text || "";
      if (!text) return "";
      const protectedText = text.replace(/Kang Sudirman|SlidePulse Studio/g, value => `[[${value}]]`);
      return (await translator.translate(protectedText)).replace(/\[\[(Kang Sudirman|SlidePulse Studio)\]\]/g, "$1");
    }));
    $("#content-version").value = "en";
    renderVersionTexts();
    $("#recording-status").textContent = "Versi Inggris selesai diterjemahkan. Suara pria memakai voice English US yang tersedia di perangkat.";
  } catch (error) {
    $("#recording-status").textContent = `Terjemahan Inggris gagal: ${error.message}`;
  }
}

function playEnglishVoice() {
  if (!translations.en.length || !("speechSynthesis" in window)) {
    $("#recording-status").textContent = "Buat versi Inggris terlebih dahulu dan pastikan browser mendukung suara TTS.";
    return;
  }
  speechSynthesis.cancel();
  $("#voice-audio").pause();
  let index = 0;
  const speakNext = () => {
    if (index >= translations.en.length) return;
    const text = translations.en[index];
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.9;
    const voice = preferredTtsVoice("en-US");
    if (voice) utterance.voice = voice;
    else $("#recording-status").textContent = "Voice English US belum terdaftar; browser akan memakai suara sistem.";
    utterance.onstart = () => {
      activeSlide = index;
      renderSlide(index);
      refreshSubtitle(text);
      $("#slide-counter").textContent = `${index + 1}/${translations.en.length}`;
    };
    utterance.onend = () => {
      index += 1;
      if (index < translations.en.length) setTimeout(speakNext, 700);
    };
    speechSynthesis.speak(utterance);
  };
  speakNext();
}

async function exportVideo(language) {
  if (!projectSlides.length) {
    $("#upload-error").textContent = "Tambahkan slide sebelum merender video.";
    return;
  }
  if ((language === "en" || language === "su") && projectSlides.some((slide, index) => slide.text && !translations[language]?.[index]?.trim())) {
    $("#upload-error").textContent = language === "en"
      ? "Buat dan periksa terjemahan Inggris setiap slide sebelum mengunduh versi ini."
      : "Isi subtitle Sunda untuk setiap slide sebelum mengunduh versi ini.";
    return;
  }
  if (!versionAudioUrls[language]) {
    $("#upload-error").textContent = `Pilih atau rekam sumber audio untuk versi ${language.toUpperCase()} sebelum mengekspor video.`;
    return;
  }
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
    $("#upload-error").textContent = "Browser ini belum mendukung ekspor video dari canvas.";
    return;
  }
  const progress = $("#render-progress");
  progress.hidden = false;
  progress.value = 0;
  $("#upload-error").textContent = "";
  const canvas = document.createElement("canvas");
  canvas.width = 720;
  canvas.height = 1280;
  const context = canvas.getContext("2d");
  if (!context) {
    $("#upload-error").textContent = "Canvas tidak dapat dibuat di perangkat ini.";
    return;
  }
  let stream;
  let audioContext;
  let mediaSource;
  let audioDestination;
  const exportAudio = versionAudioUrls[language];
  let exportAudioElement;
  const audio = $("#voice-audio");
  try {
    stream = canvas.captureStream(30);
    if (exportAudio) {
      audioContext = new AudioContext();
      const resumed = audioContext.resume();
      exportAudioElement = new Audio(exportAudio);
      exportAudioElement.preload = "metadata";
      await new Promise((resolve, reject) => {
        if (Number.isFinite(exportAudioElement.duration)) return resolve();
        exportAudioElement.addEventListener("loadedmetadata", resolve, { once: true });
        exportAudioElement.addEventListener("error", () => reject(new Error("Audio untuk versi ini tidak dapat dibuka.")), { once: true });
      });
      versionAudioDurations[language] = exportAudioElement.duration;
      mediaSource = audioContext.createMediaElementSource(exportAudioElement);
      audioDestination = audioContext.createMediaStreamDestination();
      mediaSource.connect(audioDestination);
      mediaSource.connect(audioContext.destination);
      audioDestination.stream.getAudioTracks().forEach(track => stream.addTrack(track));
      await resumed;
    }
    const mimeType = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus"]
      .find(type => MediaRecorder.isTypeSupported(type));
    if (!mimeType) throw new Error("Browser tidak mendukung format video yang dapat direkam.");
    const recorder = new MediaRecorder(stream, { mimeType });
    const chunks = [];
    recorder.addEventListener("dataavailable", event => { if (event.data.size) chunks.push(event.data); });
    const stopped = new Promise(resolve => recorder.addEventListener("stop", resolve, { once: true }));
    recorder.start();
    if (exportAudioElement) await exportAudioElement.play();
    let elapsed = 0;
    const total = projectSlides.reduce((sum, slide) => sum + slideDuration(slide, language) + 700, 0);
    for (let index = 0; index < projectSlides.length; index += 1) {
      const slide = projectSlides[index];
      await drawExportSlide(context, slide, language);
      const duration = slideDuration(slide, language);
      await new Promise(resolve => setTimeout(resolve, duration));
      elapsed += duration + 700;
      progress.value = Math.min(99, (elapsed / total) * 100);
      await new Promise(resolve => setTimeout(resolve, 700));
    }
    recorder.stop();
    await stopped;
    generatedVideoBlob = new Blob(chunks, { type: mimeType.split(";")[0] });
    saveBlob(`slidepulse-video-${language}.${mimeType.includes("mp4") ? "mp4" : "webm"}`, generatedVideoBlob);
    progress.value = 100;
    $("#redownload-video").hidden = false;
    showToast("Video selesai dirender");
  } catch (error) {
    $("#upload-error").textContent = `Video gagal dirender: ${error.message}`;
  } finally {
    stream?.getTracks().forEach(track => track.stop());
    mediaSource?.disconnect();
    audioDestination?.stream.getTracks().forEach(track => track.stop());
    await audioContext?.close();
    if (audio.paused === false) audio.pause();
  }
}

async function drawExportSlide(context, slide, language) {
  context.fillStyle = "#0b1630";
  context.fillRect(0, 0, 720, 1280);
  if (slide.type === "image" || slide.type === "video") {
    const media = slide.type === "image" ? new Image() : document.createElement("video");
    media.src = slide.src;
    if (slide.type === "video") {
      media.muted = true;
      media.playsInline = true;
      await new Promise((resolve, reject) => {
        media.addEventListener("loadeddata", resolve, { once: true });
        media.addEventListener("error", () => reject(new Error("Video slide tidak dapat dibaca.")), { once: true });
      });
      await media.play();
    } else await media.decode();
    const sourceWidth = media.videoWidth || media.width;
    const sourceHeight = media.videoHeight || media.height;
    const scale = Math.max(720 / sourceWidth, 1280 / sourceHeight);
    const width = sourceWidth * scale;
    const height = sourceHeight * scale;
    context.drawImage(media, (720 - width) / 2, (1280 - height) / 2, width, height);
    if (slide.type === "video") media.pause();
  } else {
    context.fillStyle = "#fff";
    context.font = "bold 28px sans-serif";
    context.textAlign = "center";
      const text = (translations[language]?.[projectSlides.indexOf(slide)] || slide.text || "").toUpperCase();
    wrapCanvasText(context, text, 620, 560, 46);
  }
  const index = projectSlides.indexOf(slide);
  const subtitle = translations[language]?.[index] || slide.text || "";
  context.fillStyle = "#08122bcc";
  context.fillRect(36, 1060, 648, 150);
  context.fillStyle = "white";
  context.font = "bold 28px sans-serif";
  context.textAlign = "center";
  wrapCanvasText(context, subtitle.toUpperCase(), 600, 1100, 40);
}

function wrapCanvasText(context, text, maxWidth, startY, lineHeight) {
  const words = text.split(/\s+/);
  let line = "";
  let y = startY;
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (context.measureText(next).width > maxWidth && line) {
      context.fillText(line, 360, y);
      line = word;
      y += lineHeight;
    } else line = next;
  }
  if (line) context.fillText(line, 360, y);
}

function saveBlob(filename, blob) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function onAudioUpload(event) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  if (!file.type.startsWith("audio/")) {
    $("#recording-status").textContent = "Pilih file audio yang valid.";
    return;
  }
  recordingBlob = undefined;
  versionRecordings[$("#content-version").value] = null;
  setRecordingButtons(false, false);
  setActiveAudio(URL.createObjectURL(file));
  $("#recording-status").textContent = `Audio aktif: ${file.name}`;
}

$("#media-input").addEventListener("change", handleMediaUpload);
$("#document-input").addEventListener("change", handleDocumentUpload);
$("#audio-input").addEventListener("change", onAudioUpload);
$("#voice-audio").addEventListener("loadedmetadata", () => {
  if (!Number.isFinite($("#voice-audio").duration)) return;
  const language = Object.keys(versionAudioUrls).find(key => versionAudioUrls[key] === $("#voice-audio").src);
  if (language) versionAudioDurations[language] = $("#voice-audio").duration;
});
$("#content-version").addEventListener("change", () => {
  activateVersionAudio($("#content-version").value);
  renderVersionTexts();
  const text = translations[$("#content-version").value]?.[activeSlide] || projectSlides[activeSlide]?.text || "";
  refreshSubtitle(text);
});
$("#voice-select").addEventListener("change", () => {
  $(".voice-settings summary").textContent = `${$("#voice-select").selectedOptions[0].textContent} · pengaturan`;
});
$("#version-texts").addEventListener("input", event => {
  const input = event.target;
  if (!(input instanceof HTMLTextAreaElement) || !input.dataset.version) return;
  translations[input.dataset.version][Number(input.dataset.index)] = input.value;
});
dialog.addEventListener("click", event => {
  if (event.target === dialog) closeDialog();
});
dialog.addEventListener("close", stopCamera);

$("#brand-color").addEventListener("input", () => applyBrand({
  color: $("#brand-color").value,
  font: $("#brand-font").value,
  watermarkEnabled: $("#watermark-toggle").checked,
  watermark: $("#watermark-text").value,
  logo: brandLogoData
}));
$("#brand-font").addEventListener("change", () => applyBrand({
  color: $("#brand-color").value,
  font: $("#brand-font").value,
  watermarkEnabled: $("#watermark-toggle").checked,
  watermark: $("#watermark-text").value,
  logo: brandLogoData
}));
$("#watermark-toggle").addEventListener("change", () => applyBrand({
  color: $("#brand-color").value,
  font: $("#brand-font").value,
  watermarkEnabled: $("#watermark-toggle").checked,
  watermark: $("#watermark-text").value,
  logo: brandLogoData
}));
$("#watermark-text").addEventListener("input", () => {
  const watermark = $("#preview-watermark");
  watermark.textContent = $("#watermark-text").value.trim();
  watermark.hidden = !$("#watermark-toggle").checked || !watermark.textContent;
});
$("#brand-logo-input").addEventListener("change", event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    showToast("Pilih berkas gambar yang valid");
    return;
  }
  if (file.size > 1024 * 1024) {
    showToast("Ukuran logo maksimal 1 MB");
    return;
  }
  const reader = new FileReader();
  reader.addEventListener("load", () => {
    if (typeof reader.result !== "string") {
      showToast("Logo tidak dapat dibaca");
      return;
    }
    brandLogoData = reader.result;
    applyBrand({
      color: $("#brand-color").value,
      font: $("#brand-font").value,
      watermarkEnabled: $("#watermark-toggle").checked,
      watermark: $("#watermark-text").value,
      logo: brandLogoData
    });
  });
  reader.addEventListener("error", () => showToast("Gagal membaca logo dari perangkat"));
  reader.readAsDataURL(file);
});
$("#subtitle-toggle").addEventListener("change", () => refreshSubtitle());
$("#subtitle-size").addEventListener("change", () => refreshSubtitle());
$("#subtitle-position").addEventListener("change", () => refreshSubtitle());
$("#live-platform-options").addEventListener("change", () => {
  const selected = $$("#live-platform-options input:checked").map(input => input.value);
  $("#live-validation-message").textContent = "";
  selectLivePlatforms(selected);
});
$("#live-title").addEventListener("input", () => {
  liveState.title = $("#live-title").value;
  $("#live-validation-message").textContent = "";
  saveLiveState();
});
$("#live-description").addEventListener("input", () => {
  liveState.description = $("#live-description").value;
  $("#live-validation-message").textContent = "";
  saveLiveState();
});
$("#live-stop").disabled = true;
$("#live-real-start").disabled = true;
$("#live-real-stop").disabled = true;
$("#thumbnail-input").addEventListener("change", async event => {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  const requestId = ++thumbnailRequestId;
  const fileName = $("#thumbnail-file-name");
  const errorMessage = $("#thumbnail-error");
  fileName.textContent = file.name;
  errorMessage.textContent = "";
  const isPdf = file.type === "application/pdf" || file.type === "application/x-pdf" || /\.pdf$/i.test(file.name);
  const isImage = file.type.startsWith("image/");
  if (!isPdf && !isImage) {
    errorMessage.textContent = "Pilih berkas gambar atau PDF yang valid.";
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    errorMessage.textContent = "Ukuran thumbnail maksimal 5 MB.";
    return;
  }
  try {
    let previewUrl;
    if (isPdf) {
      let renderPdfThumbnail;
      try {
        ({ renderPdfThumbnail } = await import("./pdf-thumbnail.js"));
      } catch (error) {
        throw new Error("pdf.js gagal dimuat dari paket lokal. Perbarui atau muat ulang aplikasi.", { cause: error });
      }
      previewUrl = await renderPdfThumbnail(file);
    } else {
      previewUrl = URL.createObjectURL(file);
      const image = new Image();
      image.src = previewUrl;
      try {
        await image.decode();
      } catch {
        URL.revokeObjectURL(previewUrl);
        throw new Error("Gambar tidak dapat dibuka. Pilih file gambar yang valid.");
      }
    }
    if (requestId !== thumbnailRequestId) {
      if (!isPdf) URL.revokeObjectURL(previewUrl);
      return;
    }
    if (thumbnailUrl) URL.revokeObjectURL(thumbnailUrl);
    thumbnailUrl = isPdf ? undefined : previewUrl;
    const image = document.createElement("img");
    image.src = previewUrl;
    image.alt = "Pratinjau thumbnail live";
    $("#thumbnail-preview").replaceChildren(image);
  } catch (error) {
    if (requestId !== thumbnailRequestId) return;
    if (!isPdf) {
      errorMessage.textContent = error.message;
    } else {
      errorMessage.textContent = error.message.startsWith("pdf.js gagal dimuat")
        ? error.message
        : `PDF gagal dipratinjau. File mungkin rusak, terlalu besar untuk dirender di perangkat ini, atau pdf.js mengalami kesalahan. Detail: ${error.message}`;
    }
  }
});
window.addEventListener("pagehide", stopMicrophoneTest);

$("#ratio-select").addEventListener("change", event => {
  const preview = $("#video-preview");
  preview.classList.remove("ratio-916", "ratio-169", "ratio-11");
  preview.classList.add(`ratio-${event.target.value}`);
});
$("#theme-select").addEventListener("change", event => {
  const preview = $("#video-preview");
  preview.classList.remove("theme-modern", "theme-edu", "theme-gold");
  preview.classList.add(`theme-${event.target.value}`);
});

let adIndex = 0;
const adTrack = $(".ad-track");
const adDots = $$(".ad-dots button");
function setAd(index) {
  adIndex = (index + 3) % 3;
  adTrack.style.transform = `translateX(-${adIndex * 100}%)`;
  adDots.forEach((dot, i) => dot.classList.toggle("selected", i === adIndex));
}
adDots.forEach((dot, index) => dot.addEventListener("click", () => setAd(index)));
setInterval(() => setAd(adIndex + 1), 4000);
let touchStart;
adTrack.addEventListener("touchstart", event => touchStart = event.changedTouches[0].clientX, { passive: true });
adTrack.addEventListener("touchend", event => {
  if (touchStart === undefined) return;
  const delta = event.changedTouches[0].clientX - touchStart;
  touchStart = undefined;
  if (Math.abs(delta) > 40) setAd(adIndex + (delta < 0 ? 1 : -1));
}, { passive: true });

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  installPrompt = event;
  const installButton = $("#install-app");
  if (installButton) installButton.textContent = "Install Aplikasi";
});
window.addEventListener("appinstalled", () => {
  installPrompt = undefined;
  setInstalledState(true);
});
setInstalledState(window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true);

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(error => console.warn("Service worker tidak terdaftar:", error)));
}

renderPlatforms();
restoreShareQueue();
restoreLiveState();
restoreLiveSessionHistory();
restoreLiveSchedule();
$("#live-title").value = liveState.title;
$("#live-description").value = liveState.description;
renderLiveStudio();
refreshLiveConnections();
startLiveScheduleCountdown();
if (liveState.startedAt) {
  liveTimer = setInterval(showLiveDuration, 1000);
  liveViewersTimer = setInterval(() => {
    const viewers = Number($("#live-viewers").textContent) || 12;
    $("#live-viewers").textContent = String(Math.max(0, viewers + Math.round(Math.random() * 6) - 2));
  }, 4000);
}
readBrandSettings();
refreshSubtitle();
