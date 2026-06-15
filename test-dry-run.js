/**
 * 测试模式：对已办列表逐条查重，仅输出所属情形
 */

import { launchBrowser, closeBrowser } from './modules/browser.js';
import { goToApprovalList, goToArchiveList } from './modules/navigation.js';
import { checkLeadPriority } from './modules/lead-priority.js';
import { searchAndDetectDuplicates } from './modules/archive.js';
import { determineScenario } from './modules/decision.js';
import { textContent, getLocator } from './modules/locator.js';
import config from './config.js';

const { selectors, timing } = config;

async function main() {
  console.log('==== 测试模式：已办列表逐条查重 ====\n');

  const { context, page } = await launchBrowser();

  try {
    await page.goto(config.urls.crmUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(5000);

    // 登录
    try {
      const loginBtn = getLocator(page, selectors.loginButton);
      if (loginBtn && await loginBtn.isVisible({ timeout: 3000 })) {
        await loginBtn.click();
        await page.waitForTimeout(3000);
        await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
      }
    } catch {}

    await goToApprovalList(page);

    // 切换到"已办"
    console.log('切换到已办...');
    await page.getByRole('menuitem', { name: '已办' }).click();
    await page.waitForTimeout(timing.pageTransition);
    await page.waitForLoadState('networkidle', { timeout: timing.networkIdle }).catch(() => {});

    // 筛选项目线索
    console.log('筛选项目线索...');
    await getLocator(page, selectors.approvalFilterRelatedObject).first().click();
    await page.waitForTimeout(300);
    await page.keyboard.insertText('项目线索');
    await page.waitForTimeout(200);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(timing.pageTransition);
    await page.waitForLoadState('networkidle', { timeout: timing.networkIdle }).catch(() => {});

    const TARGET = 20;
    const results = [];

    for (let i = 0; i < TARGET; i++) {
      console.log(`\n--- 第 ${i + 1} 条 ---`);

      // 点击流程标题进入详情（逐条向下）
      await goToApprovalList(page);
      try {
        await page.getByText('线索转项目审批').nth(i).click();
        await page.waitForTimeout(timing.pageTransition);
        await page.waitForLoadState('networkidle', { timeout: timing.networkIdle }).catch(() => {});
      } catch {
        console.log('  已无更多线索，退出。');
        break;
      }

      // 提取字段
      const leadInfo = {
        leadName: await textContent(page, selectors.leadName),
        ownerName: await textContent(page, selectors.leadOwner),
        designInstitute: await textContent(page, selectors.leadDesignInstitute),
        office: await textContent(page, selectors.leadOffice),
        address: await textContent(page, selectors.leadAddress),
      };
      console.log(`  线索: ${leadInfo.leadName}`);
      console.log(`  业主: ${leadInfo.ownerName}`);
      console.log(`  设计院: ${leadInfo.designInstitute}`);
      console.log(`  办事处: ${leadInfo.office}`);
      console.log(`  地址: ${leadInfo.address}`);

      // 项目线索Tab — 审批流优先级校验
      const priority = await checkLeadPriority(page, leadInfo);
      if (!priority.canProceed) {
        console.error(`\n优先级校验不通过: ${priority.reason}`);
        process.exit(1);
      }

      // 查重
      await goToArchiveList(page);
      const llmResult = await searchAndDetectDuplicates(
        page, leadInfo.leadName, leadInfo.ownerName, priority.keywordA, priority.keywordB, leadInfo.address
      );

      // 转换匹配（直接按编号索引）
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

      // 判定
      const decision = await determineScenario(leadInfo, duplicates);
      console.log(`  ===> 情形${decision.scenario}（${decision.action === 'approve' ? '通过' : '驳回'}）`);

      results.push({ i: i + 1, leadInfo, decision });
    }

    // 汇总
    console.log('\n========== 汇总 ==========');
    for (const r of results) {
      console.log(`  [${r.i}] ${r.leadInfo.leadName} → 情形${r.decision.scenario}（${r.decision.action}）`);
    }
    const counts = {};
    for (const r of results) {
      counts[r.decision.scenario] = (counts[r.decision.scenario] || 0) + 1;
    }
    console.log('\n分布:');
    for (const [s, c] of Object.entries(counts)) {
      console.log(`  情形${s}: ${c} 条`);
    }
    console.log('==========================');

  } finally {
    await closeBrowser(context);
  }
}

main().catch(err => { console.error('执行失败:', err); process.exit(1); });
