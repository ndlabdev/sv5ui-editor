<script lang="ts">
    import { Editor } from '$lib/index.js'
    import DemoSection from './DemoSection.svelte'
    import DemoExample from './DemoExample.svelte'

    const sizes = ['sm', 'md', 'lg'] as const
    const colors = [
        'primary',
        'secondary',
        'tertiary',
        'success',
        'warning',
        'error',
        'info',
        'surface'
    ] as const
    const small = ['bold', 'italic', '|', 'undo', 'redo'] as const

    let limited = $state('<p>Short posts only.</p>')
</script>

<DemoSection
    id="appearance"
    title="Appearance and states"
    description="Sizes, focus ring colors, slot classes through ui, character limits, and the read-only and disabled states. App-wide defaults go through defineConfig from sv5ui."
>
    <div class="grid gap-6 lg:grid-cols-2">
        <DemoExample title="Sizes">
            <div class="space-y-3">
                {#each sizes as size (size)}
                    <Editor
                        {size}
                        value={`<p>Size <strong>${size}</strong></p>`}
                        toolbar={[...small]}
                        aria-label={`Size ${size} editor`}
                    />
                {/each}
            </div>
        </DemoExample>

        <DemoExample title="Focus ring colors" description="Click into an editor to see its ring.">
            <div class="grid gap-3 sm:grid-cols-2">
                {#each colors as color (color)}
                    <Editor
                        {color}
                        size="sm"
                        toolbar={false}
                        value={`<p>${color}</p>`}
                        aria-label={`${color} editor`}
                    />
                {/each}
            </div>
        </DemoExample>

        <DemoExample
            title="Character limit"
            description="maxLength is a hard limit; the counter shows characters and words."
        >
            <Editor
                bind:value={limited}
                maxLength={140}
                placeholder="Up to 140 characters…"
                aria-label="Editor limited to 140 characters"
            />
        </DemoExample>

        <DemoExample
            title="Slot classes"
            description="ui targets the inner parts: root, toolbar, toolbarButton, toolbarSeparator, content, footer, countLabel, bubbleMenu."
        >
            <Editor
                value="<p>A taller content area with a tinted toolbar.</p>"
                color="tertiary"
                toolbar={[...small]}
                ui={{ toolbar: 'bg-tertiary-container/40', content: '[&_.ProseMirror]:min-h-48' }}
                aria-label="Editor with custom slot classes"
            />
        </DemoExample>

        <DemoExample
            title="Read-only"
            description="Selectable and focusable, not editable. Exposed as aria-readonly."
        >
            <Editor
                value="<h3>Read-only</h3><p>You can select this text but not change it.</p>"
                readonly
                aria-label="Read-only editor"
            />
        </DemoExample>

        <DemoExample
            title="Disabled"
            description="Not editable, toolbar disabled, exposed as aria-disabled."
        >
            <Editor
                value="<h3>Disabled</h3><p>Nothing here responds.</p>"
                disabled
                aria-label="Disabled editor"
            />
        </DemoExample>
    </div>
</DemoSection>
