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
let currentFile;
let visitorMode = false;

const platforms = [
  ["YouTube Shorts & Video", "▶", "Buat Shorts atau video panjang"],
  ["TikTok", "♪", "Video pendek"],
  ["Instagram Reels", "◎", "Reels dan video"],
  ["Facebook Reels & Video", "f", "Reels dan video"],
  ["Threads", "@", "Teks dan media"],
  ["Shopee Video", "S", "Paket siap unggah manual"],
  ["SnackVideo", "s", "Paket siap unggah manual"]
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
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function renderPlatforms() {
  $("#platform-list").innerHTML = platforms.map(([name, icon, subtitle], index) => `
    <article class="platform-card">
      <span class="platform-logo" aria-hidden="true">${icon}</span>
      <div class="platform-details"><b>${name}</b><small>${subtitle} · belum dihubungkan</small></div>
      <button class="platform-action" data-platform="${index}">${index > 4 ? "Paket" : "Hubungkan"}</button>
    </article>`).join("");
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

function createDialog() {
  openDialog("Mulai konten baru", `<p>Pilih bahan dari HP atau mulai dengan menulis naskah. Berkas tetap di perangkatmu pada demo ini.</p>
    <label class="field-label">Pilih video, PDF, PPT, atau PPTX<input id="dialog-file" type="file" accept="video/*,.pdf,.ppt,.pptx,.odp"></label>
    <label class="field-label">Atau tulis naskah<textarea id="dialog-script" rows="4" placeholder="Judul, lalu satu poin di setiap baris"></textarea></label>`,
    [{ label: "Pilih Berkas", action: "choose-file", style: "button-outline" }, { label: "Buat Preview", action: "make-preview", style: "button-lime" }]);
}

function updatePreview(script) {
  const lines = script.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const title = lines.shift() || "Ubah idemu\njadi karya.";
  $("#video-title").textContent = title;
  $("#mini-title").textContent = title;
  const bullets = lines.length ? lines : ["Buat dengan langkah sederhana", "Bagikan ke lebih banyak orang", "Mulai dari satu ide"];
  $("#video-bullets").innerHTML = bullets.slice(0, 5).map(line => `<li>${escapeHtml(line)}</li>`).join("");
  $("#recent-title").textContent = currentFile?.name || title.replace(/\n/g, " ");
  $("#recent-description").textContent = currentFile
    ? `Bahan dipilih di perangkat ini: ${currentFile.name}. Preview gerak masih berupa contoh.`
    : "Naskah diperbarui. Buka Preview untuk melihat animasi contoh.";
  setTab("preview");
  showToast("Preview naskah diperbarui");
}

function escapeHtml(text) {
  return text.replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

function playPreview() {
  const items = $$("#video-bullets li");
  if (!items.length) return;
  clearInterval(slideTimer);
  items.forEach(item => item.classList.remove("visible"));
  activeSlide = 0;
  $("#play-button").textContent = "Ⅱ";
  const advance = () => {
    items.forEach((item, index) => item.classList.toggle("visible", index === activeSlide));
    $("#karaoke").textContent = items[activeSlide].textContent;
    activeSlide += 1;
    if (activeSlide >= items.length) {
      clearInterval(slideTimer);
      $("#play-button").textContent = "▶";
    }
  };
  advance();
  slideTimer = setInterval(advance, 1250);
}

function saveTextFile(filename, text) {
  const file = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(file);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function preparePack() {
  const caption = $("#caption-input").value.trim();
  const tags = $("#hashtag-input").value.trim();
  const affiliate = $("#affiliate-link").value.trim();
  if (affiliate && !/^https?:\/\//i.test(affiliate)) {
    showToast("Tautan harus diawali http:// atau https://");
    $("#affiliate-link").focus();
    return;
  }
  const pack = `SLIDEPULSE STUDIO — PAKET KONTEN\n\nCaption:\n${caption}\n\nTagar:\n${tags}${affiliate ? `\n\nLink produk:\n${affiliate}` : ""}${currentFile ? `\n\nBahan video/presentasi terpilih di perangkat: ${currentFile.name}\nCatatan: file media tidak disalin ke paket teks.` : ""}\n\nStatus: disiapkan untuk dibagikan manual. Belum dipublikasikan ke platform.\n`;
  saveTextFile("slidepulse-paket-konten.txt", pack);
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

function showWallet() {
  openDialog("Cara Duit Bekerja", `<div class="notice notice-blue"><b>Demo</b><span>SlidePulse saat ini tidak memegang atau memproses uang. Saldo, isi saldo, transfer, dan payout belum aktif.</span></div>
    <ol><li>Pembeli membayar melalui mitra pembayaran berizin.</li><li>Mitra memproses dana dan penyelesaian.</li><li>Aplikasi mencatat transaksi secara transparan.</li><li>Payout dikirim mitra setelah verifikasi identitas.</li></ol>
    <p>Jangan pernah mengirim uang ke rekening pribadi yang mengaku sebagai admin. Belum ada mitra pembayaran yang terhubung.</p>`);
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

function showBrand() {
  openDialog("Brand Kit", `<p>Identitas SlidePulse: biru elektrik, putih, dan aksen lime. Gunakan warna ini secara konsisten pada kontenmu.</p><label class="field-label">Warna utama<input type="color" value="#0066ff"></label><label class="field-label">Aksen<input type="color" value="#c6ff00"></label><button class="button button-outline button-wide" data-action="download-brand">Unduh panduan warna</button>`);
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
  if (installPrompt) {
    installPrompt.prompt();
    const result = await installPrompt.userChoice;
    showToast(result.outcome === "accepted" ? "Aplikasi ditambahkan ke layar utama" : "Pemasangan dibatalkan");
    installPrompt = undefined;
  } else {
    openDialog("Pasang SlidePulse", `<p>Gunakan menu browser untuk memasang aplikasi:</p><ul><li><b>Android:</b> menu ⋮ → Install aplikasi / Tambahkan ke layar utama.</li><li><b>iPhone:</b> Safari → Bagikan → Add to Home Screen.</li></ul><p>Pastikan halaman dibuka melalui HTTPS.</p>`);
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
    const name = platforms[index][0];
    if (index > 4) {
      $("#caption-input").focus();
      openDialog(`Paket ${name}`, `<p>Siapkan berkas caption lalu unggah manual di aplikasi ${name}. Pengiriman otomatis belum tersedia dan tidak ada akun yang dihubungkan.</p>`,
        [{ label: "Siapkan paket", action: "prepare-pack", style: "button-lime" }, { label: "Tutup", action: "close-dialog", style: "button-outline" }]);
    } else {
      openDialog(`Hubungkan ${name}`, `<p>Integrasi OAuth resmi belum disiapkan. Jangan masukkan kata sandi atau token akun di aplikasi ini.</p><p>Untuk publikasi otomatis diperlukan persetujuan API dari platform, server aman, dan konfigurasi OAuth. Kamu tetap dapat menyiapkan paket caption untuk unggah manual.</p>`);
    }
    return;
  }
  const button = event.target.closest("[data-action]");
  if (!button) return;
  switch (button.dataset.action) {
    case "profile": setTab("profile"); break;
    case "notifications": openDialog("Notifikasi", "<p>Belum ada notifikasi baru.</p>"); break;
    case "create": createDialog(); break;
    case "choose-file": ($("#dialog-file") || $("#file-input")).click(); break;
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
    case "wallet": showWallet(); break;
    case "brand": showBrand(); break;
    case "privacy": showTerms(); break;
    case "download-brand": saveTextFile("slidepulse-brand-kit.txt", "SlidePulse Studio\nBiru elektrik #0066FF\nBiru terang #00A3FF\nLime #C6FF00\nNavy #08122B"); showToast("Panduan warna diunduh"); break;
    case "install": await installApp(); break;
  }
});

function handleFileSelection(event) {
  const file = event.target.files[0];
  if (!file) return;
  currentFile = file;
  $("#recent-title").textContent = file.name;
  $("#recent-description").textContent = `Berkas dipilih di perangkat: ${file.name}. PPT/PDF belum dikonversi otomatis; gunakan naskah untuk preview.`;
  $("#script-input").value = file.name.replace(/\.[^.]+$/, "");
  if (dialog.open) closeDialog();
  showToast("Berkas dipilih di perangkat");
  event.target.value = "";
}

$("#file-input").addEventListener("change", handleFileSelection);
dialog.addEventListener("change", event => {
  if (event.target instanceof HTMLInputElement && event.target.id === "dialog-file") handleFileSelection(event);
});
dialog.addEventListener("click", event => {
  if (event.target === dialog) closeDialog();
});
dialog.addEventListener("close", stopCamera);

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
});

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(error => console.warn("Service worker tidak terdaftar:", error)));
}

renderPlatforms();
