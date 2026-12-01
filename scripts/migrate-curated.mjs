/**
 * 将 src/data/questions.ts 中的人工精选题迁移为 src/data/bank.json。
 * 仅在重建种子题库时手动运行：node scripts/migrate-curated.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sourcePath = path.join(root, 'src', 'data', 'questions.ts')
const outputPath = path.join(root, 'src', 'data', 'bank.json')

/** 扫描源码，跳过字符串与注释，找到与起始 '[' 匹配的 ']' 位置 */
function findArrayEnd(source, startIndex) {
  let depth = 0
  let quote = null
  let i = startIndex
  while (i < source.length) {
    const ch = source[i]
    const next = source[i + 1]
    if (quote) {
      if (ch === '\\') { i += 2; continue }
      if (ch === quote) quote = null
      i++
      continue
    }
    if (ch === "'" || ch === '"' || ch === '`') { quote = ch; i++; continue }
    if (ch === '/' && next === '/') {
      i += 2
      while (i < source.length && source[i] !== '\n') i++
      continue
    }
    if (ch === '/' && next === '*') {
      i += 2
      while (i < source.length && !(source[i] === '*' && source[i + 1] === '/')) i++
      i += 2
      continue
    }
    if (ch === '[') depth++
    else if (ch === ']') {
      depth--
      if (depth === 0) return i
    }
    i++
  }
  throw new Error('未找到数组结束位置')
}

const source = fs.readFileSync(sourcePath, 'utf8')
const marker = 'export const questions: Question[] = '
const markerIndex = source.indexOf(marker)
if (markerIndex === -1) throw new Error('未找到 questions 数组定义')

const bracketStart = source.indexOf('[', markerIndex + marker.length)
const bracketEnd = findArrayEnd(source, bracketStart)
const arrayLiteral = source.slice(bracketStart, bracketEnd + 1)

// 数组内容为纯对象字面量，使用 Function 求值（仅执行本地可信的源码片段）
const rawQuestions = new Function(`return ${arrayLiteral}`)()

const now = new Date().toISOString()
const questions = rawQuestions.map((q) => ({
  ...q,
  origin: 'curated',
  updatedAt: now,
  source: {
    name: '面典编辑部 · 人工精选',
    url: 'https://github.com/iGaoWei/CoderGuide',
    type: 'curated',
    license: '学习交流用途，题目答案经编辑部整理',
    crawledAt: now,
  },
}))

const bank = {
  version: 1,
  generatedAt: now,
  questions,
}

fs.mkdirSync(path.dirname(outputPath), { recursive: true })
fs.writeFileSync(outputPath, JSON.stringify(bank, null, 2) + '\n', 'utf8')
console.log(`已迁移 ${questions.length} 道精选题到 ${outputPath}`)
