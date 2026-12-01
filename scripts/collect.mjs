/**
 * 面试题采集主流程（零第三方依赖，Node 18+ 内置 fetch）。
 *
 * 合规约定：
 *  - 仅采集明确公开的 GitHub 开源题库 README；
 *  - 使用可识别的 User-Agent，源间限速；
 *  - 每条采集题记录来源 URL、许可与采集时间；
 *  - 采集题只保留题目本身，不编造答案，答案要点引导回原站查看。
 *
 * 用法：node scripts/collect.mjs [--dry-run]
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { cleanTitle, cleanParagraph } from './lib/clean.mjs'
import { classify, inferDifficulty } from './lib/classify.mjs'
import { dedupe } from './lib/dedupe.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const configPath = path.join(root, 'scripts', 'sources.json')
const bankPath = path.join(root, 'src', 'data', 'bank.json')
const dryRun = process.argv.includes('--dry-run')

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/** 通过 GitHub API 获取文件内容（base64 解码），带超时与 UA */
async function fetchSource(source, config) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), config.timeoutMs)
  try {
    const response = await fetch(source.url, {
      headers: {
        'User-Agent': config.userAgent,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
      },
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const data = await response.json()
    if (typeof data.content !== 'string') throw new Error('响应缺少 content 字段')
    const decoded = Buffer.from(data.content.replace(/\s/g, ''), 'base64').toString('utf8')
    return { text: decoded, sha: data.sha }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * 解析「分类标题 + 题目链接列表」结构的 Markdown。
 * 例：#### Vue面试题  →  - [面试官：xxx？](https://...)
 */
export function parseMarkdownList(text, source, config) {
  const lines = text.split('\n')
  const items = []
  let context = ''
  const sectionPrefix = '#'.repeat(3) // 匹配 ### 与 ####

  for (const line of lines) {
    const heading = line.match(/^(#{3,6})\s+(.+)$/)
    if (heading) {
      context = cleanTitle(heading[2])
      continue
    }

    const linkMatch = line.match(/^\s*[-*+]\s+\[([^\]]+)\]\(([^)]+)\)/)
    if (linkMatch && items.length < config.maxItemsPerSource) {
      const title = cleanTitle(linkMatch[1])
      const link = linkMatch[2]
      if (title.length < 6 || title.length > 120) continue
      if (!/^https?:\/\//.test(link)) continue
      items.push({ title, link, context })
      continue
    }

    const plainMatch = line.match(/^\s*面试官[:：]\s*(.+?)[？?]?\s*$/)
    if (plainMatch && items.length < config.maxItemsPerSource) {
      const title = cleanTitle(plainMatch[1])
      if (title.length >= 6 && title.length <= 120) {
        items.push({ title, link: source.pageUrl, context })
      }
    }
  }
  void sectionPrefix
  return items
}

/** 将解析项转换为 Question 结构 */
function toQuestion(item, source, index, now) {
  const { direction, category, type, tags } = classify(item.title, item.context)
  const link = item.link.startsWith('http') ? item.link : source.pageUrl
  return {
    id: `COL-${Date.now().toString(36).toUpperCase()}-${String(index).padStart(3, '0')}`,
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
      const { text } = await fetchSource(source, config.crawl)
      const items = parseMarkdownList(text, source, config.crawl)
      items.forEach((item, index) => candidates.push(toQuestion(item, source, index, now)))
      sourceReports.push({ name: source.name, url: source.pageUrl, status: 'ok', fetched: items.length })
      console.log(`[采集] ${source.name}: 解析 ${items.length} 条`)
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

main().catch((error) => {
  console.error('采集流程失败:', error)
  process.exit(1)
})
