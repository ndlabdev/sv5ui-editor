import { createAtomBlockMarkdownSpec, Extension, type AnyExtension } from '@tiptap/core'
import type { DOMOutputSpec } from '@tiptap/pm/model'
import { Plugin, PluginKey } from '@tiptap/pm/state'
import StarterKit from '@tiptap/starter-kit'
import { CharacterCount, Placeholder } from '@tiptap/extensions'
import TextAlign from '@tiptap/extension-text-align'
import Typography from '@tiptap/extension-typography'
import Image from '@tiptap/extension-image'
import Mention from '@tiptap/extension-mention'
import Youtube from '@tiptap/extension-youtube'
import { DragHandle } from '@tiptap/extension-drag-handle'
import type { SuggestionOptions } from '@tiptap/suggestion'
import type { SlashCommand } from './editor.types.js'
import { buildSlashExtension } from './editor.slash.svelte.js'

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
    mentionSuggestion?: Omit<SuggestionOptions, 'editor'>
    mentionTrigger?: string
    slashCommands?: SlashCommand[]
    slashTrigger?: string
    youtube?: boolean
    dragHandle?: boolean
    onImageFiles?: ImageFileDropHandler
    extra?: AnyExtension[]
}

function buildCore(options: BuildExtensionsOptions): AnyExtension[] {
    const {
        headingLevels = [1, 2, 3],
        autolink = true,
        linkOpenInNewTab = true,
        maxLength
    } = options
    return [
        StarterKit.configure({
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

function buildImageExt(): AnyExtension {
    return Image.configure({
        inline: false,
        allowBase64: true,
        HTMLAttributes: { class: 'sv5ui-editor-image' }
    })
}

async function buildTableExts(): Promise<AnyExtension[]> {
    const { Table, TableRow, TableCell, TableHeader } = await import('@tiptap/extension-table')
    return [
        Table.configure({
            resizable: true,
            HTMLAttributes: { class: 'sv5ui-editor-table' }
        }),
        TableRow,
        TableHeader,
        TableCell
    ]
}

async function buildMarkdownExt(allowHtml: boolean): Promise<AnyExtension> {
    const { Markdown } = await import('tiptap-markdown')
    return Markdown.configure({
        html: allowHtml,
        tightLists: true,
        bulletListMarker: '-',
        linkify: true,
        breaks: true,
        transformPastedText: true,
        transformCopiedText: false
    })
}

function buildMentionExt(
    suggestion: Omit<SuggestionOptions, 'editor'>,
    trigger: string
): AnyExtension {
    return Mention.configure({
        HTMLAttributes: { class: 'sv5ui-editor-mention' },
        suggestion: { char: trigger, ...suggestion }
    })
}

export const YOUTUBE_FALLBACK_TITLE = 'YouTube video'

const YOUTUBE_IFRAME_ATTRIBUTES = ['src', 'width', 'height', 'class'] as const

const AccessibleYoutube = Youtube.extend({
    addAttributes() {
        return {
            ...this.parent?.(),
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
        iframe.title = (props.node.attrs.title as string | null) || YOUTUBE_FALLBACK_TITLE
        if (this.options.allowFullscreen) iframe.allowfullscreen = ''

        return [wrapper, wrapperAttrs, ['iframe', iframe]] as DOMOutputSpec
    },

    ...createAtomBlockMarkdownSpec({
        nodeName: 'youtube',
        allowedAttributes: ['src', 'width', 'height', 'start', 'title']
    })
})

function buildYoutubeExt(): AnyExtension {
    return AccessibleYoutube.configure({
        controls: true,
        nocookie: true,
        HTMLAttributes: { class: 'sv5ui-editor-youtube' }
    })
}

const GRIP_VERTICAL_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="5" r="1"/><circle cx="9" cy="12" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="19" r="1"/></svg>'

function buildDragHandleExt(): AnyExtension {
    return DragHandle.configure({
        render() {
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
    })
}

type OptionalBuilderResult = AnyExtension | AnyExtension[] | Promise<AnyExtension | AnyExtension[]>
type OptionalBuilder = (o: BuildExtensionsOptions) => OptionalBuilderResult | null

const OPTIONAL_BUILDERS: OptionalBuilder[] = [
    (o) => (o.placeholder ? Placeholder.configure({ placeholder: o.placeholder }) : null),
    (o) => (o.image ? buildImageExt() : null),
    (o) => (o.image && o.onImageFiles ? buildImageFileExt(o.onImageFiles) : null),
    (o) => (o.tables ? buildTableExts() : null),
    (o) => (o.youtube ? buildYoutubeExt() : null),
    (o) => (o.markdown ? buildMarkdownExt(o.markdownAllowHtml ?? false) : null),
    (o) =>
        o.mentionSuggestion ? buildMentionExt(o.mentionSuggestion, o.mentionTrigger ?? '@') : null,
    (o) =>
        o.slashCommands && o.slashCommands.length > 0
            ? buildSlashExtension(o.slashCommands, o.slashTrigger ?? '/')
            : null,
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
