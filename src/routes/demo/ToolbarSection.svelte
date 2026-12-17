<script lang="ts">
    import { Button } from 'sv5ui'
    import { Editor, type EditorApi, type ToolbarAction } from '$lib/index.js'
    import DemoSection from './DemoSection.svelte'
    import DemoExample from './DemoExample.svelte'

    let picked = $state('<p>Only the actions you list are shown, in that order.</p>')
    let bubble = $state(
        '<p>There is no toolbar here. <strong>Select any words</strong> to open the floating menu.</p>'
    )
    let sticky = $state(
        Array.from(
            { length: 8 },
            (_, i) => `<p>Paragraph ${i + 1}. Scroll inside this box: the toolbar stays on top.</p>`
        ).join('')
    )
    let custom = $state(
        '<p>This toolbar is drawn with sv5ui buttons through the toolbarSlot snippet.</p>'
    )
    let framed = $state('<p>Header and footer snippets frame the content.</p>')
    let framedApi = $state<EditorApi>()

    const customActions: { action: ToolbarAction; icon: string; label: string }[] = [
        { action: 'bold', icon: 'lucide:bold', label: 'Bold' },
        { action: 'italic', icon: 'lucide:italic', label: 'Italic' },
        { action: 'h2', icon: 'lucide:heading-2', label: 'Heading 2' },
        { action: 'bulletList', icon: 'lucide:list', label: 'Bullet list' },
        { action: 'blockquote', icon: 'lucide:quote', label: 'Quote' }
    ]

    const pickedCode = `<Editor
    bind:value
    toolbar={['bold', 'italic', 'underline', '|', 'h2', 'h3', '|', 'link', 'unlink', '|', 'alignLeft', 'alignCenter', 'alignRight', '|', 'clearFormatting']}
/>`

    const slotCode = `<Editor bind:value>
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
</script>

<DemoSection
    id="toolbar"
    title="Toolbar and menus"
    description="Pick the toolbar buttons, keep the toolbar in view, use a floating bubble menu instead, or draw the toolbar yourself."
>
    <div class="grid gap-6 lg:grid-cols-2">
        <DemoExample title="Pick and order the actions" code={pickedCode}>
            <Editor
                bind:value={picked}
                aria-label="Editor with a custom toolbar"
                toolbar={[
                    'bold',
                    'italic',
                    'underline',
                    '|',
                    'h2',
                    'h3',
                    '|',
                    'link',
                    'unlink',
                    '|',
                    'alignLeft',
                    'alignCenter',
                    'alignRight',
                    '|',
                    'clearFormatting'
                ]}
            />
        </DemoExample>

        <DemoExample title="Bubble menu only" description="toolbar={false} plus bubbleMenu.">
            <Editor
                bind:value={bubble}
                toolbar={false}
                bubbleMenu
                aria-label="Editor with a bubble menu"
            />
        </DemoExample>

        <DemoExample
            title="Sticky toolbar"
            description="stickyToolbar keeps the toolbar at the top of a scrolling container."
        >
            <div class="max-h-64 overflow-y-auto rounded-lg">
                <Editor
                    bind:value={sticky}
                    stickyToolbar
                    aria-label="Editor with a sticky toolbar"
                />
            </div>
        </DemoExample>

        <DemoExample title="Custom toolbar snippet" code={slotCode}>
            <Editor bind:value={custom} aria-label="Editor with a custom toolbar snippet">
                {#snippet toolbarSlot({ state, api })}
                    <div
                        role="toolbar"
                        aria-label="Formatting"
                        class="flex flex-wrap items-center gap-1 border-b border-outline-variant p-2"
                    >
                        {#each customActions as item (item.action)}
                            <Button
                                size="xs"
                                icon={item.icon}
                                aria-label={item.label}
                                aria-pressed={state.active[item.action] ?? false}
                                variant={state.active[item.action] ? 'soft' : 'ghost'}
                                color={state.active[item.action] ? 'primary' : 'surface'}
                                onclick={() => api.run(item.action)}
                            />
                        {/each}
                        <span class="ms-auto text-xs text-on-surface-variant tabular-nums">
                            {state.wordCount} words
                        </span>
                    </div>
                {/snippet}
            </Editor>
        </DemoExample>

        <DemoExample
            title="Header and footer snippets"
            description="The footer snippet replaces the built-in counter; read the live state through bind:api."
        >
            <Editor
                bind:value={framed}
                bind:api={framedApi}
                toolbar={['bold', 'italic', '|', 'undo', 'redo']}
                aria-label="Editor with header and footer"
            >
                {#snippet header()}
                    <div
                        class="border-b border-outline-variant bg-surface-container-low px-3 py-2 text-xs text-on-surface-variant"
                    >
                        Draft saved locally
                    </div>
                {/snippet}
                {#snippet footer()}
                    <div
                        class="flex justify-between border-t border-outline-variant px-3 py-1.5 text-xs text-on-surface-variant"
                    >
                        <span>{framedApi?.state.isFocused ? 'Editing' : 'Idle'}</span>
                        <span class="tabular-nums"
                            >{framedApi?.state.charCount ?? 0} characters</span
                        >
                    </div>
                {/snippet}
            </Editor>
        </DemoExample>
    </div>
</DemoSection>
