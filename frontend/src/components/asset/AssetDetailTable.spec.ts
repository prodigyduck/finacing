import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { createVuetify } from 'vuetify'
import AssetDetailTable from './AssetDetailTable.vue'
import type { DetailGroup } from './AssetDetailTable.vue'

const groups: DetailGroup[] = [
  {
    fileKey: '주식펀드',
    label: '주식/펀드',
    rows: [
      { name: '키움 계좌', institution: '키움증권', value: 200000000, note: 'ETF 중심' },
      { name: 'ISA', institution: '미래에셋', value: 30000000, note: '적립식' },
    ],
  },
  {
    fileKey: '신용대출',
    label: '신용대출',
    isLiability: true,
    rows: [{ name: '신용대출', institution: '국민은행', value: 50000000, interestRate: '3.2' }],
  },
]

// 테스트 환경에선 vuetify 컴포넌트가 미해석 태그로 렌더되지만
// click 리스너 fallthrough는 동작하므로 태그 직접 조회로 검증한다
const vuetify = createVuetify()

function mountTable() {
  return mount(AssetDetailTable, { props: { groups }, global: { plugins: [vuetify] } })
}

describe('AssetDetailTable', () => {
  it('유형별 패널에 행·건수·부채 이자율 렌더', () => {
    const wrapper = mountTable()
    const text = wrapper.text()
    expect(text).toContain('주식/펀드')
    expect(text).toContain('2건')
    expect(text).toContain('키움 계좌')
    expect(text).toContain('200,000,000')
    expect(text).toContain('신용대출') // 부채 패널
    expect(text).toContain('3.2') // 이자율
  })

  it('행 수정 클릭 → 다이얼로그에 기존값 → 저장 시 save 이벤트', async () => {
    const wrapper = mountTable()
    await wrapper.find('[aria-label="키움 계좌 수정"]').trigger('click')

    const dialog = wrapper.findComponent({ name: 'AssetRowDialog' })
    expect(dialog.props('open')).toBe(true)
    expect(dialog.props('row')?.name).toBe('키움 계좌')

    await dialog.vm.$emit('save', {
      name: '키움 계좌',
      institution: '키움증권',
      value: 250000000,
      note: 'ETF 중심',
    })

    expect(wrapper.emitted('save')).toBeTruthy()
    expect(wrapper.emitted('save')![0]).toEqual([
      '주식펀드',
      { name: '키움 계좌', institution: '키움증권', value: 250000000, note: 'ETF 중심' },
    ])
  })

  it('행 삭제 → confirm → 삭제 클릭 시 delete 이벤트', async () => {
    const wrapper = mount(AssetDetailTable, {
      props: { groups },
      global: { plugins: [vuetify] },
      attachTo: document.body,
    })
    try {
      await wrapper.find('[aria-label="ISA 삭제"]').trigger('click')

      // v-dialog 콘텐츠는 body로 teleport됨
      const overlayText = document.body.textContent ?? ''
      expect(overlayText).toContain('행 삭제')
      expect(overlayText).toContain('ISA')

      const deleteBtn = [...document.body.querySelectorAll('v-btn')].find(
        (b) => b.textContent?.trim() === '삭제',
      )
      expect(deleteBtn).toBeDefined()
      deleteBtn!.dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await new Promise((r) => setTimeout(r, 0))

      expect(wrapper.emitted('delete')).toBeTruthy()
      expect(wrapper.emitted('delete')![0]).toEqual(['주식펀드', 'ISA'])
    } finally {
      wrapper.unmount()
      document.body.innerHTML = ''
    }
  })

  it('기관별 소계 — 같은 기관 2행 이상일 때만 표시', () => {
    const localGroups: DetailGroup[] = [
      {
        fileKey: '주식펀드',
        label: '주식/펀드',
        rows: [
          { name: 'A', institution: '키움증권', value: 100_000_000 },
          { name: 'B', institution: '키움증권', value: 200_000_000 },
          { name: 'C', institution: '미래에셋', value: 50_000_000 },
        ],
      },
    ]
    const wrapper = mount(AssetDetailTable, {
      props: { groups: localGroups },
      global: { plugins: [vuetify] },
    })
    const text = wrapper.text()
    expect(text).toContain('키움증권 소계')
    expect(text).toContain('3억원')
    expect(text).not.toContain('미래에셋 소계')
  })
})
