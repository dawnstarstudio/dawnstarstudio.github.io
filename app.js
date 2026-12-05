"use strict";

document.addEventListener("contextmenu", (event) => event.preventDefault(), { capture: true });

const gameList = document.getElementById("game-list");
const listStatus = document.getElementById("game-list-status");
const dialog = /** @type {HTMLDialogElement} */ (document.getElementById("game-dialog"));
const gameTitle = document.getElementById("game-title");
const closeButton = document.getElementById("close-game");
const stage = document.getElementById("game-stage");
const confirmation = /** @type {HTMLDialogElement} */ (document.getElementById("play-confirmation"));
const confirmationMessage = document.getElementById("play-confirmation-message");
const confirmPlay = document.getElementById("confirm-play");
const windowPlay = document.getElementById("window-play");
const configUrl = new URL("./games.json", document.baseURI);
const siteDirectory = new URL(".", configUrl).href;
let openGameSession;
let pendingGame;

async function openGame(game, opener, fullscreen) {
  if (openGameSession) return;

  const { title, url } = game;
  const frame = document.createElement("iframe");
  frame.title = title;
  frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
  frame.src = url;

  gameTitle.textContent = title;
  const session = { frame, opener, ownsFullscreen: false };
  openGameSession = session;

  if (fullscreen && !document.fullscreenElement && document.fullscreenEnabled) {
    try {
      await document.documentElement.requestFullscreen({ navigationUI: "hide" });
      session.ownsFullscreen = true;
    } catch (error) {
      console.warn("Fullscreen request was declined. Opening the game in the page.", error);
    }
  }

  dialog.showModal();
  stage.append(frame);
  closeButton.focus();

  const timestamp = new Date().toISOString();
  showLastPlayed(opener.querySelector(".game-last-played"), timestamp);
  try {
    localStorage.setItem(`kxgame:last-played:${game.url}`, timestamp);
  } catch {
    // Keep the current timestamp visible even if it cannot be saved.
  }
}

function playSelectedGame(fullscreen) {
  if (!pendingGame || openGameSession) return;
  const { game, opener } = pendingGame;
  pendingGame = undefined;
  confirmation.close();
  openGame(game, opener, fullscreen);
}

confirmPlay.addEventListener("click", () => playSelectedGame(true));
windowPlay.addEventListener("click", () => playSelectedGame(false));
confirmation.addEventListener("cancel", (event) => {
  event.preventDefault();
  playSelectedGame(false);
});
confirmation.addEventListener("close", () => {
  pendingGame = undefined;
});

closeButton.addEventListener("click", () => dialog.close());

dialog.addEventListener("close", async () => {
  if (!openGameSession) return;
  const { frame, opener, ownsFullscreen } = openGameSession;
  frame.remove();
  if (ownsFullscreen && document.fullscreenElement === document.documentElement) {
    try {
      await document.exitFullscreen();
    } catch (error) {
      console.warn("Could not exit fullscreen.", error);
    }
  }
  openGameSession = undefined;
  opener.focus({ preventScroll: true });
});

function showLastPlayed(time, timestamp) {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return;

  const year = String(date.getFullYear()).padStart(4, "0");
  const [month, day, hour, minute] = [
    date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes()
  ].map((part) => String(part).padStart(2, "0"));
  time.dateTime = date.toISOString();
  time.textContent = `Last played:\n${year}-${month}-${day} ${hour}:${minute}`;
  time.hidden = false;
}

function createCard(game) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "game-card";
  card.setAttribute("aria-haspopup", "dialog");

  const icon = document.createElement("img");
  icon.className = "game-icon";
  icon.alt = "";
  icon.draggable = false;
  icon.width = 512;
  icon.height = 512;
  icon.loading = "lazy";
  icon.src = game.icon;

  const label = document.createElement("span");
  label.className = "game-label";
  label.textContent = game.title;

  const arrow = document.createElement("span");
  arrow.className = "game-arrow";
  arrow.setAttribute("aria-hidden", "true");
  arrow.textContent = "›";

  const lastPlayed = document.createElement("time");
  lastPlayed.className = "game-last-played";
  lastPlayed.hidden = true;
  const storageKey = `kxgame:last-played:${game.url}`;

  try {
    const saved = localStorage.getItem(storageKey);
    if (saved) showLastPlayed(lastPlayed, saved);
  } catch {
    // The card stays usable when browser storage is unavailable.
  }

  label.append(arrow);
  card.append(icon, label, lastPlayed);
  card.addEventListener("click", () => {
    if (openGameSession || confirmation.open) return;
    pendingGame = { game, opener: card };
    confirmationMessage.textContent = `Fullscreen provides a better gaming experience with more space for ${game.title}. Press Esc to exit fullscreen.`;
    confirmation.showModal();
  });
  return card;
}

function readGame(entry, index) {
  const row = `Game ${index + 1}`;
  if (!entry || typeof entry !== "object") {
    throw new Error(`${row} must be an object.`);
  }

  const { title, icon, url } = entry;
  if (typeof title !== "string" || !title.trim()) {
    throw new Error(`${row} needs a title.`);
  }

  if (typeof icon !== "string" || !icon.trim()) {
    throw new Error(`${row} needs an icon path or an HTTPS image URL.`);
  }
  const iconUrl = new URL(icon, configUrl);
  const isLocalIcon = iconUrl.href.startsWith(siteDirectory);
  const isHttpsIcon = /^https:\/\//i.test(icon.trim());
  if ((!isLocalIcon && !isHttpsIcon) || iconUrl.username || iconUrl.password) {
    throw new Error(`${row} needs an icon in the hall directory or an HTTPS image URL.`);
  }

  if (typeof url !== "string") {
    throw new Error(`${row} needs an HTTPS game URL.`);
  }
  const gameUrl = new URL(url);
  if (gameUrl.protocol !== "https:" || gameUrl.origin === location.origin
      || gameUrl.username || gameUrl.password) {
    throw new Error(`${row} needs an HTTPS game URL on a separate origin.`);
  }

  return { title: title.trim(), icon: iconUrl.href, url: gameUrl.href };
}

async function loadGames() {
  listStatus.textContent = "Loading games…";

  try {
    const response = await fetch(configUrl);
    if (!response.ok) throw new Error(`games.json returned HTTP ${response.status}.`);

    const entries = await response.json();
    if (!Array.isArray(entries)) throw new Error("games.json must contain an array.");

    const games = entries.map(readGame);
    for (const game of games) gameList.append(createCard(game));
    listStatus.textContent = games.length ? "" : "No games available yet.";
  } catch (error) {
    listStatus.textContent = "Game list is unavailable.";
    console.error("Could not load the game list.", error);
  }
}

loadGames();
