import { createAtomBlockMarkdownSpec, Extension, type AnyExtension } from '@tiptap/core'
import type { DOMOutputSpec, Node as ProseMirrorNode } from '@tiptap/pm/model'
import { Plugin, PluginKey, type EditorState, type Transaction } from '@tiptap/pm/state'
import StarterKit from '@tiptap/starter-kit'
import { CharacterCount, Placeholder } from '@tiptap/extensions'
import TextAlign from '@tiptap/extension-text-align'
import Typography from '@tiptap/extension-typography'
import Image from '@tiptap/extension-image'
import Youtube from '@tiptap/extension-youtube'
import type { MentionItem, SlashCommand } from './editor.types.js'
import {
    imageMarkdown,
    mentionMarkdown,
    shownText,
    tableMarkdown,
    textMarkdown,
    videoMarkdown
} from './editor.markdown.js'
import { isSafeImageSrc } from './editor.schemas.js'
import { embedFrom, startInAddress } from './editor.youtube.js'

export type ImageFileDropHandler = (files: File[], position?: number) => void

const imageFileDropKey = new PluginKey('sv5uiImageFileDrop')

function imageFilesFrom(list: FileList | null | undefined): File[] {
    if (!list) return []

    return Array.from(list).filter((file) => file.type.startsWith('image/'))
}

/**
 * Routes pasted and dropped image files to the component's upload handler.
 * Only registered when images are enabled and an upload handler exists, so
 * without one ProseMirror keeps its default paste and drop behaviour.
 */
function buildImageFileExt(onFiles: ImageFileDropHandler): AnyExtension {
    return Extension.create({
        name: 'sv5uiImageFileDrop',
        addProseMirrorPlugins() {
            return [
                new Plugin({
                    key: imageFileDropKey,
                    props: {
                        handlePaste: (_view, event) => {
                            const files = imageFilesFrom(event.clipboardData?.files)
                            if (files.length === 0) return false

                            event.preventDefault()
                            onFiles(files)

                            return true
                        },
                        handleDrop: (view, event, _slice, moved) => {
                            if (moved) return false

                            const files = imageFilesFrom(event.dataTransfer?.files)
                            if (files.length === 0) return false

                            event.preventDefault()
                            const at = view.posAtCoords({
                                left: event.clientX,
                                top: event.clientY
                            })
                            onFiles(files, at?.pos)

                            return true
                        }
                    }
                })
            ]
        }
    })
}

interface BuildExtensionsOptions {
    headingLevels?: (1 | 2 | 3 | 4 | 5 | 6)[]
    placeholder?: string
    autolink?: boolean
    linkOpenInNewTab?: boolean
    maxLength?: number
    image?: boolean
    tables?: boolean
    markdown?: boolean
    markdownAllowHtml?: boolean
    onMention?: (query: string) => Promise<MentionItem[]>
    mentionTrigger?: string
    slashCommands?: SlashCommand[]
    slashTrigger?: string
    youtube?: boolean
    dragHandle?: boolean
    bubbleMenuElement?: HTMLElement
    onImageFiles?: ImageFileDropHandler
    extra?: AnyExtension[]
}

const MarkdownStarterKit = StarterKit.extend({
    addExtensions() {
        return (this.parent?.() ?? []).map((extension) =>
            extension.name === 'text'
                ? extension.extend({ addStorage: () => ({ ...textMarkdown }) })
                : extension
        )
    }
})

function buildCore(options: BuildExtensionsOptions): AnyExtension[] {
    const {
        headingLevels = [1, 2, 3],
        autolink = true,
        linkOpenInNewTab = true,
        maxLength,
        markdown
    } = options
    const Kit = markdown ? MarkdownStarterKit : StarterKit
    return [
        Kit.configure({
            heading: { levels: headingLevels },
            link: {
                autolink,
                openOnClick: false,
                HTMLAttributes: linkOpenInNewTab
                    ? { target: '_blank', rel: 'noopener noreferrer' }
                    : {}
            }
        }),
        TextAlign.configure({ types: ['heading', 'paragraph'] }),
        Typography,
        CharacterCount.configure({ limit: maxLength })
    ]
}

const safeImageKey = new PluginKey('sv5uiSafeImage')

function isUnsafeImage(node: ProseMirrorNode): boolean {
    return node.type.name === 'image' && !isSafeImageSrc(String(node.attrs.src ?? ''))
}

function removeUnsafeImages(state: EditorState, from: number, to: number): Transaction | null {
    const positions: number[] = []
    state.doc.nodesBetween(from, to, (node, pos) => {
        if (isUnsafeImage(node)) positions.push(pos)
    })
    if (positions.length === 0) return null
    const tr = state.tr
    for (const pos of positions.reverse()) {
        const node = tr.doc.nodeAt(pos)
        if (node) tr.delete(pos, pos + node.nodeSize)
    }
    return tr.setMeta('addToHistory', false)
}

interface ContentNode {
    type?: string
    attrs?: Record<string, unknown>
    content?: unknown
}

function isUnsafeImageJSON(value: unknown): boolean {
    const node = value as ContentNode | null
    return node?.type === 'image' && !isSafeImageSrc(String(node.attrs?.src ?? ''))
}

export function withoutUnsafeImages<T>(content: T): T {
    if (Array.isArray(content)) {
        return content
            .filter((child) => !isUnsafeImageJSON(child))
            .map((child) => withoutUnsafeImages(child)) as T
    }
    const node = content as ContentNode | null
    if (node && typeof node === 'object' && Array.isArray(node.content)) {
        return { ...node, content: withoutUnsafeImages(node.content) } as T
    }
    return content
}

function changedRange(before: EditorState, after: EditorState): [number, number] | null {
    const start = before.doc.content.findDiffStart(after.doc.content)
    if (start === null) return null
    const end = before.doc.content.findDiffEnd(after.doc.content)
    return [start, Math.max(start, end?.b ?? after.doc.content.size)]
}

export const SafeImage = Image.extend({
    parseHTML() {
        return (this.parent?.() ?? []).map((rule) => ({
            ...rule,
            getAttrs: (element: HTMLElement) =>
                isSafeImageSrc(element.getAttribute('src') ?? '') ? null : false
        }))
    },

    addProseMirrorPlugins() {
        return [
            ...(this.parent?.() ?? []),
            new Plugin({
                key: safeImageKey,
                appendTransaction: (transactions, before, after) => {
                    if (!transactions.some((tr) => tr.docChanged)) return null
                    const range = changedRange(before, after)
                    return range ? removeUnsafeImages(after, range[0], range[1]) : null
                }
            })
        ]
    },

    addStorage() {
        return { ...this.parent?.(), ...imageMarkdown }
    },

    onBeforeCreate() {
        this.editor.options.content = withoutUnsafeImages(this.editor.options.content)
    }
})

function buildImageExt(): AnyExtension {
    return SafeImage.configure({
        inline: false,
        allowBase64: true,
        HTMLAttributes: { class: 'sv5ui-editor-image' }
    })
}

async function buildMentionExt(
    onQuery: (query: string) => Promise<MentionItem[]>,
    trigger: string,
    asText: boolean
): Promise<AnyExtension> {
    const [{ default: Mention }, { buildMentionSuggestion }] = await Promise.all([
        import('@tiptap/extension-mention'),
        import('./editor.suggestion.js')
    ])
    return Mention.extend({
        addStorage() {
            return { ...this.parent?.(), ...(asText ? mentionMarkdown : {}) }
        },

        extendNodeSchema(extension) {
            return extension.name === this.name ? { leafText: shownText } : {}
        }
    }).configure({
        HTMLAttributes: { class: 'sv5ui-editor-mention' },
        suggestion: { char: trigger, ...buildMentionSuggestion({ onQuery }) }
    })
}

async function buildSlashExt(commands: SlashCommand[], trigger: string): Promise<AnyExtension> {
    const { buildSlashExtension } = await import('./editor.slash.svelte.js')
    return buildSlashExtension(commands, trigger)
}

async function buildBubbleMenuExt(element: HTMLElement): Promise<AnyExtension> {
    const { default: BubbleMenu } = await import('@tiptap/extension-bubble-menu')
    return BubbleMenu.configure({ element, options: { placement: 'top' } })
}

export type OptionalFeature = 'tables' | 'markdown' | 'drag-handle'

export async function loadOptionalFeature(
    feature: OptionalFeature,
    load: () => Promise<AnyExtension[]>
): Promise<AnyExtension[]> {
    try {
        return await load()
    } catch (error) {
        // eslint-disable-next-line no-console
        console.error(
            `[Editor] the ${feature} feature did not load and is skipped. If its packages are missing, run: npx @sv5ui/editor add ${feature}`,
            error
        )
        return []
    }
}

function buildTableExts(allowHtml: boolean): Promise<AnyExtension[]> {
    return loadOptionalFeature('tables', async () => {
        const { Table, TableRow, TableCell, TableHeader } = await import('@tiptap/extension-table')
        return [
            Table.extend({
                addStorage() {
                    return { ...this.parent?.(), ...tableMarkdown(allowHtml) }
                }
            }).configure({
                resizable: true,
                HTMLAttributes: { class: 'sv5ui-editor-table' }
            }),
            TableRow,
            TableHeader,
            TableCell
        ]
    })
}

function buildMarkdownExt(allowHtml: boolean): Promise<AnyExtension[]> {
    return loadOptionalFeature('markdown', async () => {
        const { Markdown } = await import('tiptap-markdown')
        return [
            Markdown.configure({
                html: allowHtml,
                tightLists: true,
                bulletListMarker: '-',
                linkify: true,
                breaks: true,
                transformPastedText: true,
                transformCopiedText: false
            })
        ]
    })
}

const GRIP_VERTICAL_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/></svg>'

function renderDragHandle(): HTMLElement {
    const handle = document.createElement('div')
    handle.setAttribute('data-editor-drag-handle', '')
    handle.setAttribute('aria-label', 'Drag to reorder')
    handle.className = [
        'inline-flex size-6 items-center justify-center',
        'rounded text-on-surface-variant/70',
        'hover:bg-surface-container-high hover:text-on-surface',
        'cursor-grab active:cursor-grabbing select-none transition-colors'
    ].join(' ')
    handle.innerHTML = GRIP_VERTICAL_SVG
    return handle
}

function buildDragHandleExt(): Promise<AnyExtension[]> {
    return loadOptionalFeature('drag-handle', async () => {
        const { DragHandle } = await import('@tiptap/extension-drag-handle')
        return [DragHandle.configure({ render: renderDragHandle })]
    })
}

export const YOUTUBE_FALLBACK_TITLE = 'YouTube video'

const YOUTUBE_IFRAME_ATTRIBUTES = ['src', 'width', 'height', 'class'] as const

const AccessibleYoutube = Youtube.extend({
    addAttributes() {
        return {
            ...this.parent?.(),
            start: {
                default: 0,
                parseHTML: (element) => startInAddress(element.getAttribute('src'))
            },
            title: {
                default: null,
                parseHTML: (element) => element.getAttribute('title') || null
            }
        }
    },

    renderHTML(props) {
        const [wrapper, wrapperAttrs, [, rendered]] = this.parent!(props) as [
            string,
            Record<string, unknown>,
            [string, Record<string, unknown>]
        ]

        const iframe: Record<string, string> = {}
        for (const name of YOUTUBE_IFRAME_ATTRIBUTES) {
            const value = rendered[name]
            if (value !== null && value !== undefined && value !== '') iframe[name] = String(value)
        }
        if (iframe.src) {
            const { src, start } = props.node.attrs
            iframe.src = embedFrom(iframe.src, Number(start) || startInAddress(src))
        }
        iframe.title = (props.node.attrs.title as string | null) || YOUTUBE_FALLBACK_TITLE
        if (this.options.allowFullscreen) iframe.allowfullscreen = ''

        return [wrapper, wrapperAttrs, ['iframe', iframe]] as DOMOutputSpec
    },

    ...createAtomBlockMarkdownSpec({
        nodeName: 'youtube',
        allowedAttributes: ['src', 'width', 'height', 'start', 'title']
    })
})

function buildYoutubeExt(asText: boolean): AnyExtension {
    return AccessibleYoutube.extend({
        addStorage() {
            return { ...this.parent?.(), ...(asText ? videoMarkdown(YOUTUBE_FALLBACK_TITLE) : {}) }
        }
    }).configure({
        controls: true,
        nocookie: true,
        HTMLAttributes: { class: 'sv5ui-editor-youtube' }
    })
}

type OptionalBuilderResult = AnyExtension | AnyExtension[] | Promise<AnyExtension | AnyExtension[]>
type OptionalBuilder = (o: BuildExtensionsOptions) => OptionalBuilderResult | null

const writesPlainMarkdown = (o: BuildExtensionsOptions): boolean =>
    Boolean(o.markdown && !o.markdownAllowHtml)

const OPTIONAL_BUILDERS: OptionalBuilder[] = [
    (o) => (o.placeholder ? Placeholder.configure({ placeholder: o.placeholder }) : null),
    (o) => (o.image ? buildImageExt() : null),
    (o) => (o.image && o.onImageFiles ? buildImageFileExt(o.onImageFiles) : null),
    (o) => (o.tables ? buildTableExts(o.markdownAllowHtml ?? false) : null),
    (o) => (o.youtube ? buildYoutubeExt(writesPlainMarkdown(o)) : null),
    (o) => (o.markdown ? buildMarkdownExt(o.markdownAllowHtml ?? false) : null),
    (o) =>
        o.onMention
            ? buildMentionExt(o.onMention, o.mentionTrigger ?? '@', writesPlainMarkdown(o))
            : null,
    (o) =>
        o.slashCommands && o.slashCommands.length > 0
            ? buildSlashExt(o.slashCommands, o.slashTrigger ?? '/')
            : null,
    (o) => (o.bubbleMenuElement ? buildBubbleMenuExt(o.bubbleMenuElement) : null),
    (o) => (o.dragHandle ? buildDragHandleExt() : null)
]

function collectOptionalExts(
    options: BuildExtensionsOptions
): AnyExtension[] | Promise<AnyExtension[]> {
    const sync: AnyExtension[] = []
    const lazy: Promise<AnyExtension | AnyExtension[]>[] = []
    for (const build of OPTIONAL_BUILDERS) {
        const result = build(options)
        if (result === null || result === undefined) continue
        if (result instanceof Promise) lazy.push(result)
        else if (Array.isArray(result)) sync.push(...result)
        else sync.push(result)
    }
    if (lazy.length === 0) return sync
    return Promise.all(lazy).then((resolved) => [...sync, ...resolved.flat()])
}

export function buildExtensions(
    options: BuildExtensionsOptions = {}
): AnyExtension[] | Promise<AnyExtension[]> {
    const optional = collectOptionalExts(options)
    if (optional instanceof Promise) {
        return optional.then((opt) => [...buildCore(options), ...opt, ...(options.extra ?? [])])
    }
    return [...buildCore(options), ...optional, ...(options.extra ?? [])]
}
