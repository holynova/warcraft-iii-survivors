<p align="right"><a href="./README.md">简体中文</a> · <a href="./README.en.md">English</a></p>

# Warcraft III Survivors

An unofficial, single-player browser survival game. Choose one of five heroes, fight through waves in three campaigns, and defeat each boss. Playable skills and some boss attacks use pre-rendered effects from the classic game.

<p align="center">
  <a href="https://xiaosang.cc/warcraft-iii-survivors/">Online play (pending launch)</a>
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

The Paladin uses Holy Light, Devotion Aura and Divine Shield. The Far Seer uses Chain Lightning and Earthquake. The Priestess of the Moon uses Searing Arrows, Starfall and Trueshot Aura. The Lich uses Frost Nova and the Dreadlord uses Carrion Swarm. Personal skills appear first. Each upgrade has a 10% chance to offer a new neutral skill while there is room in the six-skill loadout. Lightning Shield is the first neutral skill and can be upgraded once learned. The survival mode adds evolutions at ranks 3 and 5.

Heroes cast automatically. Move with WASD, arrow keys, or a drag on touch screens. Collect blue crystals to level up and select an upgrade. Defeat the boss to clear a campaign. Press Esc, P, or the pause button to pause.

## Classic art and attribution

Classic units, buildings, spell icons and forest elements are sourced from Blizzard's classic Warcraft III Battle.net guide. Campaign maps and race illustrations come from the original *Reign of Chaos* manual. Battle terrain was reassembled from game screenshots; roads, spell warnings, sound and game rules were made for this project. Classic artwork remains the property of Blizzard Entertainment. This is an unofficial fan game.

Chain Lightning, Searing Arrows, Frost Nova and Carrion Swarm use classic models and textures. Divine Shield and Trueshot Aura use classic icons and the project's existing shield and arrow effects. Earthquake draws on the ground pulses, and Lightning Shield uses those pulses and the existing lightning texture. The atlas also contains animations for Blizzard, Thunder Clap, and Brilliance Aura. See the [effect atlas preview](./audit/classic-spells.webp), [asset sources](./assets/sources.json), and [model and texture paths](./tools/spell-art/models.json).

## Run and build locally

Requires Node.js and npm. Install the locked dependency set, then run the existing tests and build:

```sh
npm ci
npm test
npm run build
```

The build updates `build/game.js`, produces a static site in `dist/`, and rebuilds the offline file. You can serve `dist/` for a local browser preview.

```sh
python3 -m http.server 8080 --directory dist
```

## Publish

The public subpath is pending launch. Connect Cloudflare Workers Builds to `main` and set its deploy command to `pnpm dlx wrangler@4.169.1 deploy`. The [Wrangler configuration](./wrangler.jsonc) builds the game into `dist/warcraft-iii-survivors/` and serves it at `/warcraft-iii-survivors/`. To preview that path locally, run `pnpm dlx wrangler@4.169.1 dev`.

```sh
git push origin main
```

For the rebuild steps for the classic ground art and spell animation atlas, see the Chinese project notes in [`README.md`](./README.md#开发与验证).
