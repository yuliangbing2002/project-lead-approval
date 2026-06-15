/**
 * 项目档案查重模块
 * 通过大模型生成关键词 → 搜索项目档案 → 合并去重 → 判断重复。
 */

import config from '../config.js';
import { click, forceClick, findAll, cellText, getLocator } from './locator.js';
import { generateKeyword, judgeDuplicate } from './llm.js';

const { selectors, timing } = config;

let archiveFilterApplied = false;

/**
 * 在搜索框中输入关键词搜索项目，返回项目列表。
 */
async function searchProjects(page, keyword) {
  const searchLoc = getLocator(page, selectors.archiveSearchInput)?.first();
  if (!searchLoc) return [];

  await searchLoc.click();
  await page.waitForTimeout(200);

  // Ctrl+A 全选 → 一次性粘贴关键词（避免逐字触发实时搜索） → 回车
  await page.keyboard.press('Control+a');
  await page.waitForTimeout(100);
  await page.keyboard.insertText(keyword);
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');

  // 等待页面跳转并完成渲染（客户端渲染可能无网络请求，加大等待）
  await page.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {});
  await page.waitForLoadState('networkidle', { timeout: timing.networkIdle }).catch(() => {});
  await page.waitForTimeout(3000);

  // 用 evaluate 在浏览器内一次性读取当前 DOM，限定可见 tabpanel
  const s = selectors;
  const projects = await page.evaluate(
    ({ rowSel, nameSel, customerSel, designSel, officeSel, addrSel }) => {
      // 只读可见 tabpane 内的表格行，避免读到隐藏 Tab 面板的数据
      const panes = document.querySelectorAll('.ant-tabs-tabpane');
      let container = document;
      for (const pane of panes) {
        if (pane.offsetParent !== null) {
          container = pane;
          break;
        }
      }
      const rows = container.querySelectorAll(rowSel);
      const result = [];
      for (let i = 0; i < Math.min(rows.length, 20); i++) {
        const r = rows[i];
        result.push({
          projectName: r.querySelector(nameSel)?.textContent?.trim() || '',
          customerName: r.querySelector(customerSel)?.textContent?.trim() || '',
          designInstitute: r.querySelector(designSel)?.textContent?.trim() || '',
          office: r.querySelector(officeSel)?.textContent?.trim() || '',
          address: r.querySelector(addrSel)?.textContent?.trim() || '',
        });
      }
      return result;
    },
    {
      rowSel: s.archiveProjectRows,
      nameSel: s.archiveProjectName,
      customerSel: s.archiveCustomerName,
      designSel: s.archiveDesignInstitute,
      officeSel: s.archiveOffice,
      addrSel: s.archiveAddress,
    }
  );

  console.log(`  搜索"${keyword}" → ${projects.length} 条结果`);
  return projects;
}

/**
 * 通过大模型生成关键词 → 搜索 → 合并去重 → 判断重复。
 * 在项目档案 Tab 中执行搜索操作。
 *
 * @param {import('playwright').Page} page
 * @param {string} leadName - 线索名称
 * @param {string} ownerName - 业主名称
 * @returns {Promise<{ isDuplicate: boolean, matchedProjects: string[], listC: object[] }>}
 */
export async function searchAndDetectDuplicates(page, leadName, ownerName, keywordA, keywordB, address) {
  console.log('\n==== 基于大模型的重复检测 ====');

  // 0. 筛选阶段状态为"进行中"（仅首次）
  if (!archiveFilterApplied) {
    console.log('\n筛选阶段状态为"进行中"+"赢单"...');
    // 通过列头文本定位筛选图标，避免 nth 跨 Tab 面板串位
    const filterIcon = page.locator('th').filter({ hasText: '阶段状态' }).locator('[title="筛选"]');
    await filterIcon.dispatchEvent('click');
    await page.waitForTimeout(2000);
    await forceClick(page, selectors.archiveFilterOptionInProgress);
    await page.waitForTimeout(500);
    await forceClick(page, selectors.archiveFilterOptionWin);
    await page.waitForTimeout(500);
    await forceClick(page, selectors.archiveFilterConfirm);
    await page.waitForTimeout(timing.pageTransition);
    await page.waitForLoadState('networkidle', { timeout: timing.networkIdle }).catch(() => {});
    console.log('  已筛选为进行中+赢单状态');
    archiveFilterApplied = true;
  }

  // 1. 生成关键词（优先使用传入的关键词，复用项目线索Tab的生成结果）
  if (!keywordA) {
    console.log(`\n生成关键词 A（线索名称: ${leadName}）...`);
    keywordA = await generateKeyword(leadName);
    console.log(`  关键词 A: ${keywordA}`);
  } else {
    console.log(`\n复用关键词 A: ${keywordA}`);
  }

  if (!keywordB) {
    console.log(`\n生成关键词 B（业主名称: ${ownerName}）...`);
    keywordB = await generateKeyword(ownerName);
    console.log(`  关键词 B: ${keywordB}`);
  } else {
    console.log(`\n复用关键词 B: ${keywordB}`);
  }

  // 2. 搜索列表 A
  console.log(`\n用关键词 A 搜索项目档案...`);
  const listA = await searchProjects(page, keywordA);
  console.log(`\n--- 列表 A: ${listA.length} 个项目 ---`);
  listA.forEach((p, i) => {
    console.log(`  [${i + 1}] ${p.projectName} | ${p.customerName} | ${p.designInstitute} | ${p.office} | ${p.address}`);
  });

  // 检查列表 A 是否存在完全同名的项目
  const nameCount = new Map();
  for (const item of listA) {
    const key = (item.projectName || '').trim();
    if (key) nameCount.set(key, (nameCount.get(key) || 0) + 1);
  }
  for (const [name, count] of nameCount) {
    if (count >= 2) {
      console.error(`列表 A 中存在 ${count} 个同名项目"${name}"，退出脚本`);
      process.exit(1);
    }
  }

  // 3. 搜索列表 B
  console.log(`\n用关键词 B 搜索项目档案...`);
  const listB = await searchProjects(page, keywordB);
  console.log(`\n--- 列表 B: ${listB.length} 个项目 ---`);
  listB.forEach((p, i) => {
    console.log(`  [${i + 1}] ${p.projectName} | ${p.customerName} | ${p.designInstitute} | ${p.office} | ${p.address}`);
  });

  // 检查列表 B 是否存在完全同名的项目
  const nameCountB = new Map();
  for (const item of listB) {
    const key = (item.projectName || '').trim();
    if (key) nameCountB.set(key, (nameCountB.get(key) || 0) + 1);
  }
  for (const [name, count] of nameCountB) {
    if (count >= 2) {
      console.error(`列表 B 中存在 ${count} 个同名项目"${name}"，退出脚本`);
      process.exit(1);
    }
  }

  // 4. 合并去重（按项目名称去重）
  const merged = new Map();
  for (const p of [...listA, ...listB]) {
    const key = p.projectName?.trim();
    if (key && !merged.has(key)) {
      merged.set(key, p);
    }
  }
  const listC = Array.from(merged.values());
  console.log(`\n--- 合并去重后列表 C: ${listC.length} 个项目 ---`);
  listC.forEach((p, i) => {
    console.log(`  [${i + 1}] ${p.projectName} | ${p.customerName} | ${p.designInstitute} | ${p.office} | ${p.address}`);
  });

  // 5. 大模型判断
  if (listC.length === 0) {
    console.log('  列表 C 为空，判定为不重复');
    return { isDuplicate: false, matchedProjects: [], listC };
  }

  const result = await judgeDuplicate(leadName, ownerName, listC, address);
  result.listC = listC;

  return result;
}
