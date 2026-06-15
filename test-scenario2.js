import { determineScenario } from './modules/decision.js';

const leadInfo = {
  leadName: '中国轻纺城时尚天地项目设计项目',
  ownerName: '浙江中国轻纺城集团股份有限公司',
  designInstitute: '浙江省建筑设计研究院有限公司',
  office: '浙东战区',
};

// 构造一个重复项目：设计院不同、办事处不同 → 情形二
const duplicate = {
  projectName: '中国轻纺城时尚天地项目',
  customerName: '浙江中国轻纺城集团股份有限公司',
  designInstitute: '浙江大学建筑设计研究院有限公司',
  office: '浙北战区',
};

const result = await determineScenario(leadInfo, [duplicate]);

console.log('=== 情形二测试样本 ===\n');
console.log('线索信息:', JSON.stringify(leadInfo, null, 2));
console.log('\n重复项目:', JSON.stringify(duplicate, null, 2));
console.log('\n判定结果:');
console.log(`  场景: 情形${result.scenario}`);
console.log(`  动作: ${result.action}`);
console.log(`  意见: ${result.opinion}`);
console.log(`  需评论: ${result.needsComment}`);
if (result.comment) {
  console.log(`  评论内容: ${result.comment}`);
}
