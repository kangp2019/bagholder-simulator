// ============ Bagholder Simulator 数据库 ============
// 事件、天赋、称号、市场年化收益。全部可配置，加内容只改这里。

// S&P500 年度收益近似值（游戏用途）
const MARKET_ANNUAL = {
  1987: 2, 1988: 12, 1989: 27, 1990: -7, 1991: 26, 1992: 4, 1993: 7, 1994: -2,
  1995: 34, 1996: 20, 1997: 31, 1998: 27, 1999: 20, 2000: -10, 2001: -13,
  2002: -23, 2003: 26, 2004: 9, 2005: 3, 2006: 14, 2007: 4, 2008: -38,
  2009: 23, 2010: 13, 2011: 0, 2012: 13, 2013: 30, 2014: 11, 2015: -1,
  2016: 10, 2017: 19, 2018: -6, 2019: 29, 2020: 16, 2021: 27, 2022: -19,
  2023: 24, 2024: 23, 2025: 15, 2026: 5,
};

// 特定月份的大盘冲击（覆盖当月大盘收益，%）
const SHOCKS = {
  '1987-10': -22, '2000-04': -8, '2001-09': -8, '2002-07': -8,
  '2008-09': -9, '2008-10': -17, '2020-03': -12, '2022-06': -8,
  '2024-08': -4, '2025-04': -9,
};

// 资产类型：无剧本时的月度波动模型
const PROFILES = {
  index:  { beta: 1.0, vol: 1.0,  drift: 0 },
  value:  { beta: 0.9, vol: 2.5,  drift: 0 },
  tech:   { beta: 1.4, vol: 4.0,  drift: 0.1 },
  meme:   { beta: 1.2, vol: 9.0,  drift: -0.4 },
  crypto: { beta: 1.8, vol: 12.0, drift: -0.2 },
};

// 入场点（每日种子从这里抽，保证开局附近有戏）
const ENTRY_POINTS = [
  '1987-02', '1999-06', '2000-01', '2007-05', '2008-02', '2009-02',
  '2012-01', '2017-09', '2019-09', '2020-01', '2020-12', '2021-09',
  '2022-01', '2022-12', '2024-01', '2024-12',
];

// 天赋（每局展示6个，选3个）
const TALENTS = [
  { id: 'home',    emoji: '🏠', name: '住爸妈家',   desc: '月开销 -80%，最强被动' },
  { id: 'coder',   emoji: '💼', name: '大厂程序员', desc: '月薪 ×3，但裁员永远先裁你' },
  { id: 'zen',     emoji: '🧘', name: '心如止水',   desc: '心态值永不下降' },
  { id: 'diamond', emoji: '💎', name: '钻石手',     desc: '买入锁仓6个月不能卖；拿满6个月后卖出盈利 +30%' },
  { id: 'fomo',    emoji: '🐔', name: 'FOMO体质',   desc: '火热行情(🚀)无法观望，必须上车' },
  { id: 'lottery', emoji: '🎰', name: '彩票脑',     desc: '只能梭哈或观望，没有中间仓位' },
  { id: 'paper',   emoji: '🧻', name: '纸手',       desc: '浮亏20%自动割肉；但买入成本 -10%' },
  { id: 'aunt',    emoji: '👵', name: '内幕姨妈',   desc: '偶尔提前透露行情方向' },
  { id: 'ape',     emoji: '🦍', name: '猩猩信徒',   desc: '只能买meme资产，meme涨幅 ×1.7' },
  { id: 'buffett', emoji: '👴', name: '巴菲特门徒', desc: '只能买指数和价值股，心态不低于40' },
];

// ============ 历史名场面事件库 ============
// path: 买入后逐月收益%（剧本耗尽后按 profile 漂移）
// moon: 🚀事件，FOMO体质不能观望，观望者扣心态(fomoMood)
// requires/requiresNot: 持有/不持有某标的才触发; requiresFlag 同理

const EVENTS = [
  {
    id: 'blackmonday', date: '1987-10', emoji: '🌑', title: '黑色星期一',
    text: '1987年10月19日。道指一天跌了22.6%，史上最惨单日。你的券商电话占线，电视里专家说"金融体系可能崩溃"。',
    choices: [
      { label: '恐慌清仓，保命要紧', t: 'sellAll' },
      { label: '关掉电视装死 🙈', t: 'pass' },
      { label: '别人恐惧我贪婪，抄底大盘', t: 'buy', name: 'SPY 标普指数', profile: 'index', path: [-5, 6, 4, 3, 2] },
    ],
  },
  {
    id: 'dotcom', date: '1999-11', emoji: '🌐', title: '互联网，永不眠', moon: true,
    text: '1999年底。你邻居的猫都在炒网络股。Pets.com的广告登上了超级碗，任何名字带".com"的公司上市就翻倍。这次不一样！',
    choices: [
      { label: '梭哈 Pets.com，互联网就是未来 🚀', t: 'buy', name: 'Pets.com', profile: 'meme', path: [20, 15, -10, -30, -40, -50, -60, -80] },
      { label: '买点思科，好歹是卖铲子的', t: 'buy', name: 'CSCO 思科', profile: 'tech', path: [15, 10, -5, -15, -20, -15, -10, -10, -8] },
      { label: '泡沫迟早要破，看戏 🍿', t: 'pass', fomoMood: -10 },
    ],
  },
  {
    id: 'nasdaqtop', date: '2000-03', emoji: '🔔', title: '纳指见顶 5048', requiresAny: true,
    text: '2000年3月10日，纳斯达克创下5048点历史新高。你的持仓涨疯了，出租车司机在给你荐股。山顶的钟声没人听得见。',
    choices: [
      { label: '落袋为安，全部清仓', t: 'sellAll' },
      { label: '才5048，目标10000 🚀', t: 'pass' },
    ],
  },
  {
    id: 'subprime', date: '2007-06', emoji: '🏠', title: '次贷？什么次贷', moon: true,
    text: '2007年。房价只涨不跌，你的理发师买了三套房。雷曼兄弟股价创新高，CEO说"最坏的时候已经过去"。',
    choices: [
      { label: '买雷曼兄弟，百年投行稳如狗', t: 'buy', name: 'LEH 雷曼兄弟', profile: 'value', path: [-5, -8, -10, -12, -15, -20, -25, -30, -30, -40, -50, -60, -80, -95, -100] },
      { label: '买大盘，跟着美国国运走', t: 'buy', name: 'SPY 标普指数', profile: 'index', path: [] },
      { label: '总觉得哪里不对劲，观望', t: 'pass', fomoMood: -6 },
    ],
  },
  {
    id: 'lehman', date: '2008-09', emoji: '💥', title: '雷曼倒闭',
    text: '2008年9月15日。158年历史的雷曼兄弟申请破产，员工抱着纸箱走出大楼。全球市场自由落体，你的账户每天开盘就是新低。',
    choices: [
      { label: '清仓！世界要完了', t: 'sellAll' },
      { label: '已经亏麻了，躺平死扛', t: 'pass' },
      { label: '危机就是机会，抄底', t: 'buy', name: 'SPY 标普指数', profile: 'index', path: [-17, -8, 1, -8, -11, 9, 9, 5, 7] },
    ],
  },
  {
    id: 'bottom666', date: '2009-03', emoji: '🧙', title: '世纪大底 666',
    text: '2009年3月，标普500跌到666点——魔鬼数字。所有人都说还要再跌一半，你的同事已经把401k全换成了现金。',
    choices: [
      { label: '富贵险中求，买入大盘', t: 'buy', name: 'SPY 标普指数', profile: 'index', path: [9, 5, 7, 7, 3, 4, -2, 6, 2, 3], flag: 'boughtBottom' },
      { label: '接刀子是会死的，观望', t: 'pass', flag: 'passedBottom', fomoMood: -5 },
    ],
  },
  {
    id: 'fbipo', date: '2012-05', emoji: '📘', title: 'Facebook IPO',
    text: '2012年5月。史上最大科技IPO，你抢到了打新额度。上市当天差点破发，媒体说"社交网络估值是个笑话"。',
    choices: [
      { label: '打新！十亿用户怎么输', t: 'buy', name: 'FB 脸书', profile: 'tech', path: [-15, -12, -10, 8, 5, 10, 6, 4, 8] },
      { label: '不碰IPO，老韭菜的自我修养', t: 'pass' },
    ],
  },
  {
    id: 'btc19k', date: '2017-12', emoji: '🪙', title: 'BTC $19,800', moon: true,
    text: '2017年12月。比特币逼近2万美元，你十年没联系的表弟发消息问你怎么开户。电视里在讨论"区块链改变世界"。',
    choices: [
      { label: '上车！数字黄金 🚀', t: 'buy', name: 'BTC 比特币', profile: 'crypto', path: [-25, -35, -10, -15, 5, -20, -10, -8] },
      { label: '表弟都进场了，该跑了', t: 'pass', fomoMood: -8 },
    ],
  },
  {
    id: 'btc3k', date: '2018-12', emoji: '🥶', title: '币圈寒冬',
    text: '2018年底。比特币从2万跌到3千，表弟把你拉黑了。论坛里一片"区块链已死"，矿机按斤甩卖。',
    choices: [
      { label: '别人埋葬时我进场', t: 'buy', name: 'BTC 比特币', profile: 'crypto', path: [-8, 10, 12, 25, 30, -10, 5, 8] },
      { label: '死猫也会反弹，但我不接', t: 'pass' },
    ],
  },
  {
    id: 'covideve', date: '2020-02', emoji: '🦠', title: '就是个流感',
    text: '2020年2月。新闻里有个病毒的事，但股市还在创新高。专家说"对经济影响有限"，你的持仓岁月静好。',
    choices: [
      { label: '不对劲，全部清仓避险', t: 'sellAll', flag: 'soldPreCovid' },
      { label: '就是个流感，拿稳', t: 'pass' },
      { label: '跌了？那是黄金坑，加仓', t: 'buy', name: 'SPY 标普指数', profile: 'index', path: [-12, 13, 5, 2, 6, 6] },
    ],
  },
  {
    id: 'meltdown', date: '2020-03', emoji: '⛔', title: '一个月四次熔断',
    text: '2020年3月。巴菲特说他活了89年也没见过这场面，然后市场又熔断了两次。原油在跌，黄金在跌，连国债都在跌。',
    choices: [
      { label: '抄底！联储会救市的', t: 'buy', name: 'SPY 标普指数', profile: 'index', path: [13, 5, 2, 6, 6, 4, -3, 8], flag: 'boughtCovidBottom' },
      { label: '清仓，现金为王', t: 'sellAll' },
      { label: '卸载APP，装死 🙈', t: 'pass' },
    ],
  },
  {
    id: 'negoil', date: '2020-04', emoji: '🛢️', title: '原油 -$37',
    text: '2020年4月20日。原油期货收于每桶负37美元——卖家倒贴钱求你把油拉走。你盯着那个负号看了十分钟。',
    choices: [
      { label: '油价不可能一直是负的，买原油基金', t: 'buy', name: 'USO 原油基金', profile: 'meme', path: [-35, 15, 10, 5, 3] },
      { label: '这市场疯了，不碰', t: 'pass' },
    ],
  },
  {
    id: 'tsla2020', date: '2020-08', emoji: '🔋', title: '特斯拉拆股狂奔', moon: true,
    text: '2020年8月。特斯拉宣布1拆5，股价像没有明天一样涨。多头说它是科技公司，空头已经亏掉了三套房。',
    choices: [
      { label: '信仰充值 TSLA 🚀', t: 'buy', name: 'TSLA 特斯拉', profile: 'tech', path: [50, -14, -10, 40, 24, 12, -15, -11, 6] },
      { label: '市盈率1000倍？告辞', t: 'pass', fomoMood: -10 },
    ],
  },
  {
    id: 'gme1', date: '2021-01', emoji: '🎮', title: 'GME 大逼空', moon: true,
    text: '2021年1月。WSB发现游戏驿站空头仓位140%，散户们喊着"他们做空了不存在的股票"。GME从$20涨到$65，咆哮小猫每天直播加仓。',
    choices: [
      { label: '猩猩集合！买入GME 🚀🦍', t: 'buy', name: 'GME 游戏驿站', profile: 'meme', path: [320], flag: 'gmeIn' },
      { label: '这是赌场不是投资，看戏 🍿', t: 'pass', fomoMood: -12 },
    ],
  },
  {
    id: 'gme2', date: '2021-02', emoji: '🔌', title: '券商拔网线', requires: 'GME 游戏驿站',
    text: 'GME冲到$483，然后券商突然禁止买入只许卖出。国会要开听证会了，但你的持仓正在每小时-20%。钻石手还是跑？',
    choices: [
      { label: '落袋为安，这波血赚', t: 'sell', name: 'GME 游戏驿站' },
      { label: '💎🙌 死拿，星辰大海', t: 'pathSet', name: 'GME 游戏驿站', path: [-60, -30, 12, 8, 150, -27, -12, 5, 3] },
    ],
  },
  {
    id: 'doge1', date: '2021-02', emoji: '🐕', title: 'DOGE 起飞', moon: true, requiresNot: 'GME 游戏驿站',
    text: '2021年2月。某电动车首富连发五条狗狗币推特，DOGE一周涨了100%。一个玩笑币的市值超过了福特汽车。',
    choices: [
      { label: '这是人民的货币 🚀🐕', t: 'buy', name: 'DOGE 狗狗币', profile: 'crypto', path: [50, 80, 120, -20], flag: 'dogeIn' },
      { label: '笑话币而已，不碰', t: 'pass', fomoMood: -8 },
    ],
  },
  {
    id: 'doge2', date: '2021-05', emoji: '🎤', title: '首富上SNL', requires: 'DOGE 狗狗币',
    text: '首富要上周六夜现场了，全币圈屏息以待。"狗狗币之父"亲自带货，还能更利好吗？（注：利好出尽是利空）',
    choices: [
      { label: '见好就收，节目开播前卖掉', t: 'sell', name: 'DOGE 狗狗币' },
      { label: 'To the moon！看完节目再说 🚀', t: 'pathSet', name: 'DOGE 狗狗币', path: [-40, -30, -15, -10, -8, -12] },
    ],
  },
  {
    id: 'everytop', date: '2021-11', emoji: '🎆', title: '万物之巅',
    text: '2021年11月。NFT头像卖几百万美元，方舟女舵手封神，你没听说过的SPAC都在涨。历史顶部的空气闻起来是香槟味的。',
    choices: [
      { label: '太疯了，清仓离场', t: 'sellAll' },
      { label: '梭哈创新ETF，未来已来', t: 'buy', name: 'ARKK 方舟创新', profile: 'meme', path: [-13, -20, -25, -10, -25, -20, 5, -10] },
      { label: '继续持有，牛市不言顶', t: 'pass' },
    ],
  },
  {
    id: 'luna', date: '2022-04', emoji: '🌕', title: 'LUNA：算法稳定币之王', moon: true,
    text: '2022年4月。LUNA市值前十，锚定协议给20%年化活期。质疑的人被嘲笑"看不懂新金融"。这么大的盘子，能出什么事？',
    choices: [
      { label: '20%年化不要白不要 🚀', t: 'buy', name: 'LUNA', profile: 'crypto', path: [-15, -99.9], flag: 'lunaIn' },
      { label: '算法稳定币=永动机，跑', t: 'pass', fomoMood: -6 },
    ],
  },
  {
    id: 'ftx', date: '2022-09', emoji: '🏦', title: 'FTX：币圈摩根',
    text: '2022年9月。卷发慈善家的FTX是币圈最后的白衣骑士，到处收购暴雷同行。FTX理财给8%年化，超级碗广告都打了，还能跑路不成？',
    choices: [
      { label: '现金全存FTX理财，躺赚8%', t: 'ftxDeposit' },
      { label: 'Not your keys, not your coins', t: 'pass', flag: 'ftxDodged' },
    ],
  },
  {
    id: 'ftxboom', date: '2022-11', emoji: '🕳️', title: 'FTX 暴雷', requiresFlag: 'ftxIn',
    text: '2022年11月。一篇爆料文章，三天挤兑，FTX申请破产。你点开APP，提现按钮是灰色的。客服没有回复。客服永远不会回复了。',
    choices: [
      { label: '……', t: 'die', cause: 'ftx' },
    ],
  },
  {
    id: 'svb', date: '2023-03', emoji: '🏃', title: 'SVB 48小时倒闭',
    text: '2023年3月。硅谷银行48小时内被挤兑到倒闭，推特上人人都在教你"什么是久期错配"。区域银行股集体跳水。',
    choices: [
      { label: '银行股超跌，富贵险中求', t: 'buy', name: 'KRE 区域银行ETF', profile: 'value', path: [-25, -8, 5, 4, 3, 6, 4] },
      { label: '金融股的雷看不清，躲开', t: 'pass' },
    ],
  },
  {
    id: 'nvda', date: '2023-05', emoji: '🤖', title: 'NVDA：AI 时代开幕', moon: true,
    text: '2023年5月24日。英伟达财报指引炸裂，盘后+24%。黄仁勋说"AI的iPhone时刻到了"。空头说估值疯了——他们之后两年每天都这么说。',
    choices: [
      { label: '全村的希望，上车 🚀', t: 'buy', name: 'NVDA 英伟达', profile: 'tech', path: [36, 12, -6, 2, -9, 15, 11, 7, 24, 5, 14, 4] },
      { label: '涨这么多了，等回调再买', t: 'pass', fomoMood: -12 },
    ],
  },
  {
    id: 'carry', date: '2024-08', emoji: '🇯🇵', title: '8·5 全球大跳水',
    text: '2024年8月5日。日元套息交易崩了，日经单日-12%创历史，恐慌指数一夜翻三倍。盘前美股期货全线深红。',
    choices: [
      { label: '历史经验：恐慌日抄底', t: 'buy', name: 'SPY 标普指数', profile: 'index', path: [6, 4, 2, -1, 5, 3] },
      { label: '先清仓，看不懂的雷别接', t: 'sellAll' },
      { label: '装死，反正是套息的事', t: 'pass' },
    ],
  },
  {
    id: 'deepseek', date: '2025-01', emoji: '🐋', title: 'DeepSeek 之夜', requires: 'NVDA 英伟达',
    text: '2025年1月27日。一个中国AI模型说自己只花了几百万美元训练，NVDA单日-17%，蒸发5890亿美元——人类史上最大单日市值蒸发。',
    choices: [
      { label: '算力叙事完了，清仓NVDA', t: 'sell', name: 'NVDA 英伟达' },
      { label: 'Jevons悖论！需求只会更大 💎', t: 'pathSet', name: 'NVDA 英伟达', path: [-17, 5, 8, -15, 20, 10, 5, 4] },
    ],
  },
  {
    id: 'deepseek2', date: '2025-01', emoji: '🐋', title: 'DeepSeek 之夜', requiresNot: 'NVDA 英伟达',
    text: '2025年1月27日。一个中国AI模型引发算力恐慌，NVDA单日-17%。你没有持仓，但黄金坑的味道飘过来了。',
    choices: [
      { label: '恐慌就是机会，抄底NVDA', t: 'buy', name: 'NVDA 英伟达', profile: 'tech', path: [-10, 8, -20, 25, 12, 6, 4] },
      { label: 'AI叙事见顶了，不接', t: 'pass' },
    ],
  },
  {
    id: 'tariff', date: '2025-04', emoji: '📜', title: '关税风暴',
    text: '2025年4月。新关税表一公布，标普两天跌掉10%，全球供应链原地宕机。社交媒体上一半人喊大萧条，一半人喊抄底。',
    choices: [
      { label: '政策市，跌出来的都是机会', t: 'buy', name: 'SPY 标普指数', profile: 'index', path: [12, 8, 3, 2, 4] },
      { label: '恐慌清仓，落袋为安', t: 'sellAll' },
      { label: '把手机扔进抽屉 🙈', t: 'pass' },
    ],
  },
];

// ============ 常青事件（任意年代随机触发） ============
const EVERGREEN = [
  {
    id: 'earnings', emoji: '📊', title: '财报赌局', requiresAny: true,
    text: '你的持仓明天盘后出财报。论坛上多空吵成一团，期权市场隐含波动率拉满。赌一把吗？',
    choices: [
      { label: '加仓赌财报，富贵险中求', t: 'gamble' },
      { label: '财报夜从不赌，睡觉', t: 'pass' },
    ],
  },
  {
    id: 'kol', emoji: '📣', title: '大V喊单', moon: true,
    text: '你关注三年的财经大V突然发车："重大利好，这只票我看三倍，跟不跟随意。" 评论区已经晒出了成交截图。',
    choices: [
      { label: '大V从没让我失望过，冲 🚀', t: 'buyRand', name: '大V推荐的妖股', profile: 'meme' },
      { label: '让大V先富起来吧', t: 'pass', fomoMood: -4 },
    ],
  },
  {
    id: 'layoff', emoji: '📦', title: '公司裁员',
    text: '周一早上，全员邮件："组织架构优化"。HR的会议邀请出现在了你的日历上。',
    choices: [
      { label: '打开会议链接……', t: 'layoff' },
    ],
  },
  {
    id: 'carbreak', emoji: '🚗', title: '车坏了',
    text: '变速箱发出了临终的声音。修车师傅看了一眼，报价$3,000，"不修也行，看你走运不走运。"',
    choices: [
      { label: '修！（-$3,000）', t: 'cash', amt: -3000 },
    ],
  },
  {
    id: 'wedding', emoji: '💍', title: '人生大事', minCash: 30000,
    text: '你求婚成功了！婚礼+蜜月预算$20,000。对象问："你股票账户里不是有钱吗？"',
    choices: [
      { label: '办！钱再赚就有（-$20,000）', t: 'cash', amt: -20000, mood: 15 },
    ],
  },
  {
    id: 'parents', emoji: '👨‍👩‍👦', title: '家庭聚餐',
    text: '饭桌上，你爸放下筷子："你那个股票，现在怎么样了？" 全家安静下来看着你。',
    choices: [
      { label: '"还……还行。"（扯开话题）', t: 'mood', amt: -5 },
    ],
  },
  {
    id: 'statement', emoji: '✉️', title: '对账单',
    text: '券商寄来了年度对账单。你盯着信封看了很久，在拆与不拆之间反复横跳。',
    choices: [
      { label: '拆开面对现实', t: 'statement' },
      { label: '塞进抽屉，眼不见为净', t: 'mood', amt: -2 },
    ],
  },
];

// ============ 结局称号 ============
// 按优先级从上到下匹配，第一个命中的就是你的称号
const TITLES = [
  { id: 'ftx',      emoji: '🏦', name: 'FTX储户',          en: 'The FTX Depositor',      rarity: '罕见',  cond: s => s.deathCause === 'ftx' },
  { id: 'luna',     emoji: '🕯️', name: 'LUNA烈士',         en: 'LUNA Martyr',            rarity: '罕见',  cond: s => s.flags.lunaWiped },
  { id: 'kitten',   emoji: '🐱', name: '下一个咆哮小猫',    en: 'The Next Roaring Kitten', rarity: '史诗',  cond: s => s.flags.gmeSoldHigh },
  { id: 'survivor', emoji: '👑', name: '全场最苟',          en: 'Survived It All',        rarity: '传说',  cond: s => s.won && s.entryYear <= 1990 },
  { id: 'uninstall',emoji: '📱', name: '卸载侠',            en: 'The Uninstaller',        rarity: '常见',  cond: s => s.deathCause === 'mood' },
  { id: 'indexchad',emoji: '🐢', name: '无聊指数侠',        en: 'Boring Index Chad',      rarity: '罕见',  cond: s => s.won && s.stats.buys > 0 && s.stats.onlyIndex },
  { id: 'diamond',  emoji: '💎', name: '钻石手传说',        en: 'Diamond Hands Legend',   rarity: '稀有',  cond: s => s.flags.diamondRecover },
  { id: 'regret',   emoji: '🧙', name: '穿越者之憾',        en: "Time Traveler's Regret", rarity: '罕见',  cond: s => !s.won && s.flags.passedBottom },
  { id: 'paper',    emoji: '🧻', name: '纸手皮特',          en: 'Paper Hands Pete',       rarity: '常见',  cond: s => s.stats.sells >= 5 },
  { id: 'nugget',   emoji: '🍟', name: '鸡块套餐户',        en: 'McNugget Portfolio',     rarity: '常见',  cond: s => !s.won && s.netWorth() < 50 },
  { id: 'bagholder',emoji: '🥡', name: '认证接盘侠',        en: 'Certified Bagholder',    rarity: '常见',  cond: s => !s.won && s.stats.allIns > 0 },
  { id: 'holding',  emoji: '🦺', name: '仍在场内',          en: 'Still Holding',          rarity: '常见',  cond: s => s.won },
  { id: 'leek',     emoji: '🌱', name: '退休韭菜',          en: 'Retired Leek',           rarity: '常见',  cond: () => true },
];

const DEATH_TEXT = {
  bankrupt: '你的净资产已经撑不起下个月的房租。你搬进了麦当劳，开始研究哪款套餐性价比最高。',
  mood: '凌晨三点，你盯着账户看了最后一眼，长按图标，卸载了券商APP。从此你的人生只有指数基金定投和早睡。',
  ftx: '你的资产还在FTX里。理论上。法律意义上。在破产清算的第七顺位债权人名单上。',
};
