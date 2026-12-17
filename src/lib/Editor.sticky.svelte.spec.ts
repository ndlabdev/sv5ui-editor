import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushSync, mount, unmount } from 'svelte'
import '../routes/layout.css'
import Editor from './Editor.svelte'

describe('sticky toolbar', () => {
    let instance: ReturnType<typeof mount> | undefined
    let scroller: HTMLDivElement | undefined

    afterEach(() => {
        if (instance) unmount(instance)
        scroller?.remove()
        instance = undefined
        scroller = undefined
    })

    async function mountInScroller(stickyToolbar: boolean) {
        scroller = document.createElement('div')
        scroller.style.cssText = 'height: 200px; overflow-y: auto; width: 480px;'
        document.body.append(scroller)

        const value = Array.from({ length: 30 }, (_, i) => `<p>Paragraph ${i + 1}</p>`).join('')
        instance = mount(Editor, { target: scroller, props: { value, stickyToolbar } })
        flushSync()

        await vi.waitFor(() => expect(scroller!.querySelector('.ProseMirror')).not.toBeNull())
        const root = scroller.firstElementChild as HTMLElement
        const toolbar = scroller.querySelector('[role="toolbar"]') as HTMLElement
        return { root, toolbar, scroller }
    }

    it('lines the toolbar up with the root border before scrolling', async () => {
        const { root, toolbar } = await mountInScroller(true)
        const r = root.getBoundingClientRect()
        const t = toolbar.getBoundingClientRect()

        expect(t.top).toBe(r.top)
        expect(t.left).toBe(r.left)
        expect(t.right).toBe(r.right)
    })

    it('keeps a top border once the root border has scrolled away', async () => {
        const { toolbar, scroller } = await mountInScroller(true)
        scroller.scrollTop = 300

        await vi.waitFor(() => {
            expect(toolbar.getBoundingClientRect().top).toBe(scroller.getBoundingClientRect().top)
        })
        const style = getComputedStyle(toolbar)
        expect(style.borderTopWidth).toBe('1px')
        expect(style.borderTopColor).toBe(getComputedStyle(toolbar).borderBottomColor)
    })

    it('leaves a toolbar that is not sticky inside the root border', async () => {
        const { root, toolbar } = await mountInScroller(false)

        expect(toolbar.getBoundingClientRect().top).toBe(root.getBoundingClientRect().top + 1)
        expect(getComputedStyle(toolbar).borderTopWidth).toBe('0px')
    })
})
