/**
 * 结果报告模块
 * 在终端输出每条线索的审批结果及最终汇总。
 */

const SCENARIO_NAMES = {
  1: '情形一（无重复）',
  2: '情形二（1个重复，设计院/办事处不同）',
  3: '情形三（1个重复，设计院不同，办事处相同）',
  4: '情形四（1个重复，设计院相同）',
  5: '情形五（≥2个重复）',
};

const ACTION_LABELS = {
  approve: '通过',
  reject: '驳回',
};

/**
 * 输出单条审批结果。
 * @param {number} index - 序号
 * @param {{leadName: string}} leadInfo
 * @param {import('./decision.js').Decision} decision
 */
export function printResult(index, leadInfo, decision) {
  const actionLabel = ACTION_LABELS[decision.action];
  console.log('─'.repeat(60));
  console.log(`[${index}] ${leadInfo.leadName}`);
  console.log(`  场景: ${SCENARIO_NAMES[decision.scenario]}`);
  console.log(`  操作: ${actionLabel}`);
  console.log(`  审核意见: ${decision.opinion}`);
  if (decision.needsComment) {
    console.log(`  评论区: ${decision.comment}`);
  }
}

/**
 * 输出审批结果汇总。
 * @param {Array<{leadInfo: Object, decision: import('./decision.js').Decision}>} results
 */
export function printSummary(results) {
  const approved = results.filter((r) => r.decision.action === 'approve').length;
  const rejected = results.filter((r) => r.decision.action === 'reject').length;

  console.log('\n' + '='.repeat(60));
  console.log('审批结果汇总');
  console.log('='.repeat(60));
  console.log(`  总计: ${results.length} 条`);
  console.log(`  通过: ${approved} 条`);
  console.log(`  驳回: ${rejected} 条`);

  if (results.length > 0) {
    console.log('\n明细:');
    results.forEach((r, i) => {
      const label = ACTION_LABELS[r.decision.action];
      console.log(`  ${i + 1}. [${label}] ${r.leadInfo.leadName} — ${SCENARIO_NAMES[r.decision.scenario]}`);
    });
  }

  console.log('='.repeat(60));
}
