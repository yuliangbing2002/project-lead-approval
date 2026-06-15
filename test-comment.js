/**
 * 测试评论区输入功能 — 仅输入文本，不提交
 */

import { launchBrowser, closeBrowser } from './modules/browser.js';
import { goToApprovalList, goToArchiveList } from './modules/navigation.js';
import { click, forceClick, fill, getLocator, textContent } from './modules/locator.js';
import config from './config.js';

const { selectors, timing } = config;

async function main() {
  console.log('==== 测试评论区输入功能 ====\n');

  const { context, page } = await launchBrowser();

  try {
    await page.goto(config.urls.crmUrl, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForTimeout(5000);
    console.log('已打开 CRM');

    // 登录
    const loginSel = selectors.loginButton;
    if (loginSel) {
      try {
        const loc = getLocator(page, loginSel);
        if (loc && await loc.isVisible({ timeout: 3000 })) {
          console.log('点击登录...');
          await loc.click();
          await page.waitForTimeout(3000);
          await page.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {});
        }
      } catch {}
    }

    // 进入审批列表 → 切换到已办 → 筛选项目线索 → 点击任意一条
    await goToApprovalList(page);
    console.log('切换到已办...');
    await page.getByRole('menuitem', { name: '已办' }).click();
    await page.waitForTimeout(timing.pageTransition);
    await page.waitForLoadState('networkidle', { timeout: timing.networkIdle }).catch(() => {});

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

    console.log('点击第一条已办项目线索...');
    await page.getByText('线索转项目审批').first().click();
    await page.waitForTimeout(timing.pageTransition);
    await page.waitForLoadState('networkidle', { timeout: timing.networkIdle }).catch(() => {});

    // 先切到项目线索 Tab，再切到项目档案 Tab
    await click(page, selectors.tabProjectLead);
    await page.waitForTimeout(timing.pageTransition);

    // 切到项目档案 Tab
    await goToArchiveList(page);

    // 限定可见 tabpanel
    const visiblePanel = page.locator('.ant-tabs-tabpane:visible').first();

    // 筛选"进行中"（若未筛过）
    console.log('筛选进行中...');
    const filterIcon = page.locator('th').filter({ hasText: '阶段状态' }).locator('[title="筛选"]');
    await filterIcon.dispatchEvent('click');
    await page.waitForTimeout(2000);
    await forceClick(page, selectors.archiveFilterOptionInProgress);
    await page.waitForTimeout(500);
    await forceClick(page, selectors.archiveFilterConfirm);
    await page.waitForTimeout(timing.pageTransition);
    await page.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {});

    // 搜索项目并点击进入详情
    const name = '浦东新区';
    console.log(`搜索项目: ${name}`);

    const searchInput = getLocator(page, selectors.archiveSearchInput);
    await searchInput.click();
    await page.waitForTimeout(200);
    await page.keyboard.press('Control+a');
    await page.waitForTimeout(100);
    await page.keyboard.insertText(name);
    await page.waitForTimeout(300);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(timing.pageTransition);
    await page.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {});

    await visiblePanel.getByText(name).first().click();
    await page.waitForTimeout(timing.pageTransition);
    await page.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {});
    console.log('已进入项目详情');

    // 提取负责人
    const owner = await textContent(page, selectors.archiveOwner);
    console.log(`\n负责人: ${owner || '未找到'}`);

    // 测试 @负责人 评论输入
    const testText = owner ? `@${owner} [测试] 评论区输入功能验证` : '[测试] 评论区输入功能验证';
    console.log(`向评论框输入: "${testText}"`);

    // 下滑到评论区 — 模拟鼠标滚轮滚动
    for (let i = 0; i < 5; i++) {
      await page.mouse.wheel(0, 500);
      await page.waitForTimeout(300);
    }

    await fill(page, selectors.commentInput, testText);
    await page.waitForTimeout(500);

    // 读取输入框内容验证
    const inputLoc = getLocator(page, selectors.commentInput);
    const actualValue = inputLoc ? await inputLoc.inputValue() : '';
    console.log(`\n输入框实际内容: "${actualValue}"`);
    console.log(`输入${actualValue === testText ? '成功' : '失败'}`);
    console.log(`@负责人功能${actualValue.startsWith('@') ? '正常' : '异常'}`);

    // 不提交，测试关闭详情-项目档案 Tab
    console.log('\n关闭详情-项目档案 Tab...');
    await visiblePanel.getByRole('button', { name: '关 闭' }).click();
    await page.waitForTimeout(500);
    console.log('已关闭详情 Tab');

    // 停留几秒供观察
    console.log('\n3秒后关闭浏览器...');
    await page.waitForTimeout(3000);

  } finally {
    await closeBrowser(context);
  }
}

main().catch(err => { console.error('执行失败:', err); process.exit(1); });
