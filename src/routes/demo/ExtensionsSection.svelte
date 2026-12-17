<script lang="ts">
    import { Editor } from '$lib/index.js'
    import { Extension } from '$lib/tiptap/index.js'
    import { Plugin, PluginKey } from '$lib/tiptap/pm/state.js'
    import { Decoration, DecorationSet } from '$lib/tiptap/pm/view.js'
    import DemoSection from './DemoSection.svelte'
    import DemoExample from './DemoExample.svelte'

    const TodoHighlight = Extension.create({
        name: 'todoHighlight',
        addProseMirrorPlugins() {
            return [
                new Plugin({
                    key: new PluginKey('todoHighlight'),
                    props: {
                        decorations(state) {
                            const decorations: Decoration[] = []
                            state.doc.descendants((node, pos) => {
                                if (!node.isText || !node.text) return
                                for (const match of node.text.matchAll(/\bTODO\b/g)) {
                                    const from = pos + (match.index ?? 0)
                                    decorations.push(
                                        Decoration.inline(from, from + match[0].length, {
                                            class: 'rounded bg-warning-container px-0.5 font-semibold text-on-warning-container'
                                        })
                                    )
                                }
                            })
                            return DecorationSet.create(state.doc, decorations)
                        }
                    }
                })
            ]
        }
    })

    let value = $state(
        '<p>TODO: write the release notes. Every TODO in this editor is highlighted.</p>'
    )

    const code = `import { Extension } from '@sv5ui/editor/tiptap'
import { Plugin, PluginKey } from '@sv5ui/editor/tiptap/pm/state'
import { Decoration, DecorationSet } from '@sv5ui/editor/tiptap/pm/view'

const TodoHighlight = Extension.create({
    name: 'todoHighlight',
    addProseMirrorPlugins() {
        return [new Plugin({ key: new PluginKey('todoHighlight'), props: { decorations } })]
    }
})

<Editor bind:value extensions={[TodoHighlight]} />`
</script>

<DemoSection
    id="extensions"
    title="Custom extensions"
    description="Import Tiptap and ProseMirror from @sv5ui/editor/tiptap so your extension runs on the editor's own instance. Adding @tiptap/core to the app instead loads a second copy and breaks plugin keys."
>
    <DemoExample
        title="Highlight TODO markers"
        description="A ProseMirror plugin that decorates every TODO without changing the document or its output."
        {code}
    >
        <Editor
            bind:value
            extensions={[TodoHighlight]}
            aria-label="Editor with a custom extension"
        />
    </DemoExample>
</DemoSection>
