/**
 * 选择器辅助脚本 — 打开 CRM，交互式获取各元素的 XPath/CSS 选择器。
 *
 * 用法：node inspect.js
 * 1. 浏览器打开后，Playwright Inspector 会自动弹出
 * 2. 点击 Inspector 中的"Pick locator"按钮，然后点击页面元素
 * 3. 复制选择器填入 config.js
 *
 * 各步骤按回车继续。
 */

import { chromium } from 'playwright';
import config from './config.js';

const PROFILE = config.browser.profilePath;

async function main() {
  const context = await chromium.launchPersistentContext(PROFILE, {
    headless: false,
    channel: 'chrome',
    viewport: { width: 1440, height: 900 },
  });

  const page = context.pages()[0] || await context.newPage();

  // 打开 CRM
  await page.goto(config.urls.crmUrl, { waitUntil: 'networkidle' });
  console.log('已打开 CRM，Playwright Inspector 已启动\n');

  // ---- 步骤 1：获取四个 Tab ----
  console.log('【步骤 1】获取四个 Tab 的选择器');
  console.log('  在 Inspector 中点击"Pick locator"，然后依次点击以下 Tab：');
  console.log('  - 审批列表 Tab');
  console.log('  - 详情-项目线索 Tab（先点击审批列表中的一条流程标题即可出现）');
  console.log('  - 项目档案 Tab');
  console.log('  - 详情-项目档案 Tab（先点击项目档案中的一条项目名称即可出现）');
  console.log('');
  await page.pause();

  // ---- 步骤 2：审批列表 ----
  console.log('【步骤 2】审批列表页元素');
  console.log('  获取以下选择器：');
  console.log('  - approvalFilterRelatedObject：关联对象筛选下拉框');
  console.log('  - approvalFilterOptionProjectLead："项目线索"选项');
  console.log('  - approvalListItems：审批行元素');
  console.log('  - approvalListItemTitle：流程标题链接');
  await page.pause();

  // ---- 步骤 3：详情-项目线索 ----
  console.log('【步骤 3】详情-项目线索 Tab');
  console.log('  点击一条流程标题进入详情 Tab，然后获取：');
  console.log('  - leadName：线索名称');
  console.log('  - leadOwner：业主名称');
  console.log('  - leadDesignInstitute：设计院');
  console.log('  - leadOffice：项目所在办事处');
  console.log('  - approveButton：审批通过按钮');
  console.log('  - rejectButton：驳回按钮');
  console.log('  - opinionInput：审核意见输入框');
  console.log('  - submitButton：提交按钮');
  await page.pause();

  // ---- 步骤 4：项目档案 ----
  console.log('【步骤 4】项目档案 Tab');
  console.log('  切换到项目档案 Tab，获取：');
  console.log('  - archiveFilterStatus：阶段状态筛选下拉框');
  console.log('  - archiveFilterOptionInProgress："进行中"选项');
  console.log('  - archiveProjectRows：项目行元素');
  console.log('  - archiveProjectName：行内-项目名称');
  console.log('  - archiveCustomerName：行内-客户名称');
  console.log('  - archiveDesignInstitute：行内-设计院');
  console.log('  - archiveOffice：行内-项目所在办事处');
  await page.pause();

  // ---- 步骤 5：评论区 ----
  console.log('【步骤 5】评论区（在详情-项目档案 Tab 中）');
  console.log('  点击一条项目名称进入详情-项目档案 Tab，获取：');
  console.log('  - commentInput：评论输入框');
  console.log('  - commentSubmit：评论提交按钮');
  console.log('  - mentionTrigger：@提及触发按钮');
  await page.pause();

  console.log('\n全部完成！将获取到的选择器填入 config.js 的对应字段即可。');

  await context.close();
}

main().catch((err) => {
  console.error('执行失败:', err);
  process.exit(1);
});
