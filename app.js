"use strict";

document.addEventListener("contextmenu", (event) => event.preventDefault(), { capture: true });

const gameList = document.getElementById("game-list");
const listStatus = document.getElementById("game-list-status");
const dialog = document.getElementById("game-dialog");
const gameTitle = document.getElementById("game-title");
const closeButton = document.getElementById("close-game");
const stage = document.getElementById("game-stage");
const viewport = document.getElementById("game-viewport");
const configUrl = new URL("./games.json", document.baseURI);
const siteDirectory = new URL(".", configUrl).href;
let openGameSession;

function fitGame() {
  if (!openGameSession || !dialog.open) return;

  const { frame, width, height } = openGameSession;
  const scale = Math.min(1, stage.clientWidth / width, stage.clientHeight / height);
  viewport.style.width = `${width * scale}px`;
  viewport.style.height = `${height * scale}px`;
  frame.style.transform = `scale(${scale})`;
}

function openGame(game, opener) {
  if (openGameSession) return false;

  const { title, url, width, height } = game;
  const frame = document.createElement("iframe");
  frame.title = title;
  frame.width = width;
  frame.height = height;
  frame.setAttribute("sandbox", "allow-scripts allow-same-origin");
  frame.src = url;

  gameTitle.textContent = title;
  openGameSession = { frame, width, height, opener };
  dialog.showModal();
  fitGame();
  viewport.append(frame);
  closeButton.focus();
  return true;
}

closeButton.addEventListener("click", () => dialog.close());

dialog.addEventListener("close", () => {
  const { frame, opener } = openGameSession;
  frame.remove();
  openGameSession = undefined;
  opener.focus({ preventScroll: true });
});

new ResizeObserver(fitGame).observe(stage);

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
    if (!openGame(game, card)) return;

    const timestamp = new Date().toISOString();
    showLastPlayed(lastPlayed, timestamp);
    try {
      localStorage.setItem(storageKey, timestamp);
    } catch {
      // Keep the current timestamp visible even if it cannot be saved.
    }
  });
  return card;
}

function readGame(entry, index) {
  const row = `Game ${index + 1}`;
  if (!entry || typeof entry !== "object") {
    throw new Error(`${row} must be an object.`);
  }

  const { title, icon, url, orientation, width, height } = entry;
  if (typeof title !== "string" || !title.trim()) {
    throw new Error(`${row} needs a title.`);
  }

  const validOrientation = (orientation === "landscape" && width > height)
    || (orientation === "portrait" && height > width);
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height)
      || width < 1 || height < 1 || !validOrientation) {
    throw new Error(`${row} has an invalid orientation or viewport size.`);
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

  return { title: title.trim(), icon: iconUrl.href, url: gameUrl.href, width, height };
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
