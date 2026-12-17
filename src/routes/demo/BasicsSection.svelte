<script lang="ts">
    import { Tabs } from 'sv5ui'
    import { Editor, type EditorJSON } from '$lib/index.js'
    import DemoSection from './DemoSection.svelte'
    import DemoExample from './DemoExample.svelte'
    import OutputPreview from './OutputPreview.svelte'

    let html = $state('<p>Hello! Select some text and try the toolbar above.</p>')
    let json = $state<EditorJSON>({
        type: 'doc',
        content: [
            {
                type: 'paragraph',
                content: [{ type: 'text', text: 'This document is stored as JSON.' }]
            }
        ]
    })
    let markdown = $state(
        '## Markdown\n\nType **bold**, _italic_ or a `- list` and watch the output.'
    )

    let format = $state('html')
    const formats = [
        { label: 'HTML', value: 'html', icon: 'lucide:code' },
        { label: 'JSON', value: 'json', icon: 'lucide:braces' },
        { label: 'Markdown', value: 'markdown', icon: 'lucide:file-text' }
    ]

    const scriptClose = '</' + 'script>'
    const basicCode = `<script lang="ts">
    import { Editor } from '@sv5ui/editor'

    let value = $state('<p>Hello!</p>')
${scriptClose}

<Editor bind:value placeholder="Write something…" />`
</script>

<DemoSection
    id="basics"
    title="Basics"
    description="A bindable value, the default toolbar and a placeholder. The value type follows the output prop, which is read once when the editor mounts."
>
    <DemoExample
        title="Default editor"
        description="Undo, redo and the usual keyboard shortcuts work out of the box."
        code={basicCode}
    >
        <Editor bind:value={html} placeholder="Write something…" aria-label="Default editor" />
        <OutputPreview label="Show HTML value" value={html} />
    </DemoExample>

    <DemoExample
        title="Output formats"
        description="HTML (default), a JSON document, or markdown. Markdown support loads on demand the first time an editor asks for it."
    >
        <Tabs items={formats} bind:value={format} content={false} variant="link" />
        {#key format}
            {#if format === 'html'}
                <Editor bind:value={html} aria-label="HTML output editor" />
                <OutputPreview label="Show HTML value" value={html} />
            {:else if format === 'json'}
                <Editor bind:value={json} output="json" aria-label="JSON output editor" />
                <OutputPreview label="Show JSON value" value={json} />
            {:else}
                <Editor
                    bind:value={markdown}
                    output="markdown"
                    aria-label="Markdown output editor"
                />
                <OutputPreview label="Show markdown value" value={markdown} />
            {/if}
        {/key}
    </DemoExample>
</DemoSection>
