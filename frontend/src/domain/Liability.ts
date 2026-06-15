export enum LiabilityType {
  Mortgage = 'mortgage',
  CreditLoan = 'credit_loan',
  CarLoan = 'car_loan',
  CreditCard = 'credit_card',
  StudentLoan = 'student_loan',
  Other = 'other',
}

export interface Liability {
  readonly name: string
  readonly type: LiabilityType
  readonly value: number
  readonly institution?: string
  readonly interestRate?: number
  readonly description?: string
}

export function createLiability(input: Liability): Liability {
  if (!input.name || !input.name.trim()) {
    throw new Error('부채명은 비어있을 수 없습니다')
  }
  if (input.value < 0) {
    throw new Error('부채 잔액은 음수일 수 없습니다')
  }
  return Object.freeze({ ...input })
}
