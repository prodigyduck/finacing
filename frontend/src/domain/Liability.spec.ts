import { describe, it, expect } from 'vitest'
import { LiabilityType, createLiability } from './Liability'

describe('LiabilityType', () => {
  it('has six standard types', () => {
    const values = Object.values(LiabilityType)
    expect(values).toEqual(
      expect.arrayContaining([
        'mortgage', 'credit_loan', 'car_loan', 'credit_card', 'student_loan', 'other',
      ])
    )
    expect(values).toHaveLength(6)
  })
})

describe('createLiability', () => {
  it('creates a valid liability with defaults', () => {
    const l = createLiability({ name: '아파트 대출', type: LiabilityType.Mortgage, value: 300000000 })
    expect(l.name).toBe('아파트 대출')
    expect(l.type).toBe(LiabilityType.Mortgage)
    expect(l.interestRate).toBeUndefined()
  })

  it('creates with interest rate', () => {
    const l = createLiability({
      name: '대출', type: LiabilityType.Mortgage, value: 300000000, interestRate: 3.5,
    })
    expect(l.interestRate).toBe(3.5)
  })

  it('rejects empty name', () => {
    expect(() => createLiability({ name: '', type: LiabilityType.Mortgage, value: 100 }))
      .toThrow('부채명은 비어있을 수 없습니다')
  })

  it('rejects negative value', () => {
    expect(() => createLiability({ name: 'L', type: LiabilityType.Mortgage, value: -1 }))
      .toThrow('부채 잔액은 음수일 수 없습니다')
  })

  it('is immutable', () => {
    const l = createLiability({ name: 'L', type: LiabilityType.Mortgage, value: 100 })
    expect(Object.isFrozen(l)).toBe(true)
  })
})
