import type { SlashCommand } from './editor.types.js'
import { httpUrlSchema, youtubeUrlSchema, type UrlSchema } from './editor.schemas.js'
import { getEditorHost } from './editor.host.js'

export interface UrlPromptOptions {
    title: string
    description?: string
    placeholder?: string
    initialValue?: string
    confirmLabel?: string
    schema?: UrlSchema
}

interface SlashCommandsContext {
    image?: boolean
    tables?: boolean
    youtube?: boolean
    promptUrl?: (opts: UrlPromptOptions) => Promise<string | null>
}

function defaultPromptUrl(opts: UrlPromptOptions): Promise<string | null> {
    if (typeof window === 'undefined') return Promise.resolve(null)
    return Promise.resolve(window.prompt(opts.title, opts.initialValue ?? opts.placeholder ?? ''))
}

export function buildDefaultSlashCommands(ctx: SlashCommandsContext = {}): SlashCommand[] {
    const commands: SlashCommand[] = [
        {
            id: 'paragraph',
            label: 'Text',
            description: 'Plain paragraph',
            icon: 'lucide:pilcrow',
            keywords: ['p', 'text', 'paragraph'],
            run: ({ editor }) => editor.chain().focus().setParagraph().run()
        },
        {
            id: 'h1',
            label: 'Heading 1',
            description: 'Large section heading',
            icon: 'lucide:heading-1',
            keywords: ['h1', 'header', 'title'],
            run: ({ editor }) => editor.chain().focus().toggleHeading({ level: 1 }).run()
        },
        {
            id: 'h2',
            label: 'Heading 2',
            description: 'Medium section heading',
            icon: 'lucide:heading-2',
            keywords: ['h2', 'subtitle'],
            run: ({ editor }) => editor.chain().focus().toggleHeading({ level: 2 }).run()
        },
        {
            id: 'h3',
            label: 'Heading 3',
            description: 'Small section heading',
            icon: 'lucide:heading-3',
            keywords: ['h3'],
            run: ({ editor }) => editor.chain().focus().toggleHeading({ level: 3 }).run()
        },
        {
            id: 'bulletList',
            label: 'Bullet list',
            description: 'Unordered list',
            icon: 'lucide:list',
            keywords: ['ul', 'bullet', 'list'],
            run: ({ editor }) => editor.chain().focus().toggleBulletList().run()
        },
        {
            id: 'orderedList',
            label: 'Numbered list',
            description: 'Ordered list',
            icon: 'lucide:list-ordered',
            keywords: ['ol', 'numbered', 'ordered'],
            run: ({ editor }) => editor.chain().focus().toggleOrderedList().run()
        },
        {
            id: 'blockquote',
            label: 'Quote',
            description: 'Highlight a passage',
            icon: 'lucide:quote',
            keywords: ['quote', 'blockquote'],
            run: ({ editor }) => editor.chain().focus().toggleBlockquote().run()
        },
        {
            id: 'codeBlock',
            label: 'Code block',
            description: 'Fenced code with syntax highlighting',
            icon: 'lucide:square-code',
            keywords: ['code', 'pre', 'fence'],
            run: ({ editor }) => editor.chain().focus().toggleCodeBlock().run()
        },
        {
            id: 'horizontalRule',
            label: 'Divider',
            description: 'Horizontal rule',
            icon: 'lucide:minus',
            keywords: ['hr', 'divider', 'rule', 'separator'],
            run: ({ editor }) => editor.chain().focus().setHorizontalRule().run()
        }
    ]

    const promptUrl = ctx.promptUrl ?? defaultPromptUrl

    if (ctx.image) {
        commands.push({
            id: 'image',
            label: 'Image',
            description: 'Insert an image',
            icon: 'lucide:image',
            keywords: ['image', 'picture', 'photo'],
            run: async ({ editor }) => {
                const host = getEditorHost(editor)
                if (host) {
                    host.openImage()
                    return
                }
                const url = await promptUrl({
                    title: 'Image URL',
                    placeholder: 'https://example.com/image.png',
                    schema: httpUrlSchema
                })
                if (!url) return
                editor.chain().focus().setImage({ src: url }).run()
            }
        })
    }

    if (ctx.tables) {
        commands.push({
            id: 'table',
            label: 'Table',
            description: 'Insert a 3×3 table',
            icon: 'lucide:table',
            keywords: ['table', 'grid'],
            run: ({ editor }) => {
                if (!editor.schema.nodes.table) return
                editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
            }
        })
    }

    if (ctx.youtube) {
        commands.push({
            id: 'youtube',
            label: 'YouTube',
            description: 'Embed a YouTube video',
            icon: 'lucide:youtube',
            keywords: ['youtube', 'video', 'embed'],
            run: async ({ editor }) => {
                const host = getEditorHost(editor)
                if (host) {
                    host.openYoutube()
                    return
                }
                const url = await promptUrl({
                    title: 'Embed YouTube video',
                    description: 'Paste the share link or full URL.',
                    placeholder: 'https://youtu.be/...',
                    confirmLabel: 'Embed',
                    schema: youtubeUrlSchema
                })
                if (!url) return
                editor.commands.setYoutubeVideo({ src: url })
            }
        })
    }

    return commands
}
