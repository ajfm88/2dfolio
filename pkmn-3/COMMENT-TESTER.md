# How to test the game 🎮

1:1 port of **Pokémon Emerald** in TypeScript / Vite. Here is how to run it locally.

## Prerequisites
- [Node.js](https://nodejs.org) 18 or later
- [Git](https://git-scm.com)

## Installation & launch
```bash
git clone https://github.com/Undi95/pokemon-web-demo.git
cd pokemon-web-demo
git checkout Opus-v2
npm install
npm run dev
```
Then open **http://localhost:5173** in your browser.

> ⏳ The **first load** can take a while (dev mode loads many modules one by one). That's normal: once it's running, it runs fine.

## Controls
- **Arrows**: move / navigate the menus
- **X** = A (confirm) · **Z** = B (back)

## Testing a double battle directly (optional)
This shortcut needs a team. The simplest way: open the game with **`?debug`** in the URL — **http://localhost:5173/?debug** — which loads a ready-made test team (including a **Gyarados Lv. 100** that knows Surf). Then open the browser console (`F12` → **Console** tab) and paste:
```js
await __byteVm.load()
__byteVm.launchTB(51)   // demo double battle (trainers GABBY & TY)
```
Play the battle with the **arrows** + **X** (=A) / **Z** (=B). Surf in a double battle hits both opponents **and** your partner: that's normal.

> Without `?debug` (a normal new game), run `launchTB(51)` **after** you have at least one Pokémon instead; otherwise you have no team to send out.

## Notes
- Some "dev" commands (audits, reading the decomp source) don't work without the decomp folder (`DECOMP_ROOT`, default `../refs/pokeemerald`) — **which doesn't matter at all for playing**.
- This is a work in progress: a few known battle graphics bugs are being fixed.
