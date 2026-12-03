/**
 * 文本清洗：去除 Markdown 语法、HTML 标签、广告与空行，统一空白与标点。
 */

/** 将 Markdown 链接 [文字](url) 转为纯文字 */
export function stripMarkdownLinks(text) {
  return text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
}

/** 去除 HTML 标签与常见实体 */
export function stripHtml(text) {
  return text
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
}

/** 统一空白、去掉首尾装饰符号 */
export function normalizeWhitespace(text) {
  return text
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

/** 清理题目标题：去序号、列表符号、emoji 与问答前缀 */
export function cleanTitle(rawTitle) {
  let title = stripMarkdownLinks(rawTitle)
  title = stripHtml(title)
  title = title.replace(/^\s*[-*+]\s+/, '')
  title = title.replace(/^\s*\d+[.、)]\s*/, '')
  title = title.replace(/^面试官[:：]\s*/, '')
  title = title.replace(/[\p{Extended_Pictographic}\uFE0F\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
  title = title.replace(/[【\[]高频[】\]]/g, '')
  return normalizeWhitespace(title)
}

/** 清洗正文段落 */
export function cleanParagraph(text) {
  const cleaned = normalizeWhitespace(stripHtml(stripMarkdownLinks(text)))
  // 过滤明显的导航/广告行
  if (/^(点赞|关注|扫码|公众号|版权声明|上一篇|下一篇|目录)/.test(cleaned)) return ''
  return cleaned
}

/** 生成用于去重的规范化键：去标点、空白、大小写，保留中文与字母数字 */
export function normalizeKey(text) {
  return text
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, '')
    .trim()
}
