import { tool } from '@langchain/core/tools'
import { evaluate } from 'mathjs'
import { z } from 'zod'

const SAFE_CHARS = /^[\d+\-*/().,%\s^a-z]+$/i
const BANNED_WORDS =
  /\b(import|createUnit|parse|simplify|derivative|resolve|help|evaluate|compile|format)\b/i

export function safeCalculate(expression: string): string {
  const expr = expression.trim()
  if (!expr || expr.length > 100) {
    return '表达式为空或过长（最多 100 个字符），请传入简洁的数学算式。'
  }
  if (!SAFE_CHARS.test(expr) || BANNED_WORDS.test(expr)) {
    return '表达式包含不支持的字符，仅支持数字、. + - * / ( ) ^ % 与 sqrt 等基础数学函数。'
  }
  try {
    const result: unknown = evaluate(expr)
    if (typeof result === 'number' && !Number.isFinite(result)) {
      return `表达式 ${expr} 的计算结果不是有限数值（如除以 0），请检查算式。`
    }
    return `${expr} = ${String(result)}`
  } catch {
    return '表达式无法计算，请检查括号、运算符或函数名（例如乘法用 *，开方用 sqrt(3)）。'
  }
}

export const calculatorTool = tool(
  async ({ expression }: { expression: string }): Promise<string> => {
    return safeCalculate(expression)
  },
  {
    name: 'calculator',
    description:
      '精确数学计算。用户问“多少乘多少”“百分之几”“平方根”“费用上限”“复杂算术”时必须调用本工具。' +
      '模型心算不可靠，禁止自行心算。不用于天气、搜索或知识库查询。开方请写成 sqrt(3) 或 3^0.5。',
    schema: z.object({
      expression: z
        .string()
        .describe(
          '只含数字与 . + - * / ( ) ^ % 和 sqrt 的纯算式，例如 12345*6789、17.5*0.23、sqrt(3)、500*3*2',
        ),
    }),
  },
)
