/**
 * Tab 导航模块
 * 通过四种 Tab 切换页面内容：审批列表、详情-项目线索、项目档案、详情-项目档案。
 */

import config from '../config.js';
import { click, waitFor } from './locator.js';

const { selectors, timing } = config;

async function waitForReady(page) {
  await page.waitForTimeout(timing.pageTransition);
  await page.waitForLoadState('networkidle', { timeout: timing.networkIdle }).catch(() => {});
}

/** 切换到"审批列表"Tab */
export async function goToApprovalList(page) {
  await click(page, selectors.tabApprovalList);
  await waitForReady(page);
}

/** 切换到"详情-项目线索"Tab */
export async function goToLeadDetail(page) {
  await click(page, selectors.tabLeadDetail);
  await waitForReady(page);
}

/** 切换到"项目档案"Tab */
export async function goToArchiveList(page) {
  await click(page, selectors.tabArchiveList);
  await waitForReady(page);
}

/** 切换到"详情-项目档案"Tab */
export async function goToArchiveDetail(page) {
  await click(page, selectors.tabArchiveDetail);
  await waitForReady(page);
}
