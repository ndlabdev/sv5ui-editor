<script lang="ts">
    import { Kbd } from 'sv5ui'
    import { Editor, buildDefaultSlashCommands, type SlashCommand } from '$lib/index.js'
    import DemoSection from './DemoSection.svelte'
    import DemoExample from './DemoExample.svelte'
    import { findPeople } from './helpers.js'

    let slashValue = $state('<p>Type / on an empty line to open the command menu.</p>')
    let extendedValue = $state('<p>Type /date or /sign to try the commands added below.</p>')
    let mentionValue = $state('<p>Type @ followed by a name, for example @al or @tr.</p>')

    const extended: SlashCommand[] = [
        ...buildDefaultSlashCommands({ tables: true }),
        {
            id: 'today',
            label: "Today's date",
            description: 'Insert the current date',
            icon: 'lucide:calendar',
            keywords: ['date', 'today', 'now'],
            run: ({ editor }) => {
                const today = new Date().toLocaleDateString('en-GB', { dateStyle: 'long' })
                editor.chain().focus().insertContent(today).run()
            }
        },
        {
            id: 'signature',
            label: 'Signature',
            description: 'Insert a closing line',
            icon: 'lucide:pen-tool',
            keywords: ['sign', 'signature', 'regards'],
            run: ({ editor }) =>
                editor.chain().focus().insertContent('<p>Best regards,<br>The sv5ui team</p>').run()
        }
    ]

    const extendedCode = `import { buildDefaultSlashCommands, type SlashCommand } from '@sv5ui/editor'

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

    const mentionCode = `async function findPeople(query: string): Promise<MentionItem[]> {
    const res = await fetch(\`/api/people?q=\${encodeURIComponent(query)}\`)
    return res.json()
}

<Editor bind:value onMention={findPeople} />`
</script>

<DemoSection
    id="commands"
    title="Slash commands and mentions"
    description="Keyboard-first insertion. Arrow keys move through the list, Enter picks, Escape closes. Both popups are listboxes the editor points at with aria-activedescendant."
>
    <div class="grid gap-6 lg:grid-cols-2">
        <DemoExample
            title="Built-in slash commands"
            description="Headings, lists, quote, code block and divider, plus image, table and YouTube because those features are on."
        >
            <Editor
                bind:value={slashValue}
                slash
                image
                tables
                youtube
                aria-label="Editor with slash commands"
            />
            <p class="text-xs text-on-surface-variant">
                Press <Kbd value="/" size="sm" /> then type to filter.
            </p>
        </DemoExample>

        <DemoExample title="Extended commands" code={extendedCode}>
            <Editor
                bind:value={extendedValue}
                slash
                tables
                slashCommands={extended}
                aria-label="Editor with extended slash commands"
            />
        </DemoExample>

        <DemoExample
            title="Mentions"
            description="onMention is async; this one waits 250 ms like a network call. Only the first five matches are shown."
            code={mentionCode}
        >
            <Editor
                bind:value={mentionValue}
                onMention={findPeople}
                aria-label="Editor with mentions"
            />
        </DemoExample>
    </div>
</DemoSection>
