<script lang="ts">
    import { Badge, Button } from 'sv5ui'
    import { Editor, type EditorApi } from '$lib/index.js'
    import DemoSection from './DemoSection.svelte'
    import DemoExample from './DemoExample.svelte'
    import OutputPreview from './OutputPreview.svelte'
    import { readAsDataUrl } from './helpers.js'

    let value = $state('<p>Drive this editor with the buttons below.</p>')
    let api = $state<EditorApi>()
    let lastRead = $state<unknown>(null)

    const template =
        '<h2>Meeting notes</h2><p><strong>Attendees:</strong> Alice, Bao</p><ul><li>Ship 1.0</li><li>Write the docs</li></ul>'

    const flags = $derived([
        { label: 'bold', on: api?.state.active.bold ?? false },
        { label: 'italic', on: api?.state.active.italic ?? false },
        { label: 'link', on: api?.state.active.link ?? false },
        { label: 'focused', on: api?.state.isFocused ?? false },
        { label: 'empty', on: api?.state.isEmpty ?? false }
    ])
</script>

<DemoSection
    id="api"
    title="Imperative API"
    description="bind:api exposes focus, run, getValue, setValue, clear and insert, plus a reactive state you can render from. run('link'), run('image') and run('youtube') open the same dialogs as the toolbar."
>
    <DemoExample title="Control panel">
        <Editor
            bind:value
            bind:api
            image
            youtube
            onImageUpload={readAsDataUrl}
            aria-label="Editor driven by the API"
        />
        <div class="flex flex-wrap gap-2">
            <Button
                size="xs"
                variant="outline"
                label="Focus start"
                onclick={() => api?.focus('start')}
            />
            <Button
                size="xs"
                variant="outline"
                label="Focus end"
                onclick={() => api?.focus('end')}
            />
            <Button
                size="xs"
                variant="outline"
                leadingIcon="lucide:bold"
                label="Bold"
                onclick={() => api?.run('bold')}
            />
            <Button
                size="xs"
                variant="outline"
                leadingIcon="lucide:link"
                label="Link…"
                onclick={() => api?.run('link')}
            />
            <Button
                size="xs"
                variant="outline"
                leadingIcon="lucide:image"
                label="Image…"
                onclick={() => api?.run('image')}
            />
            <Button
                size="xs"
                variant="outline"
                leadingIcon="lucide:youtube"
                label="YouTube…"
                onclick={() => api?.run('youtube')}
            />
            <Button
                size="xs"
                variant="outline"
                leadingIcon="lucide:undo-2"
                label="Undo"
                disabled={!api?.state.can.undo}
                onclick={() => api?.run('undo')}
            />
            <Button
                size="xs"
                variant="outline"
                leadingIcon="lucide:redo-2"
                label="Redo"
                disabled={!api?.state.can.redo}
                onclick={() => api?.run('redo')}
            />
        </div>
        <div class="flex flex-wrap gap-2">
            <Button
                size="xs"
                variant="soft"
                label="Insert text"
                onclick={() => api?.insert(' <em>inserted</em> ')}
            />
            <Button
                size="xs"
                variant="soft"
                label="Load template"
                onclick={() => api?.setValue(template)}
            />
            <Button
                size="xs"
                variant="soft"
                label="Read HTML"
                onclick={() => (lastRead = api?.getValue('html'))}
            />
            <Button
                size="xs"
                variant="soft"
                label="Read JSON"
                onclick={() => (lastRead = api?.getValue('json'))}
            />
            <Button
                size="xs"
                variant="soft"
                color="error"
                leadingIcon="lucide:trash-2"
                label="Clear"
                onclick={() => api?.clear()}
            />
        </div>
        <div class="flex flex-wrap items-center gap-2 text-xs" aria-label="Editor state">
            {#each flags as flag (flag.label)}
                <Badge
                    size="sm"
                    variant="soft"
                    color={flag.on ? 'primary' : 'surface'}
                    label={`${flag.label}: ${flag.on}`}
                />
            {/each}
            <Badge
                size="sm"
                variant="soft"
                color="info"
                label={`${api?.state.charCount ?? 0} chars`}
            />
            <Badge
                size="sm"
                variant="soft"
                color="info"
                label={`${api?.state.wordCount ?? 0} words`}
            />
        </div>
        <OutputPreview label="Show bound value" {value} />
        {#if lastRead !== null}
            <OutputPreview label="Show last getValue() result" value={lastRead} />
        {/if}
    </DemoExample>
</DemoSection>
