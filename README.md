# KXGAME

`work/` is the static site root. It can be served directly without installing dependencies or running a build. To run it locally, start the following command from the KXGameHall project root and open [localhost:8000](http://127.0.0.1:8000/).

Publish the entire site directory together, including `_headers`. The homepage references a content version for JavaScript and CSS. When changing either file, update its `v` value in `index.html` to the first 12 characters of that file's SHA-256 hash. Workers applies the included cache rules to the homepage, script, and stylesheet.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory work
```

## Add a game

1. Use a direct HTTPS URL for the game's **512 × 512 px** square icon, or place the image in `work/assets/game-icons/` and use its relative path.
2. Add an entry to `work/games.json`. The following entry uses an example URL.

   ```json
   {
     "title": "Star Run",
     "icon": "./assets/game-icons/star-run.webp",
     "url": "https://games.example.com/star-run/index.html"
   }
   ```

3. Check the icon dimensions and path or URL, English title, and game URL before publishing. The iframe fills all space below the player header and resizes with the window. Each game handles its own layout. Existing `orientation`, `width`, and `height` entries are ignored.
4. Publish the static files together. From the deployed hall, open the card and verify that the remote game loads and accepts keyboard and mouse input inside the iframe.

Use a direct HTTPS game URL on a separate origin. The game server must allow the deployed hall to frame it. Check the server's embedding policy if the game appears blank or the browser blocks it. [Content Security Policy specification](https://www.w3.org/TR/CSP3/#directive-frame-ancestors)

The hall suppresses the right-click menu on the cards, page background, and player controls. Each game controls the menu inside its own iframe document. Add this to the game's startup script to suppress the menu when it is embedded.

```js
if (window.self !== window.top) {
  document.addEventListener("contextmenu", (event) => event.preventDefault(), { capture: true });
}
```

Cards appear in configuration order. An empty array shows `No games available yet.` Malformed JSON or an invalid entry shows `Game list is unavailable.` with details in the browser console.

Opening a card shows a message explaining that fullscreen provides a better gaming experience. `Play in fullscreen` requests fullscreen for the hall document, then opens the game's iframe. `Play in window`, or dismissing the prompt with Esc, opens the game in the page. Both choices update its last-played timestamp. The browser can decline fullscreen or let the player exit using Esc. If fullscreen is unavailable, the game opens in the page. Closing the game exits fullscreen entered by this action.

Inter 4.1 is served locally with its SIL Open Font License. [Inter release](https://github.com/rsms/inter/releases/tag/v4.1)
