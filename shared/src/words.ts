import type { WordPair } from "./types.js";

/**
 * 内置词库。两个词越像，越考验描述功力。
 * 分类只用于展示，不向玩家泄露具体词对。
 */
export const WORD_PAIRS: readonly WordPair[] = [
  // 吃喝
  { id: "food-01", category: "吃喝", civilian: "可乐", undercover: "雪碧" },
  { id: "food-02", category: "吃喝", civilian: "包子", undercover: "饺子" },
  { id: "food-03", category: "吃喝", civilian: "火锅", undercover: "麻辣烫" },
  { id: "food-04", category: "吃喝", civilian: "奶茶", undercover: "咖啡" },
  { id: "food-05", category: "吃喝", civilian: "蛋糕", undercover: "面包" },
  { id: "food-06", category: "吃喝", civilian: "西瓜", undercover: "哈密瓜" },
  { id: "food-07", category: "吃喝", civilian: "薯条", undercover: "薯片" },
  { id: "food-08", category: "吃喝", civilian: "泡面", undercover: "挂面" },
  { id: "food-09", category: "吃喝", civilian: "煎饼", undercover: "手抓饼" },
  { id: "food-10", category: "吃喝", civilian: "冰淇淋", undercover: "雪糕" },
  { id: "food-11", category: "吃喝", civilian: "豆浆", undercover: "牛奶" },
  { id: "food-12", category: "吃喝", civilian: "烧烤", undercover: "铁板烧" },
  { id: "food-13", category: "吃喝", civilian: "汤圆", undercover: "元宵" },
  { id: "food-14", category: "吃喝", civilian: "粽子", undercover: "糯米鸡" },
  { id: "food-15", category: "吃喝", civilian: "蛋挞", undercover: "布丁" },
  { id: "food-16", category: "吃喝", civilian: "柠檬水", undercover: "苏打水" },
  { id: "food-17", category: "吃喝", civilian: "辣条", undercover: "肉脯" },
  { id: "food-18", category: "吃喝", civilian: "老干妈", undercover: "番茄酱" },
  { id: "food-19", category: "吃喝", civilian: "小笼包", undercover: "灌汤包" },
  { id: "food-20", category: "吃喝", civilian: "烤冷面", undercover: "炒凉粉" },

  // 日用
  { id: "life-01", category: "日用", civilian: "牙刷", undercover: "牙膏" },
  { id: "life-02", category: "日用", civilian: "拖鞋", undercover: "凉鞋" },
  { id: "life-03", category: "日用", civilian: "雨伞", undercover: "雨衣" },
  { id: "life-04", category: "日用", civilian: "眼镜", undercover: "墨镜" },
  { id: "life-05", category: "日用", civilian: "口罩", undercover: "围巾" },
  { id: "life-06", category: "日用", civilian: "枕头", undercover: "抱枕" },
  { id: "life-07", category: "日用", civilian: "菜刀", undercover: "剪刀" },
  { id: "life-08", category: "日用", civilian: "手表", undercover: "手环" },
  { id: "life-09", category: "日用", civilian: "钱包", undercover: "卡包" },
  { id: "life-10", category: "日用", civilian: "钥匙", undercover: "门卡" },
  { id: "life-11", category: "日用", civilian: "洗衣机", undercover: "洗碗机" },
  { id: "life-12", category: "日用", civilian: "沙发", undercover: "床垫" },
  { id: "life-13", category: "日用", civilian: "电风扇", undercover: "空调" },
  { id: "life-14", category: "日用", civilian: "热水壶", undercover: "保温杯" },
  { id: "life-15", category: "日用", civilian: "电梯", undercover: "扶梯" },
  { id: "life-16", category: "日用", civilian: "明信片", undercover: "贺卡" },
  { id: "life-17", category: "日用", civilian: "沐浴露", undercover: "洗发水" },
  { id: "life-18", category: "日用", civilian: "纸巾", undercover: "湿巾" },
  { id: "life-19", category: "日用", civilian: "台灯", undercover: "落地灯" },
  { id: "life-20", category: "日用", civilian: "插座", undercover: "充电宝" },

  // 出行
  { id: "travel-01", category: "出行", civilian: "地铁", undercover: "公交" },
  { id: "travel-02", category: "出行", civilian: "单车", undercover: "摩托" },
  { id: "travel-03", category: "出行", civilian: "高铁", undercover: "飞机" },
  { id: "travel-04", category: "出行", civilian: "机场", undercover: "火车站" },
  { id: "travel-05", category: "出行", civilian: "导航", undercover: "地图" },
  { id: "travel-06", category: "出行", civilian: "行李箱", undercover: "双肩包" },
  { id: "travel-07", category: "出行", civilian: "酒店", undercover: "民宿" },
  { id: "travel-08", category: "出行", civilian: "自驾", undercover: "打车" },
  { id: "travel-09", category: "出行", civilian: "护照", undercover: "签证" },
  { id: "travel-10", category: "出行", civilian: "海边", undercover: "湖边" },

  // 人物
  { id: "people-01", category: "人物", civilian: "班主任", undercover: "校长" },
  { id: "people-02", category: "人物", civilian: "医生", undercover: "护士" },
  { id: "people-03", category: "人物", civilian: "警察", undercover: "保安" },
  { id: "people-04", category: "人物", civilian: "程序员", undercover: "产品经理" },
  { id: "people-05", category: "人物", civilian: "主播", undercover: "记者" },
  { id: "people-06", category: "人物", civilian: "外卖员", undercover: "快递员" },
  { id: "people-07", category: "人物", civilian: "歌手", undercover: "演员" },
  { id: "people-08", category: "人物", civilian: "魔术师", undercover: "小丑" },
  { id: "people-09", category: "人物", civilian: "厨师", undercover: "服务员" },
  { id: "people-10", category: "人物", civilian: "宇航员", undercover: "飞行员" },
  { id: "people-11", category: "人物", civilian: "侦探", undercover: "间谍" },
  { id: "people-12", category: "人物", civilian: "理发师", undercover: "化妆师" },
  { id: "people-13", category: "人物", civilian: "房东", undercover: "中介" },
  { id: "people-14", category: "人物", civilian: "班长", undercover: "课代表" },

  // 影视与游戏
  { id: "story-01", category: "影视", civilian: "哈利·波特", undercover: "伏地魔" },
  { id: "story-02", category: "影视", civilian: "蜘蛛侠", undercover: "蝙蝠侠" },
  { id: "story-03", category: "影视", civilian: "甄嬛", undercover: "如懿" },
  { id: "story-04", category: "影视", civilian: "林黛玉", undercover: "薛宝钗" },
  { id: "story-05", category: "影视", civilian: "奥特曼", undercover: "小怪兽" },
  { id: "story-06", category: "影视", civilian: "灰太狼", undercover: "红太狼" },
  { id: "story-07", category: "影视", civilian: "葫芦娃", undercover: "哪吒" },
  { id: "story-08", category: "影视", civilian: "孙悟空", undercover: "猪八戒" },
  { id: "story-09", category: "影视", civilian: "白雪公主", undercover: "灰姑娘" },
  { id: "story-10", category: "影视", civilian: "柯南", undercover: "金田一" },
  { id: "story-11", category: "游戏", civilian: "王者荣耀", undercover: "和平精英" },
  { id: "story-12", category: "游戏", civilian: "我的世界", undercover: "泰拉瑞亚" },
  { id: "story-13", category: "游戏", civilian: "俄罗斯方块", undercover: "消消乐" },
  { id: "story-14", category: "游戏", civilian: "狼人杀", undercover: "剧本杀" },

  // 地点
  { id: "place-01", category: "地点", civilian: "电影院", undercover: "剧院" },
  { id: "place-02", category: "地点", civilian: "图书馆", undercover: "书店" },
  { id: "place-03", category: "地点", civilian: "健身房", undercover: "操场" },
  { id: "place-04", category: "地点", civilian: "游泳池", undercover: "海滩" },
  { id: "place-05", category: "地点", civilian: "游乐园", undercover: "动物园" },
  { id: "place-06", category: "地点", civilian: "教室", undercover: "办公室" },
  { id: "place-07", category: "地点", civilian: "厨房", undercover: "餐厅" },
  { id: "place-08", category: "地点", civilian: "商场", undercover: "超市" },
  { id: "place-09", category: "地点", civilian: "医院", undercover: "药店" },
  { id: "place-10", category: "地点", civilian: "演唱会", undercover: "音乐节" },

  // 动物
  { id: "animal-01", category: "动物", civilian: "老虎", undercover: "狮子" },
  { id: "animal-02", category: "动物", civilian: "金鱼", undercover: "锦鲤" },
  { id: "animal-03", category: "动物", civilian: "仓鼠", undercover: "兔子" },
  { id: "animal-04", category: "动物", civilian: "青蛙", undercover: "蟾蜍" },
  { id: "animal-05", category: "动物", civilian: "企鹅", undercover: "海豚" },
  { id: "animal-06", category: "动物", civilian: "蝴蝶", undercover: "蜜蜂" },
  { id: "animal-07", category: "动物", civilian: "松鼠", undercover: "花栗鼠" },
  { id: "animal-08", category: "动物", civilian: "猫", undercover: "狗" },

  // 日常
  { id: "daily-01", category: "日常", civilian: "初恋", undercover: "暗恋" },
  { id: "daily-02", category: "日常", civilian: "加班", undercover: "熬夜" },
  { id: "daily-03", category: "日常", civilian: "双十一", undercover: "618" },
  { id: "daily-04", category: "日常", civilian: "暑假", undercover: "寒假" },
  { id: "daily-05", category: "日常", civilian: "微信", undercover: "QQ" },
  { id: "daily-06", category: "日常", civilian: "朋友圈", undercover: "微博" },
  { id: "daily-07", category: "日常", civilian: "剪刀石头布", undercover: "猜拳" },
  { id: "daily-08", category: "日常", civilian: "做梦", undercover: "幻想" },
  { id: "daily-09", category: "日常", civilian: "迟到", undercover: "早退" },
  { id: "daily-10", category: "日常", civilian: "相亲", undercover: "约会" },
  { id: "daily-11", category: "日常", civilian: "团建", undercover: "军训" },
  { id: "daily-12", category: "日常", civilian: "考试", undercover: "作业" },
  { id: "daily-13", category: "日常", civilian: "自拍", undercover: "合影" },
  { id: "daily-14", category: "日常", civilian: "闹钟", undercover: "提醒" },
  { id: "daily-15", category: "日常", civilian: "红包", undercover: "礼物" },
  { id: "daily-16", category: "日常", civilian: "健身房打卡", undercover: "早起打卡" }
];

export const WORD_CATEGORIES: readonly string[] = Array.from(
  new Set(WORD_PAIRS.map((pair) => pair.category))
);

/** 随机抽取一组词；可排除上一局用过的词，避免连续重复。 */
export function randomWordPair(excludeId?: string): WordPair {
  const pool = excludeId ? WORD_PAIRS.filter((pair) => pair.id !== excludeId) : WORD_PAIRS;
  const fallback = WORD_PAIRS[0];
  if (!fallback) throw new Error("词库为空");
  if (pool.length === 0) return fallback;
  return pool[Math.floor(Math.random() * pool.length)] ?? fallback;
}

export function findWordPair(id: string): WordPair | undefined {
  return WORD_PAIRS.find((pair) => pair.id === id);
}
