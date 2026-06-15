import { AssetType } from './Asset'
import { LiabilityType } from './Liability'

/** Maps each asset markdown filename to its AssetType. */
export const ASSET_FILE_MAP: ReadonlyArray<readonly [string, AssetType]> = [
  ['현금예금.md', AssetType.Cash],
  ['주식펀드.md', AssetType.Stock],
  ['부동산.md', AssetType.RealEstate],
  ['채권.md', AssetType.Bond],
  ['암호화폐.md', AssetType.Crypto],
  ['보험연금.md', AssetType.Insurance],
  ['기타자산.md', AssetType.Other],
]

/** Maps each liability markdown path to its LiabilityType. */
export const LIABILITY_FILE_MAP: ReadonlyArray<readonly [string, LiabilityType]> = [
  ['부채/주택담보.md', LiabilityType.Mortgage],
  ['부채/신용대출.md', LiabilityType.CreditLoan],
  ['부채/자동차할부.md', LiabilityType.CarLoan],
  ['부채/신용카드.md', LiabilityType.CreditCard],
  ['부채/학자금대출.md', LiabilityType.StudentLoan],
  ['부채/기타부채.md', LiabilityType.Other],
]
