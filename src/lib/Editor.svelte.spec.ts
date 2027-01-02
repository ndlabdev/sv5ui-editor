import { describe, expect, it, vi } from 'vitest'
import { render } from 'vitest-browser-svelte'
import { page, userEvent } from 'vitest/browser'
import { createRawSnippet, flushSync, getAllContexts, mount, unmount } from 'svelte'
import { FormField } from 'sv5ui'
import StarterKit from '@tiptap/starter-kit'
import Editor from './Editor.svelte'
import { buildDefaultSlashCommands } from './editor.slash-commands.js'
import type { EditorApi, EditorJSON } from './editor.types.js'

describe('Editor', () => {
    const getRoot = (container: Element) => container.firstElementChild as HTMLElement
    const getToolbar = (container: Element) =>
        container.querySelector('[role="toolbar"]') as HTMLElement | null
    const getToolbarButtons = (container: Element) =>
        container.querySelectorAll(
            '[role="toolbar"] button[data-action]'
        ) as NodeListOf<HTMLButtonElement>
    const getContent = (container: Element) =>
        container.querySelector('[data-editor-content]') as HTMLElement | null
    const getProseMirror = (container: Element) =>
        container.querySelector('.ProseMirror') as HTMLElement | null
    const getFooter = (container: Element) =>
        container.querySelector('[data-editor-footer]') as HTMLElement | null
    const getBubble = (container: Element) =>
        container.querySelector('[data-editor-bubble]') as HTMLElement | null

    // ==================== RENDERING ====================

    describe('rendering', () => {
        it('renders root element', () => {
            const { container } = render(Editor, {})
            expect(getRoot(container)).not.toBeNull()
        })

        it('renders the content area immediately (SSR-safe placeholder)', () => {
            const { container } = render(Editor, {})
            expect(getContent(container)).not.toBeNull()
        })

        it('mounts Tiptap into the content area client-side', async () => {
            const { container } = render(Editor, {})
            await vi.waitFor(() => {
                expect(getProseMirror(container)).not.toBeNull()
            })
        })

        it('renders default toolbar', async () => {
            const { container } = render(Editor, {})
            await vi.waitFor(() => {
                expect(getToolbar(container)).not.toBeNull()
                expect(getToolbarButtons(container).length).toBeGreaterThan(5)
            })
        })

        it('renders custom toolbar config', async () => {
            const { container } = render(Editor, {
                toolbar: ['bold', 'italic']
            })
            await vi.waitFor(() => {
                const buttons = getToolbarButtons(container)
                expect(buttons.length).toBe(2)
                expect(buttons[0].getAttribute('data-action')).toBe('bold')
                expect(buttons[1].getAttribute('data-action')).toBe('italic')
            })
        })

        it('hides toolbar when toolbar={false}', async () => {
            const { container } = render(Editor, { toolbar: false })
            await vi.waitFor(() => {
                expect(getProseMirror(container)).not.toBeNull()
            })
            expect(getToolbar(container)).toBeNull()
        })

        it('renders separator markers in toolbar', async () => {
            const { container } = render(Editor, {
                toolbar: ['bold', '|', 'italic']
            })
            await vi.waitFor(() => {
                const sep = container.querySelector('[role="toolbar"] [aria-hidden="true"]')
                expect(sep).not.toBeNull()
            })
        })
    })

    // ==================== CONTENT I/O ====================

    describe('content I/O', () => {
        it('renders initial value as HTML', async () => {
            const { container } = render(Editor, { value: '<p>Hello World</p>' })
            await vi.waitFor(() => {
                expect(getProseMirror(container)?.textContent).toContain('Hello World')
            })
        })

        it('renders placeholder via data attribute', async () => {
            const { container } = render(Editor, { placeholder: 'Write here...' })
            await vi.waitFor(() => {
                const pm = getProseMirror(container)
                const p = pm?.querySelector('[data-placeholder]')
                expect(p).not.toBeNull()
                expect(p?.getAttribute('data-placeholder')).toBe('Write here...')
            })
        })

        it('accepts initial JSON content', async () => {
            const { container } = render(Editor, {
                output: 'json',
                value: {
                    type: 'doc',
                    content: [
                        {
                            type: 'paragraph',
                            content: [{ type: 'text', text: 'From JSON' }]
                        }
                    ]
                }
            })
            await vi.waitFor(() => {
                expect(getProseMirror(container)?.textContent).toContain('From JSON')
            })
        })

        it('applies an external value change after the editor has emitted (echo-dedup stays correct)', async () => {
            let api: EditorApi | undefined
            const screen = render(Editor, {
                value: '<p>start</p>',
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            api!.insert(' edited')
            await vi.waitFor(() => {
                expect(getProseMirror(screen.container)?.textContent).toContain('edited')
            })
            await screen.rerender({ value: '<p>external</p>' })
            await vi.waitFor(() => {
                expect(getProseMirror(screen.container)?.textContent).toContain('external')
            })
        })

        it('treats output as fixed at mount (changing the prop later has no effect)', async () => {
            let api: EditorApi | undefined
            const screen = render(Editor, {
                output: 'html',
                value: '<p>hi</p>',
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            expect(typeof api!.getValue()).toBe('string')
            await screen.rerender({ output: 'json', value: '<p>hi</p>' })
            expect(typeof api!.getValue()).toBe('string')
        })
    })

    // ==================== EDITABILITY ====================

    describe('editability', () => {
        it('marks content as readonly via aria when readonly={true}', async () => {
            const { container } = render(Editor, { readonly: true })
            await vi.waitFor(() => {
                expect(getProseMirror(container)?.getAttribute('aria-readonly')).toBe('true')
            })
        })

        it('marks content as disabled via aria when disabled={true}', async () => {
            const { container } = render(Editor, { disabled: true })
            await vi.waitFor(() => {
                expect(getProseMirror(container)?.getAttribute('aria-disabled')).toBe('true')
            })
            expect(getRoot(container).getAttribute('data-disabled')).toBe('true')
        })

        it('ProseMirror contenteditable is false when readonly', async () => {
            const { container } = render(Editor, { readonly: true })
            await vi.waitFor(() => {
                const pm = getProseMirror(container)
                expect(pm?.getAttribute('contenteditable')).toBe('false')
            })
        })

        it('ProseMirror contenteditable is true by default', async () => {
            const { container } = render(Editor, {})
            await vi.waitFor(() => {
                const pm = getProseMirror(container)
                expect(pm?.getAttribute('contenteditable')).toBe('true')
            })
        })
    })

    // ==================== TOOLBAR ====================

    describe('toolbar interactions', () => {
        it('toolbar buttons have aria-label', async () => {
            const { container } = render(Editor, { toolbar: ['bold'] })
            await vi.waitFor(() => {
                const btn = getToolbarButtons(container)[0]
                expect(btn?.getAttribute('aria-label')).toBe('Bold')
            })
        })

        it('toolbar has role="toolbar"', async () => {
            const { container } = render(Editor, {})
            await vi.waitFor(() => {
                expect(getToolbar(container)?.getAttribute('role')).toBe('toolbar')
            })
        })

        it('clicking bold makes selection bold (then state reflects)', async () => {
            let api: EditorApi | undefined
            const props = {
                value: '<p>hello</p>',
                toolbar: ['bold'] as ('bold' | '|')[],
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            }
            const { container } = render(Editor, props)
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            api?.editor?.commands.selectAll()
            const btn = getToolbarButtons(container)[0]
            await btn.click()
            await vi.waitFor(() => {
                expect(api?.state.active.bold).toBe(true)
                expect(btn.getAttribute('data-active')).toBe('true')
            })
        })

        it('undo button is aria-disabled but focusable when there is no history', async () => {
            const { container } = render(Editor, { toolbar: ['undo'] })
            await vi.waitFor(() => {
                const btn = getToolbarButtons(container)[0]
                expect(btn.getAttribute('aria-disabled')).toBe('true')
                expect(btn.hasAttribute('disabled')).toBe(false)
                expect(btn.tabIndex).toBe(0)
            })
        })
    })

    // ==================== FOOTER / COUNT ====================

    describe('character count footer', () => {
        it('renders footer when showCount={true}', async () => {
            const { container } = render(Editor, { showCount: true })
            await vi.waitFor(() => {
                expect(getFooter(container)).not.toBeNull()
            })
        })

        it('renders footer when maxLength is provided', async () => {
            const { container } = render(Editor, { maxLength: 100 })
            await vi.waitFor(() => {
                expect(getFooter(container)).not.toBeNull()
                expect(getFooter(container)?.textContent).toContain('/')
                expect(getFooter(container)?.textContent).toContain('100')
            })
        })

        it('omits footer by default', async () => {
            const { container } = render(Editor, {})
            await vi.waitFor(() => {
                expect(getContent(container)).not.toBeNull()
            })
            expect(getFooter(container)).toBeNull()
        })
    })

    // ==================== BUBBLE MENU ====================

    describe('bubble menu', () => {
        it('renders bubble menu element when bubbleMenu={true}', async () => {
            const { container } = render(Editor, { bubbleMenu: true })
            await vi.waitFor(() => {
                expect(getBubble(container)).not.toBeNull()
            })
        })

        it('omits bubble menu when bubbleMenu={false}', async () => {
            const { container } = render(Editor, {})
            await vi.waitFor(() => {
                expect(getContent(container)).not.toBeNull()
            })
            expect(getBubble(container)).toBeNull()
        })

        it('default bubble buttons include bold, italic, link', async () => {
            const { container } = render(Editor, { bubbleMenu: true })
            await vi.waitFor(() => {
                const buttons = getBubble(container)?.querySelectorAll('button[data-action]')
                expect(buttons?.length).toBe(3)
                const actions = Array.from(buttons ?? []).map((b) => b.getAttribute('data-action'))
                expect(actions).toEqual(['bold', 'italic', 'link'])
            })
        })
    })

    // ==================== IMPERATIVE API ====================

    describe('imperative API', () => {
        it('exposes api via bind:api', async () => {
            let api: EditorApi | undefined
            render(Editor, {
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => {
                expect(api).toBeDefined()
                expect(typeof api?.focus).toBe('function')
                expect(typeof api?.run).toBe('function')
                expect(typeof api?.clear).toBe('function')
            })
        })

        it('api.setValue updates content', async () => {
            let api: EditorApi | undefined
            const { container } = render(Editor, {
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            api?.setValue('<p>Programmatic content</p>')
            await vi.waitFor(() => {
                expect(getProseMirror(container)?.textContent).toContain('Programmatic content')
            })
        })

        it('api.setValue keeps the bound value in step without firing onValueChange', async () => {
            let api: EditorApi | undefined
            let bound: unknown = '<p>Before</p>'
            const onValueChange = vi.fn()
            render(Editor, {
                get value() {
                    return bound as string
                },
                set value(v: string) {
                    bound = v
                },
                onValueChange,
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            api?.setValue('<p>After</p>')
            await vi.waitFor(() => expect(bound).toBe('<p>After</p>'))
            expect(onValueChange).not.toHaveBeenCalled()
        })

        it.each([
            ['link', { image: false }],
            ['image', { image: true }],
            ['youtube', { youtube: true }]
        ] as const)(
            'api.run(%s) opens the Editor dialog instead of a native prompt',
            async (action, props) => {
                const prompt = vi.spyOn(window, 'prompt').mockReturnValue(null)
                let api: EditorApi | undefined
                render(Editor, {
                    ...props,
                    get api() {
                        return api
                    },
                    set api(v: EditorApi | undefined) {
                        api = v
                    }
                })
                await vi.waitFor(() => expect(api?.editor).not.toBeNull())
                api?.run(action)
                await vi.waitFor(() =>
                    expect(document.querySelector('[role="dialog"] input')).not.toBeNull()
                )
                expect(prompt).not.toHaveBeenCalled()
                prompt.mockRestore()
            }
        )

        it('api.clear empties the editor', async () => {
            let api: EditorApi | undefined
            const { container } = render(Editor, {
                value: '<p>Some text</p>',
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            api?.clear()
            await vi.waitFor(() => {
                expect(getProseMirror(container)?.textContent).not.toContain('Some text')
            })
        })

        it('api.getValue returns HTML by default', async () => {
            let api: EditorApi | undefined
            render(Editor, {
                value: '<p>Hello</p>',
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            const html = api?.getValue() as string
            expect(html).toContain('Hello')
        })

        it('api.getValue("json") returns Tiptap JSON', async () => {
            let api: EditorApi | undefined
            render(Editor, {
                value: '<p>JSON test</p>',
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            const json = api?.getValue('json')
            expect(json).toMatchObject({ type: 'doc' })
        })

        it('does NOT recreate the editor instance when value changes (typing regression)', async () => {
            let api: EditorApi | undefined
            const props = {
                value: '<p>start</p>',
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            }
            render(Editor, props)
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            const ed = api!.editor!
            ed.commands.insertContent('a')
            ed.commands.insertContent('b')
            ed.commands.insertContent('c')
            await new Promise((r) => setTimeout(r, 50))
            expect(api!.editor).toBe(ed)
            expect(ed.isDestroyed).toBe(false)
        })

        it('api.run toggles a mark', async () => {
            let api: EditorApi | undefined
            render(Editor, {
                value: '<p>test</p>',
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            api?.editor?.commands.selectAll()
            api?.run('italic')
            await vi.waitFor(() => {
                expect(api?.state.active.italic).toBe(true)
            })
        })
    })

    // ==================== VISUAL VARIANTS ====================

    describe('variants', () => {
        it('applies sm size', () => {
            const { container } = render(Editor, { size: 'sm' })
            expect(getContent(container)?.className).toContain('text-sm')
        })

        it('applies lg size', () => {
            const { container } = render(Editor, { size: 'lg' })
            expect(getContent(container)?.className).toContain('text-base')
        })

        it('applies color focus ring', () => {
            const { container } = render(Editor, { color: 'success' })
            expect(getRoot(container).className).toContain('focus-within:ring-success')
        })

        it('applies sticky toolbar', async () => {
            const { container } = render(Editor, { stickyToolbar: true })
            await vi.waitFor(() => {
                expect(getToolbar(container)?.className).toContain('sticky')
            })
        })
    })

    // ==================== PHASE 2: IMAGE ====================

    describe('image extension (Phase 2)', () => {
        it('renders hidden file input when image={true}', async () => {
            const { container } = render(Editor, { image: true })
            await vi.waitFor(() => {
                expect(container.querySelector('[data-editor-image-input]')).not.toBeNull()
            })
        })

        it('omits file input when image={false}', async () => {
            const { container } = render(Editor, {})
            await vi.waitFor(() => {
                expect(getContent(container)).not.toBeNull()
            })
            expect(container.querySelector('[data-editor-image-input]')).toBeNull()
        })

        it('image toolbar action renders when configured', async () => {
            const { container } = render(Editor, { image: true, toolbar: ['image'] })
            await vi.waitFor(() => {
                const btn = container.querySelector('button[data-action="image"]')
                expect(btn).not.toBeNull()
            })
        })

        const selectFile = (container: Element) => {
            const input = container.querySelector('[data-editor-image-input]') as HTMLInputElement
            const dt = new DataTransfer()
            dt.items.add(new File(['x'], 'x.png', { type: 'image/png' }))
            input.files = dt.files
            input.dispatchEvent(new Event('change', { bubbles: true }))
        }

        it('blocks an unsafe image src returned by onImageUpload', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
            const { container } = render(Editor, {
                image: true,
                onImageUpload: async () => 'javascript:alert(1)'
            })
            await vi.waitFor(() => expect(container.querySelector('.ProseMirror')).not.toBeNull())
            selectFile(container)
            await vi.waitFor(() => expect(warn).toHaveBeenCalled())
            expect(container.querySelector('img')).toBeNull()
            warn.mockRestore()
        })

        it('inserts an image for a safe https src from onImageUpload', async () => {
            const { container } = render(Editor, {
                image: true,
                onImageUpload: async () => 'https://example.com/a.png'
            })
            await vi.waitFor(() => expect(container.querySelector('.ProseMirror')).not.toBeNull())
            selectFile(container)
            await vi.waitFor(() => {
                expect(container.querySelector('img')).not.toBeNull()
            })
        })

        it('calls onImageUploadError when the upload rejects', async () => {
            const onImageUploadError = vi.fn()
            const { container } = render(Editor, {
                image: true,
                onImageUpload: async () => {
                    throw new Error('upload failed')
                },
                onImageUploadError
            })
            await vi.waitFor(() => expect(container.querySelector('.ProseMirror')).not.toBeNull())
            selectFile(container)
            await vi.waitFor(() => expect(onImageUploadError).toHaveBeenCalled())
        })
    })

    // ==================== PHASE 2: TABLES ====================

    describe('toolbar keyboard', () => {
        const focusedAction = () => document.activeElement?.getAttribute('data-action')

        async function mountToolbar(props: Record<string, unknown> = {}) {
            const { container } = render(Editor, props)
            await vi.waitFor(() => {
                expect(getProseMirror(container)).not.toBeNull()
                expect(getToolbarButtons(container).length).toBeGreaterThan(0)
            })
            return container
        }

        it('is a single tab stop on the first button', async () => {
            const container = await mountToolbar()
            const buttons = Array.from(getToolbarButtons(container))
            expect(buttons).toHaveLength(17)
            expect(buttons.filter((b) => b.tabIndex === 0)).toEqual([buttons[0]])
            expect(buttons.slice(1).every((b) => b.tabIndex === -1)).toBe(true)
        })

        it('reaches the content in one Tab, even after a tooltip opened', async () => {
            const container = await mountToolbar()
            const buttons = getToolbarButtons(container)
            await userEvent.hover(buttons[1])
            await userEvent.hover(buttons[2])
            await vi.waitFor(() =>
                expect(
                    container.querySelector('[data-tooltip-trigger]:not([data-state="closed"])')
                ).not.toBeNull()
            )
            await userEvent.unhover(buttons[2])
            buttons[0].focus()
            await userEvent.keyboard('{Tab}')
            expect(document.activeElement).toBe(getProseMirror(container))
        })

        it('moves with the arrow keys, skips separators and wraps', async () => {
            const container = await mountToolbar()
            getToolbarButtons(container)[0].focus()
            await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}{ArrowRight}')
            expect(focusedAction()).toBe('h1')
            await userEvent.keyboard('{Home}{ArrowLeft}')
            expect(focusedAction()).toBe('redo')
            await userEvent.keyboard('{ArrowRight}')
            expect(focusedAction()).toBe('bold')
            await userEvent.keyboard('{End}')
            expect(focusedAction()).toBe('redo')
            const stops = Array.from(getToolbarButtons(container)).filter((b) => b.tabIndex === 0)
            expect(stops.map((b) => b.dataset.action)).toEqual(['redo'])
        })

        it('leaves for the content with Tab and comes back to the last button', async () => {
            const container = await mountToolbar()
            getToolbarButtons(container)[0].focus()
            await userEvent.keyboard('{ArrowRight}{ArrowRight}')
            await userEvent.keyboard('{Tab}')
            expect(document.activeElement).toBe(getProseMirror(container))
            await userEvent.keyboard('{Shift>}{Tab}{/Shift}')
            expect(focusedAction()).toBe('underline')
        })

        it('keeps unavailable actions focusable but inert', async () => {
            const container = await mountToolbar({ value: '<p>Hello</p>' })
            getToolbarButtons(container)[0].focus()
            await userEvent.keyboard('{End}')
            const redo = document.activeElement as HTMLButtonElement
            expect(redo.dataset.action).toBe('redo')
            expect(redo.disabled).toBe(false)
            expect(redo.getAttribute('aria-disabled')).toBe('true')
            await userEvent.keyboard('{ArrowLeft}')
            expect(focusedAction()).toBe('undo')
            await userEvent.keyboard('{Enter}')
            expect(getProseMirror(container)!.textContent).toBe('Hello')
        })

        it('moves between the content and the toolbar with Alt+F10 and Escape', async () => {
            const container = await mountToolbar()
            getToolbarButtons(container)[0].focus()
            await userEvent.keyboard('{ArrowRight}{Escape}')
            await vi.waitFor(() => expect(document.activeElement).toBe(getProseMirror(container)))
            await userEvent.keyboard('{Alt>}{F10}{/Alt}')
            expect(focusedAction()).toBe('italic')
        })

        it('leaves the table picker keys to the picker', async () => {
            const container = await mountToolbar({
                tables: true,
                toolbar: ['bold', '|', 'table', 'italic']
            })
            getToolbarButtons(container)[0].focus()
            await userEvent.keyboard('{ArrowRight}')
            expect(focusedAction()).toBe('table')
            await userEvent.keyboard('{Enter}')
            await vi.waitFor(() =>
                expect(document.activeElement?.getAttribute('aria-label')).toBe('Insert 1×1 table')
            )
            await userEvent.keyboard('{ArrowRight}{End}')
            expect(document.activeElement?.getAttribute('aria-label')).toBe('Insert 1×8 table')
            await userEvent.keyboard('{Escape}')
            expect(focusedAction()).toBe('table')
            expect(container.querySelector('[data-editor-table-picker]')).toBeNull()
            await userEvent.keyboard('{ArrowRight}')
            expect(focusedAction()).toBe('italic')
        })

        it('leaves a custom toolbar alone', async () => {
            const toolbarSlot = createRawSnippet(() => ({
                render: () =>
                    '<div data-custom-toolbar><button type="button">A</button><button type="button">B</button></div>'
            }))
            const { container } = render(Editor, { toolbarSlot })
            await vi.waitFor(() => expect(getProseMirror(container)).not.toBeNull())
            const [first, second] = Array.from(
                container.querySelectorAll<HTMLButtonElement>('[data-custom-toolbar] button')
            )
            expect(first.hasAttribute('tabindex')).toBe(false)
            expect(second.hasAttribute('tabindex')).toBe(false)
            first.focus()
            await userEvent.keyboard('{ArrowRight}')
            expect(document.activeElement).toBe(first)
        })
    })

    describe('table extension (Phase 2)', () => {
        it('table toolbar action renders when configured', async () => {
            const { container } = render(Editor, { tables: true, toolbar: ['table'] })
            await vi.waitFor(() => {
                const btn = container.querySelector('button[data-action="table"]')
                expect(btn).not.toBeNull()
            })
        })

        it('clicking table button opens dimension picker', async () => {
            const { container } = render(Editor, { tables: true, toolbar: ['table'] })
            await vi.waitFor(() => {
                expect(container.querySelector('.ProseMirror')).not.toBeNull()
                const btn = container.querySelector(
                    'button[data-action="table"]'
                ) as HTMLButtonElement | null
                expect(btn).not.toBeNull()
                expect(btn!.disabled).toBe(false)
            })
            const btn = container.querySelector('button[data-action="table"]') as HTMLButtonElement
            await btn.click()
            await vi.waitFor(() => {
                expect(container.querySelector('[data-editor-table-picker]')).not.toBeNull()
            })
        })

        it('clicking a dimension cell button inserts a table (UI flow)', async () => {
            const { container } = render(Editor, { tables: true, toolbar: ['table'] })
            await vi.waitFor(() => {
                expect(container.querySelector('.ProseMirror')).not.toBeNull()
                const btn = container.querySelector(
                    'button[data-action="table"]'
                ) as HTMLButtonElement | null
                expect(btn).not.toBeNull()
                expect(btn!.disabled).toBe(false)
            })
            const tableBtn = container.querySelector(
                'button[data-action="table"]'
            ) as HTMLButtonElement
            await tableBtn.click()
            await vi.waitFor(() => {
                expect(container.querySelector('[data-editor-table-picker]')).not.toBeNull()
            })
            const cell = container.querySelector(
                '[data-editor-table-picker] button[aria-label="Insert 2×2 table"]'
            ) as HTMLButtonElement
            expect(cell).not.toBeNull()
            cell.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
            await vi.waitFor(
                () => {
                    expect(container.querySelector('table')).not.toBeNull()
                },
                { timeout: 1500 }
            )
        })

        describe('keyboard', () => {
            const picker = (container: Element) =>
                container.querySelector('[data-editor-table-picker]') as HTMLElement | null
            const tableShape = (container: Element) => {
                const rows = container.querySelectorAll('.ProseMirror table tr')
                return {
                    tables: container.querySelectorAll('.ProseMirror table').length,
                    rows: rows.length,
                    cols: rows[0]?.children.length ?? 0
                }
            }

            async function openWithKeyboard() {
                const { container } = render(Editor, { tables: true, toolbar: ['table'] })
                let button: HTMLButtonElement | null = null
                await vi.waitFor(() => {
                    button = container.querySelector('button[data-action="table"]')
                    expect(button?.disabled).toBe(false)
                    expect(getProseMirror(container)).not.toBeNull()
                })
                button!.focus()
                await userEvent.keyboard('{Enter}')
                await vi.waitFor(() =>
                    expect(document.activeElement?.getAttribute('aria-label')).toBe(
                        'Insert 1×1 table'
                    )
                )
                return { container, button: button! }
            }

            it('moves focus to the 1×1 cell and keeps one tab stop', async () => {
                const { container } = await openWithKeyboard()
                const stops = picker(container)!.querySelectorAll('[tabindex="0"]')
                expect(stops).toHaveLength(1)
                expect(stops[0]).toBe(document.activeElement)
            })

            it('moves the size with arrow keys and inserts it with Enter', async () => {
                const { container } = await openWithKeyboard()
                await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowDown}')
                expect(document.activeElement?.getAttribute('aria-label')).toBe('Insert 2×3 table')
                expect(picker(container)!.textContent).toContain('2 × 3')
                expect(picker(container)!.querySelectorAll('.bg-primary')).toHaveLength(6)
                await userEvent.keyboard('{Enter}')
                await vi.waitFor(() =>
                    expect(tableShape(container)).toEqual({ tables: 1, rows: 2, cols: 3 })
                )
                expect(picker(container)).toBeNull()
            })

            it('inserts with Space', async () => {
                const { container } = await openWithKeyboard()
                await userEvent.keyboard('{ArrowDown} ')
                await vi.waitFor(() =>
                    expect(tableShape(container)).toEqual({ tables: 1, rows: 2, cols: 1 })
                )
            })

            it('reaches 8×8 with End and PageDown and stops at the edge', async () => {
                const { container } = await openWithKeyboard()
                await userEvent.keyboard('{End}{PageDown}{ArrowRight}{ArrowDown}')
                expect(document.activeElement?.getAttribute('aria-label')).toBe('Insert 8×8 table')
                await userEvent.keyboard('{Enter}')
                await vi.waitFor(() =>
                    expect(tableShape(container)).toEqual({ tables: 1, rows: 8, cols: 8 })
                )
            })

            it('closes on Escape and returns focus to the table button', async () => {
                const { container, button } = await openWithKeyboard()
                await userEvent.keyboard('{ArrowRight}{Escape}')
                await vi.waitFor(() => expect(picker(container)).toBeNull())
                expect(document.activeElement).toBe(button)
                expect(button.getAttribute('aria-expanded')).toBe('false')
                expect(tableShape(container).tables).toBe(0)
            })

            it('closes when focus leaves with Tab', async () => {
                const { container } = await openWithKeyboard()
                await userEvent.keyboard('{Tab}')
                await vi.waitFor(() => expect(picker(container)).toBeNull())
                expect(tableShape(container).tables).toBe(0)
            })

            it('inserts one table on a mouse click', async () => {
                const { container } = await openWithKeyboard()
                const cell = picker(container)!.querySelector(
                    'button[aria-label="Insert 3×2 table"]'
                ) as HTMLButtonElement
                await userEvent.hover(cell)
                expect(picker(container)!.textContent).toContain('3 × 2')
                await userEvent.click(cell)
                await vi.waitFor(() =>
                    expect(tableShape(container)).toEqual({ tables: 1, rows: 3, cols: 2 })
                )
            })
        })

        it('insertTable command actually inserts a table when tables={true}', async () => {
            let api: EditorApi | undefined
            const props = {
                tables: true,
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            }
            const { container } = render(Editor, props)
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            const result = api!
                .editor!.chain()
                .focus()
                .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                .run()
            expect(result).toBe(true)
            await vi.waitFor(() => {
                expect(container.querySelector('table')).not.toBeNull()
            })
        })
    })

    // ==================== PHASE 2: MARKDOWN ====================

    describe('markdown output (Phase 2)', () => {
        it('serializes content as markdown when output="markdown"', async () => {
            let api: EditorApi | undefined
            const props = {
                value: '# Hello',
                output: 'markdown' as const,
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            }
            render(Editor, props)
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            const md = api!.getValue() as string
            expect(md).toContain('# Hello')
        })

        const text = (value: string) => ({ type: 'text', text: value })
        const paragraph = (...content: object[]) => ({ type: 'paragraph', content })
        const mention = (label: string | null, id = 'u1') => ({
            type: 'mention',
            attrs: { id, label, mentionSuggestionChar: '@' }
        })
        const video = (attrs: Record<string, unknown>) => ({ type: 'youtube', attrs })

        async function markdownEditor(props: Record<string, unknown> = {}) {
            let api: EditorApi | undefined
            render(Editor, {
                output: 'markdown' as const,
                tables: true,
                youtube: true,
                onMention: async () => [],
                ...props,
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).toBeTruthy())
            const read = () => (api!.getValue() as string).trim()
            const write = (...content: object[]) => {
                api!.editor!.commands.setContent({ type: 'doc', content })
                return read()
            }
            return { api: api!, read, write }
        }

        it('writes a mention as the text it shows', async () => {
            const { write } = await markdownEditor()
            expect(write(paragraph(text('Hi '), mention('Bob'), text(', hello')))).toBe(
                'Hi @Bob, hello'
            )
            expect(write(paragraph(mention(null, 'u7')))).toBe('@u7')
        })

        it('writes a mention with the trigger of the editor', async () => {
            const { write } = await markdownEditor({ mentionTrigger: '#' })
            expect(write(paragraph(mention('docs')))).toBe('#docs')
        })

        it('reads a mention back as the same text, whatever its name holds', async () => {
            const { api, read, write } = await markdownEditor()
            const names = ['a_b*c*', '[x](y)', '<b>bold</b>', '`code`', '**Ann**']
            for (const name of names) {
                const saved = write(paragraph(mention(name)))
                api.setValue(saved)
                expect(api.editor!.getText()).toBe(`@${name}`)
                expect(read()).toBe(saved)
            }
        })

        it.each([
            [false, 'Ann | Bob'],
            [true, 'Ann']
        ])(
            'keeps a mention that is alone in a table cell, html %s',
            async (markdownAllowHtml, name) => {
                const { api, write } = await markdownEditor({ markdownAllowHtml })
                const row = (type: string, ...content: object[]) => ({
                    type: 'tableRow',
                    content: [{ type, content: [paragraph(...content)] }]
                })
                const saved = write({
                    type: 'table',
                    content: [row('tableHeader', text('Owner')), row('tableCell', mention(name))]
                })
                api.setValue(saved)
                expect(api.editor!.getText()).toContain(`@${name}`)
            }
        )

        it('writes a video as a link to its address', async () => {
            const { write } = await markdownEditor()
            const src = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=a_b_c'
            expect(write(paragraph(text('Before')), video({ src }), paragraph(text('After')))).toBe(
                `Before\n\n<${src}>\n\nAfter`
            )
            expect(write(video({ src, title: 'Demo [part 1]' }))).toBe(
                `[Demo \\[part 1\\]](${src})`
            )
            expect(write(video({ src: 'https://youtu.be/dQw4w9WgXcQ', start: 42 }))).toBe(
                '<https://youtu.be/dQw4w9WgXcQ?t=42>'
            )
            expect(write(video({ src: 'youtube.com/watch?v=dQw4w9WgXcQ' }))).toBe(
                '<https://youtube.com/watch?v=dQw4w9WgXcQ>'
            )
        })

        it('reads the address of a video back as a link', async () => {
            const { api, read, write } = await markdownEditor()
            const src = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&list=a_b_c'
            for (const title of [null, 'Demo *one*']) {
                const saved = write(video({ src, title }))
                api.setValue(saved)
                const [linked] = api.editor!.getJSON().content![0]!.content as {
                    text: string
                    marks: { type: string; attrs: { href: string } }[]
                }[]
                expect(linked!.text).toBe(title ?? src)
                expect(linked!.marks[0]).toMatchObject({ type: 'link', attrs: { href: src } })
                expect(read()).toBe(saved)
            }
        })

        it('writes no link for a video address a browser could run', async () => {
            const { write } = await markdownEditor()
            expect(write(video({ src: 'javascript:alert(1)', title: 'Demo' }))).toBe('Demo')
            expect(write(video({ src: null }))).toBe('YouTube video')
        })

        type Cell = string | object[] | { attrs?: object; content: object[] }
        const cells = (type: string, contents: Cell[]) =>
            contents.map((cell) => {
                if (typeof cell === 'string') return { type, content: [paragraph(text(cell))] }
                return Array.isArray(cell) ? { type, content: cell } : { type, ...cell }
            })
        const row = (type: string, ...contents: Cell[]) => ({
            type: 'tableRow',
            content: cells(type, contents)
        })
        const table = (...content: object[]) => ({ type: 'table', content })
        const header = (...contents: Cell[]) => row('tableHeader', ...contents)
        const body = (...contents: Cell[]) => row('tableCell', ...contents)
        const image = (attrs: object = {}) => ({
            type: 'image',
            attrs: { src: 'https://example.com/a.png', alt: 'Chart', ...attrs }
        })
        const lines = (...content: string[]) => content.join('\n')
        const shownTable = (api: EditorApi) => {
            const element = document.createElement('div')
            element.innerHTML = api.editor!.getHTML()
            return [...element.querySelectorAll('tr')].map((line) =>
                [...line.children].map((cell) => cell.textContent)
            )
        }

        it('writes a table with a header row as before', async () => {
            const { write } = await markdownEditor()
            expect(write(table(header('A', 'B'), body('1', '2')))).toBe(
                lines('| A | B |', '| --- | --- |', '| 1 | 2 |')
            )
        })

        it('keeps a table that has no header row', async () => {
            const { api, read, write } = await markdownEditor()
            const saved = write(table(body('a', 'b'), body('c', 'd')))
            api.setValue(saved)
            expect(shownTable(api)).toEqual([
                ['', ''],
                ['a', 'b'],
                ['c', 'd']
            ])
            expect(read()).toBe(saved)
        })

        it('keeps the text of a table whose first column is its header', async () => {
            const { api, write } = await markdownEditor()
            const named = (name: string, value: string) => ({
                type: 'tableRow',
                content: [...cells('tableHeader', [name]), ...cells('tableCell', [value])]
            })
            api.setValue(write(table(named('Name', 'Bob'), named('Age', '30'))))
            expect(shownTable(api)).toEqual([
                ['', ''],
                ['Name', 'Bob'],
                ['Age', '30']
            ])
        })

        it('keeps merged cells in their own column', async () => {
            const { api, write } = await markdownEditor()
            const merged = (value: string, attrs: object) => ({
                attrs,
                content: [paragraph(text(value))]
            })
            api.setValue(
                write(
                    table(
                        header(merged('wide', { colspan: 2 }), 'C'),
                        body(merged('tall', { rowspan: 2 }), 'b1', 'c1'),
                        body('b2', 'c2')
                    )
                )
            )
            expect(shownTable(api)).toEqual([
                ['wide', '', 'C'],
                ['tall', 'b1', 'c1'],
                ['', 'b2', 'c2']
            ])
        })

        it('puts what a cell holds on one line', async () => {
            const { api, write } = await markdownEditor()
            const list = {
                type: 'bulletList',
                content: ['one', 'two'].map((item) => ({
                    type: 'listItem',
                    content: [paragraph(text(item))]
                }))
            }
            const code = { type: 'codeBlock', content: [text('run a \\\nrun b')] }
            const broken = paragraph(text('up'), { type: 'hardBreak' }, text('down'))
            api.setValue(
                write(
                    table(
                        header('H1', 'H2'),
                        body([paragraph(text('first')), paragraph(text('second'))], [list]),
                        body([code], [broken])
                    )
                )
            )
            expect(shownTable(api)).toEqual([
                ['H1', 'H2'],
                ['first second', 'one two'],
                ['run a \\ run b', 'up down']
            ])
        })

        it.each([false, true])('keeps a pipe in a table cell, html %s', async (html) => {
            const { api, read, write } = await markdownEditor({ markdownAllowHtml: html })
            const code = { type: 'text', text: 'x|y', marks: [{ type: 'code' }] }
            const saved = write(
                table(
                    header('a|b', 'next'),
                    body('c\\|d', [paragraph(code)]),
                    body([paragraph(mention('Ann | Bob'))], 'end')
                )
            )
            api.setValue(saved)
            expect(shownTable(api)).toEqual([
                ['a|b', 'next'],
                ['c\\|d', 'x|y'],
                ['@Ann | Bob', 'end']
            ])
            expect(read()).toBe(saved)
        })

        it.each([false, true])('keeps an image in a table cell, html %s', async (html) => {
            const { api, write } = await markdownEditor({ image: true, markdownAllowHtml: html })
            api.setValue(write(table(header('Photo', 'Name'), body([image()], 'Ann'))))
            const element = document.createElement('div')
            element.innerHTML = api.editor!.getHTML()
            expect(element.querySelector('img')?.getAttribute('alt')).toBe('Chart')
            expect(element.textContent).toContain('Ann')
        })

        it('keeps a video in a table cell as a link', async () => {
            const { write } = await markdownEditor()
            const src = 'https://youtu.be/dQw4w9WgXcQ'
            expect(write(table(header('Video'), body([video({ src })])))).toBe(
                lines('| Video |', '| --- |', `| <${src}> |`)
            )
        })

        it('keeps a table inside a quote', async () => {
            const { api, write } = await markdownEditor()
            const quote = { type: 'blockquote', content: [table(body('a', 'b'))] }
            api.setValue(write(quote, paragraph(text('After'))))
            expect(
                api
                    .editor!.getJSON()
                    .content!.map(({ type }) => type)
                    .slice(0, 2)
            ).toEqual(['blockquote', 'paragraph'])
            expect(shownTable(api)).toEqual([
                ['', ''],
                ['a', 'b']
            ])
        })

        it('keeps a table whole when html is allowed', async () => {
            const { api, write } = await markdownEditor({ markdownAllowHtml: true })
            const wide = { attrs: { colspan: 2 }, content: [paragraph(text('wide'))] }
            api.setValue(write(table(body(wide), body('a', 'b')), paragraph(text('After'))))
            const [restored, after] = api.editor!.getJSON().content!
            expect(restored).toMatchObject(table(body(wide), body('a', 'b')))
            expect(after).toMatchObject(paragraph(text('After')))
        })

        it.each([false, true])('leaves the block after an image alone, html %s', async (html) => {
            const { api, read, write } = await markdownEditor({
                image: true,
                markdownAllowHtml: html
            })
            const heading = { type: 'heading', attrs: { level: 1 }, content: [text('Title')] }
            const saved = write(image({ title: 'Q1 "net"' }), image(), heading)
            expect(saved).toBe(
                lines(
                    '![Chart](https://example.com/a.png "Q1 \\"net\\"")',
                    '',
                    '![Chart](https://example.com/a.png)',
                    '',
                    '# Title'
                )
            )
            api.setValue(saved)
            expect(api.editor!.getJSON().content!.slice(0, 3)).toMatchObject([
                image({ title: 'Q1 "net"' }),
                image(),
                heading
            ])
            expect(read()).toBe(saved)
        })

        it.each([false, true])('keeps text that looks like an entity, html %s', async (html) => {
            const { api, read, write } = await markdownEditor({ markdownAllowHtml: html })
            const code = { type: 'text', text: '&amp; <b>', marks: [{ type: 'code' }] }
            const blocks = [
                paragraph(text('R&amp;D &copy; &#38; &#x26; &lt;b&gt;')),
                paragraph(code),
                table(header('a &amp; b'), body('c &lt; d'))
            ]
            const saved = write(...blocks)
            api.setValue(saved)
            expect(api.editor!.getJSON().content!.slice(0, 3)).toMatchObject(blocks)
            expect(read()).toBe(saved)
        })

        it('leaves an ampersand that is not part of an entity alone', async () => {
            const { write } = await markdownEditor()
            expect(write(paragraph(text('R&D & co, AT&T; a&b=1')))).toBe(
                'R&D & co, AT&amp;T; a&b=1'
            )
        })

        it('keeps an entity in the name of a mention and the title of a video', async () => {
            const { api, write } = await markdownEditor()
            const src = 'https://youtu.be/dQw4w9WgXcQ'
            api.setValue(write(paragraph(mention('R&amp;D')), video({ src, title: '&copy; me' })))
            expect(api.editor!.getText()).toContain('@R&amp;D')
            expect(api.editor!.getText()).toContain('&copy; me')
        })

        it.each(['https://example.com/~bob', 'https://example.com/?a=1&lt;=2'])(
            'keeps the bare link %s',
            async (href) => {
                const { api, read, write } = await markdownEditor()
                const link = {
                    type: 'text',
                    text: href,
                    marks: [{ type: 'link', attrs: { href } }]
                }
                const saved = write(paragraph(link))
                expect(saved).toBe(`<${href}>`)
                api.setValue(saved)
                expect(api.editor!.getText()).toBe(href)
                expect(read()).toBe(saved)
            }
        )

        it.each([false, true])('keeps the words of an image, html %s', async (html) => {
            const { api, read, write } = await markdownEditor({
                image: true,
                markdownAllowHtml: html
            })
            const words = { alt: 'a]b*c_ \\ &amp; <i> [x](y)', title: '&copy; "me" \\ <i>' }
            const saved = write(image(words))
            api.setValue(saved)
            expect(api.editor!.getJSON().content![0]).toMatchObject(image(words))
            expect(read()).toBe(saved)
        })

        it('keeps mentions and videos whole when html is allowed', async () => {
            const { api, write } = await markdownEditor({ markdownAllowHtml: true })
            const src = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'
            api.setValue(write(paragraph(mention('Bob')), video({ src, title: 'Demo' })))
            expect(api.editor!.getJSON().content!.slice(0, 2)).toMatchObject([
                paragraph(mention('Bob')),
                video({ src, title: 'Demo' })
            ])
        })
    })

    // ==================== PHASE 2: FORM INTEGRATION ====================

    describe('form integration (Phase 2)', () => {
        it('accepts custom id and forwards to ProseMirror', async () => {
            const { container } = render(Editor, { id: 'my-editor' })
            await vi.waitFor(() => {
                const pm = getProseMirror(container)
                expect(pm?.id).toBe('my-editor')
            })
        })

        it('exposes data attributes for form state hooks', async () => {
            const { container } = render(Editor, { disabled: true })
            await vi.waitFor(() => {
                expect(getRoot(container).getAttribute('data-disabled')).toBe('true')
            })
        })
    })

    describe('extended slash commands', () => {
        const mountWith = (props: Record<string, unknown>) => {
            let api: EditorApi | undefined
            render(Editor, {
                ...props,
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            return () => api
        }

        it('opens the Editor dialog for a spread YouTube command', async () => {
            const prompt = vi.spyOn(window, 'prompt').mockReturnValue(null)
            const commands = buildDefaultSlashCommands({ youtube: true })
            const api = mountWith({ slash: true, youtube: true, slashCommands: commands })
            await vi.waitFor(() => expect(api()?.editor).not.toBeNull())
            commands.find((c) => c.id === 'youtube')!.run({ editor: api()!.editor! })
            await vi.waitFor(() =>
                expect(document.querySelector('[role="dialog"] input')).not.toBeNull()
            )
            expect(prompt).not.toHaveBeenCalled()
            prompt.mockRestore()
        })

        it('uploads through onImageUpload for a spread Image command', async () => {
            const prompt = vi.spyOn(window, 'prompt').mockReturnValue(null)
            const click = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {})
            const commands = buildDefaultSlashCommands({ image: true })
            const api = mountWith({
                slash: true,
                image: true,
                onImageUpload: async () => 'https://example.com/a.png',
                slashCommands: commands
            })
            await vi.waitFor(() => expect(api()?.editor).not.toBeNull())
            commands.find((c) => c.id === 'image')!.run({ editor: api()!.editor! })
            await vi.waitFor(() => expect(click).toHaveBeenCalled())
            expect((click.mock.contexts[0] as HTMLInputElement).type).toBe('file')
            expect(prompt).not.toHaveBeenCalled()
            click.mockRestore()
            prompt.mockRestore()
        })
    })

    describe('image alt text and embed titles', () => {
        const mountWithApi = (props: Record<string, unknown>) => {
            let api: EditorApi | undefined
            const screen = render(Editor, {
                ...props,
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            return { container: screen.container, api: () => api }
        }
        const dialog = () => page.getByRole('dialog')

        it('takes alt text when inserting an image by URL', async () => {
            const { container, api } = mountWithApi({ image: true })
            await vi.waitFor(() => expect(api()?.editor).not.toBeNull())
            api()!.run('image')
            await dialog()
                .getByRole('textbox', { name: /Image URL/ })
                .fill('https://example.com/cat.png')
            await dialog().getByRole('textbox', { name: 'Alt text' }).fill('A cat on a keyboard')
            await dialog().getByRole('button', { name: 'Insert' }).click()

            await vi.waitFor(() => {
                const img = getProseMirror(container)?.querySelector('img')
                expect(img?.getAttribute('src')).toBe('https://example.com/cat.png')
                expect(img?.getAttribute('alt')).toBe('A cat on a keyboard')
            })
        })

        it('edits the alt text of a selected image', async () => {
            const onImageUpload = vi.fn()
            const { container, api } = mountWithApi({
                image: true,
                onImageUpload,
                value: '<p>Before</p><img src="https://example.com/a.png"><p>After</p>'
            })
            await vi.waitFor(() => expect(api()?.editor).not.toBeNull())
            const editor = api()!.editor!
            let imagePos = -1
            editor.state.doc.descendants((node, pos) => {
                if (node.type.name === 'image') imagePos = pos
            })
            editor.commands.setNodeSelection(imagePos)

            api()!.run('image')
            const alt = dialog().getByRole('textbox', { name: 'Alt text' })
            await alt.fill('A described image')
            expect(
                dialog()
                    .getByRole('textbox', { name: /Image URL/ })
                    .query()
            ).toBeNull()
            await dialog().getByRole('button', { name: 'Save' }).click()

            await vi.waitFor(() => {
                expect(getProseMirror(container)?.querySelector('img')?.getAttribute('alt')).toBe(
                    'A described image'
                )
            })
            expect(onImageUpload).not.toHaveBeenCalled()
        })

        it('gives a YouTube embed a title and only valid iframe attributes', async () => {
            const { api } = mountWithApi({ youtube: true })
            await vi.waitFor(() => expect(api()?.editor).not.toBeNull())
            api()!.run('youtube')
            await dialog()
                .getByRole('textbox', { name: /Video URL/ })
                .fill('https://youtu.be/aqz-KE-bpKQ')
            await dialog().getByRole('textbox', { name: 'Video title' }).fill('Big Buck Bunny')
            await dialog().getByRole('button', { name: 'Embed' }).click()

            await vi.waitFor(() => expect(api()!.getValue('html')).toContain('<iframe'))
            const iframe = new DOMParser()
                .parseFromString(api()!.getValue('html') as string, 'text/html')
                .querySelector('iframe')!
            expect(iframe.getAttribute('title')).toBe('Big Buck Bunny')
            expect(iframe.getAttributeNames().sort()).toEqual(
                ['allowfullscreen', 'class', 'height', 'src', 'title', 'width'].sort()
            )
            expect(iframe.getAttribute('allowfullscreen')).toBe('')
        })

        it('falls back to a generic YouTube title and keeps a saved one', async () => {
            const saved =
                '<div data-youtube-video=""><iframe src="https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ" title="Saved title"></iframe></div>'
            const { api } = mountWithApi({ youtube: true, value: saved })
            await vi.waitFor(() => expect(api()?.editor).not.toBeNull())
            expect(api()!.getValue('html')).toContain('title="Saved title"')

            api()!.setValue('<p></p>')
            api()!.editor!.commands.setYoutubeVideo({ src: 'https://youtu.be/aqz-KE-bpKQ' })
            expect(api()!.getValue('html')).toContain('title="YouTube video"')
        })
    })

    describe('accessible name', () => {
        const inFormField = (props: Record<string, unknown> = {}) =>
            createRawSnippet(() => {
                const context = getAllContexts()
                return {
                    render: () => '<div></div>',
                    setup: (target) => {
                        const instance = mount(Editor, { target, props, context })
                        return () => unmount(instance)
                    }
                }
            })

        const getTextboxes = (container: Element) => container.querySelectorAll('[role="textbox"]')

        it('renders the editable element as the only textbox', async () => {
            const { container } = render(Editor, { readonly: true })
            await vi.waitFor(() => expect(getProseMirror(container)).not.toBeNull())
            const textboxes = getTextboxes(container)
            expect(textboxes).toHaveLength(1)
            expect(textboxes[0]).toBe(getProseMirror(container))
            expect(textboxes[0].getAttribute('aria-multiline')).toBe('true')
            expect(getContent(container)?.hasAttribute('aria-readonly')).toBe(false)
        })

        it('is named by its FormField label', async () => {
            render(FormField, { name: 'body', label: 'Body', children: inFormField() })
            await expect.element(page.getByRole('textbox', { name: 'Body' })).toBeInTheDocument()
            expect(document.querySelectorAll('[role="textbox"]')).toHaveLength(1)
        })

        it('leaves no label for pointing at a non-labelable element', async () => {
            render(FormField, { name: 'body', label: 'Body', children: inFormField() })
            await vi.waitFor(() => expect(document.querySelector('.ProseMirror')).not.toBeNull())
            await vi.waitFor(() => {
                const label = document.getElementById('form-field-body-label') as HTMLLabelElement
                expect(label.htmlFor).toBe('')
            })
        })

        it('focuses the editor when its FormField label is clicked', async () => {
            render(FormField, { name: 'body', label: 'Body', children: inFormField() })
            await vi.waitFor(() => expect(document.querySelector('.ProseMirror')).not.toBeNull())
            await page.getByText('Body').click()
            await vi.waitFor(() => {
                expect(document.activeElement).toBe(document.querySelector('.ProseMirror'))
            })
        })

        it('points aria-invalid and aria-describedby at the FormField error', async () => {
            render(FormField, {
                name: 'body',
                label: 'Body',
                error: 'Required',
                children: inFormField()
            })
            await vi.waitFor(() => {
                const pm = document.querySelector('.ProseMirror')
                expect(pm?.getAttribute('aria-invalid')).toBe('true')
                const errorId = pm?.getAttribute('aria-describedby')
                expect(errorId && document.getElementById(errorId)?.textContent).toContain(
                    'Required'
                )
            })
        })

        it('forwards aria-label to the textbox instead of the root', async () => {
            const { container } = render(Editor, { 'aria-label': 'Message' })
            await expect.element(page.getByRole('textbox', { name: 'Message' })).toBeInTheDocument()
            expect(getRoot(container).hasAttribute('aria-label')).toBe(false)
        })

        it('forwards aria-labelledby and aria-describedby to the textbox', async () => {
            const { container } = render(Editor, {
                'aria-labelledby': 'external-label',
                'aria-describedby': 'external-help'
            })
            await vi.waitFor(() => {
                const pm = getProseMirror(container)
                expect(pm?.getAttribute('aria-labelledby')).toBe('external-label')
                expect(pm?.getAttribute('aria-describedby')).toBe('external-help')
            })
            expect(getRoot(container).hasAttribute('aria-labelledby')).toBe(false)
        })

        it('keeps the textbox states in step with the props', async () => {
            const screen = render(Editor, { readonly: true })
            const pm = () => getProseMirror(screen.container)
            await vi.waitFor(() => expect(pm()?.getAttribute('aria-readonly')).toBe('true'))
            await screen.rerender({ readonly: false, disabled: true })
            await vi.waitFor(() => {
                expect(pm()?.hasAttribute('aria-readonly')).toBe(false)
                expect(pm()?.getAttribute('aria-disabled')).toBe('true')
            })
            await screen.rerender({ disabled: false })
            await vi.waitFor(() => expect(pm()?.hasAttribute('aria-disabled')).toBe(false))
            expect(pm()?.getAttribute('role')).toBe('textbox')
        })
    })

    // ==================== PHASE 3: SLASH COMMANDS ====================

    describe('slash commands (Phase 3)', () => {
        it('adds slash extension when slash={true}', async () => {
            let api: EditorApi | undefined
            render(Editor, {
                slash: true,
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            const hasExt = api!.editor!.extensionManager.extensions.some(
                (e) => e.name === 'slashCommands'
            )
            expect(hasExt).toBe(true)
        })

        it('omits slash extension when slash={false}', async () => {
            let api: EditorApi | undefined
            render(Editor, {
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            const hasExt = api!.editor!.extensionManager.extensions.some(
                (e) => e.name === 'slashCommands'
            )
            expect(hasExt).toBe(false)
        })

        it('accepts custom slashCommands array (no slash flag needed)', async () => {
            let api: EditorApi | undefined
            render(Editor, {
                slashCommands: [
                    {
                        id: 'custom',
                        label: 'Custom',
                        run: () => {}
                    }
                ],
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            const hasExt = api!.editor!.extensionManager.extensions.some(
                (e) => e.name === 'slashCommands'
            )
            expect(hasExt).toBe(true)
        })
    })

    // ==================== PHASE 3: YOUTUBE ====================

    describe('youtube embed (Phase 3)', () => {
        it('youtube toolbar action renders when configured', async () => {
            const { container } = render(Editor, { youtube: true, toolbar: ['youtube'] })
            await vi.waitFor(() => {
                expect(container.querySelector('button[data-action="youtube"]')).not.toBeNull()
            })
        })

        it('adds youtube extension when youtube={true}', async () => {
            let api: EditorApi | undefined
            render(Editor, {
                youtube: true,
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            const hasExt = api!.editor!.extensionManager.extensions.some(
                (e) => e.name === 'youtube'
            )
            expect(hasExt).toBe(true)
        })

        const videoEditor = async (props: Record<string, unknown> = {}) => {
            let api: EditorApi | undefined
            render(Editor, {
                youtube: true,
                ...props,
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).toBeTruthy())
            return api!
        }
        const embedded = (api: EditorApi) => {
            const html = api.editor!.getHTML()
            const page = new DOMParser().parseFromString(html, 'text/html')
            return page.querySelector('iframe')!.getAttribute('src')!
        }
        const startOf = (api: EditorApi) => new URL(embedded(api)).searchParams.get('start')

        it.each([
            ['https://youtu.be/dQw4w9WgXcQ?t=30', undefined, '30'],
            ['https://youtu.be/dQw4w9WgXcQ?si=abc&t=30', undefined, '30'],
            ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30', undefined, '30'],
            ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90s', undefined, '90'],
            ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s', undefined, '90'],
            ['https://www.youtube.com/live/dQw4w9WgXcQ?t=1h2m3s', undefined, '3723'],
            ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&start=30', undefined, '30'],
            ['youtu.be/dQw4w9WgXcQ?t=30', undefined, '30'],
            ['https://youtu.be/dQw4w9WgXcQ', 30, '30'],
            ['https://youtu.be/dQw4w9WgXcQ?t=30', 45, '45'],
            ['https://www.youtube.com/watch?v=dQw4w9WgXcQ', 30, '30'],
            ['https://www.youtube.com/embed/dQw4w9WgXcQ', 30, '30'],
            ['https://www.youtube.com/embed/dQw4w9WgXcQ?start=30', undefined, '30']
        ])('starts %s with start %s at %s seconds', async (src, start, seconds) => {
            const api = await videoEditor()
            api.editor!.commands.setYoutubeVideo({ src, start })
            expect(startOf(api)).toBe(seconds)
            expect(new URL(embedded(api)).searchParams.has('t')).toBe(false)
            expect(new URL(embedded(api)).pathname).toBe('/embed/dQw4w9WgXcQ')

            api.setValue(api.editor!.getHTML())
            expect(api.editor!.getJSON().content![0].attrs!.start).toBe(Number(seconds))
            expect(startOf(api)).toBe(seconds)
        })

        it.each([
            'https://youtu.be/dQw4w9WgXcQ',
            'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=soon',
            'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=0'
        ])('starts %s at the beginning', async (src) => {
            const api = await videoEditor()
            api.editor!.commands.setYoutubeVideo({ src })
            expect(startOf(api)).toBeNull()
        })

        it('keeps the start time in markdown that allows html', async () => {
            const api = await videoEditor({
                output: 'markdown',
                markdownAllowHtml: true
            })
            api.editor!.commands.setYoutubeVideo({ src: 'https://youtu.be/dQw4w9WgXcQ?t=30' })
            api.setValue(api.getValue() as string)
            expect(startOf(api)).toBe('30')
        })

        it('reads the time of a video that was saved without a start', async () => {
            const saved =
                '<div data-youtube-video=""><iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?t=30"></iframe></div>'
            const api = await videoEditor({ value: saved })
            expect(startOf(api)).toBe('30')
        })
    })

    // ==================== PHASE 3: DRAG HANDLE ====================

    describe('drag handle (Phase 3)', () => {
        it('adds dragHandle extension when dragHandle={true}', async () => {
            let api: EditorApi | undefined
            render(Editor, {
                dragHandle: true,
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            const hasExt = api!.editor!.extensionManager.extensions.some(
                (e) => e.name === 'dragHandle'
            )
            expect(hasExt).toBe(true)
        })

        it('omits dragHandle extension by default', async () => {
            let api: EditorApi | undefined
            render(Editor, {
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            const hasExt = api!.editor!.extensionManager.extensions.some(
                (e) => e.name === 'dragHandle'
            )
            expect(hasExt).toBe(false)
        })
    })

    // ==================== UI OVERRIDES ====================

    describe('ui overrides', () => {
        it('applies root class prop', () => {
            const { container } = render(Editor, { class: 'custom-root-cls' })
            expect(getRoot(container).className).toContain('custom-root-cls')
        })

        it('applies ui slot overrides', async () => {
            const { container } = render(Editor, {
                ui: { content: 'custom-content-cls' }
            })
            await vi.waitFor(() => {
                expect(getContent(container)?.className).toContain('custom-content-cls')
            })
        })
    })

    // ==================== LAZY EXTENSION LOADING ====================

    describe('lazy extension loading', () => {
        it('mounts synchronously when no lazy feature (markdown/tables) is enabled', () => {
            const { container } = render(Editor, { toolbar: ['bold'] })
            expect(container.querySelector('.ProseMirror')).not.toBeNull()
        })

        it('mounts asynchronously when tables are enabled (lazy chunk)', async () => {
            const { container } = render(Editor, { tables: true })
            expect(container.querySelector('.ProseMirror')).toBeNull()
            await vi.waitFor(() => {
                expect(container.querySelector('.ProseMirror')).not.toBeNull()
            })
        })

        it('mounts asynchronously for markdown output (lazy chunk)', async () => {
            const { container } = render(Editor, { output: 'markdown' })
            expect(container.querySelector('.ProseMirror')).toBeNull()
            await vi.waitFor(() => {
                expect(container.querySelector('.ProseMirror')).not.toBeNull()
            })
        })

        it('drops the table button and ignores table commands without the table extension', async () => {
            let api: EditorApi | undefined
            const { container } = render(Editor, {
                toolbar: ['bold', 'table'],
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            await vi.waitFor(() =>
                expect(container.querySelector('button[data-action="table"]')).toBeNull()
            )
            expect(container.querySelector('button[data-action="bold"]')).not.toBeNull()
            expect(() => api!.run('table')).not.toThrow()
            const table = buildDefaultSlashCommands({ tables: true }).find((c) => c.id === 'table')
            expect(() => table!.run({ editor: api!.editor! })).not.toThrow()
            expect(container.querySelector('table')).toBeNull()
        })

        it('locks a markdown editor that has no markdown extension instead of writing html', async () => {
            let api: EditorApi | undefined
            let value: string | undefined = '# Title'
            const onValueChange = vi.fn()
            const { container } = render(Editor, {
                output: 'markdown' as const,
                extensionsOverride: [StarterKit],
                onValueChange,
                get value() {
                    return value
                },
                set value(v: string | undefined) {
                    value = v
                },
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
            await vi.waitFor(() =>
                expect(getProseMirror(container)?.getAttribute('contenteditable')).toBe('false')
            )
            api!.setValue('changed')
            api!.insert('more')
            expect(value).toBe('# Title')
            expect(onValueChange).not.toHaveBeenCalled()
        })

        it.each([
            ['mentions', { onMention: async () => [] }],
            ['slash commands', { slash: true }],
            ['the bubble menu', { bubbleMenu: true }]
        ])('loads %s on demand', async (_name, props) => {
            let api: EditorApi | undefined
            const { container } = render(Editor, {
                ...props,
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            expect(container.querySelector('.ProseMirror')).toBeNull()
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())
        })
    })

    // ==================== POPUP ACCESSIBILITY ====================

    describe('link prompt', () => {
        const openLinkPrompt = async (container: Element) => {
            await vi.waitFor(() => expect(getProseMirror(container)).not.toBeNull())

            const link = container.querySelector(
                '[role="toolbar"] button[data-action="link"]'
            ) as HTMLButtonElement | null
            expect(link).not.toBeNull()
            link!.click()

            await vi.waitFor(() => {
                expect(document.querySelector('[role="dialog"]')).not.toBeNull()
            })
        }

        const promptInput = () =>
            document.querySelector('[role="dialog"] input') as HTMLInputElement | null
        const promptError = () =>
            document.querySelector('[role="dialog"] [id$="-error"]') as HTMLElement | null

        it('does not validate the url before the user has touched it', async () => {
            const { container } = render(Editor, {})
            await openLinkPrompt(container)

            // the dialog focuses the input itself; a rival programmatic focus used
            // to blur it again, which validated an untouched field
            await vi.waitFor(() => expect(document.activeElement).toBe(promptInput()))
            await new Promise((resolve) => setTimeout(resolve, 150))

            expect(promptError()).toBeNull()
        })

        it('confirms with a click right after an error is fixed', async () => {
            const { container } = render(Editor, { image: true, toolbar: ['image'] })
            await vi.waitFor(() => expect(getProseMirror(container)).not.toBeNull())
            ;(
                container.querySelector(
                    '[role="toolbar"] button[data-action="image"]'
                ) as HTMLButtonElement
            ).click()
            const url = page.getByRole('dialog').getByRole('textbox', { name: /Image URL/ })
            const insert = page.getByRole('dialog').getByRole('button', { name: 'Insert' })
            await url.fill('javascript:alert(1)')
            await insert.click()
            await vi.waitFor(() => expect(promptError()).not.toBeNull())

            await url.fill('https://example.com/fixed.png')
            await insert.click()

            await vi.waitFor(() => {
                expect(document.querySelector('[role="dialog"]')).toBeNull()
                expect(
                    getProseMirror(container)?.querySelector(
                        'img[src="https://example.com/fixed.png"]'
                    )
                ).not.toBeNull()
            })
        })

        it('asks for a url and an optional display text', async () => {
            const { container } = render(Editor, {})
            await openLinkPrompt(container)

            const labels = Array.from(document.querySelectorAll('[role="dialog"] label')).map(
                (el) => el.textContent?.trim()
            )

            expect(labels).toEqual(['Link URL', 'Display text'])
            expect(document.querySelectorAll('[role="dialog"] input')).toHaveLength(2)
        })

        it('prefills the display text from the selection', async () => {
            let api = $state<EditorApi>()
            const { container } = render(Editor, {
                value: '<p>read the docs</p>',
                get api() {
                    return api
                },
                set api(next: EditorApi | undefined) {
                    api = next
                }
            })
            await vi.waitFor(() => expect(api?.editor).toBeTruthy())
            api!.editor!.commands.selectAll()

            await openLinkPrompt(container)

            const text = document.querySelectorAll('[role="dialog"] input')[1] as HTMLInputElement
            expect(text.value).toBe('read the docs')
        })

        it('inserts the link with the display text the user typed', async () => {
            let api = $state<EditorApi>()
            const { container } = render(Editor, {
                value: '<p>replace me</p>',
                get api() {
                    return api
                },
                set api(next: EditorApi | undefined) {
                    api = next
                }
            })
            await vi.waitFor(() => expect(api?.editor).toBeTruthy())
            api!.editor!.commands.selectAll()

            await openLinkPrompt(container)

            const [url, text] = Array.from(
                document.querySelectorAll('[role="dialog"] input')
            ) as HTMLInputElement[]
            url.value = 'https://example.com'
            url.dispatchEvent(new Event('input', { bubbles: true }))
            text.value = 'the docs'
            text.dispatchEvent(new Event('input', { bubbles: true }))

            const confirm = Array.from(document.querySelectorAll('[role="dialog"] button')).find(
                (button) => button.textContent?.trim() === 'Insert'
            ) as HTMLButtonElement
            confirm.click()

            await vi.waitFor(() => {
                const anchor = getProseMirror(container)?.querySelector('a')
                expect(anchor?.getAttribute('href')).toBe('https://example.com')
                expect(anchor?.textContent).toBe('the docs')
            })
        })

        it('falls back to the url as the label when nothing is selected', async () => {
            const { container } = render(Editor, {})
            await openLinkPrompt(container)

            const url = document.querySelector('[role="dialog"] input') as HTMLInputElement
            url.value = 'https://example.com'
            url.dispatchEvent(new Event('input', { bubbles: true }))

            const confirm = Array.from(document.querySelectorAll('[role="dialog"] button')).find(
                (button) => button.textContent?.trim() === 'Insert'
            ) as HTMLButtonElement
            confirm.click()

            await vi.waitFor(() => {
                const anchor = getProseMirror(container)?.querySelector('a')
                expect(anchor?.textContent).toBe('https://example.com')
            })
        })

        it('asks for a video url and title, not link text', async () => {
            const { container } = render(Editor, { youtube: true, toolbar: ['youtube'] })
            await vi.waitFor(() => expect(getProseMirror(container)).not.toBeNull())

            const button = container.querySelector(
                '[role="toolbar"] button[data-action="youtube"]'
            ) as HTMLButtonElement
            button.click()

            await vi.waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeNull())
            const labels = Array.from(document.querySelectorAll('[role="dialog"] label')).map(
                (el) => el.textContent?.trim()
            )

            expect(labels).toEqual(['Video URL', 'Video title'])
        })

        it('still validates once the user leaves the field empty', async () => {
            const { container } = render(Editor, {})
            await openLinkPrompt(container)

            const input = promptInput()!
            input.focus()
            input.dispatchEvent(new FocusEvent('blur', { bubbles: true }))

            await vi.waitFor(() => expect(promptError()?.textContent).toContain('URL is required'))
        })
    })

    describe('pasted and dropped images', () => {
        const pngFile = () =>
            new File([new Uint8Array([137, 80, 78, 71])], 'shot.png', { type: 'image/png' })

        const transferWith = (...files: File[]) => {
            const data = new DataTransfer()
            files.forEach((file) => data.items.add(file))

            return data
        }

        it('uploads an image pasted into the editor', async () => {
            const onImageUpload = vi.fn().mockResolvedValue('https://cdn.test/a.png')
            const { container } = render(Editor, { image: true, onImageUpload })
            await vi.waitFor(() => expect(getProseMirror(container)).not.toBeNull())

            getProseMirror(container)!.dispatchEvent(
                new ClipboardEvent('paste', {
                    bubbles: true,
                    cancelable: true,
                    clipboardData: transferWith(pngFile())
                })
            )

            await vi.waitFor(() => expect(onImageUpload).toHaveBeenCalledTimes(1))
            expect(onImageUpload.mock.calls[0][0].name).toBe('shot.png')
            await vi.waitFor(() => {
                expect(getProseMirror(container)?.querySelector('img')?.getAttribute('src')).toBe(
                    'https://cdn.test/a.png'
                )
            })
        })

        it('uploads an image dropped onto the editor', async () => {
            const onImageUpload = vi.fn().mockResolvedValue('https://cdn.test/b.png')
            const { container } = render(Editor, { image: true, onImageUpload })
            await vi.waitFor(() => expect(getProseMirror(container)).not.toBeNull())

            const view = getProseMirror(container)!
            const box = view.getBoundingClientRect()
            view.dispatchEvent(
                new DragEvent('drop', {
                    bubbles: true,
                    cancelable: true,
                    clientX: box.left + 4,
                    clientY: box.top + 4,
                    dataTransfer: transferWith(pngFile())
                })
            )

            await vi.waitFor(() => expect(onImageUpload).toHaveBeenCalledTimes(1))
            await vi.waitFor(() => {
                expect(getProseMirror(container)?.querySelector('img')).not.toBeNull()
            })
        })

        it('uploads every image in one paste', async () => {
            const onImageUpload = vi.fn().mockResolvedValue('https://cdn.test/c.png')
            const { container } = render(Editor, { image: true, onImageUpload })
            await vi.waitFor(() => expect(getProseMirror(container)).not.toBeNull())

            getProseMirror(container)!.dispatchEvent(
                new ClipboardEvent('paste', {
                    bubbles: true,
                    cancelable: true,
                    clipboardData: transferWith(pngFile(), pngFile())
                })
            )

            await vi.waitFor(() => expect(onImageUpload).toHaveBeenCalledTimes(2))
        })

        it('leaves a text paste to the editor', async () => {
            const onImageUpload = vi.fn()
            const { container } = render(Editor, { image: true, onImageUpload })
            await vi.waitFor(() => expect(getProseMirror(container)).not.toBeNull())

            const data = new DataTransfer()
            data.setData('text/plain', 'just words')
            getProseMirror(container)!.dispatchEvent(
                new ClipboardEvent('paste', {
                    bubbles: true,
                    cancelable: true,
                    clipboardData: data
                })
            )

            await new Promise((resolve) => setTimeout(resolve, 100))
            expect(onImageUpload).not.toHaveBeenCalled()
        })

        it('does nothing without an upload handler', async () => {
            const { container } = render(Editor, { image: true })
            await vi.waitFor(() => expect(getProseMirror(container)).not.toBeNull())

            const event = new ClipboardEvent('paste', {
                bubbles: true,
                cancelable: true,
                clipboardData: transferWith(pngFile())
            })
            getProseMirror(container)!.dispatchEvent(event)

            await new Promise((resolve) => setTimeout(resolve, 100))
            expect(getProseMirror(container)?.querySelector('img')).toBeNull()
        })

        it('reports an upload failure through onImageUploadError', async () => {
            const onImageUploadError = vi.fn()
            const onImageUpload = vi.fn().mockRejectedValue(new Error('nope'))
            const { container } = render(Editor, { image: true, onImageUpload, onImageUploadError })
            await vi.waitFor(() => expect(getProseMirror(container)).not.toBeNull())

            getProseMirror(container)!.dispatchEvent(
                new ClipboardEvent('paste', {
                    bubbles: true,
                    cancelable: true,
                    clipboardData: transferWith(pngFile())
                })
            )

            await vi.waitFor(() => expect(onImageUploadError).toHaveBeenCalledTimes(1))
        })
    })

    describe('crop before upload', () => {
        // a real bitmap: the cropper has to decode it before it can crop
        const pngFile = async () => {
            const canvas = document.createElement('canvas')
            canvas.width = 48
            canvas.height = 32
            const context = canvas.getContext('2d')!
            context.fillStyle = '#3b82f6'
            context.fillRect(0, 0, 48, 32)
            const blob = await new Promise<Blob | null>((resolve) =>
                canvas.toBlob(resolve, 'image/png')
            )

            return new File([blob!], 'shot.png', { type: 'image/png' })
        }

        const pasteFile = (container: Element, file: File) => {
            const data = new DataTransfer()
            data.items.add(file)
            getProseMirror(container)!.dispatchEvent(
                new ClipboardEvent('paste', {
                    bubbles: true,
                    cancelable: true,
                    clipboardData: data
                })
            )
        }

        const cropDialog = () =>
            document.querySelector(
                '[role="dialog"] [aria-label="Image cropper"]'
            ) as HTMLElement | null

        const cropperReady = () =>
            document.querySelector('[role="dialog"] [data-handle="se"]') as HTMLElement | null

        const dialogButton = (label: string) =>
            Array.from(document.querySelectorAll('[role="dialog"] button')).find(
                (button) => button.textContent?.trim() === label
            ) as HTMLButtonElement | undefined

        it('does not open a crop dialog unless asked', async () => {
            const onImageUpload = vi.fn().mockResolvedValue('https://cdn.test/a.png')
            const { container } = render(Editor, { image: true, onImageUpload })
            await vi.waitFor(() => expect(getProseMirror(container)).not.toBeNull())

            pasteFile(container, await pngFile())

            await vi.waitFor(() => expect(onImageUpload).toHaveBeenCalledTimes(1))
            expect(cropDialog()).toBeNull()
        })

        it('offers the cropper before uploading a pasted image', async () => {
            const onImageUpload = vi.fn().mockResolvedValue('https://cdn.test/a.png')
            const { container } = render(Editor, { image: true, imageCrop: true, onImageUpload })
            await vi.waitFor(() => expect(getProseMirror(container)).not.toBeNull())

            pasteFile(container, await pngFile())

            await vi.waitFor(() => expect(cropDialog()).not.toBeNull())
            expect(onImageUpload).not.toHaveBeenCalled()
        })

        it('uploads the cropped file once the user confirms', async () => {
            const onImageUpload = vi.fn().mockResolvedValue('https://cdn.test/a.png')
            const { container } = render(Editor, { image: true, imageCrop: true, onImageUpload })
            await vi.waitFor(() => expect(getProseMirror(container)).not.toBeNull())

            pasteFile(container, await pngFile())
            await vi.waitFor(() => expect(cropDialog()).not.toBeNull())
            // the resize handles only render once the image is decoded, so this
            // is the point where there is something to crop
            await vi.waitFor(() => expect(cropperReady()).not.toBeNull())
            await vi.waitFor(() => expect(dialogButton('Insert')).toBeDefined())
            dialogButton('Insert')!.click()

            await vi.waitFor(() => expect(onImageUpload).toHaveBeenCalledTimes(1))
            const uploaded = onImageUpload.mock.calls[0][0] as File
            expect(uploaded).toBeInstanceOf(File)
            expect(uploaded.type).toBe('image/png')
        })

        it('takes alt text in the crop dialog', async () => {
            const onImageUpload = vi.fn().mockResolvedValue('https://cdn.test/a.png')
            const { container } = render(Editor, { image: true, imageCrop: true, onImageUpload })
            await vi.waitFor(() => expect(getProseMirror(container)).not.toBeNull())

            pasteFile(container, await pngFile())
            await vi.waitFor(() => expect(cropperReady()).not.toBeNull())
            await page
                .getByRole('dialog')
                .getByRole('textbox', { name: 'Alt text' })
                .fill('A blue banner')
            dialogButton('Insert')!.click()

            await vi.waitFor(() => {
                const img = getProseMirror(container)?.querySelector('img')
                expect(img?.getAttribute('alt')).toBe('A blue banner')
            })
        })

        it('keeps the whole image when the user confirms without dragging', async () => {
            const onImageUpload = vi.fn().mockResolvedValue('https://cdn.test/a.png')
            const { container } = render(Editor, { image: true, imageCrop: true, onImageUpload })
            await vi.waitFor(() => expect(getProseMirror(container)).not.toBeNull())

            pasteFile(container, await pngFile())
            await vi.waitFor(() => expect(cropDialog()).not.toBeNull())
            await vi.waitFor(() => expect(cropperReady()).not.toBeNull())
            await vi.waitFor(() => expect(dialogButton('Insert')).toBeDefined())
            dialogButton('Insert')!.click()

            await vi.waitFor(() => expect(onImageUpload).toHaveBeenCalledTimes(1))
            const uploaded = onImageUpload.mock.calls[0][0] as File
            const bitmap = await createImageBitmap(uploaded)

            expect(bitmap.width).toBe(48)
            expect(bitmap.height).toBe(32)
        })

        it('uploads nothing when the user cancels the crop', async () => {
            const onImageUpload = vi.fn()
            const { container } = render(Editor, { image: true, imageCrop: true, onImageUpload })
            await vi.waitFor(() => expect(getProseMirror(container)).not.toBeNull())

            pasteFile(container, await pngFile())
            await vi.waitFor(() => expect(dialogButton('Cancel')).toBeDefined())
            dialogButton('Cancel')!.click()

            await new Promise((resolve) => setTimeout(resolve, 150))
            expect(onImageUpload).not.toHaveBeenCalled()
            expect(getProseMirror(container)?.querySelector('img')).toBeNull()
        })

        it('takes the dialog wording from the options', async () => {
            const onImageUpload = vi.fn().mockResolvedValue('https://cdn.test/a.png')
            const { container } = render(Editor, {
                image: true,
                imageCrop: { title: 'Trim the shot', confirmLabel: 'Use it', aspect: 1 },
                onImageUpload
            })
            await vi.waitFor(() => expect(getProseMirror(container)).not.toBeNull())

            pasteFile(container, await pngFile())

            await vi.waitFor(() => expect(cropDialog()).not.toBeNull())
            expect(document.querySelector('[role="dialog"]')?.textContent).toContain(
                'Trim the shot'
            )
            expect(dialogButton('Use it')).toBeDefined()
        })
    })

    describe('picking from a popup', () => {
        it('removes the trigger and the whole query typed for a slash command', async () => {
            let api: EditorApi | undefined
            render(Editor, {
                slash: true,
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())

            api!.editor!.chain().focus().insertContent('/').run()
            await vi.waitFor(() =>
                expect(document.querySelector('[data-editor-slash-popup]')).not.toBeNull()
            )
            api!.editor!.commands.insertContent('quote')
            await vi.waitFor(() =>
                expect(
                    document.querySelectorAll('[data-editor-slash-popup] [role="option"]').length
                ).toBe(1)
            )
            await userEvent.keyboard('{Enter}')

            await vi.waitFor(() => expect(api!.state.active.blockquote).toBe(true))
            expect(api!.editor!.getText().trim()).toBe('')
        })

        it('replaces the trigger and the whole query with the mention', async () => {
            let api: EditorApi | undefined
            render(Editor, {
                onMention: async (query: string) =>
                    [
                        { id: 'alice', label: 'Alice' },
                        { id: 'bob', label: 'Bob' }
                    ].filter((item) => item.id.startsWith(query)),
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())

            api!.editor!.chain().focus().insertContent('@').run()
            await vi.waitFor(() =>
                expect(document.querySelectorAll('[data-mention-item]').length).toBe(2)
            )
            api!.editor!.commands.insertContent('bo')
            await vi.waitFor(() =>
                expect(document.querySelectorAll('[data-mention-item]').length).toBe(1)
            )
            await userEvent.keyboard('{Enter}')

            await vi.waitFor(() => expect(api!.editor!.getText().trim()).toBe('@Bob'))
        })
    })

    describe('popup accessibility', () => {
        it('slash popup exposes role=option, aria-selected, and editor aria-activedescendant', async () => {
            let api: EditorApi | undefined
            const { container } = render(Editor, {
                slash: true,
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())

            api!.editor!.chain().focus().insertContent('/').run()

            const popup = await vi.waitFor(() => {
                const el = document.querySelector('[data-editor-slash-popup]')
                expect(el).not.toBeNull()
                return el as HTMLElement
            })

            await vi.waitFor(() =>
                expect(popup.querySelectorAll('[role="option"]').length).toBeGreaterThan(0)
            )

            const selected = popup.querySelectorAll('[role="option"][aria-selected="true"]')
            expect(selected.length).toBe(1)

            expect(popup.getAttribute('aria-label')).toBe('Slash commands')
            expect(popup.id).not.toBe('')

            const pm = getProseMirror(container)!
            expect(pm.getAttribute('aria-controls')).toBe(popup.id)
            expect(pm.getAttribute('aria-expanded')).toBe('true')

            const activeId = pm.getAttribute('aria-activedescendant')
            expect(activeId).toBeTruthy()
            expect(popup.querySelector(`#${activeId}`)).not.toBeNull()
            expect(popup.querySelector(`#${activeId}`)?.getAttribute('aria-selected')).toBe('true')
        })

        it('hides the slash popup instead of showing "No matches" while commands load', async () => {
            let api: EditorApi | undefined
            render(Editor, {
                slash: true,
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())

            api!.editor!.chain().focus().insertContent('/').run()

            const popup = document.querySelector<HTMLElement>('[data-editor-slash-popup]')
            if (popup && popup.querySelectorAll('[role="option"]').length === 0) {
                expect(popup.hidden).toBe(true)
            }
            await vi.waitFor(() => {
                const shown = document.querySelector<HTMLElement>('[data-editor-slash-popup]')!
                expect(shown.hidden).toBe(false)
                expect(shown.querySelectorAll('[role="option"]').length).toBeGreaterThan(0)
            })
        })

        it('hides the mention popup instead of showing "No matches" while mentions load', async () => {
            let api: EditorApi | undefined
            let resolveMentions: (items: { id: string; label: string }[]) => void = () => {}
            render(Editor, {
                onMention: () =>
                    new Promise((resolve) => {
                        resolveMentions = resolve
                    }),
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())

            api!.editor!.chain().focus().insertContent('@').run()

            const popup = await vi.waitFor(() => {
                const el = document.querySelector<HTMLElement>('[data-editor-mention-popup]')
                expect(el).not.toBeNull()
                return el!
            })
            await new Promise((resolve) => setTimeout(resolve, 50))
            expect(popup.hidden).toBe(true)
            expect(popup.textContent).not.toContain('No matches')

            resolveMentions([{ id: 'alice', label: 'Alice' }])
            await vi.waitFor(() => {
                expect(popup.hidden).toBe(false)
                expect(popup.textContent).toContain('Alice')
            })
        })

        it('shows "No matches" once mentions load empty', async () => {
            let api: EditorApi | undefined
            render(Editor, {
                onMention: async () => [],
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())

            api!.editor!.chain().focus().insertContent('@').run()

            await vi.waitFor(() => {
                const popup = document.querySelector<HTMLElement>('[data-editor-mention-popup]')!
                expect(popup.hidden).toBe(false)
                expect(popup.textContent).toContain('No matches')
            })
        })

        it('mention popup exposes role=option, aria-selected, and editor aria-activedescendant', async () => {
            let api: EditorApi | undefined
            const { container } = render(Editor, {
                onMention: async () => [
                    { id: 'alice', label: 'Alice' },
                    { id: 'bob', label: 'Bob' }
                ],
                get api() {
                    return api
                },
                set api(v: EditorApi | undefined) {
                    api = v
                }
            })
            await vi.waitFor(() => expect(api?.editor).not.toBeNull())

            api!.editor!.chain().focus().insertContent('@').run()

            const popup = await vi.waitFor(() => {
                const el = document.querySelector('[data-editor-mention-popup]')
                expect(el).not.toBeNull()
                const list = (el as HTMLElement).querySelector('[role="listbox"]')
                expect(list?.querySelectorAll('[role="option"]').length).toBeGreaterThan(0)
                return el as HTMLElement
            })

            const listbox = popup.querySelector('[role="listbox"]') as HTMLElement
            expect(listbox.getAttribute('aria-label')).toBe('Mentions')
            expect(listbox.id).not.toBe('')

            const options = listbox.querySelectorAll('[role="option"]')
            expect(options.length).toBe(2)

            const selected = listbox.querySelectorAll('[role="option"][aria-selected="true"]')
            expect(selected.length).toBe(1)

            const pm = getProseMirror(container)!
            expect(pm.getAttribute('aria-controls')).toBe(listbox.id)
            expect(pm.getAttribute('aria-expanded')).toBe('true')

            const activeId = pm.getAttribute('aria-activedescendant')
            expect(activeId).toBeTruthy()
            expect(listbox.querySelector(`#${activeId}`)).not.toBeNull()
            expect(listbox.querySelector(`#${activeId}`)?.getAttribute('aria-selected')).toBe(
                'true'
            )
        })
    })
})

describe('unsafe image sources', () => {
    const unsafe = [
        'javascript:alert(1)',
        ' JaVaScRiPt:alert(1)',
        'vbscript:msgbox(1)',
        'data:text/html,<script>alert(1)</script>',
        'data:image/svg+xml,<svg onload=alert(1)>'
    ]
    const safe = [
        'https://example.com/a.png',
        '/uploads/a.png',
        'data:image/png;base64,iVBORw0KGgo='
    ]

    async function mountWith(props: Record<string, unknown> = {}) {
        let api: EditorApi | undefined
        const view = render(Editor, {
            image: true,
            ...props,
            get api() {
                return api
            },
            set api(v: EditorApi | undefined) {
                api = v
            }
        })
        await vi.waitFor(() => expect(api?.editor).toBeTruthy())
        return { container: view.container, api: api! }
    }

    const imageSources = (api: EditorApi) => {
        const sources: string[] = []
        api.editor!.state.doc.descendants((node) => {
            if (node.type.name === 'image') sources.push(String(node.attrs.src))
        })
        return sources
    }

    it.each(unsafe)('drops %s from the initial html value', async (src) => {
        const { api } = await mountWith({ value: `<img src="${src}"><p>after</p>` })
        expect(imageSources(api)).toEqual([])
        expect(api.getValue()).not.toContain('<img')
    })

    it.each(unsafe)('drops %s from setValue and insert', async (src) => {
        const { api } = await mountWith()
        api.setValue(`<p>a</p><img src="${src}">`)
        expect(imageSources(api)).toEqual([])
        api.insert(`<img src="${src}">`)
        expect(imageSources(api)).toEqual([])
        expect(api.getValue()).not.toContain('<img')
    })

    it.each(unsafe)('drops %s from pasted html', async (src) => {
        const { api, container } = await mountWith()
        api.focus('end')
        const data = new DataTransfer()
        data.setData('text/html', `<p>pasted</p><img src="${src}">`)
        container.querySelector('.ProseMirror')!.dispatchEvent(
            new ClipboardEvent('paste', {
                clipboardData: data,
                bubbles: true,
                cancelable: true
            })
        )
        await vi.waitFor(() => expect(api.getValue()).toContain('pasted'))
        expect(imageSources(api)).toEqual([])
    })

    it.each(unsafe)('drops %s from json content', async (src) => {
        const image = { type: 'image', attrs: { src } }
        const { api } = await mountWith({
            output: 'json',
            value: { type: 'doc', content: [image, { type: 'paragraph' }] }
        })
        expect(imageSources(api)).toEqual([])
        api.insert(image)
        expect(imageSources(api)).toEqual([])
        api.setValue({ type: 'doc', content: [image] })
        expect(imageSources(api)).toEqual([])
    })

    it('keeps http, relative and raster data sources on every route', async () => {
        const { api } = await mountWith({
            value: safe.map((src) => `<img src="${src}">`).join('') + '<p>end</p>'
        })
        expect(imageSources(api)).toEqual(safe)
        api.focus('end')
        api.insert({ type: 'image', attrs: { src: safe[0] } })
        expect(imageSources(api)).toHaveLength(safe.length + 1)
    })

    it('does not bring an unsafe image back on undo', async () => {
        const { api } = await mountWith({ value: '<p>a</p>' })
        api.insert({ type: 'image', attrs: { src: unsafe[0] } })
        api.editor!.commands.undo()
        expect(imageSources(api)).toEqual([])
    })
})

describe('bound value', () => {
    const paragraph = (text: string): EditorJSON => ({
        type: 'doc',
        content: [{ type: 'paragraph', content: [{ type: 'text', text }] }]
    })

    const textOf = (value: unknown): string | undefined =>
        (value as EditorJSON).content?.[0]?.content?.[0]?.text as string | undefined

    async function focusEnd(api: EditorApi) {
        api.focus('end')
        await vi.waitFor(() => expect(api.editor?.isFocused).toBe(true))
    }

    async function mountBound(output: 'html' | 'json', initial: string | EditorJSON) {
        let api: EditorApi | undefined
        const bound = $state<{ value: string | EditorJSON | undefined }>({ value: initial })
        const { container } = render(Editor, {
            output,
            get value() {
                return bound.value
            },
            set value(next) {
                bound.value = next
            },
            get api() {
                return api
            },
            set api(next) {
                api = next
            }
        })
        await vi.waitFor(() => expect(api?.editor).toBeTruthy())
        const text = () => container.querySelector('.ProseMirror')?.textContent
        return { bound, api: api!, text }
    }

    it('serializes a JSON document once per keystroke', async () => {
        const { bound, api } = await mountBound('json', paragraph('one'))
        await focusEnd(api)
        const getJSON = vi.spyOn(api.editor!, 'getJSON')
        const stringify = vi.spyOn(JSON, 'stringify')
        await userEvent.keyboard('abc')
        await vi.waitFor(() => expect(textOf(bound.value)).toBe('oneabc'))
        const calls = {
            getJSON: getJSON.mock.calls.length,
            documentStringify: stringify.mock.calls.filter(
                ([input]) => (input as { type?: unknown } | null)?.type === 'doc'
            ).length
        }
        getJSON.mockRestore()
        stringify.mockRestore()
        expect(calls).toEqual({ getJSON: 3, documentStringify: 0 })
    })

    it('loads a JSON document assigned from outside', async () => {
        const { bound, api, text } = await mountBound('json', paragraph('one'))
        await focusEnd(api)
        await userEvent.keyboard('x')
        await vi.waitFor(() => expect(textOf(bound.value)).toBe('onex'))
        bound.value = paragraph('replaced')
        await vi.waitFor(() => expect(text()).toBe('replaced'))
        bound.value = paragraph('again')
        await vi.waitFor(() => expect(text()).toBe('again'))
    })

    it('keeps the JSON document it emitted after api.setValue', async () => {
        const { bound, api, text } = await mountBound('json', paragraph('one'))
        api.setValue(paragraph('set'))
        flushSync()
        expect(text()).toBe('set')
        expect(textOf(bound.value)).toBe('set')
        bound.value = paragraph('outside')
        await vi.waitFor(() => expect(text()).toBe('outside'))
    })

    it('loads an HTML string assigned from outside', async () => {
        const { bound, api, text } = await mountBound('html', '<p>one</p>')
        await focusEnd(api)
        await userEvent.keyboard('x')
        await vi.waitFor(() => expect(bound.value).toBe('<p>onex</p>'))
        bound.value = '<p>replaced</p>'
        await vi.waitFor(() => expect(text()).toBe('replaced'))
    })
})
