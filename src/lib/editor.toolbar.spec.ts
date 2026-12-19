import { describe, expect, it } from 'vitest'
import { withoutToolbarAction } from './editor.toolbar.js'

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
