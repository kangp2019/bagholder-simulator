# 🥡 Bagholder Simulator · 接盘侠模拟器

> 你是一个美股散户，随机空降到历史上某一年入场。看你能在真实行情里活几年。
>
> A roguelike where you relive every market crash. Get liquidated by LUNA in 11 days, or survive from 1987 to today.

纯前端 H5，零依赖、零构建、链接即玩。人生重开模拟器 × WSB 梗文化 × 真实历史名场面。

## 玩法

1. 抽 6 个天赋选 3 个（钻石手 💎 / 住爸妈家 🏠 / 内幕姨妈 👵 …）
2. 随机空降到 1987–2024 某个入场点，逐月推进
3. 遇到历史名场面（GME 逼空、LUNA 归零、四次熔断、DeepSeek 之夜…）做仓位决策
4. 破产 / 心态归零 / 剧本即死 → 获得结局称号 + 战报卡片，一键晒分
5. **每日挑战**：全球同一开局（Wordle 式），成绩可直接比

## 本地运行

```bash
cd bagholder-simulator
python3 -m http.server 8765
# 打开 http://localhost:8765
```

无需 npm install，无需构建。

## 部署（推荐 Cloudflare Pages）

整个目录就是静态站点，直接拖到任意静态托管：

```bash
# Cloudflare Pages
npx wrangler pages deploy bagholder-simulator --project-name=bagholder

# 或 Vercel / Netlify / GitHub Pages —— 把这个目录当根目录即可
```

部署后把 `index.html` 里 og:title / 域名占位符（`bagholder.lol`）换成真实域名。

## 文件结构

| 文件 | 作用 |
|---|---|
| `index.html` | 页面骨架 + 四个屏幕（标题/天赋/游戏/结局） |
| `style.css`  | 全部样式，移动端竖屏优先，深色 WSB 风 |
| `data.js`    | **内容库**：30 个历史事件、10 个天赋、13 个称号、市场年化收益。加内容只改这里 |
| `game.js`    | 引擎：种子随机、状态机、买卖结算、死亡判定、战报卡片 Canvas 生成 |

## 加内容指南

**加一个历史事件** → 在 `data.js` 的 `EVENTS` 里加一条：

```js
{
  id: 'myevent', date: '2024-03', emoji: '🔥', title: '事件名', moon: true,
  text: '剧情文案……',
  choices: [
    { label: '梭哈 🚀', t: 'buy', name: 'XYZ 标的', profile: 'meme', path: [50, -30, -40] },
    { label: '观望 🍿', t: 'pass', fomoMood: -10 },
  ],
}
```

- `path`: 买入后逐月真实收益%序列，耗尽后按 `profile` 模型漂移
- `profile`: index / value / tech / meme / crypto（波动率递增）
- `moon: true`: 🚀 事件，FOMO 体质天赋不能观望
- `requires` / `requiresNot` / `requiresFlag`: 触发条件（持仓/旗标）

**加一个结局称号** → `TITLES` 数组，按优先级从上往下匹配，`cond(s)` 返回 true 即命中。

## 设计文档

完整设计见 [DESIGN.md](DESIGN.md)：传播逻辑、平衡目标、冷启动话术、V2 路线图。

## 免责声明

This is satire, not financial advice. 本游戏纯属玩梗，不构成任何投资建议。
所有股票/币代号为公开市场事实，人物均做梗化处理。
