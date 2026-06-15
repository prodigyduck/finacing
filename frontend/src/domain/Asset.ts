export enum AssetType {
  Cash = 'cash',
  Stock = 'stock',
  RealEstate = 'real_estate',
  Bond = 'bond',
  Crypto = 'crypto',
  Insurance = 'insurance',
  Other = 'other',
}

export interface Asset {
  readonly name: string
  readonly type: AssetType
  readonly value: number
  readonly institution?: string
  readonly description?: string
}

export function createAsset(input: Asset): Asset {
  if (!input.name || !input.name.trim()) {
    throw new Error('자산명은 비어있을 수 없습니다')
  }
  if (input.value < 0) {
    throw new Error('자산 가치는 음수일 수 없습니다')
  }
  return Object.freeze({ ...input })
}
