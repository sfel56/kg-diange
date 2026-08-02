const API_KEY = "256809bdb6e0732d70a1c36c956a4a5c56c9679924ae7830fa54b57c438668fe";
const API_BASE = "/api/music";
const API_URL = "https://cyapi.top/API/kugou_music.php";

const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const resultArea = document.getElementById("resultArea");
const loading = document.getElementById("loading");
const toast = document.getElementById("toast");
const audio = document.getElementById("audio");
const playerCover = document.getElementById("playerCover");
const playerTitle = document.getElementById("playerTitle");
const playerArtist = document.getElementById("playerArtist");
const currentTime = document.getElementById("currentTime");
const duration = document.getElementById("duration");
const progressBar = document.getElementById("progressBar");
const progressFill = document.getElementById("progressFill");
const playPauseBtn = document.getElementById("playPauseBtn");
const playIcon = document.getElementById("playIcon");
const downloadBtn = document.getElementById("downloadBtn");
const lyricToggle = document.getElementById("lyricToggle");
const lyricPanel = document.getElementById("lyricPanel");
const lyricScroll = document.getElementById("lyricScroll");

let searchResults = [];
let currentLyric = [];
let currentData = null;
let currentSongName = "";
let currentExt = "mp3";
let userScrolling = false;
let scrollResetTimer = null;

function showLoading() {
  loading.hidden = false;
}

function hideLoading() {
  loading.hidden = true;
}

let toastTimer = null;
function showToast(msg) {
  toast.textContent = msg;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 2500);
}

async function fetchJson(params) {
  const url = new URL(API_URL);
  url.searchParams.set("apikey", API_KEY);
  Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v));
  try {
    const r = await fetch(url.toString(), { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const text = await r.text();
    return JSON.parse(text);
  } catch (e) {
    if (e.name === "TimeoutError") throw new Error("请求超时，请重试");
    throw new Error(`请求失败: ${e.message}`);
  }
}

function renderResults(list) {
  resultArea.innerHTML = "";
  if (!list || list.length === 0) {
    resultArea.innerHTML = `<div class="empty">没有找到相关歌曲</div>`;
    return;
  }
  list.forEach((song) => {
    const card = document.createElement("div");
    card.className = "song-card";
    const cover = song.Image || "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' fill='%23e8ecf2'/><text x='50' y='62' font-size='40' text-anchor='middle'>&#127925;</text></svg>";
    const fmtDur = (s) => {
      if (!s) return "--";
      return `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
    };
    card.innerHTML = `
      <img class="song-cover" src="${escapeHtml(cover)}" alt="" loading="lazy" onerror="this.src='data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><rect width=%22100%22 height=%22100%22 fill=%22%23e8ecf2%22/><text x=%2250%22 y=%2262%22 font-size=%2240%22 text-anchor=%22middle%22>&#127925;</text></svg>'">
      <div class="song-info">
        <div class="song-name">${escapeHtml(song.SongName || "")}</div>
        <div class="song-artist">${escapeHtml(song.SingerName || "未知歌手")}</div>
        <div class="song-meta">${escapeHtml(song.FileName || "")}  ${fmtDur(song.Duration)}</div>
      </div>
      <div class="song-play">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
      </div>
    `;
    card.dataset.id = song.id;
    card.addEventListener("click", () => playSong(song));
    resultArea.appendChild(card);
  });
}

async function doSearch(keyword) {
  showLoading();
  try {
    const data = await fetchJson({ msg: keyword });
    if (data.code !== 200 || !data.list || !data.list.length) {
      throw new Error(data.msg || "搜索失败");
    }
    searchResults = data.list;
    renderResults(data.list);
  } catch (e) {
    showToast(e.message || "搜索失败，请稍后重试");
    resultArea.innerHTML = `<div class="empty">搜索失败，请稍后重试</div>`;
  } finally {
    hideLoading();
  }
}

async function playSong(song) {
  showLoading();
  try {
    const data = await fetchJson({ id: song.id });
    if (!data.code || data.code !== 200 || !data.data || !data.data.url) {
      throw new Error(data.msg || "获取播放地址失败");
    }
    const d = data.data;
    currentData = d;
    currentSongName = d.songName || song.SongName || "歌曲";
    currentExt = (d.extName || "mp3").toLowerCase();
    playerTitle.textContent = currentSongName;
    playerArtist.textContent = d.singerName || song.SingerName || "";
    playerCover.src = d.albumImage || song.Image || playerCover.src;
    if (d.quality) playerArtist.textContent += ` · ${d.quality.toUpperCase()}`;

    currentLyric = parseLyric(d.lyrics || d.lyric);
    renderLyric();

    audio.src = d.url;
    audio.play().catch(() => {
      showToast("播放失败，请重试");
    });
    playIcon.setAttribute("d", "M6 19h4V5H6v14zm8-14v14h4V5h-4z");
    downloadBtn.disabled = false;
    highlightActive(song.id);
  } catch (e) {
    showToast(e.message || "加载失败，请稍后重试");
  } finally {
    hideLoading();
  }
}

function highlightActive(id) {
  document.querySelectorAll(".song-card").forEach((el) => {
    el.style.outline = el.dataset.id === id ? "2px solid var(--primary)" : "";
  });
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatTime(sec) {
  if (isNaN(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/* 歌词 */
function parseLyric(text) {
  const lines = [];
  if (!text) return lines;
  const timeTag = /\[(\d{1,2}):(\d{1,2})(?:\.(\d{1,3}))?\]/g;
  text.split("\n").forEach((line) => {
    let match;
    const content = line.replace(timeTag, "").trim();
    while ((match = timeTag.exec(line)) !== null) {
      const min = parseInt(match[1], 10);
      const sec = parseInt(match[2], 10);
      const ms = parseInt((match[3] || "0").padEnd(3, "0"), 10);
      lines.push({ time: min * 60 + sec + ms / 1000, text: content });
    }
  });
  return lines.sort((a, b) => a.time - b.time);
}

function renderLyric() {
  lyricScroll.innerHTML = "";
  if (currentLyric.length === 0) {
    lyricScroll.innerHTML = `<div class="lyric-line" style="padding-top:40px">暂无歌词</div>`;
    return;
  }
  currentLyric.forEach((line) => {
    const div = document.createElement("div");
    div.className = "lyric-line";
    div.textContent = line.text || "·";
    div.dataset.time = line.time;
    div.addEventListener("click", () => seekToLyric(line.time));
    lyricScroll.appendChild(div);
  });
}

function seekToLyric(time) {
  if (!audio.src || !audio.duration) {
    showToast("请先播放歌曲");
    return;
  }
  clearTimeout(scrollResetTimer);
  userScrolling = false;
  lyricScroll.classList.add("suppress-hover");
  audio.currentTime = Math.min(time, audio.duration - 0.5);
  if (audio.paused) {
    audio.play();
  }
  updateLyric();
}

function onUserScroll() {
  clearTimeout(scrollResetTimer);
  userScrolling = true;
  scrollResetTimer = setTimeout(() => {
    userScrolling = false;
    if (lyricPanel.classList.contains("open") && audio.src) {
      updateLyric();
    }
  }, 3000);
}

function updateLyric() {
  const t = audio.currentTime;
  const lines = lyricScroll.querySelectorAll(".lyric-line");
  let activeIdx = -1;
  for (let i = 0; i < currentLyric.length; i++) {
    if (t >= currentLyric[i].time) {
      activeIdx = i;
    }
  }
  lines.forEach((el, i) => {
    el.classList.toggle("active", i === activeIdx);
  });
  if (activeIdx >= 0 && !userScrolling) {
    const el = lines[activeIdx];
    const container = lyricScroll;
    const targetTop = el.offsetTop - container.clientHeight / 2 + el.clientHeight / 2;
    container.scrollTo({ top: targetTop, behavior: "smooth" });
  }
}

/* 事件绑定 */
searchBtn.addEventListener("click", () => {
  const kw = searchInput.value.trim();
  if (!kw) {
    showToast("请输入歌名或歌手");
    return;
  }
  doSearch(kw);
});

searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    const kw = searchInput.value.trim();
    if (!kw) {
      showToast("请输入歌名或歌手");
      return;
    }
    doSearch(kw);
  }
});

playPauseBtn.addEventListener("click", () => {
  if (!audio.src) return;
  if (audio.paused) {
    audio.play();
  } else {
    audio.pause();
  }
});

audio.addEventListener("play", () => {
  playIcon.setAttribute("d", "M6 19h4V5H6v14zm8-14v14h4V5h-4z");
});

audio.addEventListener("pause", () => {
  playIcon.setAttribute("d", "M8 5v14l11-7z");
});

audio.addEventListener("loadedmetadata", () => {
  duration.textContent = formatTime(audio.duration);
});

audio.addEventListener("timeupdate", () => {
  currentTime.textContent = formatTime(audio.currentTime);
  if (audio.duration) {
    progressFill.style.width = `${(audio.currentTime / audio.duration) * 100}%`;
  }
  if (lyricPanel.classList.contains("open")) {
    updateLyric();
  }
});

audio.addEventListener("ended", () => {
  playIcon.setAttribute("d", "M8 5v14l11-7z");
  currentTime.textContent = "00:00";
  progressFill.style.width = "0%";
});

progressBar.addEventListener("click", (e) => {
  if (!audio.duration) return;
  const rect = progressBar.getBoundingClientRect();
  const ratio = (e.clientX - rect.left) / rect.width;
  audio.currentTime = ratio * audio.duration;
});

lyricToggle.addEventListener("click", () => {
  lyricPanel.classList.toggle("open");
  lyricToggle.classList.toggle("active", lyricPanel.classList.contains("open"));
  if (lyricPanel.classList.contains("open") && audio.src) {
    updateLyric();
  }
});

downloadBtn.addEventListener("click", () => {
  if (!currentData || !currentData.url) {
    showToast("请先选择一首歌曲");
    return;
  }
  window.open(currentData.url, "_blank");
});

lyricScroll.addEventListener("wheel", onUserScroll, { passive: true });
lyricScroll.addEventListener("touchmove", onUserScroll, { passive: true });
lyricScroll.addEventListener("mouseleave", () => {
  lyricScroll.classList.remove("suppress-hover");
});

// 默认填入示例
searchInput.value = "周杰伦";
