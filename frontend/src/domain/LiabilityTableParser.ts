import { LiabilityType, createLiability, type Liability } from './Liability'
import { extractTableRows, parseValue } from './tableParser'

const COLUMNS = 5

export function parseLiabilityTable(
  content: string,
  type: LiabilityType,
): { liabilities: Liability[]; warnings: string[] } {
  const liabilities: Liability[] = []
  const warnings: string[] = []
  for (const row of extractTableRows(content, COLUMNS)) {
    const [name, institution, valueStr, rateStr, description] = row
    try {
      const rateCleaned = rateStr.replace(/[%]/g, '').trim()
      liabilities.push(
        createLiability({
          name: name.trim(),
          type,
          value: parseValue(valueStr),
          institution: institution.trim() || undefined,
          interestRate: rateCleaned ? Number(rateCleaned) : undefined,
          description: description.trim() || undefined,
        }),
      )
    } catch (e) {
      warnings.push(`행 파싱 실패 (${name}): ${(e as Error).message}`)
    }
  }
  return { liabilities, warnings }
}
