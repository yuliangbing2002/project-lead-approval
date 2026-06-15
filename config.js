/**
 * 项目线索审批自动化 — 配置文件
 *
 * CRM 为 SPA 局部刷新应用，导航栏为一级 Tab 结构，共四种 Tab：
 *   审批列表、详情-项目线索（ID 固定）
 *   项目档案、详情-项目档案（ID 动态变化）
 *
 * 敏感配置通过 .env 文件设置，参考 .env.example。
 */

import 'dotenv/config';

export default {
  // ============================================================
  // URL 配置（通过环境变量覆盖）
  // ============================================================
  urls: {
    /** CRM 系统入口地址 */
    crmUrl: process.env.CRM_URL || 'https://your-crm.example.com',
  },

  // ============================================================
  // CSS / XPath 选择器 — 待确认 CRM 实际 DOM 结构后填入
  // ============================================================
  selectors: {
    // ---- 登录 ----
    /** 登录按钮（session 过期时出现） */
    loginButton: "getByRole('button', { name: '登 录' })",

    // ---- 审批相关 Tab（ID 固定） ----
    /** 审批列表 Tab */
    tabApprovalList: "//*[@id='rc-tabs-0-tab-tab_approvalList']",
    /** 详情-项目线索 Tab */
    tabLeadDetail: "//*[@id='rc-tabs-0-tab-tab_approval']",

    // ---- 项目线索 Tab ----
    /** 项目线索 Tab */
    tabProjectLead: "getByRole('tab', { name: '项目线索' }).first()",

    // ---- 项目档案相关 Tab（ID 动态变化，通过 text 匹配） ----
    /** 项目档案 Tab */
    tabArchiveList: "getByRole('tab', { name: '项目档案' }).first()",
    /** 详情-项目档案 Tab */
    tabArchiveDetail: 'text=详情-项目档案',

    // ---- 审批列表 ----
    /** 关联对象筛选下拉框 */
    approvalFilterRelatedObject: '.ant-select-selection-overflow',
    /** 关联对象筛选 — "项目线索"选项 */
    approvalFilterOptionProjectLead: "getByText('项目线索').nth(3)",
    /** 待审批项行元素 */
    approvalListItems: '.main-body-wrap-table',
    /** 待审批项的"流程标题"链接 */
    approvalListItemTitle: "getByText('线索转项目审批').first()",

    // ---- 详情-项目线索 ----
    /** 线索名称 */
    leadName: "div.forQA-name-clue.item-value",
    /** 业主名称 */
    leadOwner: "div.forQA-customerName__c-clue.item-value",
    /** 设计院 */
    leadDesignInstitute: "div.forQA-design__c-clue.item-value",
    /** 项目所在办事处 */
    leadOffice: "div.forQA-projOffice__c-clue.item-value",
    /** 详细地址 */
    leadAddress: "div.forQA-detailsAddress__c-clue.item-value ",

    // ---- 项目线索 Tab 列表 ----
    /** 审批状态筛选下拉框 */
    leadFilterApprovalStatus: "getByTitle('筛选').nth(2)",
    /** 审批状态 — "审批中"选项 */
    leadFilterOptionApproving: "getByRole('checkbox', { name: '审批中' })",
    /** 审批状态筛选 — 确认按钮 */
    leadFilterConfirm: "getByRole('button', { name: '确 定' })",
    /** 项目线索 — 搜索输入框 */
    leadSearchInput: "locator('.ant-input-group-wrapper.ant-input-search.ant-input-search-with-button.search-box > .ant-input-wrapper > .ant-input-affix-wrapper').nth(0)",
    /** 项目线索行元素 */
    leadResultRows: ".ant-table-row.ant-table-row-level-0",
    /** 行内 — 线索名称 */
    leadRowName: ".ant-table-cell.name.noWrap.ant-table-cell-fix-left.ant-table-cell-ellipsis",
    /** 行内 — 业主名称 */
    leadRowOwnerName: ".ant-table-cell.customerName__c.noWrap.ant-table-cell-fix-left.ant-table-cell-ellipsis",
    /** 行内 — 设计院 */
    leadRowDesignInstitute: ".ant-table-cell.design__c.noWrap.ant-table-cell-fix-left.ant-table-cell-ellipsis",
    /** 行内 — 创建时间 */
    leadRowCreateTime: ".ant-table-cell.createdOn.ant-table-cell-fix-left.ant-table-cell-fix-left-last.ant-table-cell-ellipsis",
    /** 行内 — 详细地址 */
    leadRowAddress: ".ant-table-cell.detailsAddress__c.noWrap.ant-table-cell-ellipsis",

    // ---- 审批操作 ----
    /** 审批通过按钮 */
    approveButton: "getByRole('button', { name: '通 过' })",
    /** 驳回按钮 */
    rejectButton: "getByRole('button', { name: '驳 回' })",
    /** 审核意见输入框 */
    opinionInput: "getByRole('textbox', { name: '请输入审核意见，支持快捷键Ctrl+Enter' })",
    /** 提交审批按钮 */
    submitButton: "getByRole('button', { name: '确 定' })",

    // ---- 项目档案 ----
    /** 阶段状态筛选下拉框 */
    archiveFilterStatus: "getByTitle('筛选').nth(4)",
    /** 阶段状态 — "进行中"选项 */
    archiveFilterOptionInProgress: "locator('.ant-tree-checkbox-inner').first()",
    /** 阶段状态 — "赢单"选项 */
    archiveFilterOptionWin: "locator('.ant-tree-checkbox-inner').nth(1)",
    /** 阶段状态筛选 — 下拉框确认按钮 */
    archiveFilterConfirm: "getByRole('button', { name: '确 定' })",
    /** 项目档案 — 搜索输入框 */
    archiveSearchInput: "locator('.ant-input-group-wrapper.ant-input-search.ant-input-search-with-button.search-box > .ant-input-wrapper > .ant-input-affix-wrapper').nth(1)",
    /** 项目行元素 */
    archiveProjectRows: ".ant-table-row.ant-table-row-level-0",
    /** 行内 — 项目名称 */
    archiveProjectName: ".ant-table-cell.name.noWrap.ant-table-cell-fix-left.ant-table-cell-ellipsis",
    /** 行内 — 客户名称 */
    archiveCustomerName: ".ant-table-cell.customer__c.noWrap.ant-table-cell-fix-left.ant-table-cell-ellipsis",
    /** 行内 — 设计院 */
    archiveDesignInstitute: ".ant-table-cell.designInst__c.noWrap.ant-table-cell-ellipsis",
    /** 行内 — 项目所在办事处 */
    archiveOffice: ".ant-table-cell.projectOffice__c.noWrap.ant-table-cell-ellipsis",
    /** 行内 — 详细地址 */
    archiveAddress: ".ant-table-cell.detailsAdd__c.noWrap.ant-table-cell-ellipsis",

    // ---- 项目档案详情 ----
    /** 详情页 — 负责人 */
    archiveOwner: "div.forQA-owner-project3X.item-value",

    // ---- 评论区 ----
    /** 评论输入框 */
    commentInput: "getByRole('textbox', { name: '请输入评论，支持粘贴(Ctrl+V)上传图片和附件' })",
    /** 评论提交按钮 */
    commentSubmit: "getByRole('button', { name: '发 表' })",
  },

  // ============================================================
  // 时间配置（毫秒）
  // ============================================================
  timing: {
    /** Tab 切换后内容刷新等待 */
    pageTransition: 2000,
    /** 场景二 — @负责人前等待 */
    scenarioWait: 20000,
    /** 网络空闲等待超时 */
    networkIdle: 5000,
    /** 元素等待超时 */
    elementTimeout: 10000,
  },

  // ============================================================
  // DeepSeek 大模型配置（通过环境变量配置）
  // ============================================================
  deepseek: {
    /** DeepSeek API Key */
    apiKey: process.env.DEEPSEEK_API_KEY || '',
    /** 模型名称 */
    model: process.env.DEEPSEEK_MODEL || 'deepseek-v4-pro',
  },

  // ============================================================
  // 浏览器配置
  // ============================================================
  browser: {
    /** Chrome 用户数据目录（可选，设置后复用登录状态） */
    profilePath: process.env.BROWSER_PROFILE_PATH || '',
    /** 是否无头模式 */
    headless: false,
  },

};
