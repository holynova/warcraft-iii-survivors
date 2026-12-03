<p align="right"><a href="./README.md">简体中文</a> · <a href="./README.en.md">English</a></p>

# 魔兽幸存者 · Warcraft III Survivors

浏览器单人生存游戏。选择十二位英雄之一，在三场战役中迎击敌潮并击败首领。可玩技能与部分首领招式使用预渲染的经典版特效。

<p align="center">
  <a href="https://xiaosang.cc/warcraft-iii-survivors/">在线试玩</a>
  · <a href="https://github.com/holynova/warcraft-iii-survivors">GitHub 源码</a>
</p>

<p align="center"><img src="./media/screenshot.png" width="100%" alt="手机宽度下的魔兽幸存者战役大厅：选择战役与英雄后即可开始远征"></p>

<p align="center"><a href="https://xiaosang.cc/warcraft-iii-survivors/"><img src="./media/qr.png" width="150" alt="扫码打开魔兽幸存者在线试玩"></a></p>

本地单人幸存者游戏 v1.3.1。用浏览器打开 [魔兽幸存者.html](./魔兽幸存者.html) 即可开始。这个文件包含程序、地图、单位动画、技能特效和图标，可以单独复制到另一台电脑。战斗与读档均可离线运行。

## 出征

| 阵营 | 英雄 | 专属技能 |
| --- | --- | --- |
| 人类联盟 | 圣骑士 | 圣光术、专注光环、圣盾术、复活 |
| 人类联盟 | 山丘之王 | 雷霆一击、风暴之锤、重击、天神下凡 |
| 兽人部落 | 先知 | 闪电链、地震、野兽幽魂、透视 |
| 兽人部落 | 牛头人酋长 | 冲击波、战争践踏、耐久光环、重生 |
| 暗夜精灵 | 月之女祭司 | 灼热之箭、群星坠落、强击光环、侦察 |
| 暗夜精灵 | 恶魔猎手 | 献祭、法力燃烧、闪避、变身 |
| 亡灵天灾 | 巫妖 | 霜冻新星、冰霜护甲、死亡凋零、黑暗仪式 |
| 亡灵天灾 | 恐惧魔王 | 腐臭蜂群、睡眠、吸血光环、地狱火 |
| 中立酒馆 | 黑暗游侠 | 黑暗之箭、沉默魔法、生命汲取、符咒 |
| 中立酒馆 | 娜迦海巫 | 叉状闪电、冰箭、魔法护盾、龙卷风 |
| 中立酒馆 | 深渊领主 | 火焰雨、恐怖嚎叫、分裂攻击、末日 |
| 中立酒馆 | 火焰领主 | 灵魂燃烧、焚化、熔岩怪、火山爆发 |

中立池提供闪电护盾和诱捕。专属技能优先出现，每次升级至多给一个中立选项。有空位且仍有未学会的中立技能时，每次升级合计有 10% 概率出现一项新中立技能，其余时候可强化已学会的中立技能。每局最多拥有 6 项技能，技能达到 3 级和 5 级时获得质变。技能随远征自动施放。透视会让敌人更易受伤，黑暗仪式献祭残魂可以缩短其他技能的冷却。

键盘用 WASD 或方向键移动，触屏在战场上按住拖动。英雄自动施法，靠近蓝色水晶吸收经验。点击或按 1–3 选择升级。

| 战役 | 首领抵达 | 首领与招式 |
| --- | --- | --- |
| 洛丹伦之围 | 3 分钟 | 巫妖在英雄脚下引爆霜冻新星 |
| 灰谷长夜 | 4 分钟 | 恐惧魔王放出扇形腐臭蜂群 |
| 冰冠挽歌 | 5 分钟 | 死亡骑士锁定方向后沿直线冲锋 |

击败首领才算通关。小地图上，浅黄色三角是英雄，蓝绿色十字是中央生命之泉，方框标出首领。靠近泉边可回复最多 24 点生命，每 28 秒可再用一次。按 Esc、P 或暂停按钮可以休息。胜负结算后，最近 40 场战绩保存在当前浏览器。

## 经典素材

经典单位、建筑、法术图标和树林取自暴雪《魔兽争霸 III》经典战网指南。战役大厅里的地图和种族插画取自《混乱之治》原版手册。战斗地形使用游戏截图中的地表与树石素材重新编排，道路、施法预警、音效与本作的规则单独制作。经典美术归 Blizzard Entertainment 所有，本作为非官方同人作品。[经典战网指南](https://classic.battle.net/war3/) · [原版手册](https://ftp.blizzard.com/pub/misc/Warcraft%20III%20Manual.pdf) · [逐项素材来源](./assets/sources.json)

战场的施法、弹道、护甲、护盾和持续区域使用《魔兽争霸 III：冰封王座》经典版 MDX 模型与 BLP 贴图。火山、献祭、死亡凋零和地震等效果由原版模型的动画帧绘制。远视和闪避使用原版技能图标反馈。红色范围和走位线用于提示首领即将发动的攻击。 [战场实测截图](./audit/classic-spells-v1.3.1.webp) · [逐项模型与贴图路径](./tools/spell-art/models.json) · [素材来源](./assets/sources.json)

## 开发与验证

在本目录运行以下命令。构建会同时更新供目录入口使用的 `build/game.js`、静态预览目录 `dist/` 和可携带的单文件。

```sh
pnpm install
pnpm test
pnpm run build:subpath
```

测试覆盖升级选择、回血冷却、首领预警与命中、胜负先后、旧存档与跨页面战绩，以及各英雄在三张地图上的完整对局。v1.1.0 的修复明细、浏览器实测与截图见 [审核记录](./审核记录.md)。打开 [index.html](./index.html) 可以试玩目录版。要在同一局域网的手机上试玩，可在本目录运行 `python3 -m http.server 8080`，再用手机浏览器访问电脑的局域网地址和该端口。

推送到 `main` 后，Cloudflare Workers Builds 运行 `pnpm dlx wrangler@4.169.1 deploy`。[Wrangler 配置](./wrangler.jsonc) 会将游戏构建到 `dist/warcraft-iii-survivors/`，并将站点挂到 `/warcraft-iii-survivors/`。在本地运行 `pnpm dlx wrangler@4.169.1 dev` 可预览同一路径。

已转换的素材保存在 `assets/` 下。需要重做图片时，将原版手册 PDF 命名为 `manual.pdf` 放进素材缓存目录，然后执行以下命令。工具会按需从经典战网获取其余原图，重新裁切、排帧并生成战场纹理与来源清单。

```sh
uv run --with pillow --with numpy --with pymupdf python tools/prepare_art.py /path/to/art-cache
pnpm run build:subpath
```


只重建英雄与技能图标时，可运行同一条素材命令并加上 `--roster-only`，无需手册。原图地址维护在 [roster-art.json](./tools/roster-art.json) 中。

要单独重建技能特效，在缓存目录中安装转换器，然后生成离线取帧页面。工具会从 Hive Workshop 的经典版素材目录下载并缓存模型与贴图。

```sh
pnpm --dir /path/to/spell-cache add war3-model@4.0.1 gl-matrix@3.4.4
python3 tools/spell-art/prepare.py /path/to/spell-cache
```

用支持 WebGL 2 的浏览器打开缓存目录里的 `baker.html`，点击「导出动画帧」，把下载的 `spell-frames.json` 保存到同一目录。随后运行以下命令更新图集与离线成品。

```sh
uv run --with 'pillow>=12.1' python tools/spell-art/pack.py /path/to/spell-cache/spell-frames.json
pnpm run build:subpath
```
