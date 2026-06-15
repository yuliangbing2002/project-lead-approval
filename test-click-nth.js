/**
 * 测试点击第一个/第二个搜索结果
 */

import { launchBrowser, closeBrowser } from './modules/browser.js';
import { goToArchiveList } from './modules/navigation.js';
import { click, getLocator } from './modules/locator.js';
import config from './config.js';

const { selectors, timing } = config;

async function main() {
  console.log('==== 测试 nth(0) / nth(1) 点击 ====\n');

  const shortName = '睢河街道智能制造产业园项目';

  const { context, page } = await launchBrowser();

  try {
    await page.goto(config.urls.crmUrl, { waitUntil: 'networkidle' });

    try {
      const loginBtn = getLocator(page, selectors.loginButton);
      if (loginBtn && await loginBtn.isVisible({ timeout: 3000 })) {
        await loginBtn.click();
        await page.waitForTimeout(3000);
      }
    } catch {}

    await goToArchiveList(page);

    // 筛选进行中
    await click(page, selectors.archiveFilterStatus);
    await page.waitForTimeout(500);
    await click(page, selectors.archiveFilterOptionInProgress);
    await page.waitForTimeout(300);
    await click(page, selectors.archiveFilterConfirm);
    await page.waitForTimeout(timing.pageTransition);

    // 搜索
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

    const target = page.getByText(shortName);

    // 检查搜索结果
    for (let i = 0; i < 3; i++) {
      const text = await target.nth(i).textContent().catch(() => '(不存在)');
      console.log(`  nth(${i}): "${text?.trim() || '(空)'}"`);
    }

    // 点击第一个 → 进入详情 → 检测关闭按钮 → 关闭
    console.log('\n点击第一个结果...');
    await target.first().click();
    await page.waitForTimeout(timing.pageTransition);
    const close1 = page.getByRole('button', { name: '关 闭' });
    console.log(`  详情-项目档案 Tab${await close1.isVisible({ timeout: 3000 }).catch(() => false) ? '已打开' : '未打开'}`);
    await close1.click();
    await page.waitForTimeout(500);

    // 重新搜索
    if (searchLoc) {
      await searchLoc.click();
      await page.waitForTimeout(200);
      await page.keyboard.press('Control+a');
      await page.waitForTimeout(100);
      await page.keyboard.insertText(shortName);
      await page.waitForTimeout(300);
      await page.keyboard.press('Enter');
      await page.waitForTimeout(timing.pageTransition);
    }

    // 点击第二个 → 进入详情 → 检测关闭按钮 → 关闭
    console.log('点击第二个结果...');
    await target.nth(1).click();
    await page.waitForTimeout(timing.pageTransition);
    const close2 = page.getByRole('button', { name: '关 闭' });
    console.log(`  详情-项目档案 Tab${await close2.isVisible({ timeout: 3000 }).catch(() => false) ? '已打开' : '未打开'}`);
    await close2.click();
    await page.waitForTimeout(500);

    console.log('\n点击测试完成，两个结果都能成功进入详情');

  } finally {
    await closeBrowser(context);
  }
}

main().catch(err => { console.error('执行失败:', err); process.exit(1); });
