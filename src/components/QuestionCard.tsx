import type { Question } from '../data/types'

const difficultyClass: Record<string, string> = { 基础: 'basic', 进阶: 'medium', 困难: 'hard' }

interface QuestionCardProps {
  question: Question
  index: number
  onOpen: () => void
}

export default function QuestionCard({ question, index, onOpen }: QuestionCardProps) {
  return (
    <li className="question-item" itemScope itemType="https://schema.org/Question">
      <article className="question-card">
        <button
          type="button"
          className="q-overlay"
          onClick={onOpen}
          aria-haspopup="dialog"
          aria-label={`查看题目：${question.title}`}
        />

        <span className="q-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>

        <div className="q-main">
          <div className="q-topline">
            <span className="q-company">
              <span className="company-dot" aria-hidden="true" />
              {question.company}
            </span>
            <span className="q-divider" aria-hidden="true">/</span>
            <span className="q-role">{question.role}</span>
            <span className={`q-origin origin-${question.origin}`}>
              {question.origin === 'collected' ? '公开采集' : '精选'}
            </span>
          </div>
          <h3 className="q-title" itemProp="name">{question.title}</h3>
          <div className="q-tags">
            {question.tags.slice(0, 4).map((tag) => (
              <span className="q-tag" key={tag}>{tag}</span>
            ))}
          </div>
        </div>

        <div className="q-side">
          <span className="q-direction">{question.direction}</span>
          <span className="q-type">{question.type}</span>
          <span className="q-year">{question.year} · {question.season}</span>
          <span className="q-footer">
            <span className={`q-difficulty diff-${difficultyClass[question.difficulty]}`}>{question.difficulty}</span>
            <span className="q-heat" title={`热度 ${question.heat}`}>
              <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                <path d="M8 1.5s1.4 2.2 1.4 4.2c0 1-.6 1.8-1.4 2.2-.8-.4-1.4-1.2-1.4-2.2C6.6 3.7 8 1.5 8 1.5Z" fill="currentColor" opacity=".85" />
                <path d="M4.2 7.4c0 2.6 1.6 4.4 3.8 4.4s3.8-1.8 3.8-4.4c1 .8 1.6 2 1.6 3.4A5 5 0 0 1 3 10.8c0-1.4.5-2.6 1.2-3.4Z" fill="currentColor" />
              </svg>
              {question.heat}
            </span>
          </span>
        </div>

        <span className="q-arrow" aria-hidden="true">
          <svg viewBox="0 0 20 20" focusable="false">
            <path d="M4 10h11M11 6l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </article>
    </li>
  )
}
