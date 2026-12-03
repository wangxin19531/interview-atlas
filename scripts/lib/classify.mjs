/**
 * 规则式分类器：根据题目标题与来源分类上下文，推断技术方向、归类、题型与标签。
 * 纯规则、零依赖、可解释——便于后续人工校正与规则迭代。
 */

const RULES = [
  { direction: 'React', category: '前端开发', keywords: ['react', 'hooks', 'useeffect', 'usestate', 'redux', '虚拟dom'] },
  { direction: 'Vue', category: '前端开发', keywords: ['vue', 'nexttick', 'vuex', '组建', '双向绑定', '响应式'] },
  { direction: 'TypeScript', category: '前端开发', keywords: ['typescript', '泛型', '类型体操', 'interface'] },
  { direction: 'JavaScript', category: '前端开发', keywords: ['javascript', 'ecmascript', 'jquery', '原型', '闭包', 'promise', 'async', 'await', '词法作用域', '变量作用域', '事件循环', '防抖函数', '节流函数', '垃圾回收', 'es6'] },
  { direction: 'CSS/HTML', category: '前端开发', keywords: ['css', 'html', 'h5', '小程序', '浮动', '选择器', 'flex', 'grid', '盒模型', '语义化', '重绘', '回流'] },
  { direction: 'Node.js', category: '前端开发', keywords: ['node', 'express', 'koa', 'npm'] },
  { direction: 'Java', category: '后端开发', keywords: ['java', 'jvm', 'spring', 'bean', 'ioc', 'aop', '多线程', '并发', '反射', '垃圾回收机制'] },
  { direction: 'Go', category: '后端开发', keywords: ['golang', 'go语言', 'goroutine', 'channel'] },
  { direction: '数据库', category: '数据库与中间件', keywords: ['mysql', '数据库', 'sql', '索引', '事务', '锁'] },
  { direction: 'Redis', category: '数据库与中间件', keywords: ['redis', '缓存', '缓存穿透', '缓存雪崩'] },
  { direction: '消息队列', category: '数据库与中间件', keywords: ['kafka', 'rabbitmq', '消息队列', 'mq'] },
  { direction: '计算机网络', category: '计算机基础', keywords: ['http', 'https', 'tcp', 'udp', 'dns', 'cdn', '网络', '状态码', 'cookie'] },
  { direction: '操作系统', category: '计算机基础', keywords: ['操作系统', '进程', '线程', '内存', '虚拟内存', '死锁'] },
  { direction: '算法与数据结构', category: '算法与数据结构', keywords: ['算法', '链表', '二叉树', '排序', '动态规划', '双指针', '栈', '队列', '哈希表', '复杂度'] },
  { direction: '系统设计', category: '系统设计', keywords: ['系统设计', '高并发', '分布式', '秒杀', '限流', '负载均衡', '微服务'] },
  { direction: '通用能力', category: '通用能力', keywords: ['项目', '行为', '职业规划', '离职', '优缺点', 'star', '软技能'] },
]

const TYPE_RULES = [
  { type: '算法编程', keywords: ['算法', '实现', '编写', 'coding', 'leetcode', '手写'] },
  { type: '系统设计', keywords: ['设计一个', '如何设计', '架构', '系统设计'] },
  { type: '手写代码', keywords: ['手写', '实现一下', '请用代码'] },
  { type: '行为面试', keywords: ['你的项目', '职业规划', '为什么离职', '自我介绍', '优缺点'] },
]

const CATEGORY_BY_CONTEXT = [
  { category: '前端开发', keywords: ['前端', 'html', 'css', 'vue', 'react', 'node', 'javascript', '微信小程序', 'typescript', 'ios'] },
  { category: '后端开发', keywords: ['后端', 'java', 'python', 'golang', 'c++', 'php', 'linux'] },
  { category: '算法与数据结构', keywords: ['算法', '数据结构'] },
  { category: '数据库与中间件', keywords: ['数据库', 'mysql', 'redis', '中间件', 'mongodb'] },
  { category: '计算机基础', keywords: ['计算机基础', '网络', '操作系统'] },
  { category: '系统设计', keywords: ['系统设计', '分布式', '架构'] },
]

/** 关键词命中：英文短词用词边界匹配，避免 'js' 命中 'html' 之类的子串误判 */
function includesAny(text, keywords) {
  return keywords.some((word) => {
    if (/^[a-z0-9.]+$/.test(word)) {
      const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`).test(text)
    }
    return text.includes(word)
  })
}

/** 推断技术方向、归类、题型与标签 */
export function classify(title, context = '') {
  const text = `${title} ${context}`.toLowerCase()

  const directionRule = RULES.find((rule) => includesAny(text, rule.keywords))
  const contextRule = CATEGORY_BY_CONTEXT.find((rule) => includesAny(context.toLowerCase(), rule.keywords))
  const typeRule = TYPE_RULES.find((rule) => includesAny(text, rule.keywords))

  const direction = directionRule?.direction ?? '综合技术'
  const category = directionRule?.category ?? contextRule?.category ?? '计算机基础'
  const type = typeRule?.type ?? '技术问答'

  const tags = []
  if (directionRule) tags.push(directionRule.direction)
  for (const rule of RULES) {
    if (rule !== directionRule && includesAny(text, rule.keywords) && tags.length < 4) {
      tags.push(rule.direction)
    }
  }
  if (!tags.length) tags.push('高频考点')

  return { direction, category, type, tags: [...new Set(tags)].slice(0, 4) }
}

/** 推断难度：基于题目措辞的启发式规则 */
export function inferDifficulty(title) {
  const text = title.toLowerCase()
  if (includesAny(text, ['设计', '架构', '如何实现', '原理', '源码'])) return '困难'
  if (includesAny(text, ['区别', '作用', '是什么', '有哪些'])) return '基础'
  return '进阶'
}
