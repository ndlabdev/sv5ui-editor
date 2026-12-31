import { render } from 'svelte/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Editor from './Editor.svelte'
import { DEFAULT_TOOLBAR, TOOLBAR_ACTIONS } from './editor.toolbar.js'
import { editorIcons } from './editor.icons.js'

const sources = import.meta.glob<string>(
    ['./**/*.{svelte,ts}', '!./**/*.spec.ts', '!./**/*.types.ts', '!./editor.icons.ts'],
    { query: '?raw', import: 'default', eager: true }
)

const hardCodedNames = new Set(
    Object.values(sources)
        .flatMap((source) => source.split('\n'))
        .filter((line) => !/^\s*(\*|\/\/)/.test(line))
        .flatMap((line) => line.match(/(?<=['"`])lucide:[a-z0-9-]+(?=['"`])/g) ?? [])
)

afterEach(() => vi.unstubAllGlobals())

describe('editorIcons', () => {
    it('holds exactly the icons the editor names in its source', () => {
        expect(hardCodedNames).toContain('lucide:bold')
        expect(Object.keys(editorIcons).sort()).toEqual([...hardCodedNames].sort())
    })

    it('draws every toolbar icon in the server HTML, without a request', () => {
        const fetchIcons = vi.fn()
        vi.stubGlobal('fetch', fetchIcons)

        const { body } = render(Editor, { props: {} })

        const actions = DEFAULT_TOOLBAR.filter((item) => item in TOOLBAR_ACTIONS)
        expect(actions.length).toBeGreaterThan(10)
        for (const action of actions) {
            const { icon } = TOOLBAR_ACTIONS[action as keyof typeof TOOLBAR_ACTIONS]
            expect(body).toContain(editorIcons[icon].body)
        }
        expect(fetchIcons).not.toHaveBeenCalled()
    })
})
