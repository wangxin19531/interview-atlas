import bankJson from './bank.json'
import type { BankMeta, Question } from './types'

export type { Question, QuestionType, Difficulty, SourceRecord, SourceType, BankMeta } from './types'

/** 题库唯一数据源：由 scripts/collect.mjs 定时更新 */
export const bank = bankJson as { version: number; generatedAt: string; questions: Question[]; meta?: BankMeta }

export const questions: Question[] = bank.questions

/** 题库元信息（采集统计）；旧数据文件无 meta 字段时按题目数据派生 */
export const bankMeta: BankMeta = bank.meta ?? {
  generatedAt: bank.generatedAt,
  curatedCount: questions.filter((q) => q.origin === 'curated').length,
  collectedCount: questions.filter((q) => q.origin === 'collected').length,
  sources: [],
}

/** 各筛选项从数据集中动态提取，保证与题库一致 */
export const companies = [...new Set(questions.map((q) => q.company))].sort((a, b) => a.localeCompare(b, 'zh'))
export const roles = [...new Set(questions.map((q) => q.role))].sort((a, b) => a.localeCompare(b, 'zh'))
export const directions = [...new Set(questions.map((q) => q.direction))].sort((a, b) => a.localeCompare(b, 'zh'))
export const years = [...new Set(questions.map((q) => q.year))].sort((a, b) => b - a)
export const types = [...new Set(questions.map((q) => q.type))].sort((a, b) => a.localeCompare(b, 'zh'))
export const categories = [...new Set(questions.map((q) => q.category))].sort((a, b) => a.localeCompare(b, 'zh'))
