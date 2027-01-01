import { mount, unmount } from 'svelte'
import { Extension } from '@tiptap/core'
import type { Editor, Range } from '@tiptap/core'
import { Suggestion, type SuggestionOptions } from '@tiptap/suggestion'
import { computePosition, flip, shift, offset, autoUpdate } from '@floating-ui/dom'
import type { SlashCommand } from './editor.types.js'
import SlashPopup from './SlashPopup.svelte'

type MountedComponent = ReturnType<typeof mount>

let slashSeq = 0

interface PopupHandle {
    container: HTMLElement
    component: MountedComponent
    state: {
        items: SlashCommand[]
        loading: boolean
        selectedIndex: number
        onPick: (i: number) => void
        listboxId: string
        optionIdPrefix: string
    }
    command: (cmd: SlashCommand) => void
    cleanup: (() => void) | null
    editorDom: HTMLElement | null
    stopActiveDescendant: (() => void) | null
}

function substringFilter(commands: SlashCommand[], query: string): SlashCommand[] {
    const q = query.trim().toLowerCase()
    if (!q) return commands
    return commands.filter((cmd) => {
        if (cmd.label.toLowerCase().includes(q)) return true
        if (cmd.description?.toLowerCase().includes(q)) return true
        if (cmd.keywords?.some((k) => k.toLowerCase().includes(q))) return true
        return cmd.id.toLowerCase().includes(q)
    })
}

function buildSuggestionRender() {
    let handle: PopupHandle | null = null

    return {
        onStart: (props: {
            editor: Editor
            range: Range
            clientRect?: (() => DOMRect | null) | null
            items: SlashCommand[]
            loading?: boolean
            command: (cmd: SlashCommand) => void
        }) => {
            if (typeof document === 'undefined') return

            const seq = ++slashSeq
            const listboxId = `sv5ui-slash-listbox-${seq}`
            const optionIdPrefix = `sv5ui-slash-${seq}-`
            const editorDom = props.editor.view.dom as HTMLElement

            const container = document.createElement('div')
            container.setAttribute('data-editor-slash-container', '')
            container.style.cssText = 'position:absolute;top:0;left:0;z-index:50;'
            document.body.appendChild(container)

            const state = $state({
                items: props.items,
                loading: props.loading === true,
                selectedIndex: 0,
                listboxId,
                optionIdPrefix,
                onPick: (i: number) => {
                    const cmd = state.items[i]
                    if (!cmd) return
                    handle?.command(cmd)
                }
            })

            const component = mount(SlashPopup, {
                target: container,
                props: state
            })

            editorDom.setAttribute('aria-controls', listboxId)
            editorDom.setAttribute('aria-expanded', 'true')

            const stopActiveDescendant = $effect.root(() => {
                $effect(() => {
                    if (state.items.length > 0) {
                        editorDom.setAttribute(
                            'aria-activedescendant',
                            `${optionIdPrefix}${state.selectedIndex}`
                        )
                    } else {
                        editorDom.removeAttribute('aria-activedescendant')
                    }
                })
            })

            handle = {
                container,
                component,
                state,
                command: props.command,
                cleanup: null,
                editorDom,
                stopActiveDescendant
            }

            const rect = props.clientRect?.()
            if (rect) {
                const virtualEl = { getBoundingClientRect: () => rect as DOMRect }
                handle.cleanup = autoUpdate(virtualEl, container, () => {
                    void computePosition(virtualEl, container, {
                        placement: 'bottom-start',
                        middleware: [offset(6), flip(), shift({ padding: 8 })]
                    }).then(({ x, y }: { x: number; y: number }) => {
                        container.style.left = `${x}px`
                        container.style.top = `${y}px`
                    })
                })
            }
        },

        onUpdate: (props: {
            items: SlashCommand[]
            loading?: boolean
            command: (cmd: SlashCommand) => void
        }) => {
            if (!handle) return
            handle.command = props.command
            handle.state.items = props.items
            handle.state.loading = props.loading === true
            handle.state.selectedIndex = 0
        },

        onKeyDown: (props: { event: KeyboardEvent }) => {
            if (!handle) return false
            const len = Math.max(handle.state.items.length, 1)
            if (props.event.key === 'ArrowDown') {
                handle.state.selectedIndex = (handle.state.selectedIndex + 1) % len
                return true
            }
            if (props.event.key === 'ArrowUp') {
                handle.state.selectedIndex = (handle.state.selectedIndex + len - 1) % len
                return true
            }
            if (props.event.key === 'Enter') {
                handle.state.onPick(handle.state.selectedIndex)
                return true
            }
            return false
        },

        onExit: () => {
            if (!handle) return
            handle.cleanup?.()
            handle.stopActiveDescendant?.()
            if (handle.editorDom) {
                handle.editorDom.removeAttribute('aria-controls')
                handle.editorDom.removeAttribute('aria-expanded')
                handle.editorDom.removeAttribute('aria-activedescendant')
            }
            unmount(handle.component)
            handle.container.remove()
            handle = null
        }
    }
}

interface SlashExtensionOptions {
    suggestion: Partial<SuggestionOptions>
}

export const SlashCommandsExtension = Extension.create<SlashExtensionOptions>({
    name: 'slashCommands',

    addOptions() {
        return {
            suggestion: {
                char: '/',
                startOfLine: false,
                allowSpaces: false,
                command: ({ editor, range, props }) => {
                    editor.chain().focus().deleteRange(range).run()
                    ;(props as SlashCommand).run({ editor })
                }
            }
        }
    },

    addProseMirrorPlugins() {
        return [
            Suggestion({
                editor: this.editor,
                ...this.options.suggestion
            })
        ]
    }
})

export function buildSlashExtension(commands: SlashCommand[], trigger: string = '/'): Extension {
    return SlashCommandsExtension.configure({
        suggestion: {
            char: trigger,
            startOfLine: false,
            allowSpaces: false,
            items: ({ query }: { query: string }) => substringFilter(commands, query),
            render: buildSuggestionRender as unknown as SuggestionOptions['render'],
            command: ({ editor, range, props }) => {
                editor.chain().focus().deleteRange(range).run()
                ;(props as SlashCommand).run({ editor })
            }
        }
    })
}
