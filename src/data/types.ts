export type QuestionType =
  | '技术问答'
  | '算法编程'
  | '系统设计'
  | '手写代码'
  | '项目深挖'
  | '场景分析'
  | '行为面试'

export type Difficulty = '基础' | '进阶' | '困难'

/** 来源类型：人工整理 / 开源题库 / 公开网页 / 社区投稿 */
export type SourceType = 'curated' | 'github-open' | 'web-public' | 'community'

/** 来源记录：保证每条题目可回溯，这是合规采集的核心字段 */
export interface SourceRecord {
  name: string
  url: string
  type: SourceType
  license?: string
  crawledAt?: string
}

export interface Question {
  id: string
  title: string
  company: string
  role: string
  direction: string
  year: number
  season: string
  type: QuestionType
  difficulty: Difficulty
  tags: string[]
  heat: number
  detail: string
  answer: string[]
  points: string[]
  category: string
  /** 数据血缘：人工精选 or 自动采集 */
  origin: 'curated' | 'collected'
  source: SourceRecord
  updatedAt: string
}

/** 题库元信息，由采集脚本每次运行时更新 */
export interface BankMeta {
  generatedAt: string
  curatedCount: number
  collectedCount: number
  sources: Array<{
    name: string
    url: string
    status: 'ok' | 'error'
    fetched: number
    error?: string
  }>
}
