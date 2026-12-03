import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  questions,
  companies,
  roles,
  directions,
  years,
  types,
  categories,
  bankMeta,
} from './data/questions'
import type { Question } from './data/types'
import FilterSelect from './components/FilterSelect'
import QuestionCard from './components/QuestionCard'
import QuestionDetail from './components/QuestionDetail'

const ALL = '全部'

type FilterKey = 'company' | 'role' | 'direction' | 'year' | 'type' | 'category'
type Filters = Record<FilterKey, string>

const emptyFilters: Filters = {
  company: ALL,
  role: ALL,
  direction: ALL,
  year: ALL,
  type: ALL,
  category: ALL,
}

const filterLabels: Record<FilterKey, string> = {
  company: '公司',
  role: '岗位',
  direction: '技术方向',
  year: '年份',
  type: '题型',
  category: '分类',
}

/** 从 URL 读取初始检索条件，让 ?q= / ?category= 深链可被分享和索引 */
function readInitialState() {
  if (typeof window === 'undefined') return { query: '', category: ALL }
  const params = new URLSearchParams(window.location.search)
  const category = params.get('category') ?? ALL
  return {
    query: params.get('q') ?? '',
    category: categories.includes(category) ? category : ALL,
  }
}

export default function App() {
  const initial = useMemo(readInitialState, [])
  const [query, setQuery] = useState(initial.query)
  const [filters, setFilters] = useState<Filters>({ ...emptyFilters, category: initial.category })
  const [sort, setSort] = useState<'heat' | 'year'>('heat')
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const isTyping =
        !!target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)
      if (event.key === '/' && !isTyping) {
        event.preventDefault()
        searchRef.current?.focus()
      }
      if (event.key === 'Escape' && !selectedId && document.activeElement === searchRef.current) {
        searchRef.current?.blur()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedId])

  /** 把当前筛选同步到 URL（replaceState，不污染历史），保留平台 sharecode */
  useEffect(() => {
    const url = new URL(window.location.href)
    if (query.trim()) url.searchParams.set('q', query.trim())
    else url.searchParams.delete('q')
    if (filters.category !== ALL) url.searchParams.set('category', filters.category)
    else url.searchParams.delete('category')
    window.history.replaceState(null, '', url.toString())
  }, [query, filters.category])

  const setFilter = (key: FilterKey, value: string) => {
    setFilters((previous) => ({ ...previous, [key]: value }))
  }

  const filtered = useMemo(() => {
    const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean)

    const result = questions.filter((question: Question) => {
      if (filters.company !== ALL && question.company !== filters.company) return false
      if (filters.role !== ALL && question.role !== filters.role) return false
      if (filters.direction !== ALL && question.direction !== filters.direction) return false
      if (filters.year !== ALL && question.year !== Number(filters.year)) return false
      if (filters.type !== ALL && question.type !== filters.type) return false
      if (filters.category !== ALL && question.category !== filters.category) return false

      if (terms.length > 0) {
        const haystack = [
          question.title,
          question.detail,
          question.company,
          question.role,
          question.direction,
          question.type,
          question.tags.join(' '),
          question.answer.join(' '),
          question.points.join(' '),
        ]
          .join(' ')
          .toLowerCase()
        if (!terms.every((term) => haystack.includes(term))) return false
      }
      return true
    })

    return result.sort((a, b) =>
      sort === 'heat' ? b.heat - a.heat || b.year - a.year : b.year - a.year || b.heat - a.heat,
    )
  }, [query, filters, sort])

  const activeFilterCount = Object.values(filters).filter((value) => value !== ALL).length
  const hasAnyFilter = activeFilterCount > 0 || query.trim().length > 0

  const resetAll = () => {
    setFilters(emptyFilters)
    setQuery('')
  }

  const selectedIndex = selectedId ? filtered.findIndex((q) => q.id === selectedId) : -1
  const selectedQuestion = selectedIndex >= 0 ? filtered[selectedIndex] : null

  const goPrev = useCallback(() => {
    if (selectedIndex > 0) setSelectedId(filtered[selectedIndex - 1].id)
  }, [filtered, selectedIndex])

  const goNext = useCallback(() => {
    if (selectedIndex >= 0 && selectedIndex < filtered.length - 1) {
      setSelectedId(filtered[selectedIndex + 1].id)
    }
  }, [filtered, selectedIndex])

  const hotTags = useMemo(() => {
    const counter = new Map<string, number>()
    questions.forEach((question) => {
      question.tags.forEach((tag) => counter.set(tag, (counter.get(tag) ?? 0) + 1))
    })
    return [...counter.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([tag]) => tag)
  }, [])

  const categoryCounts = useMemo(() => {
    const counter = new Map<string, number>()
    questions.forEach((question) => {
      counter.set(question.category, (counter.get(question.category) ?? 0) + 1)
    })
    return counter
  }, [])

  const maxYear = Math.max(...years)

  return (
    <div className="site" id="top">
      <a className="skip-link" href="#results">跳到题目列表</a>

      <header className="masthead">
        <div className="masthead-inner">
          <a className="brand" href="#top" aria-label="面典，返回顶部">
            <span className="brand-mark" aria-hidden="true">面</span>
            <span className="brand-text">
              <strong>面典</strong>
              <small>INTERVIEW ARCHIVE</small>
            </span>
          </a>
          <div className="masthead-meta">
            <span><b>{questions.length}</b> 道真题</span>
            <i aria-hidden="true" />
            <span><b>{companies.length}</b> 家公司</span>
            <i aria-hidden="true" />
            <span>更新至 {maxYear}</span>
          </div>
        </div>
      </header>

      <main>
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero-inner">
            <p className="eyebrow"><span className="eyebrow-line" aria-hidden="true" />开发岗位面试真题 · 历史题库</p>
            <h1 className="hero-title" id="hero-title">
              把别人的<span className="stamp">真题</span>
              <br />
              变成你的<span className="hero-underline">底气</span>
            </h1>
            <p className="hero-subtitle">自动沉淀公开题库，按公司、岗位、技术方向、年份与题型检索，附答案要点与考察点。</p>

            <div className="bank-status" aria-label="题库更新状态">
              <span className="bank-status-live" aria-hidden="true" />
              <span>题库持续更新</span>
              <i aria-hidden="true" />
              <span><b>{bankMeta.curatedCount}</b> 道人工精选</span>
              <i aria-hidden="true" />
              <span><b>{bankMeta.collectedCount}</b> 道自动采集</span>
              <i aria-hidden="true" />
              <span>最近更新 {new Date(bankMeta.generatedAt).toLocaleDateString('zh-CN')}</span>
            </div>

            <div className="searchbox">
              <svg className="search-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                <circle cx="9" cy="9" r="5.8" fill="none" stroke="currentColor" strokeWidth="1.6" />
                <path d="m13.2 13.2 4 4" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="搜索题目、公司、技术点…  例如：React 依赖数组"
                aria-label="搜索面试题"
              />
              {query ? (
                <button type="button" className="search-clear" onClick={() => { setQuery(''); searchRef.current?.focus() }} aria-label="清空搜索词">×</button>
              ) : (
                <kbd className="search-kbd" aria-hidden="true">/</kbd>
              )}
            </div>

            <div className="hot-searches">
              <span className="hot-label">热门搜索</span>
              {hotTags.map((tag) => (
                <button type="button" key={tag} onClick={() => setQuery(tag)} className={query === tag ? 'is-active' : ''}>
                  {tag}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="browse" aria-labelledby="browse-title">
          <div className="section-head">
            <div>
              <p className="section-kicker">CATEGORY INDEX</p>
              <h2 id="browse-title">按方向归类浏览</h2>
            </div>
            <p className="section-hint">从一个技术主题进入，系统梳理高频考点</p>
          </div>
          <div className="category-grid">
            {categories.map((category) => {
              const active = filters.category === category
              return (
                <a
                  key={category}
                  href={`?category=${encodeURIComponent(category)}#results`}
                  className={`category-card${active ? ' is-active' : ''}`}
                  onClick={(event) => {
                    event.preventDefault()
                    setFilter('category', active ? ALL : category)
                    document.getElementById('results')?.scrollIntoView({ behavior: 'smooth' })
                  }}
                  aria-current={active ? 'true' : undefined}
                >
                  <span className="category-name">{category}</span>
                  <span className="category-count">{categoryCounts.get(category)} 题</span>
                  <span className="category-arrow" aria-hidden="true">↗</span>
                </a>
              )
            })}
          </div>
        </section>

        <section className="query-section" aria-labelledby="query-title">
          <div className="section-head compact">
            <div>
              <p className="section-kicker">PRECISE SEARCH</p>
              <h2 id="query-title">精确检索</h2>
            </div>
            <button
              type="button"
              className="filter-toggle"
              onClick={() => setFiltersOpen((open) => !open)}
              aria-expanded={filtersOpen}
              aria-controls="filter-grid"
            >
              <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                <path d="M2 4h12M4.5 8h7M6.5 12h3" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              筛选条件
              {activeFilterCount > 0 && <span className="filter-badge">{activeFilterCount}</span>}
            </button>
          </div>

          <div className={`filter-grid${filtersOpen ? ' is-open' : ''}`} id="filter-grid">
            <FilterSelect label="公司" value={filters.company} options={companies} onChange={(value) => setFilter('company', value)} />
            <FilterSelect label="岗位" value={filters.role} options={roles} onChange={(value) => setFilter('role', value)} />
            <FilterSelect label="技术方向" value={filters.direction} options={directions} onChange={(value) => setFilter('direction', value)} />
            <FilterSelect label="年份" value={filters.year} options={years.map(String)} onChange={(value) => setFilter('year', value)} />
            <FilterSelect label="题型" value={filters.type} options={types} onChange={(value) => setFilter('type', value)} />
            <FilterSelect label="分类" value={filters.category} options={categories} onChange={(value) => setFilter('category', value)} />
          </div>
        </section>

        <section className="results" id="results" aria-labelledby="results-title">
          <div className="results-head">
            <h2 id="results-title" className="results-count">
              共 <b>{filtered.length}</b> 道题目
              {hasAnyFilter && <span className="results-scope">（已按条件筛选）</span>}
            </h2>
            <div className="sort-group" role="group" aria-label="排序方式">
              <span className="sort-label">排序</span>
              <button type="button" className={sort === 'heat' ? 'is-active' : ''} onClick={() => setSort('heat')} aria-pressed={sort === 'heat'}>热度</button>
              <button type="button" className={sort === 'year' ? 'is-active' : ''} onClick={() => setSort('year')} aria-pressed={sort === 'year'}>最新</button>
            </div>
          </div>

          {hasAnyFilter && (
            <div className="active-filters">
              {query.trim() && (
                <button type="button" className="active-chip" onClick={() => setQuery('')}>
                  搜索：{query.trim()} <span aria-hidden="true">×</span>
                </button>
              )}
              {(Object.keys(filters) as FilterKey[]).map((key) =>
                filters[key] !== ALL ? (
                  <button type="button" className="active-chip" key={key} onClick={() => setFilter(key, ALL)}>
                    {filterLabels[key]}：{filters[key]} <span aria-hidden="true">×</span>
                  </button>
                ) : null,
              )}
              <button type="button" className="clear-all" onClick={resetAll}>清除全部</button>
            </div>
          )}

          {filtered.length > 0 ? (
            <ol className="question-list">
              {filtered.map((question, index) => (
                <QuestionCard key={question.id} question={question} index={index} onOpen={() => setSelectedId(question.id)} />
              ))}
            </ol>
          ) : (
            <div className="empty-state">
              <span className="empty-mark" aria-hidden="true">空</span>
              <h3>没有找到匹配的题目</h3>
              <p>试试减少筛选条件，或换一个关键词再查。</p>
              <button type="button" onClick={resetAll}>清除全部条件</button>
            </div>
          )}
        </section>
      </main>

      <footer className="site-footer">
        <div className="footer-inner">
          <div className="footer-brand"><span className="brand-mark small" aria-hidden="true">面</span> 面典 · 开发岗位面试题检索库</div>
          <p>收录 {questions.length} 道历史真题 · 覆盖 {companies.length} 家公司 · {directions.length} 个技术方向</p>
          <p className="footer-note">题库内容为复习示例，答案要点仅供参考。</p>
        </div>
      </footer>

      {selectedQuestion && (
        <QuestionDetail
          question={selectedQuestion}
          index={selectedIndex}
          total={filtered.length}
          onClose={() => setSelectedId(null)}
          onPrev={goPrev}
          onNext={goNext}
        />
      )}
    </div>
  )
}
