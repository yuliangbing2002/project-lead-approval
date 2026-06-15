# 项目线索审批自动化

基于 Playwright + DeepSeek 大模型的 CRM 项目线索审批自动化脚本，实现查重判定、优先级校验、场景分流和自动审批。

## 工作流

```
审批列表 → 提取线索信息 → 项目线索Tab优先级校验 → 项目档案Tab查重 → 场景判定 → 审批/驳回 → 评论区通知
```

### 完整步骤

1. **审批列表 Tab** — 筛选"项目线索" → 获取待审批列表
2. **详情-项目线索 Tab** — 提取线索名称、业主名称、设计院、办事处、详细地址
3. **项目线索 Tab** — 审批流优先级校验
   - LLM 生成两个关键词 → 搜索审批中的线索
   - 列表 A + 列表 B → 合并去重 → 去掉自身 → LLM 判重 → 比较创建时间
   - 更早创建则继续，更晚则退出
4. **项目档案 Tab** — 复用关键词查重
   - LLM 判重，返回匹配的项目编号
5. **场景判定** — 根据查重结果匹配到五种场景之一
6. **审批/驳回** — 切回详情-项目线索 Tab 执行
7. **评论区通知**（场景二）— 在两个项目档案评论区 @负责人

## 目录结构

```
├── main.js                  # 主入口
├── config.js                # 选择器 / 时间 / DeepSeek 配置
├── package.json
├── .env.example             # 环境变量模板
│
├── modules/
│   ├── approval.js          # 审批列表操作、字段提取、审批/驳回
│   ├── lead-priority.js     # 项目线索Tab — 审批流优先级校验
│   ├── archive.js           # 项目档案Tab — 搜索查重
│   ├── llm.js               # DeepSeek 大模型调用（关键词生成、判重、设计院比较）
│   ├── decision.js          # 五种场景判定矩阵
│   ├── browser.js           # 浏览器启动/关闭
│   ├── navigation.js        # Tab 切换
│   ├── locator.js           # 定位器工具（click/fill/forceClick）
│   └── reporter.js          # 结果输出汇总
│
└── test-*.js                # 各类测试脚本
```

## 五种审批场景

| 场景 | 匹配数 | 设计院 | 办事处 | 操作 |
|------|--------|--------|--------|------|
| 情形一 | 0 | — | — | 通过 |
| 情形二 | 1 | 不同 | 不同 | 通过 + 评论区 @负责人 |
| 情形三 | 1 | 不同 | 相同 | 驳回 |
| 情形四 | 1 | 相同 | — | 驳回 |
| 情形五 | ≥2 | — | — | 驳回 |

## 快速开始

### 环境要求

- Node.js >= 18
- Chrome 浏览器

### 安装

```bash
git clone https://github.com/yuliangbing2002/project-lead-approval.git
cd project-lead-approval
npm install
npx playwright install chromium
```

### 配置

复制 `.env.example` 为 `.env`，填入实际值：

```bash
cp .env.example .env
```

```env
# DeepSeek API
DEEPSEEK_API_KEY=sk-your-key-here
DEEPSEEK_MODEL=deepseek-v4-pro

# CRM 系统地址
CRM_URL=https://your-crm.example.com

# Chrome Profile（可选，复用登录状态避免重复登录）
BROWSER_PROFILE_PATH=C:/path/to/chrome-profile
```

### 运行

```bash
# 生产运行
npm start

# 测试模式：对已办列表逐条查重
node test-dry-run.js

# 全流程测试（仅输出审批意见，不实际审批）
node test-full-flow.js

# 测试评论区输入
node test-comment.js
```

## 查重规则

LLM 判重提示词核心规则：

1. **地块编号**是土地唯一标识 — 核心一致且同期/标段才判重，期数不同不重复
2. **项目名称核心一致** → 判重（期数不同不重复；未写明期数默认视为一期）
3. 详细地址和设计院为辅助参考，不单独判重。**地址在不同市或不同省一定判不重复**
4. 以下判不重复：期数/标段不同、地址跨市/省、不同地块、项目定位明显不同

## 技术栈

- [Playwright](https://playwright.dev/) — 浏览器自动化
- [DeepSeek API](https://platform.deepseek.com/) — 大模型关键词生成与查重判定
- [dotenv](https://github.com/motdotla/dotenv) — 环境变量管理
