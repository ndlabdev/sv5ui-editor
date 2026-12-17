<script lang="ts">
    import { Button, FormField, ImageCropper, Input, Modal } from 'sv5ui'
    import type { ImageCropperApi } from 'sv5ui'
    import type { EditorImageCropOptions } from './editor.types.js'

    export interface CroppedImage {
        file: File
        alt: string
    }

    interface Props {
        open: boolean
        file: File | null
        options?: EditorImageCropOptions
        onConfirm?: (result: CroppedImage) => void
        onCancel?: () => void
    }

    let { open = $bindable(false), file, options, onConfirm, onCancel }: Props = $props()

    let api = $state<ImageCropperApi>()
    let busy = $state(false)
    let alt = $state('')
    let settled = false

    const sourceType = $derived(file?.type ?? '')
    const outputType = $derived(
        options?.output?.type ??
            (sourceType === 'image/jpeg' || sourceType === 'image/webp'
                ? (sourceType as 'image/jpeg' | 'image/webp')
                : 'image/png')
    )

    $effect(() => {
        if (open) {
            settled = false
            busy = false
            alt = ''
        } else if (!settled) {
            settled = true
            onCancel?.()
        }
    })

    async function confirm(): Promise<void> {
        if (!api || busy) return

        busy = true
        const result = await api.crop()
        busy = false
        if (!result) return

        settled = true
        onConfirm?.({ file: result.file, alt: alt.trim() })
        open = false
    }

    function cancel(): void {
        settled = true
        onCancel?.()
        open = false
    }
</script>

<Modal
    bind:open
    title={options?.title ?? 'Crop image'}
    description={options?.description ?? 'Drag to reposition, and drag a handle to resize.'}
    size="lg"
    dismissible={false}
>
    {#snippet body()}
        {#if file}
            <ImageCropper
                bind:api
                src={file}
                mode={options?.mode ?? 'box'}
                aspect={options?.aspect ?? 'free'}
                initialFrame="full"
                shape={options?.shape ?? 'rect'}
                grid
                output={{ ...options?.output, type: outputType }}
            />
            <FormField
                label="Alt text"
                hint="Optional"
                help="Describe the image for people who can't see it. Leave empty if it is only decorative."
                class="mt-4"
            >
                <Input
                    bind:value={alt}
                    placeholder="What the image shows"
                    leadingIcon="lucide:text"
                    class="w-full"
                />
            </FormField>
        {/if}
    {/snippet}
    {#snippet footer()}
        <div class="flex items-center justify-end gap-2">
            <Button variant="ghost" size="sm" label="Cancel" onclick={cancel} />
            <Button
                color="primary"
                size="sm"
                label={options?.confirmLabel ?? 'Insert'}
                loading={busy}
                onclick={confirm}
            />
        </div>
    {/snippet}
</Modal>
