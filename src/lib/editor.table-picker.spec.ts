import { describe, expect, it } from 'vitest'
import { TABLE_PICKER_MAX, moveTableSize } from './editor.table-picker.js'

describe('moveTableSize', () => {
    const size = { rows: 3, cols: 4 }

    it.each([
        ['ArrowRight', { rows: 3, cols: 5 }],
        ['ArrowLeft', { rows: 3, cols: 3 }],
        ['ArrowDown', { rows: 4, cols: 4 }],
        ['ArrowUp', { rows: 2, cols: 4 }],
        ['Home', { rows: 3, cols: 1 }],
        ['End', { rows: 3, cols: TABLE_PICKER_MAX }],
        ['PageUp', { rows: 1, cols: 4 }],
        ['PageDown', { rows: TABLE_PICKER_MAX, cols: 4 }]
    ])('%s moves to %o', (key, expected) => {
        expect(moveTableSize(size, key)).toEqual(expected)
    })

    it('stays within 1 and the maximum', () => {
        expect(moveTableSize({ rows: 1, cols: 1 }, 'ArrowUp')).toEqual({ rows: 1, cols: 1 })
        expect(moveTableSize({ rows: 1, cols: 1 }, 'ArrowLeft')).toEqual({ rows: 1, cols: 1 })
        const max = { rows: TABLE_PICKER_MAX, cols: TABLE_PICKER_MAX }
        expect(moveTableSize(max, 'ArrowDown')).toEqual(max)
        expect(moveTableSize(max, 'ArrowRight')).toEqual(max)
    })

    it('ignores other keys', () => {
        expect(moveTableSize(size, 'Enter')).toBeNull()
        expect(moveTableSize(size, 'a')).toBeNull()
    })
})
