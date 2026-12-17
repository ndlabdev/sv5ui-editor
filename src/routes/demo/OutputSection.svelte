<script lang="ts">
    import { Alert } from 'sv5ui'
    import { Editor } from '$lib/index.js'
    import { editorVariants } from '$lib/editor.variants.js'
    import DemoSection from './DemoSection.svelte'
    import DemoExample from './DemoExample.svelte'
    import { readAsDataUrl } from './helpers.js'

    function picture(label: string, color: string): string {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="320"><rect width="640" height="320" fill="${color}"/><text x="320" y="172" text-anchor="middle" font-family="system-ui,sans-serif" font-size="28" fill="#fff">${label}</text></svg>`
        return `data:image/svg+xml,${encodeURIComponent(svg)}`
    }

    let story = $state(
        [
            '<h2>Getting started with the editor</h2>',
            '<p>The editor saves semantic HTML: headings, lists, links, images and embeds.</p>',
            `<img src="${picture('Toolbar overview', '#4f46e5')}" alt="The editor toolbar with formatting buttons" width="640" height="320">`,
            '<p>Read the <a href="https://tiptap.dev/docs">Tiptap documentation</a> for custom extensions.</p>',
            '<div data-youtube-video><iframe src="https://www.youtube-nocookie.com/embed/aqz-KE-bpKQ" title="Big Buck Bunny, an open movie"></iframe></div>'
        ].join('')
    )

    const proseClass = editorVariants().content()

    const writeNote =
        'Images take alt text when inserted. Select an image and press the image button to change it. Embedded videos carry a title for screen readers.'
    const sanitizeNote =
        'The schema drops unknown tags, attributes and event handlers, but the output is not sanitized. Sanitize stored HTML on the server, for example with DOMPurify, before rendering it.'
</script>

<DemoSection
    id="output"
    title="Output"
    description="The HTML the editor saves, rendered back the way a page would show it."
>
    <div class="grid gap-6 lg:grid-cols-2">
        <DemoExample title="Write" description={writeNote}>
            <Editor
                bind:value={story}
                headingLevels={[2, 3]}
                image
                youtube
                onImageUpload={readAsDataUrl}
                toolbar={[
                    'h2',
                    'h3',
                    'paragraph',
                    '|',
                    'bold',
                    'italic',
                    '|',
                    'bulletList',
                    'orderedList',
                    '|',
                    'link',
                    'image',
                    'youtube',
                    '|',
                    'undo',
                    'redo'
                ]}
                aria-label="Article editor"
            />
        </DemoExample>

        <DemoExample
            title="Rendered on the server"
            description="The saved HTML in the server response, styled like the editor content."
        >
            <article
                class="{proseClass} rounded-lg border border-outline-variant p-4"
                aria-label="Published article"
            >
                <!-- eslint-disable-next-line svelte/no-at-html-tags -->
                {@html story}
            </article>
        </DemoExample>
    </div>

    <Alert
        color="warning"
        variant="soft"
        icon="lucide:shield-alert"
        title="Sanitize before rendering"
        description={sanitizeNote}
    />
</DemoSection>
