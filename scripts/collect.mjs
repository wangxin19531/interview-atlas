/**
 * 面试题采集主流程（零第三方依赖，Node 18+ 内置 fetch）。
 *
 * 支持的源类型：
 *  - github-markdown-list   ：分类标题 + 题目链接列表（如 CoderGuide README）
 *  - github-question-docs   ：从 README 自动发现题库文档，逐篇提取问句标题（如 JavaGuide）
 *
 * 合规约定：
 *  - 仅采集明确公开的 GitHub 开源题库；
 *  - 使用可识别的 User-Agent，源间限速；
 *  - 每条采集题记录来源 URL、许可与采集时间；
 *  - 采集题只保留题目本身，不转载、不编造答案，答案要点引导回原站查看。
 *
 * 用法：node scripts/collect.mjs [--dry-run]
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { cleanTitle, cleanParagraph } from './lib/clean.mjs'
import { classify, inferDifficulty } from './lib/classify.mjs'
import { dedupe } from './lib/dedupe.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const configPath = path.join(root, 'scripts', 'sources.json')
const bankPath = path.join(root, 'src', 'data', 'bank.json')
const dryRun = process.argv.includes('--dry-run')

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// CI 中由工作流注入内置 GITHUB_TOKEN：认证后限额 5000 次/小时，避免多源采集撞 60 次/小时的未认证上限
const githubToken = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || ''

// 本地缓存：避免 GitHub API 未认证限速（60 次/小时）中断采集；6 天后自动失效
const cacheDir = path.join(root, 'scripts', '.cache')
const CACHE_TTL_MS = 6 * 24 * 60 * 60 * 1000
const refreshCache = process.argv.includes('--refresh')
const cachePathFor = (url) => path.join(cacheDir, `${crypto.createHash('sha1').update(url).digest('hex')}.txt`)

/** 通过 GitHub API 获取文件内容（base64 解码），带超时与 UA；命中缓存时直接返回 */
async function fetchContent(url, config) {
  const cacheFile = cachePathFor(url)
  if (!refreshCache && fs.existsSync(cacheFile) && Date.now() - fs.statSync(cacheFile).mtimeMs < CACHE_TTL_MS) {
    return { text: fs.readFileSync(cacheFile, 'utf8'), sha: 'cache' }
  }

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), config.timeoutMs)
  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': config.userAgent,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(githubToken ? { Authorization: `Bearer ${githubToken}` } : {}),
      },
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const data = await response.json()
    if (typeof data.content !== 'string') throw new Error('响应缺少 content 字段')
    const decoded = Buffer.from(data.content.replace(/\s/g, ''), 'base64').toString('utf8')
    fs.mkdirSync(cacheDir, { recursive: true })
    fs.writeFileSync(cacheFile, decoded, 'utf8')
    return { text: decoded, sha: data.sha }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 解析「分类标题 + 题目链接列表」结构的 Markdown。
 * 例：#### Vue面试题  →  - [面试官：xxx？](https://...)
 */
export function parseMarkdownList(text, source, config, maxItems = config.maxItemsPerSource, defaultContext = '') {
  const lines = text.split('\n')
  const items = []
  let context = defaultContext

  for (const line of lines) {
    const heading = line.match(/^(#{3,6})\s+(.+)$/)
    if (heading) {
      context = cleanTitle(heading[2])
      continue
    }

    const linkMatch = line.match(/^\s*[-*+]\s+\[([^\]]+)\]\(([^)]+)\)/)
    if (linkMatch && items.length < maxItems) {
      const title = cleanTitle(linkMatch[1])
      const link = linkMatch[2]
      if (title.length < 6 || title.length > 120) continue
      if (!/^https?:\/\//.test(link)) continue
      items.push({ title, link, context })
      continue
    }

    const plainMatch = line.match(/^\s*面试官[:：]\s*(.+?)[？?]?\s*$/)
    if (plainMatch && items.length < maxItems) {
      const title = cleanTitle(plainMatch[1])
      if (title.length >= 6 && title.length <= 120) {
        items.push({ title, link: source.pageUrl, context })
      }
    }
  }
  return items
}

/** 标题是否为面试题：问句、问答式措辞，或编程题常见的命令式表述 */
function isQuestionTitle(title) {
  if (title.length < 8 || title.length > 120) return false
  if (/[？?]\s*$/.test(title)) return true
  if (/^(什么是|为什么|如何|怎么|怎样|有哪些|哪些|介绍|说说|讲讲|谈谈|简述|列举|是否|能否|请问)/.test(title)) return true
  if (/(是什么|有什么区别|有何区别|有哪些|怎么实现|如何实现|如何使用|怎么做|如何理解|一样吗|安全吗)/.test(title)) return true
  // SQL / 编程题：检索所有列、统计订单数量、编写 SQL 语句……
  return /^(检索|查询|返回|列出|统计|找出|编写|显示|更新|删除|插入|创建|排序|过滤|分组|计算|获取|查找|筛选)/.test(title)
    || /(表中检索|检索所有|返回所有|查询所有)/.test(title)
}

/** 从 README 中发现题库文档（列表或表格链接均可，按文件名正则筛选） */
export function discoverDocs(text, source) {
  const pattern = new RegExp(source.docPattern, 'i')
  const docs = []
  const linkPattern = /\[([^\]]+)\]\(([^)]+\.md)(?:\s+"[^"]*")?\)/g
  const seen = new Set()
  for (const match of text.matchAll(linkPattern)) {
    const docPath = match[2].replace(/^\.\//, '')
    if (seen.has(docPath)) continue
    seen.add(docPath)
    if (source.excludeTitle && new RegExp(source.excludeTitle).test(cleanTitle(match[1]))) continue
    if (!pattern.test(docPath)) continue
    docs.push({
      path: docPath,
      title: cleanTitle(match[1]),
      url: `https://api.github.com/repos/${source.repo}/contents/${docPath}`,
      pageUrl: `https://github.com/${source.repo}/blob/${source.branch}/${docPath}`,
    })
    if (docs.length >= source.maxDocs) break
  }
  return docs
}

/** 从题库文档中提取问句标题；章节标题作为分类上下文 */
export function parseQuestionDoc(text, doc, maxItems) {
  const items = []
  let section = ''
  for (const line of text.split('\n')) {
    const h2 = line.match(/^##\s+(.+)$/)
    if (h2) {
      const title = cleanTitle(h2[1])
      // 部分文档用 ## 直接列问题（如 RabbitMQ），其余 ## 作为章节上下文
      if (isQuestionTitle(title) && items.length < maxItems) {
        items.push({ title, link: doc.pageUrl, context: [doc.title, section].filter(Boolean).join(' · ') })
      } else {
        section = title
      }
      continue
    }
    const heading = line.match(/^#{3,4}\s+(.+)$/)
    if (!heading) continue
    const title = cleanTitle(heading[1])
    if (!isQuestionTitle(title) || items.length >= maxItems) continue
    items.push({
      title,
      link: doc.pageUrl,
      context: [doc.title, section].filter(Boolean).join(' · '),
    })
  }
  return items
}

/** 将解析项转换为 Question 结构 */
function toQuestion(item, source, serial, now) {
  const { direction, category, type, tags } = classify(item.title, item.context)
  const link = item.link.startsWith('http') ? item.link : source.pageUrl
  return {
    id: `COL-${Date.now().toString(36).toUpperCase()}-${String(serial).padStart(3, '0')}`,
    title: item.title.endsWith('？') || item.title.endsWith('?') ? item.title : `${item.title}？`,
    company: '未标注',
    role: '通用开发岗',
    direction,
    year: new Date().getFullYear(),
    season: '持续更新',
    type,
    difficulty: inferDifficulty(item.title),
    tags: tags.length ? tags : [direction],
    heat: 50,
    detail: cleanParagraph(`本题来自公开题库「${source.name}」${item.context ? ` · ${item.context}` : ''}。原题与完整解析请通过下方来源链接查看。`),
    answer: [],
    points: [`${direction} 方向高频考点`, '建议结合来源原文整理答案要点'],
    category,
    origin: 'collected',
    source: {
      name: source.name,
      url: link,
      type: 'github-open',
      license: source.license,
      crawledAt: now,
    },
    updatedAt: now,
  }
}

async function main() {
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'))
  const bank = JSON.parse(fs.readFileSync(bankPath, 'utf8'))
  const now = new Date().toISOString()

  const candidates = []
  const sourceReports = []

  for (const source of config.sources) {
    if (!source.enabled) continue
    try {
      const { text } = await fetchContent(source.url, config.crawl)
      let items = []

      if (source.type === 'github-question-docs') {
        const docs = discoverDocs(text, source)
        console.log(`[采集] ${source.name}: 发现 ${docs.length} 篇题库文档`)
        for (const doc of docs) {
          try {
            const docResult = await fetchContent(doc.url, config.crawl)
            const docItems = source.parseMode === 'list'
              ? parseMarkdownList(docResult.text, source, config.crawl, source.maxItems, doc.title)
              : parseQuestionDoc(docResult.text, doc, source.maxItems)
            items.push(...docItems)
            console.log(`  · ${doc.title}: ${docItems.length} 道`)
          } catch (error) {
            console.warn(`  · ${doc.title} 失败: ${error.message}`)
          }
          await sleep(config.crawl.delayMs)
        }
      } else {
        items = parseMarkdownList(text, source, config.crawl)
        console.log(`[采集] ${source.name}: 解析 ${items.length} 条`)
      }

      items.forEach((item) => candidates.push(toQuestion(item, source, candidates.length, now)))
      sourceReports.push({ name: source.name, url: source.pageUrl, status: 'ok', fetched: items.length })
    } catch (error) {
      sourceReports.push({ name: source.name, url: source.pageUrl, status: 'error', fetched: 0, error: error.message })
      console.warn(`[采集] ${source.name} 失败: ${error.message}`)
    }
    await sleep(config.crawl.delayMs)
  }

  // 库内已有题目（含人工精选）不参与重复采集覆盖
  const existing = bank.questions
  const { unique, duplicateCount } = dedupe(candidates, config.crawl.similarityThreshold)
  const { unique: fresh, duplicateCount: dupAgainstBank } = dedupe(
    [...existing, ...unique],
    config.crawl.similarityThreshold,
  )
  const newlyAdded = fresh.filter((q) => q.origin === 'collected' && !existing.some((e) => e.id === q.id))

  if (dryRun) {
    console.log(`[演练] 候选题 ${candidates.length} → 去重后 ${unique.length}；与库内重复 ${dupAgainstBank}；将新增 ${newlyAdded.length} 条`)
    const sample = newlyAdded.filter((q) => q.source.name.includes('JavaGuide')).slice(0, 8)
    sample.forEach((q) => console.log(`  样例: ${q.direction} | ${q.title}`))
    return
  }

  bank.version = 1
  bank.generatedAt = now
  bank.questions = fresh
  bank.meta = {
    generatedAt: now,
    curatedCount: fresh.filter((q) => q.origin === 'curated').length,
    collectedCount: fresh.filter((q) => q.origin === 'collected').length,
    lastRun: {
      candidates: candidates.length,
      intraSourceDuplicates: duplicateCount,
      bankDuplicates: dupAgainstBank,
      added: newlyAdded.length,
    },
    sources: sourceReports,
  }

  fs.writeFileSync(bankPath, JSON.stringify(bank, null, 2) + '\n', 'utf8')
  console.log(`[完成] 题库共 ${fresh.length} 道（精选 ${bank.meta.curatedCount} / 采集 ${bank.meta.collectedCount}），本轮新增 ${newlyAdded.length} 道`)

  // 生成供 CI 判断是否有变更的摘要文件
  const summaryPath = path.join(root, 'data-collection-report.json')
  fs.writeFileSync(summaryPath, JSON.stringify(bank.meta, null, 2) + '\n', 'utf8')
}

// 仅在直接运行时执行主流程；被 import 用于单测时不触发采集
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error('采集流程失败:', error)
    process.exit(1)
  })
}
