/**
 * 选择器解析模块
 * 将 config.js 中的选择器字符串统一转为 Playwright Locator。
 *
 * 支持的格式：
 *   - CSS:          '.class-name'
 *   - XPath:        "//*[@id='xxx']"
 *   - text=:        'text=项目线索'
 *   - getByText:    "getByText('项目线索')"
 *                   "getByText('项目线索').nth(3)"
 *                   "getByText('项目线索').first()"
 *   - getByTitle:   "getByTitle('筛选')"
 *                   "getByTitle('筛选').nth(4)"
 *   - getByRole:    "getByRole('tab', { name: '项目档案' })"
 *                   "getByRole('tab', { name: '项目档案' }).first()"
 *   - locator:      "locator('.ant-tree-checkbox-inner').first()"
 *                   "locator('.ant-tree-checkbox-inner').nth(0)"
 */

import config from '../config.js';

const { timing } = config;

/**
 * 将选择器字符串转为 Playwright Locator。
 * @param {import('playwright').Page|import('playwright').Locator} root - page 或父级 Locator
 * @param {string} selectorStr
 * @returns {import('playwright').Locator|null}
 */
export function getLocator(root, selectorStr) {
  if (!selectorStr) return null;

  // getByText('xxx') / getByText('xxx').first() / getByText('xxx').nth(N)
  const byText = selectorStr.match(/^getByText\('(.+?)'\)(?:\.(first|nth)\((\d+)?\))?$/);
  if (byText) {
    let loc = root.getByText(byText[1]);
    if (byText[2] === 'nth' && byText[3] !== undefined) loc = loc.nth(parseInt(byText[3]));
    if (byText[2] === 'first') loc = loc.first();
    return loc;
  }

  // getByTitle('xxx') / getByTitle('xxx').first() / getByTitle('xxx').nth(N)
  const byTitle = selectorStr.match(/^getByTitle\('(.+?)'\)(?:\.(first|nth)\((\d+)?\))?$/);
  if (byTitle) {
    let loc = root.getByTitle(byTitle[1]);
    if (byTitle[2] === 'nth' && byTitle[3] !== undefined) loc = loc.nth(parseInt(byTitle[3]));
    if (byTitle[2] === 'first') loc = loc.first();
    return loc;
  }

  // getByRole('role', { name: 'xxx' }) / getByRole('role', { name: 'xxx' }).first() / .nth(N)
  const byRole = selectorStr.match(/^getByRole\('(.+?)',\s*\{\s*name:\s*'(.+?)'\s*\}\)(?:\.(first|nth)\((\d+)?\))?$/);
  if (byRole) {
    let loc = root.getByRole(byRole[1], { name: byRole[2] });
    if (byRole[3] === 'nth' && byRole[4] !== undefined) loc = loc.nth(parseInt(byRole[4]));
    if (byRole[3] === 'first') loc = loc.first();
    return loc;
  }

  // locator('css').first() / locator('css').nth(N)
  const locatorChain = selectorStr.match(/^locator\('(.+?)'\)(?:\.(first|nth)\((\d+)?\))?$/);
  if (locatorChain) {
    let loc = root.locator(locatorChain[1]);
    if (locatorChain[2] === 'nth' && locatorChain[3] !== undefined) loc = loc.nth(parseInt(locatorChain[3]));
    if (locatorChain[2] === 'first') loc = loc.first();
    return loc;
  }

  // CSS / XPath / text= / role= 等 Playwright 原生字符串
  return root.locator(selectorStr);
}

/**
 * 点击选择器对应的元素。
 * @param {object} [options] - Playwright click options
 */
export async function click(page, selectorStr, options) {
  const loc = getLocator(page, selectorStr);
  if (loc) await loc.click(options);
}

/**
 * 通过 JS dispatchEvent 强制点击（绕过 CSS visibility 检查）。
 * 用于 ant-design 表格中默认隐藏的筛选图标等场景。
 */
export async function forceClick(page, selectorStr) {
  const loc = getLocator(page, selectorStr);
  if (loc) await loc.dispatchEvent('click');
}

/**
 * 在元素内查找单个子元素（替代 page.$ / element.$）。
 */
export function find(page, selectorStr) {
  return getLocator(page, selectorStr);
}

/**
 * 在元素内查找所有子元素（替代 page.$$ / element.$$）。
 */
export function findAll(page, selectorStr) {
  const loc = getLocator(page, selectorStr);
  return loc ? loc.all() : [];
}

/**
 * 填写输入框（替代 page.fill / element.fill）。
 */
export async function fill(page, selectorStr, value) {
  const loc = getLocator(page, selectorStr);
  if (loc) await loc.fill(value);
}

/**
 * 等待元素可见。
 */
export async function waitFor(page, selectorStr) {
  const loc = getLocator(page, selectorStr);
  if (loc) {
    await loc.waitFor({ timeout: timing.elementTimeout });
    return loc;
  }
  return null;
}

/**
 * 获取元素文本内容。
 */
export async function textContent(page, selectorStr) {
  if (!selectorStr) return '';
  try {
    const loc = getLocator(page, selectorStr);
    return loc ? (await loc.textContent()).trim() : '';
  } catch {
    return '';
  }
}

/**
 * 检查某行内子元素的文本（用于遍历 archive 行等场景）。
 * @param {import('playwright').Locator} row - 行 Locator
 * @param {string} selectorStr - 子元素选择器
 */
export async function cellText(row, selectorStr) {
  return textContent(row, selectorStr);
}
