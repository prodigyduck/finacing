/**
 * Extract markdown table data rows (skip header + separator).
 * Returns rows as string arrays (padded to the column count).
 */
export function extractTableRows(
  content: string,
  columnCount: number,
): string[][] {
  const lines = content.split(/\r?\n/)
  const rows: string[][] = []
  let inTable = false
  let separatorSeen = false

  for (const line of lines) {
    const stripped = line.trim()
    if (!stripped.startsWith('|')) {
      if (inTable && rows.length > 0) break
      continue
    }
    const cells = stripped.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())
    if (!separatorSeen) {
      if (cells.every((c) => /^[-:]+$/.test(c))) {
        separatorSeen = true
      }
      inTable = true
      continue
    }
    if (cells.length >= columnCount - 1) {
      while (cells.length < columnCount) cells.push('')
      rows.push(cells.slice(0, columnCount))
    }
  }
  return rows
}

/**
 * Parse a value string, stripping commas and the 원 unit.
 */
export function parseValue(valueStr: string): number {
  const cleaned = valueStr.replace(/[,원]/g, '').trim()
  if (!cleaned) throw new Error('빈 값')
  const num = Number(cleaned)
  if (Number.isNaN(num)) throw new Error(`유효하지 않은 숫자: ${valueStr}`)
  return num
}
