import { expect, it } from 'vitest'
import { datedFilename } from './download'

const date = new Date(2027, 0, 5)

it('檔名是標題加日期', () => {
  expect(datedFilename('人口 成長', 'json', date)).toBe('人口 成長-20270105.json')
})

it('檔名不允許的字元換成底線', () => {
  expect(datedFilename('a/b\\c:d*e?f"g<h>i|j\n', 'png', date)).toBe('a_b_c_d_e_f_g_h_i_j_-20270105.png')
})
