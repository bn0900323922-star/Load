import { BrowserHistoryItem } from '../types';

const now = Date.now();
const min = 60 * 1000;
const hour = 60 * min;
const day = 24 * hour;

export const INITIAL_BROWSER_HISTORY: BrowserHistoryItem[] = [
  {
    id: 'bh_1',
    title: '黑曜石与925银手工包镶耳饰日常养护要点 - 工艺志',
    domain: 'craft-journal.local',
    category: '手工',
    visitedAt: now - 35 * min,
    durationLabel: '4m12s',
    summary: '天然黑曜石硬度较高但怕骤冷骤热与强酸洗液，佩戴后可用软麂皮轻轻擦拭银托氧化层。',
    content:
      '黑曜石属于天然火山玻璃，表面温润深邃。日常佩戴耳钉时，洗漱或喷洒香水前建议先取下，避免酒精与香精附着在925银戒托缝隙。\n\n若银饰局部微微变暗，只需使用干燥擦银布顺同一方向轻拭即可恢复质感，切忌长时间浸泡在超声波清洗槽中。',
  },
  {
    id: 'bh_2',
    title: '本周南城强对流阵雨预报与夜间气温走势 - 气象台',
    domain: 'weather.southcity',
    category: '气象',
    visitedAt: now - 2 * hour,
    durationLabel: '1m50s',
    summary: '傍晚至凌晨局部仍有分散小雨，空气湿度 82%，夜归建议携带长柄防风伞并加一件针织开衫。',
    content:
      '受暖湿气流交汇影响，今日 19:00 后南城老街及学园东区将出现间歇性细雨，风力 3~4 级，最低气温 14°C。\n\n预计明日上午十点前后云层散开，路面湿滑请注意青石板路段积水。',
  },
  {
    id: 'bh_3',
    title: '为什么金属质感与极简留白界面能降低夜间视觉疲劳 - 设计周刊',
    domain: 'ux-notes.org',
    category: '阅读',
    visitedAt: now - 4 * hour,
    durationLabel: '6m08s',
    summary: '低饱和中性灰底色配合高对比单层排版，能让移动端阅读保持更长时间的专注而不刺眼。',
    content:
      '夜间使用手机时，过多高饱和渐变与密集徽章会分散注意力。采用纸感浅灰作为画布、仅在核心按钮使用纯黑或低明度强调色，能够让文字本身成为唯一的视觉焦点。',
  },
  {
    id: 'bh_4',
    title: '圣安德鲁学园文化祭后勤值班表与礼堂钥匙借还规范 - 校园内网',
    domain: 'intranet.academy',
    category: '校园',
    visitedAt: now - 1 * day - 2 * hour,
    durationLabel: '3m25s',
    summary: '艺术楼画室及天台铁门晚间 21:30 统一落锁，借用钥匙需在学生会值班台登记学号与归还时间。',
    content:
      '各社团负责人请注意：文化祭撤场期间，礼堂音响设备需断电后罩防尘布；天台区域非开放时段严禁私自逗留，如需借用天台取景或搬运道具，请提前向学生会提交书面申请并由值班干部签字。',
  },
  {
    id: 'bh_5',
    title: '平底玉子烧锅怎么控制火候才能做到嫩滑不焦边 - 厨房实验室',
    domain: 'kitchen-lab.cn',
    category: '料理',
    visitedAt: now - 1 * day - 6 * hour,
    durationLabel: '5m15s',
    summary: '锅底先刷薄油擦拭多余油渍，全程保持中小火，蛋液分三次卷起前离火十秒是防焦关键。',
    content:
      '厚蛋烧容易煎糊，往往是因为第一层蛋液还未定型时锅底温度过高。建议打蛋时加入一勺昆布高汤与少许味淋，过筛一次消除大气泡。\n\n每次倒蛋液前将锅抬起离开炉火三秒，听到轻微嘶声再放回推卷，成品色泽就会均匀金黄。',
  },
  {
    id: 'bh_6',
    title: '视觉小说里的“本地存档回滚”与唯一随机种子机制解析 - 技术随笔',
    domain: 'dev-archive.io',
    category: '技术',
    visitedAt: now - 2 * day - 1 * hour,
    durationLabel: '8m40s',
    summary: '当游戏在底层写入独立持久化标识后，即便重启新周目，也能通过读取本地校验文件复原记忆状态。',
    content:
      '常规单机 AVG 的读档只重置当前剧情指针，而 Meta 叙事作品常将部分变量写入全局持久化存储（Persistent Data）。这解释了为什么即便玩家删档重开，角色依然能够识别系统用户名与上一轮的选择轨迹。',
  },
  {
    id: 'bh_7',
    title: '雪松、冷薄荷与白茶调室内香薰的挥发时间对比 - 生活志',
    domain: 'scent-note.com',
    category: '生活',
    visitedAt: now - 2 * day - 5 * hour,
    durationLabel: '3m55s',
    summary: '前调薄荷清凉透彻但挥发较快，与冷杉木或白茶基调复配后能维持整晚柔和的洁净气息。',
    content:
      '相比甜腻的果香，带有少量青草与薄荷清冽感的木质调更适合放在客厅或书桌旁，不会干扰夜间睡眠与专注思考。',
  },
  {
    id: 'bh_8',
    title: '旧书修补常用的牛皮纸胶带与无酸衬纸怎么选 - 装帧社',
    domain: 'bookbind.org',
    category: '阅读',
    visitedAt: now - 3 * day,
    durationLabel: '7m02s',
    summary: '透明塑料胶带多年后会发黄变脆并腐蚀书页，修补珍藏书脊务必使用可逆的无酸书背纸。',
    content:
      '修复年代较久的书刊时，先用软毛刷清理书脊灰尘，再用小麦淀粉糊配合薄绵纸加固脱胶处，干燥压平一夜即可恢复翻阅手感。',
  },
];
