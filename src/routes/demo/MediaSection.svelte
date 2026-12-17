<script lang="ts">
    import { Alert, Select, Switch } from 'sv5ui'
    import { Editor, type EditorImageCropOptions } from '$lib/index.js'
    import DemoSection from './DemoSection.svelte'
    import DemoExample from './DemoExample.svelte'
    import { readAsDataUrl, wait } from './helpers.js'

    let uploadValue = $state(
        '<p>Use the image button, paste a screenshot, or drop an image file onto this text.</p>'
    )
    let urlValue = $state('<p>Without onImageUpload, the image button asks for a link instead.</p>')
    let cropValue = $state('<p>Pick a preset, then add an image: the crop dialog opens first.</p>')
    let blocksValue = $state(
        '<h3>Rich blocks</h3><p>Insert a table from the grid picker, embed a YouTube link, and drag blocks by the handle on their left.</p><ul><li>First item</li><li>Second item</li></ul>'
    )

    let failUploads = $state(false)
    let uploading = $state(0)
    let uploadError = $state<string | null>(null)

    async function upload(file: File): Promise<string> {
        uploadError = null
        uploading++
        try {
            await wait(600)
            if (failUploads) throw new Error(`The server rejected ${file.name} (500).`)
            return await readAsDataUrl(file)
        } finally {
            uploading--
        }
    }

    function onUploadError(error: unknown) {
        uploadError = error instanceof Error ? error.message : String(error)
    }

    const cropPresets: Record<string, EditorImageCropOptions> = {
        free: { aspect: 'free', title: 'Crop image', confirmLabel: 'Insert' },
        wide: {
            aspect: 16 / 9,
            title: 'Crop to 16:9',
            confirmLabel: 'Insert',
            output: { type: 'image/webp', quality: 0.85, maxWidth: 1600 }
        },
        avatar: {
            aspect: 1,
            shape: 'circle',
            title: 'Crop avatar',
            description: 'The image is saved as a 256 px square.',
            confirmLabel: 'Use avatar',
            output: { type: 'image/png', maxWidth: 256, maxHeight: 256 }
        }
    }
    let cropPreset = $state('wide')
    const cropItems = [
        { label: 'Free crop', value: 'free' },
        { label: 'Landscape 16:9, WebP, max 1600 px', value: 'wide' },
        { label: 'Avatar, circle, 256 px', value: 'avatar' }
    ]

    const uploadCode = `<Editor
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

    const cropCode = `<Editor
    bind:value
    image
    imageCrop={{ aspect: 16 / 9, output: { type: 'image/webp', quality: 0.85, maxWidth: 1600 } }}
    onImageUpload={upload}
/>`
</script>

<DemoSection
    id="media"
    title="Images, crop and rich blocks"
    description="Uploads run through your handler; the editor only inserts the URL it returns, after checking it is safe. Tables and YouTube embeds are opt-in."
>
    <div class="grid gap-6 lg:grid-cols-2">
        <DemoExample
            title="Upload, paste and drop"
            description="This demo waits 600 ms and inserts a data URL. Turn on failures to see onImageUploadError."
            code={uploadCode}
        >
            <Switch bind:checked={failUploads} label="Make uploads fail" size="sm" />
            <Editor
                bind:value={uploadValue}
                image
                onImageUpload={upload}
                onImageUploadError={onUploadError}
                toolbar={['bold', 'italic', '|', 'h2', '|', 'image', '|', 'undo', 'redo']}
                aria-label="Editor with image upload"
            />
            <div aria-live="polite" class="space-y-2">
                {#if uploading > 0}
                    <p class="text-sm text-on-surface-variant">Uploading…</p>
                {/if}
                {#if uploadError}
                    <Alert
                        color="error"
                        variant="soft"
                        icon="lucide:circle-alert"
                        title="Upload failed"
                        description={uploadError}
                    />
                {/if}
            </div>
        </DemoExample>

        <DemoExample
            title="Insert by URL"
            description="The dialog validates the link. Unsafe schemes such as javascript: never reach the document."
        >
            <Editor
                bind:value={urlValue}
                image
                toolbar={['bold', 'italic', '|', 'image', '|', 'undo', 'redo']}
                aria-label="Editor with image links"
            />
        </DemoExample>

        <DemoExample
            title="Crop before upload"
            description="imageCrop puts the sv5ui ImageCropper in front of onImageUpload for the picker, a paste and a drop. Cancelling uploads nothing."
            code={cropCode}
        >
            <Select items={cropItems} bind:value={cropPreset} size="sm" aria-label="Crop preset" />
            <Editor
                bind:value={cropValue}
                image
                imageCrop={cropPresets[cropPreset]}
                onImageUpload={upload}
                onImageUploadError={onUploadError}
                toolbar={['bold', 'italic', '|', 'image', '|', 'undo', 'redo']}
                aria-label="Editor that crops images before upload"
            />
        </DemoExample>

        <DemoExample
            title="Tables, YouTube and drag handle"
            description="Hover a block to see its handle. Inside a table, Tab moves to the next cell."
        >
            <Editor
                bind:value={blocksValue}
                tables
                youtube
                dragHandle
                toolbar={[
                    'bold',
                    'italic',
                    '|',
                    'h3',
                    'bulletList',
                    '|',
                    'table',
                    'youtube',
                    '|',
                    'undo',
                    'redo'
                ]}
                aria-label="Editor with tables, YouTube and drag handle"
            />
        </DemoExample>
    </div>
</DemoSection>
