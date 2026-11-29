<p align="right"><a href="./README.md">简体中文</a> · <a href="./README.en.md">English</a></p>

# 魔兽幸存者 · Warcraft III Survivors

浏览器单人生存游戏：从三位经典英雄中出征，在三场战役里迎战亡灵天灾，并选择升级构筑。原版模型动画经过预渲染，用于八种技能特效与首领招式。

<p align="center">
  <a href="https://xiaosang.cc/warcraft-iii-survivors/">▶ 在线试玩</a>
  · <a href="https://github.com/holynova/warcraft-iii-survivors">GitHub 源码</a>
</p>

<p align="center"><img src="./media/screenshot.png" width="100%" alt="手机宽度下的魔兽幸存者战役大厅：选择战役与英雄后即可开始远征"></p>

<p align="center"><a href="https://xiaosang.cc/warcraft-iii-survivors/"><img src="./media/qr.png" width="150" alt="扫码打开魔兽幸存者在线试玩"></a></p>

本地单人幸存者游戏 v1.2.1。用浏览器打开 [魔兽幸存者.html](./魔兽幸存者.html) 即可开始。这个文件包含程序、地图、单位动画、技能特效和图标，可以单独复制到另一台电脑。战斗与读档均可离线运行。

## 出征

从圣骑士、先知和月之女祭司中选择一位。圣光适合近距离溅射，闪电链擅长清理成群的敌人，灼热之箭可以穿透排成一线的追兵。键盘用 WASD 或方向键移动，触屏在战场上按住拖动。英雄自动施法，靠近蓝色水晶吸收经验，每次升级从三项技能中选择一项，也可以按数字键 1–3。

| 战役 | 首领抵达 | 首领与招式 |
| --- | --- | --- |
| 洛丹伦之围 | 3 分钟 | 巫妖在英雄脚下引爆霜冻新星 |
| 灰谷长夜 | 4 分钟 | 恐惧魔王放出扇形腐臭蜂群 |
| 冰冠挽歌 | 5 分钟 | 死亡骑士锁定方向后沿直线冲锋 |

击败首领才算通关。小地图上，浅黄色三角是英雄，蓝绿色十字是中央生命之泉，方框标出首领。靠近泉边可回复最多 32 点生命，每 20 秒可再用一次。按 Esc、P 或暂停按钮可以休息。胜负结算后，最近 40 场战绩保存在当前浏览器。

## 经典素材

单位、建筑、法术图标和树林取自暴雪《魔兽争霸 III》经典战网指南。战役大厅里的地图和种族插画取自《混乱之治》原版手册。战斗地形使用游戏截图中的地表与树石素材重新编排，道路、施法预警、音效与本作的规则单独制作。经典美术归 Blizzard Entertainment 所有，本作为非官方同人作品。[经典战网指南](https://classic.battle.net/war3/) · [原版手册](https://ftp.blizzard.com/pub/misc/Warcraft%20III%20Manual.pdf) · [逐项素材来源](./assets/sources.json)

八种英雄技能使用经典版游戏的 MDX 动画与 BLP 贴图。闪电链分别连接每个实际命中的目标，灼热之箭使用飞行和命中两个动画序列，专注与辉煌光环可在英雄脚下叠加。巫妖的霜冻新星与恐惧魔王的腐臭蜂群也使用对应的原版特效。动画已按战场视角预渲染并内嵌在单文件中。[八种技能实战截图](./audit/classic-spells.webp) · [经典资源归档](https://github.com/WarRaft/War3.mpq/tree/842b1f155a4a0869783ac4bfc551b588ff9e8368/extract) · [逐项模型与贴图路径](./tools/spell-art/models.json)

## 开发与验证

在本目录运行以下命令。构建会同时更新供目录入口使用的 build/game.js、Cloudflare Pages 的 `dist/` 目录和可携带的单文件。

```sh
npm ci
npm test
npm run build
```

28 项测试覆盖升级选择、回血冷却、首领预警与命中、胜负先后、旧存档与跨页面战绩，以及九种英雄与战役组合的完整对局。v1.1.0 的修复明细、浏览器实测与截图见 [审核记录](./审核记录.md)。打开 [index.html](./index.html) 可以试玩目录版。要在同一局域网的手机上试玩，可在本目录运行 `python3 -m http.server 8080`，再用手机浏览器访问电脑的局域网地址和该端口。

推送至 GitHub `main` 会触发 Cloudflare Pages 构建并更新上述在线试玩地址。已转换的素材随项目保存在 assets 下。需要重做图片时，将原版手册 PDF 命名为 manual.pdf 放进素材缓存目录，然后执行以下命令。工具会按需从经典战网获取其余原图，重新裁切、排帧并生成战场纹理与来源清单。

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
