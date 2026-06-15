/**
 * 浏览器管理模块
 * 负责启动/关闭 Playwright 浏览器实例，复用 Chrome profile 保持登录状态。
 */

import { chromium } from 'playwright';
import config from '../config.js';

/**
 * 启动浏览器，复用已有的 Chrome profile。
 * @returns {{ context: import('playwright').BrowserContext, page: import('playwright').Page }}
 */
export async function launchBrowser() {
  const { profilePath, headless } = config.browser;

  const context = await chromium.launchPersistentContext(profilePath, {
    headless,
    channel: 'chrome',
    viewport: null,
    args: ['--start-maximized'],
  });

  const page = context.pages()[0] || await context.newPage();

  console.log('浏览器已启动（复用 Chrome profile）');
  return { context, page };
}

/**
 * 关闭浏览器。
 * @param {import('playwright').BrowserContext} context
 */
export async function closeBrowser(context) {
  await context.close();
  console.log('浏览器已关闭');
}
