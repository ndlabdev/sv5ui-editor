export const basicCode = `<script lang="ts">
    import { Editor } from '@sv5ui/editor'

    let value = $state('<p>Hello!</p>')
</script>

<Editor bind:value placeholder="Write something…" />`

export const extendedCode = `import { buildDefaultSlashCommands, type SlashCommand } from '@sv5ui/editor'

const slashCommands: SlashCommand[] = [
    ...buildDefaultSlashCommands({ tables: true }),
    {
        id: 'today',
        label: "Today's date",
        icon: 'lucide:calendar',
        keywords: ['date'],
        run: ({ editor }) => editor.chain().focus().insertContent(new Date().toLocaleDateString()).run()
    }
]`

export const mentionCode = `async function findPeople(query: string): Promise<MentionItem[]> {
    const res = await fetch(\`/api/people?q=\${encodeURIComponent(query)}\`)
    return res.json()
}

<Editor bind:value onMention={findPeople} />`

export const extensionCode = `import { Extension } from '@sv5ui/editor/tiptap'
import { Plugin, PluginKey } from '@sv5ui/editor/tiptap/pm/state'
import { Decoration, DecorationSet } from '@sv5ui/editor/tiptap/pm/view'

const TodoHighlight = Extension.create({
    name: 'todoHighlight',
    addProseMirrorPlugins() {
        return [new Plugin({ key: new PluginKey('todoHighlight'), props: { decorations } })]
    }
})

<Editor bind:value extensions={[TodoHighlight]} />`

export const formCode = `const schema = v.object({
    title: v.pipe(v.string(), v.trim(), v.minLength(5, 'Use at least 5 characters.')),
    body: v.pipe(v.string(), v.check((html) => plainText(html).length >= 30, 'Write at least 30 characters.'))
})

<Form {schema} state={article} onsubmit={save}>
    <FormField name="body" label="Body" required>
        <Editor bind:value={article.body} maxLength={600} />
    </FormField>
</Form>`

export const uploadCode = `<Editor
    bind:value
    image
    onImageUpload={async (file) => {
        const body = new FormData()
        body.append('file', file)
        const res = await fetch('/api/upload', { method: 'POST', body })
        if (!res.ok) throw new Error('Upload failed')
        return (await res.json()).url
    }}
    onImageUploadError={(error) => (message = String(error))}
/>`

export const cropCode = `<Editor
    bind:value
    image
    imageCrop={{ aspect: 16 / 9, output: { type: 'image/webp', quality: 0.85, maxWidth: 1600 } }}
    onImageUpload={upload}
/>`

export const pickedCode = `<Editor
    bind:value
    toolbar={['bold', 'italic', 'underline', '|', 'h2', 'h3', '|', 'link', 'unlink', '|', 'alignLeft', 'alignCenter', 'alignRight', '|', 'clearFormatting']}
/>`

export const slotCode = `<Editor bind:value>
    {#snippet toolbarSlot({ state, api })}
        <Button
            icon="lucide:bold"
            aria-label="Bold"
            aria-pressed={state.active.bold}
            variant={state.active.bold ? 'soft' : 'ghost'}
            onclick={() => api.run('bold')}
        />
    {/snippet}
</Editor>`
