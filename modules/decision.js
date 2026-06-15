import { judgeSameDesignInstitute } from './llm.js';

/**
 * 场景判定模块
 * 根据查重结果判定五种审批场景，生成对应的审核意见和操作指令。
 *
 * 决策矩阵：
 * | 匹配数 | 设计院   | 办事处   | 场景   | 动作              |
 * |--------|----------|----------|--------|-------------------|
 * | 0      | -        | -        | 情形一 | 通过              |
 * | 1      | 不同     | 不同     | 情形二 | 通过 + 评论区评论 |
 * | 1      | 不同     | 相同     | 情形三 | 驳回              |
 * | 1      | 相同     | -        | 情形四 | 驳回              |
 * | ≥2     | -        | -        | 情形五 | 驳回              |
 */

/**
 * @typedef {Object} LeadInfo
 * @property {string} leadName
 * @property {string} ownerName
 * @property {string} designInstitute
 * @property {string} office
 */

/**
 * @typedef {Object} DuplicateProject
 * @property {string} projectName
 * @property {string} customerName
 * @property {string} designInstitute
 * @property {string} office
 */

/**
 * @typedef {Object} Decision
 * @property {number} scenario - 场景编号 1-5
 * @property {'approve'|'reject'} action - 操作类型
 * @property {string} opinion - 审核意见
 * @property {boolean} needsComment - 是否需要追加评论区 @负责人
 * @property {string} [comment] - 评论区内容（仅场景二）
 * @property {DuplicateProject[]} duplicates - 匹配的重复项目
 */

/**
 * 格式化重复项目的摘要信息。
 */
function formatDupInfo(dup) {
  return dup.projectName;
}

/**
 * 根据查重结果判定场景。
 * @param {LeadInfo} leadInfo
 * @param {DuplicateProject[]} duplicates
 * @returns {Decision}
 */
export async function determineScenario(leadInfo, duplicates) {
  const count = duplicates.length;

  // ---- 情形一：无重复，直接通过 ----
  if (count === 0) {
    return {
      scenario: 1,
      action: 'approve',
      opinion: '审核通过，请七日内及时跟进。',
      needsComment: false,
      duplicates: [],
    };
  }

  // ---- 情形五：≥2 个重复，驳回 ----
  if (count >= 2) {
    const dupInfo = duplicates.map(formatDupInfo).join('；');
    return {
      scenario: 5,
      action: 'reject',
      opinion: `项目最多允许两支团队同时跟进，驳回。${dupInfo}`,
      needsComment: false,
      duplicates,
    };
  }

  // ---- 只有 1 个重复项目 ----
  const dup = duplicates[0];
  const sameDesignInstitute = await judgeSameDesignInstitute(
    leadInfo.designInstitute, dup.designInstitute
  );
  const sameOffice = leadInfo.office.trim() === dup.office.trim();

  // 情形四：设计院相同 → 驳回
  if (sameDesignInstitute) {
    return {
      scenario: 4,
      action: 'reject',
      opinion: `项目重复，驳回。${formatDupInfo(dup)}`,
      needsComment: false,
      duplicates,
    };
  }

  // 情形三：设计院不同但办事处相同 → 驳回
  if (sameOffice) {
    return {
      scenario: 3,
      action: 'reject',
      opinion: `项目不允许同一部门二次报备，驳回。${formatDupInfo(dup)}`,
      needsComment: false,
      duplicates,
    };
  }

  // 情形二：设计院不同、办事处也不同 → 通过 + 评论区通知
  const comment =
    '项目重复，设计院不同各自跟进，后期不可更改设计院，最终归属以图纸设计院为准。' +
    `${leadInfo.leadName}、${leadInfo.office}；` +
    `${dup.projectName}、${dup.office}`;

  return {
    scenario: 2,
    action: 'approve',
    opinion: '审核通过，请七日内及时跟进。',
    needsComment: true,
    comment,
    duplicates,
  };
}
