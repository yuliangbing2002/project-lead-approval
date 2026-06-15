/**
 * 项目线索审批自动化 — 主入口
 *
 * CRM 为一级 Tab 结构（审批列表、详情-项目线索、项目档案、详情-项目档案）。
 *
 * 工作流：
 * 1. 启动浏览器 → 打开 CRM
 * 2. 审批列表 Tab → 筛选"项目线索" → 获取待审批列表
 * 3. 逐条处理：
 *    a. 点击流程标题 → 跳转详情-项目线索 Tab → 提取 4 个字段
 *    b. 项目线索 Tab → 审批流优先级校验（生成关键词 + 搜索 + LLM 判重 + 创建时间比较）
 *    c. 项目档案 Tab → 复用关键词搜索 + LLM 判重
 *    d. 将查重结果转为决策输入（按 LLM 返回的编号直接索引）
 *    e. 判定场景
 *    f. 切回详情-项目线索 Tab → 审批/驳回
 *    g. 场景二：等待 20s → 评论区 @负责人
 * 4. 输出结果汇总
 */

import { launchBrowser, closeBrowser } from './modules/browser.js';
import {
  getPendingLeads,
  enterLeadDetail,
  extractLeadInfo,
  approveLead,
  rejectLead,
} from './modules/approval.js';
import { searchAndDetectDuplicates } from './modules/archive.js';
import { checkLeadPriority } from './modules/lead-priority.js';
import { determineScenario } from './modules/decision.js';
import { printResult, printSummary } from './modules/reporter.js';
import { goToArchiveList } from './modules/navigation.js';
import { click, fill, getLocator, textContent } from './modules/locator.js';
import config from './config.js';

async function main() {
  console.log('==== 项目线索审批自动化 ====\n');

  const { context, page } = await launchBrowser();

  try {
    if (config.urls.crmUrl) {
      await page.goto(config.urls.crmUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(5000);
      console.log(`已打开 CRM: ${config.urls.crmUrl}`);
    }

    // 检测是否需要重新登录（session 被其他浏览器顶掉）
    await ensureLoggedIn(page);

    const results = [];
    let index = 0;

    while (true) {
      // 每次循环重新获取待审批列表
      const leadElements = await getPendingLeads(page);

      if (leadElements.length === 0) {
        console.log('没有待审批的项目线索，退出。');
        break;
      }

      const currentLead = leadElements[0];
      index++;
      console.log(`\n--- 处理第 ${index} 条线索 ---`);

      // a. 点击流程标题 → 跳转详情-项目线索 Tab → 提取字段
      let leadInfo;
      try {
        await enterLeadDetail(page, currentLead);
        leadInfo = await extractLeadInfo(page);
      } catch {
        console.log('流程标题未找到，所有线索已处理完毕');
        break;
      }

      // b. 进入项目线索Tab进行审批流优先级校验
      const priority = await checkLeadPriority(page, leadInfo);
      if (!priority.canProceed) {
        console.error(priority.reason);
        process.exit(1);
      }

      // c. 切换到项目档案 Tab，复用关键词搜索查重
      await goToArchiveList(page);
      const llmResult = await searchAndDetectDuplicates(
        page,
        leadInfo.leadName,
        leadInfo.ownerName,
        priority.keywordA,
        priority.keywordB,
        leadInfo.address
      );

      // d. 将大模型查重结果转为决策输入（直接按编号索引）
      const duplicates = [];
      if (llmResult.isDuplicate && llmResult.matchedIndices.length > 0) {
        for (const idx of llmResult.matchedIndices) {
          const project = llmResult.listC[idx - 1];
          if (project) {
            duplicates.push(project);
          } else {
            duplicates.push({ projectName: `#${idx}`, customerName: '', designInstitute: '', office: '' });
          }
        }
      }

      // e. 判定场景
      const decision = await determineScenario(leadInfo, duplicates);

      // f. 切回详情-项目线索 Tab → 审批/驳回
      if (decision.action === 'approve') {
        await approveLead(page, decision.opinion);
      } else {
        await rejectLead(page, decision.opinion);
      }

      // g. 场景二：评论区
      if (decision.needsComment) {
        await handleScenarioTwoComment(page, leadInfo, decision);
      }

      results.push({ leadInfo, decision });
      printResult(index, leadInfo, decision);
    }

    printSummary(results);
  } finally {
    await closeBrowser(context);
  }
}

/**
 * 检测页面是否有登录按钮，有则点击重新登录。
 */
async function ensureLoggedIn(page) {
  const selector = config.selectors.loginButton;
  if (!selector) return;

  try {
    const loc = getLocator(page, selector);
    if (loc && await loc.isVisible({ timeout: 3000 })) {
      console.log('检测到未登录，点击登录按钮...');
      await loc.click();
      await page.waitForTimeout(3000);
      await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
      console.log('已重新登录');
    }
  } catch {
    // 未找到登录按钮，说明已登录
  }
}

/**
 * 场景二：等待 20s，在两个项目档案评论区 @负责人 并留言。
 */
async function handleScenarioTwoComment(page, leadInfo, decision) {
  const { timing, selectors } = config;

  console.log(`等待 ${timing.scenarioWait / 1000} 秒后追加评论...`);
  await page.waitForTimeout(timing.scenarioWait);

  const dup = decision.duplicates[0];

  // 情形二前提：两个项目名称必须是包含关系，否则无法通过一次搜索定位两个
  const aInB = dup.projectName.includes(leadInfo.leadName);
  const bInA = leadInfo.leadName.includes(dup.projectName);
  if (!aInB && !bInA) {
    console.error(
      `情形二项目名称非包含关系，需人工发表评论\n` +
      `  leadname: ${leadInfo.leadName}\n` +
      `  dupname: ${dup.projectName}`
    );
    process.exit(1);
  }

  // 取较短的作为搜索词
  const shortName = aInB ? leadInfo.leadName : dup.projectName;

  for (let pass = 0; pass < 2; pass++) {
    const project = pass === 0
      ? { name: leadInfo.leadName }
      : { name: dup.projectName };

    try {
      await goToArchiveList(page);

      // 限定可见 tabpanel，避免跨 Tab 匹配到隐藏面板的元素
      const visiblePanel = page.locator('.ant-tabs-tabpane:visible').first();

      // 用较短名称搜索（限定可见 tabpanel）
      const searchInput = getLocator(page, selectors.archiveSearchInput);
      if (searchInput) {
        await searchInput.click();
        await page.waitForTimeout(200);
        await page.keyboard.press('Control+a');
        await page.waitForTimeout(100);
        await page.keyboard.insertText(shortName);
        await page.waitForTimeout(300);
        await page.keyboard.press('Enter');
        await page.waitForTimeout(timing.pageTransition);
        await page.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {});
      }
      // 第一次搜索时检查是否有第3条：有则需人工处理
      if (pass === 0) {
        let thirdExists = true;
        try {
          await visiblePanel.getByText(shortName).nth(2).waitFor({ timeout: 3000 });
        } catch {
          thirdExists = false;
        }
        if (thirdExists) {
          console.error(
            `情形二出现特殊情况，需要人工发表评论\n` +
            `  leadname: ${leadInfo.leadName}\n` +
            `  dupname: ${dup.projectName}`
          );
          process.exit(1);
        }
      }

      // 第一次点第一个结果，第二次点第二个结果
      const target = visiblePanel.getByText(shortName);
      await (pass === 0 ? target.first().click() : target.nth(1).click());
      await page.waitForTimeout(timing.pageTransition);

      // 提取负责人并 @提及
      const owner = await textContent(page, selectors.archiveOwner);
      const commentText = owner ? `@${owner} ${decision.comment}` : decision.comment;

      // 下滑到评论区 — 模拟鼠标滚轮滚动
      for (let i = 0; i < 5; i++) {
        await page.mouse.wheel(0, 500);
        await page.waitForTimeout(300);
      }

      await fill(page, selectors.commentInput, commentText);
      await page.waitForTimeout(300);

      await click(page, selectors.commentSubmit);

      console.log(`已在评论区留言（项目: ${project.name}，@${owner || '无'}）`);

      // 关闭详情-项目档案 Tab（限定可见 tabpanel）
      await visiblePanel.getByRole('button', { name: '关 闭' }).click();
      await page.waitForTimeout(500);
    } catch (err) {
      console.warn(`评论区操作失败（项目: ${project.name}）:`, err.message);
    }
  }
}

main().catch((err) => {
  console.error('执行失败:', err);
  process.exit(1);
});
