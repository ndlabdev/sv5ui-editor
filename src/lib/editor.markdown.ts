import type { Node as ProseMirrorNode } from '@tiptap/pm/model'

interface MarkdownWriter {
    inTable?: boolean
    write(content: string): void
    text(content: string): void
    esc(content: string): string
    closeBlock(node: ProseMirrorNode): void
}

interface MarkdownStorage {
    markdown: { serialize(state: MarkdownWriter, node: ProseMirrorNode): void }
}

const escapeHtml = (text: string): string => text.replace(/</g, '&lt;').replace(/>/g, '&gt;')

export function shownText(node: ProseMirrorNode): string {
    return String(node.type.spec.toText?.({ node }) ?? '').replace(/\s+/g, ' ')
}

export const mentionMarkdown: MarkdownStorage = {
    markdown: {
        serialize(state, node) {
            const text = escapeHtml(shownText(node))
            state.text(state.inTable ? text.replace(/\|/g, '&#124;') : text)
        }
    }
}

export function videoAddress(src: unknown, start: unknown): string | null {
    if (typeof src !== 'string' || src.trim() === '') return null
    try {
        const url = new URL(src.trim().replace(/^(?:https?:)?\/\/|^/i, 'https://'))
        if (Number(start) > 0) url.searchParams.set('t', String(start))
        return url.href
    } catch {
        return null
    }
}

export function videoMarkdown(fallbackTitle: string): MarkdownStorage {
    return {
        markdown: {
            serialize(state, node) {
                const { src, start, title } = node.attrs
                const address = videoAddress(src, start)
                if (!address) state.text(escapeHtml(title || fallbackTitle))
                else if (!title) state.write(`<${address}>`)
                else {
                    const target = address.replace(/[()]/g, '\\$&')
                    state.write(`[${state.esc(escapeHtml(title))}](${target})`)
                }
                state.closeBlock(node)
            }
        }
    }
}
