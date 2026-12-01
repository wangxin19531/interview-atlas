# 面典 · 自动沉淀的面试题检索站

面向开发岗位的面试题检索网站。核心能力是**从公开题库自动采集题目 → 清洗去重 → 分类打标 → 记录来源 → 沉淀为可检索题库**，全程零费用。

## 一、最小可上线版本（MVP，已实现）

| 能力 | 实现 | 状态 |
|------|------|------|
| 采集 | Node.js 脚本经 GitHub API 抓取开源题库 Markdown | ✅ |
| 清洗 | 去 Markdown/HTML、统一空白、过滤广告行 | ✅ |
| 去重 | 规范化键精确去重 + 字符 3-gram Jaccard 相似度去重 | ✅ |
| 分类标签 | 规则引擎推断技术方向/归类/题型/标签/难度 | ✅ |
| 来源记录 | 每条题目携带来源链接、许可、采集时间 | ✅ |
| 列表展示 | 卡片列表，标注「人工精选 / 公开采集」血缘 | ✅ |
| 搜索筛选 | 全文搜索 + 公司/岗位/方向/年份/题型/分类六维筛选 | ✅ |
| 详情查看 | 题目详情、答案要点、考察点、来源与版权区块 | ✅ |
| 定时更新 | GitHub Actions 每日采集，有变更自动提交 | ✅ |
| 免费上线 | Vercel Hobby + 公共 Git 仓库 | ✅ |

当前题库：45 道人工精选题 + 120 道自动采集题（来自 CoderGuide 开源题库）。

## 二、免费成本路径

| 环节 | 方案 | 费用 |
|------|------|------|
| 代码与数据托管 | GitHub 公共仓库 | 0 元 |
| 定时采集 | GitHub Actions（公共仓库免费额度，每日一次远低于限额） | 0 元 |
| 网站托管 | Vercel Hobby（静态站，含 HTTPS 与全球 CDN） | 0 元 |
| 数据库 | 不需要，题库 JSON 即数据源（Data as Code） | 0 元 |
| 域名 | 使用 `*.vercel.app` 免费域名；自带域名需另购 | 0 元起 |

**合计：0 元/月**

## 三、本地运行

```bash
npm install
npm run dev        # 本地开发
npm run build      # 构建
npm run preview    # 预览构建产物

# 数据采集
node scripts/collect.mjs --dry-run   # 演练，不写库
node scripts/collect.mjs             # 执行采集并写入 src/data/bank.json
```

## 四、上线步骤

1. 将项目推送到 GitHub 公共仓库（GitHub Actions 免费额度仅对公共仓库完全开放）。
2. 在 Vercel 点 `Add New → Project`，导入该仓库。
3. 构建配置保持默认即可（`vercel.json` 已声明 `npm run build` 与输出目录 `dist`）。
4. 点 Deploy，得到 `*.vercel.app` 免费域名与 HTTPS。
5. 在仓库 `Settings → Actions → General` 开启读写权限，定时任务即可自动提交题库更新；Vercel 检测到新提交会自动重新构建上线。

## 五、数据合规说明

- 仅采集明确声明开源/公开、允许学习交流的题库内容。
- 使用可识别 Bot 的 User-Agent，源间限速，控制请求频率。
- **采集题只保存题目索引与来源链接，不转载原文答案**，不编造答案要点。
- 每条题目保留 `source` 字段（来源名、链接、许可、采集时间），详情面板公开展示。
- 提供移除机制：如权利人认为内容不当，删除 `scripts/sources.json` 中对应源或提交 Issue 即可下架。

## 六、后续迭代规划

**P1 · 数据质量（1-2 周）**
- 扩充数据源：增加多个公开题库仓库与允许抓取的公开站点
- 引入答案摘要的合规采集（只取要点片段 + 来源链接，控制引用比例）
- 分类规则人工校正后台， confidence 低的题目进入待审核队列

**P2 · 检索体验（2-3 周）**
- 基于 SQLite/FTS5 或 Meilisearch 的本地全文索引，支持模糊搜索与同义词
- 题目相似度推荐、「同类题」关联
- 收藏、刷题进度（浏览器本地存储，零成本）

**P3 · 社区与增长（1-2 月）**
- 投稿入口：用户提交题目经审核入库，来源记为 `community`
- 按公司/年份的面经合集页，支持时间线浏览
- SEO 静态化：分类页生成静态 HTML，提升搜索引擎收录

**P4 · 可选升级（按需）**
- 流量增长后迁移至 Cloudflare Pages（同样免费）或接入对象存储
- 接入低成本 LLM API 生成答案摘要（需评估费用与版权）

## 七、目录结构

```
src/
  data/
    bank.json          # 题库唯一数据源（采集脚本写入）
    questions.ts       # 数据入口 + 筛选项派生
    types.ts           # 数据模型（含来源记录）
  components/          # UI 组件
scripts/
  collect.mjs          # 采集主流程
  sources.json         # 数据源配置
  lib/                 # 清洗/去重/分类工具
  migrate-curated.mjs  # 种子题库迁移工具
.github/workflows/
  collect.yml          # 每日定时采集
vercel.json            # 部署配置
```
