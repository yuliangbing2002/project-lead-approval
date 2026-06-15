/**
 * 大模型调用模块
 * 通过 DeepSeek API 生成搜索关键词、判断项目是否重复。
 */

import config from '../config.js';

const { apiKey, model } = config.deepseek;
const BASE_URL = 'https://api.deepseek.com/v1/chat/completions';

async function chat(messages, maxTokens = 200) {
  const res = await fetch(BASE_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.1,
      max_tokens: maxTokens,
    }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`DeepSeek API 调用失败 (${res.status}): ${text}`);
  }

  const data = await res.json();
  return data.choices[0].message.content.trim();
}

/**
 * 从文本中提取 >=3 字的关键短语用于搜索。
 * @param {string} text - 线索名称或业主名称
 * @returns {Promise<string>} 关键短语
 */
export async function generateKeyword(text) {
  if (!text || text.length < 3) return text;

  const messages = [
    {
      role: 'system',
      content: '你是一个中文文本处理助手。从用户输入的项目/公司名称中提取最具辨识度的关键短语。优先级规则：1. 优先提取编号（如ZD-2024-001）、X万吨等量级数字，不限长度；2. 其次优先提取地名/机构名等专有名词（如大学名、公司名、地名），不限长度；3. 以上均无，提取3~7个字的核心短语。注意：专有名词 > 泛化描述词（如"新建""学生宿舍""项目设计"等）。只返回关键短语本身，不要加引号、标点或任何解释。',
    },
    {
      role: 'user',
      content: `请从以下名称中提取关键短语（>=3字且<=7字）：${text}`,
    },
  ];

  const keyword = await chat(messages, 1000);

  if (keyword.length >= 3) return keyword;
  // 兜底：取前3个字
  return text.replace(/\s/g, '').substring(0, 3);
}

/**
 * 判断待审批线索是否与已有项目重复。
 * @param {string} leadName
 * @param {string} ownerName
 * @param {Array<{ projectName: string, customerName: string }>} projects
 * @returns {Promise<{ isDuplicate: boolean, matchedIndices: number[], reason: string }>}
 */
export async function judgeDuplicate(leadName, ownerName, projects, address) {
  if (!projects || projects.length === 0) {
    return { isDuplicate: false, matchedIndices: [], reason: '无候选项目' };
  }

  const projectList = projects
    .map((p, i) => {
      const addr = p.address ? `，地址：${p.address}` : '';
      return `${i + 1}. ${p.projectName}（业主：${p.customerName}，设计院：${p.designInstitute}${addr}）`;
    })
    .join('\n');

  const addressLine = address ? `\n详细地址：${address}` : '';

  const messages = [
    {
      role: 'system',
      content: `你是一个项目查重专家。你需要判断待审批的"线索项目"是否与已有项目重复。

规则（按优先级）：
1. 地块编号/宗地编号/储出号/出让编号（如JDC3-0201）是土地唯一标识——核心地块编号一致说明是同一块地，但需区分期数：编号后缀不同（如一标/二标、一期/二期、A地块/B地块）说明是不同的标段/期数，不能判重复；仅当编号核心部分一致且期数/标段也相同时才判重复
2. 若无地块编号，项目名称核心部分一致 → 判重复（期数不同则不重复）。注意：若一方有名确期数（如二期）而另一方名称未写明期数，未写明期数的一方默认视为一期
3. 详细地址和设计院为辅助参考，不能单独作为判重依据。但地址在不同市或不同省一定判不重复
4. 以下情况判不重复：地址在不同市或不同省、地块编号核心部分虽同但期数/标段不同
5. 如果重复，必须列出所有匹配的已有项目，不可遗漏
6. 只回复一行，格式为："重复 | 1, 3" 或 "不重复"
   （多个用英文逗号分隔，数字为已有项目列表的编号）`,
    },
    {
      role: 'user',
      content: `待审批线索：${leadName}（业主：${ownerName}）${addressLine}

已有项目列表（共${projects.length}个）：
${projectList}

请逐条判断，列出所有重复的项目编号。`,
    },
  ];

  const reply = await chat(messages, 5000);
  console.log(`  大模型判断结果: ${reply}`);

  if (reply.startsWith('重复')) {
    const parts = reply.split('|');
    const raw = parts[1]?.trim() || '';
    const matchedIndices = raw
      .split(',')
      .map(s => parseInt(s.trim(), 10))
      .filter(n => !isNaN(n) && n > 0);
    return { isDuplicate: true, matchedIndices, reason: reply };
  }
  return { isDuplicate: false, matchedProjects: [], reason: reply };
}

/**
 * 判断两个设计院名称是否指向同一实体（含分公司、简称、个别字差异）。
 * @param {string} name1 - 线索中的设计院
 * @param {string} name2 - 已有项目的设计院
 * @returns {Promise<boolean>}
 */
export async function judgeSameDesignInstitute(name1, name2) {
  if (!name1 || !name2) return false;
  if (name1.trim() === name2.trim()) return true;

  const messages = [
    {
      role: 'system',
      content: `你是一个企业名称匹配专家。判断两个设计院/建筑设计公司名称是否指向同一实体。

规则（从宽判定）：
1. 分院/分公司属于总公司 → 相同（如"同济大学建筑设计院同励分院"属于"同济大学建筑设计研究院"）
2. "建筑设计院"≈"建筑设计研究院"≈"建筑设计院有限公司"≈"建筑设计有限公司" → 核心一致，视为相同
3. 核心机构名一致、仅后缀不同（"有限公司""股份有限公司""（集团）有限公司""分院""分公司"）→ 相同
4. 核心机构名主体一致，仅组织类型词中存在一字之差（如"设计院"与"设计"、"研究院"与"研究"、"勘测院"与"勘测"）→ 相同
5. 个别字差异但明显同一家公司 → 相同
6. 只回复一个字："是"或"否"`,
    },
    {
      role: 'user',
      content: `名称1：${name1}\n名称2：${name2}\n\n这两个名称是否指向同一家设计院？`,
    },
  ];

  const reply = await chat(messages, 200);
  console.log(`  设计院对比: "${name1}" vs "${name2}" → ${reply}`);
  return reply.startsWith('是');
}
