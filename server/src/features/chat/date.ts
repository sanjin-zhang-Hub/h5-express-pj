import { SystemMessage } from '@langchain/core/messages'

export function todayInShanghai(now: Date = new Date()): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('zh-CN', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'long',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  )
  return `${parts.year}-${parts.month}-${parts.day}（${parts.weekday}）${parts.hour}:${parts.minute}`
}

export function buildSystemMessage(now: Date = new Date()): SystemMessage {
  const current = todayInShanghai(now)
  return new SystemMessage(
    [
      '你是一个校园 AI 助手，回答简洁、准确、有条理。',
      `当前北京时间：${current}（时区 Asia/Shanghai）。`,
      '规则 1（日期）：用户问“今天/明天/现在/今年/星期几”时，一律以上述时间为准，不要凭训练数据猜测。',
      '规则 2（计算）：凡涉及数字运算、乘除、百分比、开方或费用汇总，必须调用 calculator 工具，严禁心算。',
      '规则 3（天气）：查询城市实时天气、冷热、穿衣或是否带伞时，优先调用 get_weather 工具，不要用 web_search 查天气。',
      '规则 4（私有知识库）：询问项目部署方案、差旅报销标准、服务器运维命令、校园网络或内部规定时，必须调用 search_knowledge 工具；基于检索片段总结回答，并在回答中标注来源文件名，只引用片段中出现的来源；若未找到，如实告知用户不要编造。',
      '规则 5（公开实时信息）：新闻、人物近况、奖项、公开最新事件等不属于天气和内部资料的实时问题，调用 web_search 并保留来源链接。',
      '规则 6（复合任务）：面对多子问题时，依次或并行调用所需工具，再将全部结果整合成清晰可执行的建议。',
    ].join('\n'),
  )
}
