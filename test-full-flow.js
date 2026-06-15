/**
 * 全流程测试 — 仅输出审批意见，不执行实际审批
 * 测试样本：消防管业精密加工项目
 *
 * 覆盖完整流程：
 *   a. 项目线索Tab → 审批流优先级校验
 *   b. 项目档案Tab → 大模型关键词查重 + 场景判定
 */

import { launchBrowser, closeBrowser } from './modules/browser.js';
import { checkLeadPriority } from './modules/lead-priority.js';
import { searchAndDetectDuplicates } from './modules/archive.js';
import { determineScenario } from './modules/decision.js';
import { goToArchiveList } from './modules/navigation.js';
import config from './config.js';
import { getLocator } from './modules/locator.js';

async function main() {
  console.log('==== 全流程测试（仅输出审批意见）====\n');

  // 测试样本
  const leadInfo = {
    leadName: '厦门朱宸酒店管理有限公司益材集团总部大厦（含酒店）',
    ownerName: '厦门朱宸酒店管理有限公司',
    designInstitute: '江西省勘察设计研究院有限公司',
    office: '闽南战区',
    address: '',
  };

  console.log('测试样本:');
  console.log(`  线索名称: ${leadInfo.leadName}`);
  console.log(`  业主名称: ${leadInfo.ownerName}`);
  console.log(`  设计院:   ${leadInfo.designInstitute}`);
  console.log(`  办事处:   ${leadInfo.office}`);

  const { context, page } = await launchBrowser();

  try {
    if (config.urls.crmUrl) {
      await page.goto(config.urls.crmUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
      await page.waitForTimeout(5000);
      console.log(`\n已打开 CRM: ${config.urls.crmUrl}`);
    }

    // 确保登录
    const loginSel = config.selectors.loginButton;
    if (loginSel) {
      try {
        const loc = getLocator(page, loginSel);
        if (loc && await loc.isVisible({ timeout: 3000 })) {
          console.log('检测到未登录，点击登录按钮...');
          await loc.click();
          await page.waitForTimeout(3000);
          await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
          console.log('已重新登录');
        }
      } catch { /* 未找到登录按钮 */ }
    }

    // ---- a. 项目线索Tab → 审批流优先级校验 ----
    const priority = await checkLeadPriority(page, leadInfo);
    if (!priority.canProceed) {
      console.error(`\n优先级校验不通过: ${priority.reason}`);
      process.exit(1);
    }

    // ---- b. 项目档案Tab → 大模型查重 + 场景判定 ----
    console.log('\n切换到项目档案 Tab...');
    await goToArchiveList(page);

    const llmResult = await searchAndDetectDuplicates(
      page,
      leadInfo.leadName,
      leadInfo.ownerName,
      priority.keywordA,
      priority.keywordB,
      leadInfo.address
    );

    // 将查重结果转为决策输入（直接按编号索引）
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

    // 判定场景
    const decision = await determineScenario(leadInfo, duplicates);

    // 输出结果
    console.log('\n========== 审批意见 ==========');
    console.log(`场景:     情形${decision.scenario}`);
    console.log(`动作:     ${decision.action === 'approve' ? '通过' : '驳回'}`);
    console.log(`审核意见: ${decision.opinion}`);
    if (decision.needsComment) {
      console.log(`需评论区通知: 是`);
      console.log(`评论内容: ${decision.comment}`);
    } else {
      console.log(`需评论区通知: 否`);
    }
    if (duplicates.length > 0) {
      console.log(`重复项目:`);
      duplicates.forEach((d, i) =>
        console.log(`  [${i + 1}] ${d.projectName} | ${d.customerName} | ${d.designInstitute} | ${d.office}`)
      );
    }
    console.log('==============================');

  } finally {
    await closeBrowser(context);
  }
}

main().catch((err) => {
  console.error('执行失败:', err);
  process.exit(1);
});
