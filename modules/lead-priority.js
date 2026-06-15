/**
 * 项目线索审批流优先级校验模块
 * 在进入项目档案Tab前，先进入项目线索Tab进行优先级校验。
 * 搜索"审批中"的线索，若存在更早创建的重复线索则阻止当前审批。
 */

import config from '../config.js';
import { click, forceClick, getLocator } from './locator.js';
import { generateKeyword, judgeDuplicate } from './llm.js';

const { selectors, timing } = config;

let leadFilterApplied = false;

/**
 * 在项目线索Tab中搜索，返回结果列表。
 */
async function searchLeads(page, keyword) {
  const searchLoc = getLocator(page, selectors.leadSearchInput)?.first();
  if (!searchLoc) return [];

  await searchLoc.click();
  await page.waitForTimeout(200);
  await page.keyboard.press('Control+a');
  await page.waitForTimeout(100);
  await page.keyboard.insertText(keyword);
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');

  await page.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(3000);

  const s = selectors;
  const leads = await page.evaluate(
    ({ rowSel, nameSel, ownerSel, designSel, timeSel, addrSel }) => {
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
          leadName: r.querySelector(nameSel)?.textContent?.trim() || '',
          ownerName: r.querySelector(ownerSel)?.textContent?.trim() || '',
          designInstitute: r.querySelector(designSel)?.textContent?.trim() || '',
          createTime: r.querySelector(timeSel)?.textContent?.trim() || '',
          address: r.querySelector(addrSel)?.textContent?.trim() || '',
        });
      }
      return result;
    },
    {
      rowSel: s.leadResultRows,
      nameSel: s.leadRowName,
      ownerSel: s.leadRowOwnerName,
      designSel: s.leadRowDesignInstitute,
      timeSel: s.leadRowCreateTime,
      addrSel: s.leadRowAddress,
    }
  );

  console.log(`  搜索"${keyword}" → ${leads.length} 条结果`);
  return leads;
}

/**
 * 解析中文日期时间字符串为 Date 对象。
 * 格式：2026年05月23日 19:14
 */
function parseCreateTime(timeStr) {
  if (!timeStr) return null;
  const match = timeStr.match(/(\d{4})年(\d{2})月(\d{2})日\s+(\d{2}):(\d{2})/);
  if (!match) return null;
  return new Date(+match[1], +match[2] - 1, +match[3], +match[4], +match[5]);
}

/**
 * 项目线索审批流优先级校验。
 *
 * @param {import('playwright').Page} page
 * @param {{ leadName: string, ownerName: string, designInstitute: string }} leadInfo
 * @returns {Promise<{ canProceed: boolean, reason: string }>}
 */
export async function checkLeadPriority(page, leadInfo) {
  console.log('\n==== 项目线索审批流优先级校验 ====');

  // 1. 切换到项目线索Tab
  console.log('\n切换到项目线索Tab...');
  await click(page, selectors.tabProjectLead);
  await page.waitForTimeout(timing.pageTransition);
  await page.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(3000);

  // 2. 筛选审批状态为"审批中"（仅首次）
  if (!leadFilterApplied) {
    console.log('\n筛选审批状态为"审批中"...');
    // 通过列头文本定位筛选图标，避免 nth 跨 Tab 面板串位
    const filterIcon = page.locator('th').filter({ hasText: '审批状态' }).locator('[title="筛选"]');
    await filterIcon.dispatchEvent('click');
    await page.waitForTimeout(2000);
    await forceClick(page, selectors.leadFilterOptionApproving);
    await page.waitForTimeout(500);
    await forceClick(page, selectors.leadFilterConfirm);
    await page.waitForTimeout(timing.pageTransition);
    await page.waitForLoadState('domcontentloaded', { timeout: 10000 }).catch(() => {});
    console.log('  已筛选为审批中状态');
    leadFilterApplied = true;
  }

  // 3. 生成两个关键词
  console.log(`\n生成关键词 A（线索名称: ${leadInfo.leadName}）...`);
  const keywordA = await generateKeyword(leadInfo.leadName);
  console.log(`  关键词 A: ${keywordA}`);

  console.log(`\n生成关键词 B（业主名称: ${leadInfo.ownerName}）...`);
  const keywordB = await generateKeyword(leadInfo.ownerName);
  console.log(`  关键词 B: ${keywordB}`);

  // 4. 搜索列表 A
  console.log(`\n用关键词 A 搜索项目线索...`);
  const listA = await searchLeads(page, keywordA);
  console.log(`\n--- 列表 A: ${listA.length} 条线索 ---`);
  listA.forEach((l, i) => {
    console.log(`  [${i + 1}] ${l.leadName} | ${l.ownerName} | ${l.designInstitute} | ${l.createTime} | ${l.address}`);
  });

  // 检查列表 A 是否存在完全同名的线索
  const nameCount = new Map();
  for (const item of listA) {
    const key = (item.leadName || '').trim();
    if (key) nameCount.set(key, (nameCount.get(key) || 0) + 1);
  }
  for (const [name, count] of nameCount) {
    if (count >= 2) {
      console.error(`列表 A 中存在 ${count} 条同名线索"${name}"，退出脚本`);
      process.exit(1);
    }
  }

  // 5. 搜索列表 B
  console.log(`\n用关键词 B 搜索项目线索...`);
  const listB = await searchLeads(page, keywordB);
  console.log(`\n--- 列表 B: ${listB.length} 条线索 ---`);
  listB.forEach((l, i) => {
    console.log(`  [${i + 1}] ${l.leadName} | ${l.ownerName} | ${l.designInstitute} | ${l.createTime} | ${l.address}`);
  });

  // 检查列表 B 是否存在完全同名的线索
  const nameCountB = new Map();
  for (const item of listB) {
    const key = (item.leadName || '').trim();
    if (key) nameCountB.set(key, (nameCountB.get(key) || 0) + 1);
  }
  for (const [name, count] of nameCountB) {
    if (count >= 2) {
      console.error(`列表 B 中存在 ${count} 条同名线索"${name}"，退出脚本`);
      process.exit(1);
    }
  }

  // 6. 合并去重 → 列表 C
  const merged = new Map();
  for (const item of [...listA, ...listB]) {
    const key = item.leadName?.trim();
    if (key && !merged.has(key)) {
      merged.set(key, item);
    }
  }
  const listC = Array.from(merged.values());
  console.log(`\n--- 合并去重后列表 C: ${listC.length} 条线索 ---`);
  listC.forEach((l, i) => {
    console.log(`  [${i + 1}] ${l.leadName} | ${l.ownerName} | ${l.designInstitute} | ${l.createTime} | ${l.address}`);
  });

  // 7. 去掉待审批线索本身 → 列表 D，同时获取其在列表中的创建时间
  const pendingName = (leadInfo.leadName || '').trim();

  let pendingCreateTime = '';
  const listD = [];
  for (const item of listC) {
    if ((item.leadName || '').trim() === pendingName) {
      pendingCreateTime = item.createTime;
    } else {
      listD.push(item);
    }
  }

  console.log(`\n待审批线索在项目线索Tab中的创建时间: ${pendingCreateTime || '未找到'}`);
  console.log(`\n--- 去掉自身后列表 D: ${listD.length} 条线索 ---`);
  listD.forEach((l, i) => {
    console.log(`  [${i + 1}] ${l.leadName} | ${l.ownerName} | ${l.designInstitute} | ${l.createTime} | ${l.address}`);
  });

  // 8. 列表 D 为空 → 无冲突，返回关键词供后续复用
  if (listD.length === 0) {
    console.log('  列表 D 为空，无审批流冲突，可以进入项目档案Tab');
    return { canProceed: true, reason: '', keywordA, keywordB };
  }

  // 9. LLM 判断是否有重复
  const llmResult = await judgeDuplicate(
    leadInfo.leadName,
    leadInfo.ownerName,
    listD.map(l => ({
      projectName: l.leadName,
      customerName: l.ownerName,
      designInstitute: l.designInstitute,
      address: l.address,
    })),
    leadInfo.address
  );

  if (!llmResult.isDuplicate) {
    console.log('  LLM判定无重复，可以进入项目档案Tab');
    return { canProceed: true, reason: '', keywordA, keywordB };
  }

  // 10. 有重复 → 比较创建时间
  console.log('\n发现重复线索，比较创建时间...');

  const myTime = parseCreateTime(pendingCreateTime);
  if (!myTime) {
    console.error(`无法解析待审批线索的创建时间: "${pendingCreateTime}"`);
    process.exit(1);
  }

  for (const idx of llmResult.matchedIndices) {
    const dupLead = listD[idx - 1];
    if (!dupLead) continue;

    console.log(`  待审批线索: "${leadInfo.leadName}" → ${pendingCreateTime}`);
    console.log(`  重复线索:   "${dupLead.leadName}" → ${dupLead.createTime}`);

    const dupTime = parseCreateTime(dupLead.createTime);
    if (!dupTime) {
      console.error(`无法解析重复线索的创建时间: "${dupLead.createTime}"`);
      process.exit(1);
    }

    if (myTime <= dupTime) {
      console.log('  待审批线索创建时间更早或相同，可以继续');
      return { canProceed: true, reason: '', keywordA, keywordB };
    } else {
      const reason =
        `项目线索审批流优先级冲突：待审批线索"${leadInfo.leadName}"` +
        `创建时间(${pendingCreateTime})晚于重复线索"${dupLead.leadName}"` +
        `创建时间(${dupLead.createTime})，退出脚本。`;
      console.log(`  ${reason}`);
      return { canProceed: false, reason };
    }
  }

  console.error('无法精确匹配到重复线索，退出程序');
  process.exit(1);
}
