/**
 * 测试情形二第3条检查功能
 */

import { launchBrowser, closeBrowser } from './modules/browser.js';
import { goToArchiveList } from './modules/navigation.js';
import { click, getLocator } from './modules/locator.js';
import config from './config.js';

const { selectors, timing } = config;

async function main() {
  console.log('==== 测试情形二第3条检查 ====\n');

  const shortName = '睢河街道智能制造产业园项目';
  console.log(`短名称: ${shortName}`);

  const { context, page } = await launchBrowser();

  try {
    await page.goto(config.urls.crmUrl, { waitUntil: 'networkidle' });

    // 登录
    try {
      const loginBtn = getLocator(page, selectors.loginButton);
      if (loginBtn && await loginBtn.isVisible({ timeout: 3000 })) {
        await loginBtn.click();
        await page.waitForTimeout(3000);
        await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {});
      }
    } catch {}

    // 切到项目档案
    await goToArchiveList(page);

    // 筛选进行中
    console.log('筛选进行中...');
    await click(page, selectors.archiveFilterStatus);
    await page.waitForTimeout(500);
    await click(page, selectors.archiveFilterOptionInProgress);
    await page.waitForTimeout(300);
    await click(page, selectors.archiveFilterConfirm);
    await page.waitForTimeout(timing.pageTransition);
    await page.waitForLoadState('networkidle', { timeout: timing.networkIdle }).catch(() => {});

    // 搜索
    console.log(`搜索: ${shortName}`);
    const searchLoc = getLocator(page, selectors.archiveSearchInput);
    if (searchLoc) {
      await searchLoc.click();
      await page.waitForTimeout(200);
      await page.keyboard.press('Control+a');
      await page.waitForTimeout(100);
      await page.keyboard.insertText(shortName);
      await page.waitForTimeout(300);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(timing.pageTransition);
      await page.waitForLoadState('networkidle', { timeout: timing.networkIdle }).catch(() => {});
    }

    // 检查第1、2、3条
    const target = page.getByText(shortName);
    for (let i = 0; i < 3; i++) {
      const text = await target.nth(i).textContent().catch(() => '(不存在)');
      console.log(`  nth(${i}): "${text?.trim() || '(空)'}"`);
    }

    // 模拟情形二检查逻辑：第3条存在则需人工处理
    let exists = true;
    try {
      await target.nth(2).waitFor({ timeout: 300 });
    } catch {
      exists = false;
    }
    if (exists) {
      console.log('\n结果: 第3条存在，需人工处理！');
    } else {
      console.log('\n结果: 第3条不存在，可正常自动评论');
    }

  } finally {
    await closeBrowser(context);
  }
}

main().catch(err => { console.error('执行失败:', err); process.exit(1); });
