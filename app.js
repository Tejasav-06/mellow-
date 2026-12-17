const moodTracks = {
  chill: [
    { title: "Sparks", artist: "Coldplay", length: "3:47", cover: "cover-rain", symbol: "✧" },
    { title: "Pink + White", artist: "Frank Ocean", length: "3:04", cover: "cover-gold", symbol: "◌" },
    { title: "Show Me How", artist: "Men I Trust", length: "3:36", cover: "cover-lilac", symbol: "☾" },
    { title: "Garden Song", artist: "Phoebe Bridgers", length: "3:39", cover: "cover-sea", symbol: "❋" }
  ],
  happy: [
    { title: "Sunflower", artist: "Rex Orange County", length: "4:12", cover: "cover-gold", symbol: "☼" },
    { title: "Put Your Records On", artist: "Corinne Bailey Rae", length: "3:35", cover: "cover-orange", symbol: "✳" },
    { title: "Sweet Disposition", artist: "The Temper Trap", length: "3:54", cover: "cover-rose", symbol: "✦" },
    { title: "Lovely Day", artist: "Bill Withers", length: "4:15", cover: "cover-green", symbol: "☀" }
  ],
  focus: [
    { title: "Weightless", artist: "Marconi Union", length: "8:09", cover: "cover-blue", symbol: "◉" },
    { title: "A Walk", artist: "Tycho", length: "5:16", cover: "cover-sea", symbol: "◌" },
    { title: "Open Eye Signal", artist: "Jon Hopkins", length: "7:48", cover: "cover-lilac", symbol: "⌁" },
    { title: "Near Light", artist: "Ólafur Arnalds", length: "3:28", cover: "cover-rain", symbol: "✧" }
  ],
  energy: [
    { title: "Dog Days Are Over", artist: "Florence + The Machine", length: "4:12", cover: "cover-orange", symbol: "✹" },
    { title: "Walking on a Dream", artist: "Empire of the Sun", length: "3:18", cover: "cover-gold", symbol: "☼" },
    { title: "Electric Feel", artist: "MGMT", length: "3:49", cover: "cover-lilac", symbol: "⚡" },
    { title: "Levitating", artist: "Dua Lipa", length: "3:23", cover: "cover-rose", symbol: "✦" }
  ],
  melancholy: [
    { title: "Holocene", artist: "Bon Iver", length: "5:36", cover: "cover-blue", symbol: "☾" },
    { title: "Moon Song", artist: "Phoebe Bridgers", length: "4:37", cover: "cover-lilac", symbol: "✧" },
    { title: "The Night We Met", artist: "Lord Huron", length: "3:28", cover: "cover-rain", symbol: "◌" },
    { title: "I Need My Girl", artist: "The National", length: "4:05", cover: "cover-rose", symbol: "☾" }
  ]
};

const moodLabels = {
  chill: "A softer kind of",
  happy: "A little sunshine for",
  focus: "A clear head for",
  energy: "A spark of energy for",
  melancholy: "A little company for"
};
const weatherDetails = {
  rainy: { label: "rainy day", icon: "☔" },
  sunny: { label: "sunny day", icon: "☀" },
  cloudy: { label: "cloudy day", icon: "☁" },
  snowy: { label: "snowy day", icon: "❄" }
};

let currentMood = "chill";
let currentWeather = "rainy";
let currentAtmosphere = "a quiet moment";
let currentTrack = null;
let playing = false;
let elapsed = 0;
let toastTimeout;
let apiConfig = { spotifyClientId: "", openAiConfigured: false };
let chatHistory = [];
let spotifySearchTimer;
let spotifySearchSequence = 0;
let spotifyResultTracks = [];

const trackGrid = document.getElementById("track-grid");
const chatMessages = document.getElementById("chat-messages");
const chatInput = document.getElementById("chat-input");
const playerPlay = document.getElementById("player-play");
const progressSlider = document.getElementById("progress-slider");
const elapsedTime = document.getElementById("elapsed-time");
const durationTime = document.getElementById("duration-time");

function getTracks() {
  const tracks = [...moodTracks[currentMood]];
  if (currentWeather === "sunny") tracks.reverse();
  if (currentWeather === "snowy") tracks.unshift(...tracks.splice(2, 1));
  return tracks;
}

function renderTracks() {
  const tracks = getTracks();
  trackGrid.innerHTML = tracks.map((track, index) => `
    <article class="track-card">
      <div class="track-art ${track.cover}">
        <span class="track-symbol">${track.symbol}</span>
        <button class="track-play" data-track-index="${index}" aria-label="Play ${track.title}">▶</button>
      </div>
      <div class="track-copy"><strong>${track.title}</strong><span>${track.artist}</span></div>
    </article>
  `).join("");
  document.getElementById("recommendation-title").textContent = `${moodLabels[currentMood]} ${weatherDetails[currentWeather].label}`;
}

function renderSpotifyTracks(tracks, heading) {
  trackGrid.replaceChildren();
  document.getElementById("recommendation-title").textContent = heading;
  if (!tracks.length) {
    const empty = document.createElement("p");
    empty.className = "empty-search";
    empty.textContent = "No Spotify tracks matched this search. Try another phrase.";
    trackGrid.appendChild(empty);
    return;
  }

  tracks.forEach((track) => {
    const card = document.createElement("article");
    card.className = "track-card";
    const art = document.createElement("div");
    art.className = "track-art spotify-art";
    const imageUrl = track.album?.images?.[0]?.url;
    if (imageUrl && imageUrl.startsWith("https://")) {
      const image = document.createElement("img");
      image.src = imageUrl;
      image.alt = "";
      image.loading = "lazy";
      art.appendChild(image);
    } else {
      const symbol = document.createElement("span");
      symbol.className = "track-symbol";
      symbol.textContent = "♫";
      art.appendChild(symbol);
    }
    const button = document.createElement("button");
    button.className = "track-play";
    button.dataset.spotifyId = track.id;
    button.setAttribute("aria-label", `Open ${track.name} in Spotify`);
    button.textContent = "▶";
    art.appendChild(button);
    const copy = document.createElement("div");
    copy.className = "track-copy";
    const title = document.createElement("strong");
    title.textContent = track.name;
    const artist = document.createElement("span");
    artist.textContent = track.artists.map((item) => item.name).join(", ");
    copy.append(title, artist);
    card.append(art, copy);
    trackGrid.appendChild(card);
  });
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove("visible"), 2200);
}

function readSpotifySession() {
  const saved = sessionStorage.getItem("mellow.spotify.session");
  if (!saved) return null;
  try {
    const session = JSON.parse(saved);
    if (
      typeof session.accessToken !== "string"
      || typeof session.expiresAt !== "number"
      || typeof session.refreshToken !== "string"
    ) {
      throw new Error("Invalid Spotify session.");
    }
    return session;
  } catch (error) {
    sessionStorage.removeItem("mellow.spotify.session");
    showToast("Spotify session could not be read. Please connect again.");
    return null;
  }
}

function getSpotifyToken() {
  const session = readSpotifySession();
  return session && session.expiresAt > Date.now() ? session.accessToken : null;
}

function hasSpotifyAuthorization() {
  const session = readSpotifySession();
  return Boolean(session && (session.expiresAt > Date.now() || session.refreshToken));
}

function updateIntegrationStatus() {
  const connected = hasSpotifyAuthorization();
  const button = document.getElementById("spotify-connect");
  button.textContent = connected ? "Disconnect Spotify" : "Connect Spotify";
  button.classList.toggle("connected", connected);
  const aiStatus = apiConfig.openAiConfigured ? "OpenAI connected" : "AI demo mode";
  const spotifyStatus = connected ? "Spotify connected" : "Spotify not connected";
  const weatherStatus = window.location.protocol === "file:"
    ? "Run python server.py to enable APIs."
    : "Weather is selected manually.";
  document.getElementById("integration-status").textContent =
    `${aiStatus} · ${spotifyStatus} · ${weatherStatus}`;
}

function cleanAuthCallback() {
  window.history.replaceState({}, document.title, window.location.pathname);
}

async function exchangeSpotifyCode(code, state) {
  const expectedState = sessionStorage.getItem("mellow.spotify.state");
  const verifier = sessionStorage.getItem("mellow.spotify.verifier");
  sessionStorage.removeItem("mellow.spotify.state");
  sessionStorage.removeItem("mellow.spotify.verifier");
  if (!expectedState || state !== expectedState || !verifier) {
    throw new Error("Spotify sign-in could not be verified. Please connect again.");
  }

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: apiConfig.spotifyClientId,
      grant_type: "authorization_code",
      code,
      redirect_uri: `${window.location.origin}${window.location.pathname}`,
      code_verifier: verifier
    })
  });
  const result = await response.json();
  if (!response.ok || !result.access_token) {
    throw new Error(result.error_description || `Spotify sign-in failed (HTTP ${response.status}).`);
  }
  sessionStorage.setItem("mellow.spotify.session", JSON.stringify({
    accessToken: result.access_token,
    refreshToken: result.refresh_token || "",
    expiresAt: Date.now() + result.expires_in * 1000 - 30000
  }));
}

async function handleSpotifyCallback() {
  const params = new URLSearchParams(window.location.search);
  const error = params.get("error");
  const code = params.get("code");
  if (error) {
    cleanAuthCallback();
    throw new Error(`Spotify authorization was not completed: ${error}.`);
  }
  if (!code) return;
  const state = params.get("state");
  cleanAuthCallback();
  await exchangeSpotifyCode(code, state);
  showToast("Spotify connected.");
}

function encodeBase64Url(bytes) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function startSpotifyLogin() {
  if (!apiConfig.spotifyClientId) {
    showToast("Add SPOTIFY_CLIENT_ID to .env, then restart the app.");
    return;
  }
  if (!window.crypto?.subtle) {
    showToast("Spotify sign-in needs a secure browser context. Open the local server URL.");
    return;
  }
  const randomBytes = window.crypto.getRandomValues(new Uint8Array(64));
  const verifier = encodeBase64Url(randomBytes);
  const challengeBytes = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const challenge = encodeBase64Url(new Uint8Array(challengeBytes));
  const state = encodeBase64Url(window.crypto.getRandomValues(new Uint8Array(32)));
  sessionStorage.setItem("mellow.spotify.verifier", verifier);
  sessionStorage.setItem("mellow.spotify.state", state);

  const authorizationUrl = new URL("https://accounts.spotify.com/authorize");
  authorizationUrl.search = new URLSearchParams({
    response_type: "code",
    client_id: apiConfig.spotifyClientId,
    redirect_uri: `${window.location.origin}${window.location.pathname}`,
    scope: "user-read-private",
    code_challenge_method: "S256",
    code_challenge: challenge,
    state
  }).toString();
  window.location.assign(authorizationUrl);
}

async function getSpotifyAccessToken() {
  const session = readSpotifySession();
  if (!session) throw new Error("Connect your Spotify account first.");
  if (session.expiresAt > Date.now()) return session.accessToken;
  if (!session.refreshToken) throw new Error("Spotify session expired. Disconnect and connect again.");

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: apiConfig.spotifyClientId,
      grant_type: "refresh_token",
      refresh_token: session.refreshToken
    })
  });
  const result = await response.json();
  if (!response.ok || !result.access_token) {
    throw new Error(result.error_description || `Spotify token refresh failed (HTTP ${response.status}).`);
  }
  const refreshed = {
    accessToken: result.access_token,
    refreshToken: result.refresh_token || session.refreshToken,
    expiresAt: Date.now() + result.expires_in * 1000 - 30000
  };
  sessionStorage.setItem("mellow.spotify.session", JSON.stringify(refreshed));
  return refreshed.accessToken;
}

async function searchSpotifyTracks(query, heading) {
  const sequence = ++spotifySearchSequence;
  const accessToken = await getSpotifyAccessToken();
  const response = await fetch(
    `https://api.spotify.com/v1/search?type=track&limit=8&q=${encodeURIComponent(query)}`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401) {
      sessionStorage.removeItem("mellow.spotify.session");
      updateIntegrationStatus();
    }
    throw new Error(result.error?.message || `Spotify search failed (HTTP ${response.status}).`);
  }
  if (sequence !== spotifySearchSequence) return;
  spotifyResultTracks = result.tracks?.items || [];
  renderSpotifyTracks(spotifyResultTracks, heading);
}

function selectSpotifyTrack(track) {
  if (!/^[A-Za-z0-9]+$/.test(track.id)) {
    showToast("Spotify returned an invalid track identifier.");
    return;
  }
  document.getElementById("player-title").textContent = track.name;
  document.getElementById("player-artist").textContent = track.artists.map((artist) => artist.name).join(", ");
  document.getElementById("player-cover").className = "mini-cover spotify-art";
  document.getElementById("player-cover").textContent = "♫";
  document.getElementById("spotify-player").src = `https://open.spotify.com/embed/track/${track.id}?utm_source=generator`;
  document.getElementById("spotify-player").hidden = false;
  document.querySelector(".player-bar").classList.add("spotify-active");
}

async function initializeIntegrations() {
  if (window.location.protocol === "file:") {
    updateIntegrationStatus();
    return;
  }
  try {
    const response = await fetch("/api/config");
    if (!response.ok) throw new Error(`Local API returned HTTP ${response.status}.`);
    apiConfig = await response.json();
    if (apiConfig.spotifyClientId && !apiConfig.spotifyClientId.trim()) apiConfig.spotifyClientId = "";
    await handleSpotifyCallback();
  } catch (error) {
    showToast(`API setup unavailable: ${error.message}`);
  }
  updateIntegrationStatus();
}

function setMood(mood) {
  if (!moodTracks[mood]) return;
  currentMood = mood;
  document.querySelectorAll(".mood-chip").forEach((chip) => {
    const selected = chip.dataset.mood === mood;
    chip.classList.toggle("selected", selected);
    chip.setAttribute("aria-pressed", String(selected));
  });
  renderTracks();
}

function addMessage(text, sender) {
  const row = document.createElement("div");
  row.className = `message-row ${sender === "user" ? "user-row" : "assistant-row"}`;
  if (sender === "assistant") {
    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = "m";
    row.appendChild(avatar);
  }
  const bubble = document.createElement("div");
  bubble.className = `message-bubble ${sender === "user" ? "user-bubble" : "assistant-bubble"}`;
  const paragraph = document.createElement("p");
  paragraph.textContent = text;
  bubble.appendChild(paragraph);
  row.appendChild(bubble);
  chatMessages.appendChild(row);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function inferMood(message) {
  const text = message.toLowerCase();
  const patterns = [
    ["energy", /\b(energy|energ(?:y|ize)|boost|pump|upbeat|workout|dance|excited)\b/],
    ["focus", /\b(focus|concentrat|study|work|productive|calm my mind)\b/],
    ["happy", /\b(happy|good|great|joy|sunshine|cheer|celebrat|upbeat)\b/],
    ["melancholy", /\b(sad|lonely|miss|heartbreak|in my feels|melanchol|blue|rough day)\b/],
    ["chill", /\b(cozy|cosy|chill|relax|rest|wind down|sleep|soft|rainy)\b/]
  ];
  return patterns.find(([, pattern]) => pattern.test(text))?.[0] ?? currentMood;
}

function inferWeather(message) {
  const text = message.toLowerCase();
  if (/\b(sunny|sunshine|bright outside)\b/.test(text)) return "sunny";
  if (/\b(snow|snowing|snowy|cold outside)\b/.test(text)) return "snowy";
  if (/\b(cloudy|overcast)\b/.test(text)) return "cloudy";
  if (/\b(rain|raining|rainy|storm)\b/.test(text)) return "rainy";
  return currentWeather;
}

function inferAtmosphere(message) {
  const text = message.toLowerCase();
  const atmospheres = [
    ["a cafe stop", /\b(caf[eé]|coffee shop|coffee break)\b/],
    ["your commute", /\b(commut(?:e|ing)|driv(?:e|ing)|in the car|road trip)\b/],
    ["a focus session", /\b(at my desk|at work|studying|study session)\b/],
    ["a moment at home", /\b(at home|on the couch|on the sofa|staying in)\b/],
    ["a late night", /\b(late night|up late|midnight|tonight)\b/],
    ["a walk outside", /\b(outside|outdoors|on a walk|walking|in nature|the park)\b/],
    ["time with friends", /\b(with friends|with my friends|party|hanging out)\b/]
  ];
  return atmospheres.find(([, pattern]) => pattern.test(text))?.[0] ?? currentAtmosphere;
}

function getReply(mood, weather, atmosphere) {
  const lines = {
    chill: "Let’s make room to exhale. I’ve put together something gentle for you.",
    happy: "I love that energy. Here’s a bright little soundtrack to keep it going.",
    focus: "Let’s clear a little space around you. These steady sounds can help set the pace.",
    energy: "Let’s find your momentum. Here are a few tracks to help lift the moment.",
    melancholy: "I hear you. No need to rush past the feeling — here’s a little music for company."
  };
  const trackNames = getTracks().slice(0, 2).map((track) => track.title).join(" and ");
  return `${lines[mood]} With the ${weatherDetails[weather].label} outside and ${atmosphere}, you might start with ${trackNames}.`;
}

function showChatRecommendation(mood, weather) {
  const card = document.createElement("div");
  card.className = "recommendation-reply";
  const label = document.createElement("small");
  label.textContent = "YOUR MOMENT MIX";
  const title = document.createElement("strong");
  title.textContent = `${moodLabels[mood]} ${weatherDetails[weather].label}`;
  const detail = document.createElement("span");
  detail.textContent = getTracks().slice(0, 2).map((track) => `${track.title} · ${track.artist}`).join("  /  ");
  card.append(label, title, detail);
  chatMessages.appendChild(card);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

async function sendMessage(text) {
  const message = text.trim();
  if (!message) return;
  addMessage(message, "user");
  chatHistory.push({ role: "user", content: message });
  chatHistory = chatHistory.slice(-12);
  const mood = inferMood(message);
  const weather = inferWeather(message);
  const atmosphere = inferAtmosphere(message);
  setMood(mood);
  currentWeather = weather;
  currentAtmosphere = atmosphere;
  document.getElementById("weather-select").value = weather;
  document.getElementById("weather-icon").textContent = weatherDetails[weather].icon;
  renderTracks();

  let reply;
  if (apiConfig.openAiConfigured) {
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: chatHistory.slice(-12),
          context: { mood, weather, atmosphere }
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || `AI request failed (HTTP ${response.status}).`);
      if (typeof result.reply !== "string" || !result.reply.trim()) throw new Error("The AI returned an empty reply.");
      reply = result.reply.trim();
    } catch (error) {
      addMessage(`I couldn't reach the AI companion: ${error.message}`, "assistant");
      showToast("AI request failed. Check the server and API key.");
      return;
    }
  } else {
    reply = getReply(mood, weather, atmosphere);
  }

  chatHistory.push({ role: "assistant", content: reply });
  chatHistory = chatHistory.slice(-12);
  addMessage(reply, "assistant");
  showChatRecommendation(mood, weather);
  if (getSpotifyToken()) {
    const query = `${mood} ${weatherDetails[weather].label} ${atmosphere} music`;
    try {
      await searchSpotifyTracks(query, "Spotify picks for your moment");
    } catch (error) {
      showToast(`Spotify search failed: ${error.message}`);
    }
  }
}

function parseDuration(duration) {
  const [minutes, seconds] = duration.split(":").map(Number);
  return minutes * 60 + seconds;
}

function formatTime(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function playTrack(track) {
  currentTrack = track;
  playing = true;
  elapsed = 0;
  document.getElementById("player-title").textContent = track.title;
  document.getElementById("player-artist").textContent = track.artist;
  document.getElementById("player-cover").className = `mini-cover ${track.cover}`;
  document.getElementById("player-cover").innerHTML = `<span>${track.symbol}</span>`;
  const duration = parseDuration(track.length);
  progressSlider.value = "0";
  progressSlider.max = String(duration);
  elapsedTime.textContent = "0:00";
  durationTime.textContent = track.length;
  playerPlay.textContent = "Ⅱ";
  playerPlay.setAttribute("aria-label", "Pause");
}

trackGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-track-index]");
  const spotifyButton = event.target.closest("[data-spotify-id]");
  if (spotifyButton) {
    const track = spotifyResultTracks.find((item) => item.id === spotifyButton.dataset.spotifyId);
    if (track) selectSpotifyTrack(track);
    return;
  }
  if (!button) return;
  playTrack(getTracks()[Number(button.dataset.trackIndex)]);
});

document.querySelectorAll(".mood-chip").forEach((chip) => {
  chip.setAttribute("aria-pressed", String(chip.classList.contains("selected")));
  chip.addEventListener("click", () => setMood(chip.dataset.mood));
});

document.getElementById("weather-select").addEventListener("change", (event) => {
  currentWeather = event.target.value;
  document.getElementById("weather-icon").textContent = weatherDetails[currentWeather].icon;
  renderTracks();
});

document.getElementById("chat-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const message = chatInput.value;
  chatInput.value = "";
  sendMessage(message);
});

chatInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    document.getElementById("chat-form").requestSubmit();
  }
});

document.querySelectorAll("[data-prompt]").forEach((button) => {
  button.addEventListener("click", () => sendMessage(button.dataset.prompt));
});

document.getElementById("talk-button").addEventListener("click", () => {
  const panel = document.getElementById("companion-panel");
  panel.classList.add("open");
  chatInput.focus();
});

document.querySelectorAll(".nav-link").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".nav-link").forEach((link) => link.classList.toggle("active", link === button));
    document.querySelector(".breadcrumb strong").textContent = button.dataset.view;
    if (button.dataset.view !== "Discover") showToast(`${button.dataset.view} is ready to explore.`);
  });
});

document.querySelectorAll(".playlist-link, .add-playlist, .profile-button, .notification-button, .companion-menu, .composer-add, .player-extras button, .control-buttons .subtle-control, #see-all-button").forEach((button) => {
  button.addEventListener("click", () => showToast("More listening features are coming soon."));
});

document.querySelectorAll(".mix-card").forEach((card) => {
  card.addEventListener("click", () => {
    setMood(card.dataset.mix);
    showToast("Your mix has been refreshed.");
  });
});

document.getElementById("refresh-button").addEventListener("click", () => {
  renderTracks();
  showToast("Your moment mix is refreshed.");
});

document.getElementById("search-input").addEventListener("input", (event) => {
  const query = event.target.value.trim().toLowerCase();
  spotifySearchSequence += 1;
  clearTimeout(spotifySearchTimer);
  if (!query) {
    renderTracks();
    return;
  }
  if (hasSpotifyAuthorization() && apiConfig.spotifyClientId) {
    spotifySearchTimer = setTimeout(() => {
      searchSpotifyTracks(query, `Spotify results for "${query}"`)
        .catch((error) => showToast(`Spotify search failed: ${error.message}`));
    }, 350);
    return;
  }
  renderTracks();
  document.querySelectorAll(".track-card").forEach((card) => {
    card.hidden = !card.textContent.toLowerCase().includes(query);
  });
});

document.getElementById("spotify-connect").addEventListener("click", async () => {
  if (hasSpotifyAuthorization()) {
    sessionStorage.removeItem("mellow.spotify.session");
    const player = document.getElementById("spotify-player");
    player.removeAttribute("src");
    player.hidden = true;
    document.querySelector(".player-bar").classList.remove("spotify-active");
    updateIntegrationStatus();
    renderTracks();
    showToast("Spotify disconnected.");
    return;
  }
  sessionStorage.removeItem("mellow.spotify.session");
  try {
    await startSpotifyLogin();
  } catch (error) {
    showToast(`Spotify sign-in failed: ${error.message}`);
  }
});

document.getElementById("like-button").addEventListener("click", (event) => {
  const button = event.currentTarget;
  button.classList.toggle("liked");
  button.textContent = button.classList.contains("liked") ? "♥" : "♡";
  showToast(button.classList.contains("liked") ? "Saved to your library." : "Removed from your library.");
});

playerPlay.addEventListener("click", () => {
  if (!currentTrack) {
    playTrack(getTracks()[0]);
    return;
  }
  playing = !playing;
  playerPlay.textContent = playing ? "Ⅱ" : "▶";
  playerPlay.setAttribute("aria-label", playing ? "Pause" : "Play");
});

progressSlider.addEventListener("input", () => {
  elapsed = Number(progressSlider.value);
  elapsedTime.textContent = formatTime(elapsed);
});

window.setInterval(() => {
  if (!playing || !currentTrack) return;
  elapsed += 1;
  const duration = parseDuration(currentTrack.length);
  if (elapsed >= duration) {
    elapsed = 0;
    playing = false;
    playerPlay.textContent = "▶";
    playerPlay.setAttribute("aria-label", "Play");
  }
  progressSlider.value = String(elapsed);
  elapsedTime.textContent = formatTime(elapsed);
}, 1000);

renderTracks();
initializeIntegrations();
