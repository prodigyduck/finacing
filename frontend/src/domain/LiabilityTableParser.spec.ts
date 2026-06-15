import { describe, it, expect } from 'vitest'
import { LiabilityType } from './Liability'
import { parseLiabilityTable } from './LiabilityTableParser'

const WITH_RATE = `# 주택담보대출

| 부채명 | 기관 | 잔액(원) | 이자율(%) | 비고 |
|--------|------|----------|-----------|------|
| 아파트 대출 | 국민은행 | 300000000 | 3.5 | 30년 만기 |
`

const WITHOUT_RATE = `# Test

| 부채명 | 기관 | 잔액(원) | 이자율(%) | 비고 |
|--------|------|----------|-----------|------|
| 카드 | 삼성 | 500000 | | |
`

const EMPTY = `# Test

| 부채명 | 기관 | 잔액(원) | 이자율(%) | 비고 |
|--------|------|----------|-----------|------|
`

describe('parseLiabilityTable', () => {
  it('parses liability with interest rate', () => {
    const { liabilities } = parseLiabilityTable(WITH_RATE, LiabilityType.Mortgage)
    expect(liabilities).toHaveLength(1)
    expect(liabilities[0].name).toBe('아파트 대출')
    expect(liabilities[0].value).toBe(300000000)
    expect(liabilities[0].interestRate).toBe(3.5)
    expect(liabilities[0].type).toBe(LiabilityType.Mortgage)
  })

  it('missing interest rate defaults to undefined', () => {
    const { liabilities } = parseLiabilityTable(WITHOUT_RATE, LiabilityType.CreditCard)
    expect(liabilities[0].interestRate).toBeUndefined()
  })

  it('empty table returns empty', () => {
    const { liabilities } = parseLiabilityTable(EMPTY, LiabilityType.Mortgage)
    expect(liabilities).toEqual([])
  })
})
