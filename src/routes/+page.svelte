<script lang="ts">
    import { Badge, Icon } from 'sv5ui'
    import BasicsSection from './demo/BasicsSection.svelte'
    import ToolbarSection from './demo/ToolbarSection.svelte'
    import CommandsSection from './demo/CommandsSection.svelte'
    import MediaSection from './demo/MediaSection.svelte'
    import FormsSection from './demo/FormsSection.svelte'
    import ApiSection from './demo/ApiSection.svelte'
    import ExtensionsSection from './demo/ExtensionsSection.svelte'
    import AppearanceSection from './demo/AppearanceSection.svelte'
    import OutputSection from './demo/OutputSection.svelte'

    const sections = [
        { id: 'basics', label: 'Basics' },
        { id: 'toolbar', label: 'Toolbar and menus' },
        { id: 'commands', label: 'Slash commands and mentions' },
        { id: 'media', label: 'Images, crop and rich blocks' },
        { id: 'forms', label: 'Forms and validation' },
        { id: 'api', label: 'Imperative API' },
        { id: 'extensions', label: 'Custom extensions' },
        { id: 'appearance', label: 'Appearance and states' },
        { id: 'output', label: 'Output' }
    ]

    const features = [
        'Tiptap 3.35',
        'HTML, JSON, markdown',
        'Image crop',
        'Slash commands',
        'Mentions',
        'Tables',
        'Form validation',
        'Dark mode'
    ]

    const install = 'pnpm add sv5ui @sv5ui/editor@next'
</script>

<svelte:head>
    <title>@sv5ui/editor playground</title>
</svelte:head>

<div class="space-y-16">
    <div class="space-y-6">
        <div class="space-y-3">
            <Badge variant="soft" color="primary" label="1.0.0 release candidate" />
            <h1 class="text-4xl font-bold tracking-tight text-on-surface sm:text-5xl">
                A rich-text editor for Svelte 5
            </h1>
            <p class="max-w-3xl text-lg text-on-surface-variant">
                Built on Tiptap 3 and ProseMirror, styled and configured like every other sv5ui
                component. Every example on this page is a live editor.
            </p>
        </div>
        <div
            class="flex max-w-xl items-center gap-3 rounded-lg border border-outline-variant bg-surface-container px-4 py-3 font-mono text-sm"
        >
            <Icon name="lucide:terminal" class="size-4 shrink-0 text-on-surface-variant" />
            <code class="overflow-x-auto">{install}</code>
        </div>
        <ul class="flex flex-wrap gap-2" aria-label="Highlights">
            {#each features as feature (feature)}
                <li><Badge variant="outline" color="surface" label={feature} /></li>
            {/each}
        </ul>
        <nav aria-label="On this page" class="rounded-xl border border-outline-variant p-4">
            <h2 class="mb-2 text-sm font-semibold text-on-surface">On this page</h2>
            <ol class="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
                {#each sections as section, i (section.id)}
                    <li>
                        <a
                            href="#{section.id}"
                            class="text-on-surface-variant hover:text-primary hover:underline"
                        >
                            {i + 1}. {section.label}
                        </a>
                    </li>
                {/each}
            </ol>
        </nav>
    </div>

    <BasicsSection />
    <ToolbarSection />
    <CommandsSection />
    <MediaSection />
    <FormsSection />
    <ApiSection />
    <ExtensionsSection />
    <AppearanceSection />
    <OutputSection />
</div>
