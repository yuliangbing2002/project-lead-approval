/**
 * 审批模块
 * 审批列表 Tab → 筛选项目线索 → 点击流程标题跳转到详情-项目线索 Tab → 提取字段 → 审批。
 */

import config from '../config.js';
import { goToApprovalList, goToLeadDetail } from './navigation.js';
import { click, findAll, textContent, fill, getLocator } from './locator.js';

const { selectors, timing } = config;

let approvalFilterApplied = false;

async function waitForReady(page) {
  await page.waitForTimeout(timing.pageTransition);
  await page.waitForLoadState('networkidle', { timeout: timing.networkIdle }).catch(() => {});
}

/**
 * 切换到审批列表 Tab，筛选"项目线索"，返回待审批项。
 * 筛选只执行一次（首次调用），后续调用直接读取已筛选的列表。
 */
export async function getPendingLeads(page) {
  await goToApprovalList(page);

  if (!approvalFilterApplied) {
    await click(page, selectors.approvalFilterRelatedObject);
    await page.waitForTimeout(300);
    await page.keyboard.insertText('项目线索');
    await page.waitForTimeout(200);
    await page.keyboard.press('Enter');
    await page.waitForTimeout(300);
    await page.keyboard.press('Escape');
    await waitForReady(page);
    approvalFilterApplied = true;
  }

  const items = await findAll(page, selectors.approvalListItems);
  console.log(`找到 ${items.length} 条待审批项目线索`);
  return items;
}

/**
 * 点击"流程标题"，跳转到详情-项目线索 Tab。
 * @param {import('playwright').Page} page
 * @param {import('playwright').Locator} leadLocator - 审批行 Locator
 */
export async function enterLeadDetail(page, leadLocator) {
  await goToApprovalList(page);

  if (selectors.approvalListItemTitle) {
    const titleLoc = getLocator(leadLocator, selectors.approvalListItemTitle);
    await titleLoc.click();
  } else {
    await leadLocator.click();
  }
  await waitForReady(page);
}

/**
 * 在详情-项目线索 Tab 提取字段。
 */
export async function extractLeadInfo(page) {
  const leadInfo = {
    leadName: await textContent(page, selectors.leadName),
    ownerName: await textContent(page, selectors.leadOwner),
    designInstitute: await textContent(page, selectors.leadDesignInstitute),
    office: await textContent(page, selectors.leadOffice),
    address: await textContent(page, selectors.leadAddress),
  };

  console.log('已提取线索信息:', leadInfo);
  return leadInfo;
}

/**
 * 审批通过。
 */
export async function approveLead(page, opinion) {
  await goToLeadDetail(page);

  await click(page, selectors.approveButton);
  await page.waitForTimeout(500);
  await fillOpinionAndSubmit(page, opinion);
  console.log('审批通过:', opinion);
}

/**
 * 驳回。
 */
export async function rejectLead(page, opinion) {
  await goToLeadDetail(page);

  await click(page, selectors.rejectButton);
  await page.waitForTimeout(500);
  await fillOpinionAndSubmit(page, opinion);
  console.log('已驳回:', opinion);
}

async function fillOpinionAndSubmit(page, opinion) {
  await fill(page, selectors.opinionInput, opinion);
  await page.waitForTimeout(300);
  await click(page, selectors.submitButton);
  await waitForReady(page);
}
