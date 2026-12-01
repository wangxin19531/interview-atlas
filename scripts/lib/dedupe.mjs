/**
 * 去重：结合精确规范化键与字符 3-gram Jaccard 相似度，
 * 去除同源重复题与跨源高度相似题。
 */
import { normalizeKey } from './clean.mjs'

function grams(text, size = 3) {
  const set = new Set()
  for (let i = 0; i <= text.length - size; i++) set.add(text.slice(i, i + size))
  return set
}

/** 字符 3-gram Jaccard 相似度，0~1 */
export function similarity(a, b) {
  const keyA = normalizeKey(a)
  const keyB = normalizeKey(b)
  if (!keyA || !keyB) return 0
  if (keyA === keyB) return 1
  if (Math.abs(keyA.length - keyB.length) > 40) return 0

  const setA = grams(keyA)
  const setB = grams(keyB)
  let intersection = 0
  for (const gram of setA) if (setB.has(gram)) intersection++
  const union = setA.size + setB.size - intersection
  return union === 0 ? 0 : intersection / union
}

/**
 * 对候选题目去重：先精确键去重，再与已保留题目做相似度比较。
 * 返回 { unique, duplicateCount }。
 */
export function dedupe(questions, threshold = 0.82) {
  const unique = []
  const exactKeys = new Set()
  let duplicateCount = 0

  for (const question of questions) {
    const key = normalizeKey(question.title)
    if (exactKeys.has(key)) {
      duplicateCount++
      continue
    }
    exactKeys.add(key)

    const isNearDuplicate = unique.some((kept) => similarity(kept.title, question.title) >= threshold)
    if (isNearDuplicate) {
      duplicateCount++
      continue
    }
    unique.push(question)
  }

  return { unique, duplicateCount }
}
