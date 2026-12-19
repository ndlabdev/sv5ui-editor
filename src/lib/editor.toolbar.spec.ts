import { describe, expect, it } from 'vitest'
import { moveToolbarFocus, withoutToolbarAction } from './editor.toolbar.js'

describe('withoutToolbarAction', () => {
    it('removes the action and the separator it leaves behind', () => {
        expect(withoutToolbarAction(['bold', '|', 'table', '|', 'undo'], 'table')).toEqual([
            'bold',
            '|',
            'undo'
        ])
    })

    it('drops separators left at either end', () => {
        expect(withoutToolbarAction(['table', '|', 'bold'], 'table')).toEqual(['bold'])
        expect(withoutToolbarAction(['bold', '|', 'table'], 'table')).toEqual(['bold'])
        expect(withoutToolbarAction(['table'], 'table')).toEqual([])
    })

    it('leaves a toolbar without the action as it is', () => {
        expect(withoutToolbarAction(['bold', '|', 'italic'], 'table')).toEqual([
            'bold',
            '|',
            'italic'
        ])
    })
})

describe('moveToolbarFocus', () => {
    it.each([
        ['ArrowRight', 2, 3],
        ['ArrowRight', 4, 0],
        ['ArrowLeft', 2, 1],
        ['ArrowLeft', 0, 4],
        ['Home', 3, 0],
        ['End', 1, 4]
    ])('%s from %i goes to %i of 5', (key, current, expected) => {
        expect(moveToolbarFocus(5, current, key)).toBe(expected)
    })

    it('ignores other keys and empty toolbars', () => {
        expect(moveToolbarFocus(5, 2, 'ArrowDown')).toBeNull()
        expect(moveToolbarFocus(5, 2, 'Enter')).toBeNull()
        expect(moveToolbarFocus(0, 0, 'ArrowRight')).toBeNull()
    })
})
