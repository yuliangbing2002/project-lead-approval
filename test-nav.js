import { launchBrowser, closeBrowser } from './modules/browser.js';
import { goToArchiveList, goToApprovalList } from './modules/navigation.js';
import config from './config.js';

async function main() {
  console.log('==== 测试 goToArchiveList ====\n');

  const { context, page } = await launchBrowser();

  try {
    await page.goto(config.urls.crmUrl, { waitUntil: 'networkidle' });

    // 登录
    try {
      const loginBtn = page.getByRole('button', { name: '登 录' });
      if (await loginBtn.isVisible({ timeout: 3000 })) {
        await loginBtn.click();
        await page.waitForTimeout(3000);
      }
    } catch {}

    // 先切到审批列表 Tab
    console.log('先切到审批列表 Tab...');
    await goToApprovalList(page);
    await page.waitForTimeout(1000);

    // 测试 goToArchiveList
    console.log('调用 goToArchiveList...');
    await goToArchiveList(page);

    // 看看当前 active tab 的文字
    const activeTabs = await page.locator('div.ant-tabs-tab.ant-tabs-tab-active').all();
    console.log(`当前激活的 tab 数量: ${activeTabs.length}`);
    for (let i = 0; i < activeTabs.length; i++) {
      const text = await activeTabs[i].textContent();
      console.log(`  [${i}] ${text?.trim()}`);
    }

    console.log('\n测试完成');
    await page.waitForTimeout(3000);
  } finally {
    await closeBrowser(context);
  }
}

main().catch(err => { console.error(err); process.exit(1); });
