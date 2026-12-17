import type { Editor } from '@tiptap/core'

export interface EditorHost {
    openLink: () => void
    openImage: () => void
    openYoutube: () => void
}

const hosts = new WeakMap<Editor, EditorHost>()

export function registerEditorHost(editor: Editor, host: EditorHost): () => void {
    hosts.set(editor, host)
    return () => {
        hosts.delete(editor)
    }
}

export function getEditorHost(editor: Editor): EditorHost | undefined {
    return hosts.get(editor)
}
