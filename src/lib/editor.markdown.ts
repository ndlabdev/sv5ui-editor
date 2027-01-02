import { getHTMLFromFragment } from '@tiptap/core'
import { Fragment, type Node as ProseMirrorNode } from '@tiptap/pm/model'

interface MarkdownWriter {
    readonly nodes: unknown
    readonly marks: unknown
    readonly options: unknown
    out: string
    write(content: string): void
    text(content: string): void
    esc(content: string): string
    ensureNewLine(): void
    closeBlock(node: ProseMirrorNode): void
    render(node: ProseMirrorNode, parent: ProseMirrorNode, index: number): void
    renderInline(parent: ProseMirrorNode): void
}

type MarkdownWriterClass = new (nodes: unknown, marks: unknown, options: unknown) => MarkdownWriter

interface MarkdownStorage {
    markdown: {
        serialize(state: MarkdownWriter, node: ProseMirrorNode, parent: ProseMirrorNode): void
    }
}

const escapeHtml = (text: string): string => text.replace(/</g, '&lt;').replace(/>/g, '&gt;')

export function shownText(node: ProseMirrorNode): string {
    return String(node.type.spec.toText?.({ node }) ?? '').replace(/\s+/g, ' ')
}

export const mentionMarkdown: MarkdownStorage = {
    markdown: {
        serialize(state, node) {
            state.text(escapeHtml(shownText(node)))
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

export const imageMarkdown: MarkdownStorage = {
    markdown: {
        serialize(state, node) {
            const { src, alt, title } = node.attrs
            const target = String(src ?? '').replace(/[()]/g, '\\$&')
            const caption = title ? ` "${title.replace(/"/g, '\\"')}"` : ''
            state.write(`![${state.esc(alt ?? '')}](${target}${caption})`)
            if (node.isBlock) state.closeBlock(node)
        }
    }
}

function writtenAlone(state: MarkdownWriter, write: (alone: MarkdownWriter) => void): string {
    const Writer = state.constructor as MarkdownWriterClass
    const alone = new Writer(state.nodes, state.marks, state.options)
    write(alone)
    return alone.out
}

function linesOf(state: MarkdownWriter, node: ProseMirrorNode): string[] {
    if (node.isTextblock) return [writtenAlone(state, (alone) => alone.renderInline(node))]
    if (node.isLeaf) return [writtenAlone(state, (alone) => alone.render(node, node, 0))]
    return node.children.flatMap((child) => linesOf(state, child))
}

function cellText(state: MarkdownWriter, cell: ProseMirrorNode, lineBreak: string): string {
    return linesOf(state, cell)
        .join(' ')
        .replace(/\\([^])/g, (escaped, next) => (next === '\n' ? lineBreak : escaped))
        .replace(/\s*\n\s*/g, ' ')
        .replace(/\|/g, '\\|')
        .trim()
}

const isHeader = (cell: ProseMirrorNode): boolean => cell.type.name === 'tableHeader'

const isMerged = ({ attrs }: ProseMirrorNode): boolean => attrs.colspan > 1 || attrs.rowspan > 1

const hasHeaderRow = (table: ProseMirrorNode): boolean => table.child(0).children.every(isHeader)

function fitsMarkdown(table: ProseMirrorNode): boolean {
    const isPlain = (cell: ProseMirrorNode) =>
        !isMerged(cell) &&
        cell.childCount === 1 &&
        ['paragraph', 'image'].includes(cell.child(0).type.name)

    return (
        hasHeaderRow(table) &&
        table.children.every(
            (row, index) =>
                row.children.every(isPlain) && (index === 0 || !row.children.some(isHeader))
        )
    )
}

function gridOf(table: ProseMirrorNode, textOf: (cell: ProseMirrorNode) => string): string[][] {
    const grid: string[][] = table.children.map(() => [])
    table.children.forEach((row, top) => {
        for (const cell of row.children) {
            let left = 0
            while (grid[top]![left] !== undefined) left += 1
            const { colspan = 1, rowspan = 1 } = cell.attrs
            for (const line of grid.slice(top, top + rowspan)) {
                for (let column = left; column < left + colspan; column++) line[column] = ''
            }
            grid[top]![left] = textOf(cell)
        }
    })
    const width = Math.max(...grid.map((line) => line.length))
    return grid.map((line) => Array.from({ length: width }, (_, column) => line[column] ?? ''))
}

function writeHtml(state: MarkdownWriter, table: ProseMirrorNode, parent: ProseMirrorNode): void {
    const html = getHTMLFromFragment(Fragment.from(table), table.type.schema)
    const isTop = parent.type === table.type.schema.topNodeType
    state.write(isTop ? html.replace(/^(<table[^>]*>)(.*)(<\/table>)$/s, '$1\n$2\n$3') : html)
}

export function tableMarkdown(allowHtml: boolean): MarkdownStorage {
    return {
        markdown: {
            serialize(state, node, parent) {
                if (allowHtml && !fitsMarkdown(node)) writeHtml(state, node, parent)
                else {
                    const lineBreak = allowHtml ? '<br>' : ' '
                    const rows = gridOf(node, (cell) => cellText(state, cell, lineBreak))
                    const blank = rows[0]!.map(() => '')
                    const [head, ...rest] = hasHeaderRow(node) ? rows : [blank, ...rows]
                    for (const line of [head!, blank.map(() => '---'), ...rest]) {
                        state.write(`| ${line.join(' | ')} |`)
                        state.ensureNewLine()
                    }
                }
                state.closeBlock(node)
            }
        }
    }
}
