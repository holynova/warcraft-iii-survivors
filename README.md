<p align="right"><a href="./README.md">简体中文</a> · <a href="./README.en.md">English</a></p>

# 魔兽幸存者 · Warcraft III Survivors

浏览器单人生存游戏。选择五位英雄之一，在三场战役中迎击敌潮并击败首领。可玩技能与部分首领招式使用预渲染的经典版特效。

<p align="center">
  <a href="https://xiaosang.cc/warcraft-iii-survivors/">线上入口（待上线）</a>
  · <a href="https://github.com/holynova/warcraft-iii-survivors">GitHub 源码</a>
</p>

<p align="center"><img src="./media/screenshot.png" width="100%" alt="手机宽度下的魔兽幸存者战役大厅：选择战役与英雄后即可开始远征"></p>

<p align="center"><a href="https://xiaosang.cc/warcraft-iii-survivors/"><img src="./media/qr.png" width="150" alt="扫码打开魔兽幸存者在线试玩"></a></p>

本地单人幸存者游戏 v1.2.2。用浏览器打开 [魔兽幸存者.html](./魔兽幸存者.html) 即可开始。这个文件包含程序、地图、单位动画、技能特效和图标，可以单独复制到另一台电脑。战斗与读档均可离线运行。

## 出征

圣骑士可用圣光术、专注光环和圣盾术，先知使用闪电链和地震，月之女祭司可用灼热之箭、群星坠落和强击光环，巫妖使用霜冻新星，恐惧魔王使用腐臭蜂群。专属技能优先出现，角色还有空位时，每次升级有 10% 概率出现一项新的中立技能。中立池首项是闪电护盾，学会后可以继续升级。每局最多拥有 6 项技能，技能达到 3 级和 5 级时获得质变。

键盘用 WASD 或方向键移动，触屏在战场上按住拖动。英雄自动施法，靠近蓝色水晶吸收经验。点击或按 1–3 选择升级。

| 战役 | 首领抵达 | 首领与招式 |
| --- | --- | --- |
| 洛丹伦之围 | 3 分钟 | 巫妖在英雄脚下引爆霜冻新星 |
| 灰谷长夜 | 4 分钟 | 恐惧魔王放出扇形腐臭蜂群 |
| 冰冠挽歌 | 5 分钟 | 死亡骑士锁定方向后沿直线冲锋 |

击败首领才算通关。小地图上，浅黄色三角是英雄，蓝绿色十字是中央生命之泉，方框标出首领。靠近泉边可回复最多 24 点生命，每 28 秒可再用一次。按 Esc、P 或暂停按钮可以休息。胜负结算后，最近 40 场战绩保存在当前浏览器。

## 经典素材

经典单位、建筑、法术图标和树林取自暴雪《魔兽争霸 III》经典战网指南。战役大厅里的地图和种族插画取自《混乱之治》原版手册。战斗地形使用游戏截图中的地表与树石素材重新编排，道路、施法预警、音效与本作的规则单独制作。经典美术归 Blizzard Entertainment 所有，本作为非官方同人作品。[经典战网指南](https://classic.battle.net/war3/) · [原版手册](https://ftp.blizzard.com/pub/misc/Warcraft%20III%20Manual.pdf) · [逐项素材来源](./assets/sources.json)

闪电链、灼热之箭、霜冻新星和腐臭蜂群等技能使用经典版模型与贴图。圣盾术和强击光环沿用经典图标，战斗中复用项目已有的护盾和箭矢效果。地震使用项目现有的范围波纹，闪电护盾沿用波纹与闪电贴图。图集中还保留了暴风雪、雷霆一击和辉煌光环的动画。[特效图集示例](./audit/classic-spells.webp) · [逐项模型与贴图路径](./tools/spell-art/models.json)

## 开发与验证

在本目录运行以下命令。构建会同时更新供目录入口使用的 `build/game.js`、静态预览目录 `dist/` 和可携带的单文件。

```sh
npm ci
npm test
npm run build
```

测试覆盖升级选择、回血冷却、首领预警与命中、胜负先后、旧存档与跨页面战绩，以及各英雄在三张地图上的完整对局。v1.1.0 的修复明细、浏览器实测与截图见 [审核记录](./审核记录.md)。打开 [index.html](./index.html) 可以试玩目录版。要在同一局域网的手机上试玩，可在本目录运行 `python3 -m http.server 8080`，再用手机浏览器访问电脑的局域网地址和该端口。

子路径入口待上线。Cloudflare Workers Builds 连接本仓库的 `main` 后，运行部署命令 `pnpm dlx wrangler@4.169.1 deploy`。[Wrangler 配置](./wrangler.jsonc) 会将游戏构建到 `dist/warcraft-iii-survivors/`，并将站点挂到 `/warcraft-iii-survivors/`。在本地运行 `pnpm dlx wrangler@4.169.1 dev` 可预览同一路径。

已转换的素材保存在 `assets/` 下。需要重做图片时，将原版手册 PDF 命名为 `manual.pdf` 放进素材缓存目录，然后执行以下命令。工具会按需从经典战网获取其余原图，重新裁切、排帧并生成战场纹理与来源清单。

```sh
uv run --with pillow --with numpy --with pymupdf python tools/prepare_art.py /path/to/art-cache
npm run build
```


要单独重建技能特效，在缓存目录中安装转换器，然后生成离线取帧页面。

```sh
npm install --prefix /path/to/spell-cache war3-model@4.0.1 gl-matrix@3.4.4
python3 tools/spell-art/prepare.py /path/to/spell-cache
```

用支持 WebGL 2 的浏览器打开缓存目录里的 `baker.html`，点击「导出动画帧」，把下载的 `spell-frames.json` 保存到同一目录。随后运行以下命令更新图集与离线成品。

```sh
uv run --with 'pillow>=12.1' python tools/spell-art/pack.py /path/to/spell-cache/spell-frames.json
npm run build
```
