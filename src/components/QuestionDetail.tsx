import { useEffect, useRef } from 'react'
import type { Question } from '../data/types'

const difficultyClass: Record<string, string> = { 基础: 'basic', 进阶: 'medium', 困难: 'hard' }

interface QuestionDetailProps {
  question: Question
  index: number
  total: number
  onClose: () => void
  onPrev: () => void
  onNext: () => void
}

export default function QuestionDetail({ question, index, total, onClose, onPrev, onNext }: QuestionDetailProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const activeBefore = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      } else if (event.key === 'ArrowLeft' && index > 0) {
        onPrev()
      } else if (event.key === 'ArrowRight' && index < total - 1) {
        onNext()
      } else if (event.key === 'Tab' && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        )
        if (focusable.length === 0) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
      activeBefore?.focus()
    }
  }, [onClose, onPrev, onNext, index, total])

  return (
    <div
      className="detail-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="detail-panel" role="dialog" aria-modal="true" aria-labelledby="detail-title" ref={panelRef}>
        <header className="detail-header">
          <span className="detail-id">{question.id}</span>
          <div className="detail-nav" aria-label="题目导航">
            <button type="button" onClick={onPrev} disabled={index <= 0} aria-label="上一题">←</button>
            <span className="detail-position">{index + 1} / {total}</span>
            <button type="button" onClick={onNext} disabled={index >= total - 1} aria-label="下一题">→</button>
          </div>
          <button type="button" className="detail-close" onClick={onClose} aria-label="关闭题目详情" ref={closeRef}>×</button>
        </header>

        <div className="detail-scroll">
          <div className="detail-badges">
            <span className="badge badge-company">{question.company}</span>
            <span className="badge">{question.role}</span>
            <span className="badge">{question.direction}</span>
            <span className="badge">{question.type}</span>
            <span className="badge badge-year">{question.year} · {question.season}</span>
            <span className={`badge badge-diff diff-${difficultyClass[question.difficulty]}`}>{question.difficulty}</span>
            <span className={`badge badge-origin origin-${question.origin}`}>
              {question.origin === 'collected' ? '公开采集' : '人工精选'}
            </span>
          </div>

          <h2 className="detail-title" id="detail-title">{question.title}</h2>

          <section className="detail-block">
            <h3 className="detail-h3"><span className="block-no">01</span>题目详情</h3>
            <p className="detail-detail">{question.detail}</p>
          </section>

          <section className="detail-block">
            <h3 className="detail-h3"><span className="block-no">02</span>答案要点</h3>
            {question.answer.length > 0 ? (
              <ol className="answer-list">
                {question.answer.map((item, i) => (
                  <li key={i}><span className="answer-marker">{String(i + 1).padStart(2, '0')}</span><span>{item}</span></li>
                ))}
              </ol>
            ) : (
              <p className="answer-empty">
                该题为公开题库索引条目，本站不转载原文答案。请通过下方来源链接查看完整解析。
              </p>
            )}
          </section>

          <section className="detail-block detail-points">
            <h3 className="detail-h3"><span className="block-no">03</span>考察点</h3>
            <ul className="points-list">
              {question.points.map((point, i) => (
                <li key={i}>{point}</li>
              ))}
            </ul>
          </section>

          <div className="detail-tags" aria-label="相关标签">
            {question.tags.map((tag) => <span className="q-tag" key={tag}># {tag}</span>)}
          </div>

          <section className="source-block" aria-labelledby="source-title">
            <h3 className="detail-h3" id="source-title"><span className="block-no">04</span>来源与版权</h3>
            <dl className="source-meta">
              <div><dt>来源</dt><dd>{question.source.name}</dd></div>
              <div><dt>类型</dt><dd>{question.origin === 'collected' ? '公开题库自动采集' : '编辑部人工整理'}</dd></div>
              <div><dt>采集时间</dt><dd>{question.source.crawledAt ? new Date(question.source.crawledAt).toLocaleDateString('zh-CN') : '—'}</dd></div>
              {question.source.license && <div><dt>许可</dt><dd>{question.source.license}</dd></div>}
            </dl>
            <a className="source-link" href={question.source.url} target="_blank" rel="noopener noreferrer">
              查看来源原文
              <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                <path d="M6 3h7v7M13 3 4 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
          </section>

          <p className="detail-note">本站仅收录题目索引与要点，尊重原作者版权；如有侵权请联系我们移除。答案要点供复习参考，建议结合具体业务场景深入理解。</p>
        </div>
      </div>
    </div>
  )
}
