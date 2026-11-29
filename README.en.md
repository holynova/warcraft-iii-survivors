<p align="right"><a href="./README.md">简体中文</a> · <a href="./README.en.md">English</a></p>

# Warcraft III Survivors

An unofficial, single-player browser survival game. Choose a classic hero, defend three Warcraft III campaigns against the Scourge, and build your run through upgrade choices. Pre-rendered classic model animations bring eight hero spells and two boss attacks to life.

<p align="center">
  <a href="https://xiaosang.cc/warcraft-iii-survivors/">▶ Play online</a>
  · <a href="https://github.com/holynova/warcraft-iii-survivors">GitHub source</a>
</p>

<p align="center"><img src="./media/screenshot.png" width="100%" alt="Mobile-width screenshot of the Warcraft III Survivors campaign lobby with campaign and hero selection"></p>

<p align="center"><a href="https://xiaosang.cc/warcraft-iii-survivors/"><img src="./media/qr.png" width="150" alt="Scan to play Warcraft III Survivors"></a></p>

The standalone file [魔兽幸存者.html](./魔兽幸存者.html) contains the game code, maps, classic unit art, spell effects and icons. Open it directly in a browser for offline play. Game progress and the latest 40 results are stored in the current browser.

## Campaigns and heroes

| Campaign | Boss arrives | Boss attack |
| --- | --- | --- |
| The Siege of Lordaeron | 3 minutes | The Lich detonates Frost Nova beneath the hero |
| Ashenvale Night | 4 minutes | The Dreadlord fires a cone of Carrion Swarm |
| Requiem at the Frozen Throne | 5 minutes | The Death Knight charges along a marked lane |

Play as the Paladin, Farseer or Priestess of the Moon. Heroes cast automatically; move with WASD, arrow keys or a drag on touch screens. Collect blue crystals, then choose one of three upgrades when you level up. Defeat the boss to clear a campaign. Rest by pressing Esc, P or the pause button.

## Classic art and attribution

Units, buildings, spell icons and forest elements are sourced from Blizzard's classic Warcraft III Battle.net guide. Campaign maps and race illustrations come from the original *Reign of Chaos* manual. Battle terrain was reassembled from game screenshots; roads, spell warnings, sound and game rules were made for this project. Classic artwork remains the property of Blizzard Entertainment. This is an unofficial fan game.

Eight hero skills use classic game MDX animations and BLP textures. Chain Lightning links each target it hits, Searing Arrows use both flight and impact sequences, and the two Paladin auras stack at the hero's feet. The Lich's Frost Nova and the Dreadlord's Carrion Swarm use their corresponding original effect animations. See the [spell showcase](./audit/classic-spells.webp), the [asset sources](./assets/sources.json), and the [model and texture paths](./tools/spell-art/models.json).

## Run and build locally

Requires Node.js and npm. Install the locked dependency set, then run the existing tests and build:

```sh
npm ci
npm test
npm run build
```

The build updates `build/game.js`, produces the Cloudflare Pages site in `dist/`, and rebuilds the offline file. For a local browser preview, run a static server from `dist/`:

```sh
python3 -m http.server 8080 --directory dist
```

## Publish

The `main` branch is connected to Cloudflare Pages. Push source changes to trigger the production build:

```sh
git push origin main
```

For the rebuild steps for the classic ground art and spell animation atlas, see the Chinese project notes in [`README.md`](./README.md#开发与验证).
