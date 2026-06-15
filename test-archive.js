/**
 * 测试脚本 — 构建虚拟线索，运行大模型查重流程
 * 用法：node test-archive.js
 */

import { launchBrowser, closeBrowser } from './modules/browser.js';
import { searchAndDetectDuplicates } from './modules/archive.js';
import config from './config.js';

// ============================================================
// 虚拟线索数据（按需修改）
// ============================================================
const VIRTUAL_LEAD = {
  leadName: '新建石湖湾科创中心',
  ownerName: '苏州石湖湾科创有限公司',
};

async function main() {
  console.log('==== 虚拟线索查重测试 ====\n');
  console.log(`线索名称: ${VIRTUAL_LEAD.leadName}`);
  console.log(`业主名称: ${VIRTUAL_LEAD.ownerName}`);

  const { context, page } = await launchBrowser();

  try {
    await page.goto(config.urls.crmUrl, { waitUntil: 'networkidle' });
    console.log(`\n已打开 CRM: ${config.urls.crmUrl}`);

    await ensureLoggedIn(page);

    // 切换到项目档案 Tab
    console.log('\n切换到项目档案 Tab...');
    await page.getByRole('tab', { name: '项目档案' }).click();
    await page.waitForTimeout(config.timing.pageTransition);
    await page.waitForLoadState('networkidle', { timeout: config.timing.networkIdle }).catch(() => {});
    console.log('已切换到项目档案 Tab');

    // 执行查重
    const result = await searchAndDetectDuplicates(
      page,
      VIRTUAL_LEAD.leadName,
      VIRTUAL_LEAD.ownerName
    );

    // 输出结果
    console.log('\n==== 查重结果汇总 ====');
    console.log(`是否重复:     ${result.isDuplicate ? '是' : '否'}`);
    console.log(`匹配项目:     ${result.matchedProjects?.join(', ') || '无'}`);
    console.log(`列表 C 数量:  ${result.listC.length}`);
    if (result.listC.length > 0) {
      console.log('\n列表 C 详情:');
      result.listC.forEach((p, i) => {
        console.log(`  [${i + 1}] ${p.projectName} | ${p.customerName} | ${p.designInstitute} | ${p.office}`);
      });
    }

    console.log('\n测试完成，即将关闭浏览器...');
  } finally {
    await closeBrowser(context);
  }
}

async function ensureLoggedIn(page) {
  try {
    const loginBtn = page.getByRole('button', { name: '登 录' });
    if (await loginBtn.isVisible({ timeout: 3000 })) {
      console.log('检测到未登录，点击登录...');
      await loginBtn.click();
      await page.waitForTimeout(3000);
      await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
    }
  } catch {
    // 已登录
  }
}

main().catch((err) => {
  console.error('测试失败:', err);
  process.exit(1);
});
