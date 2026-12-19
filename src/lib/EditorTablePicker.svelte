<script lang="ts">
    import { onMount, tick } from 'svelte'
    import { TABLE_PICKER_MAX, moveTableSize, type TableSize } from './editor.table-picker.js'

    interface Props {
        trigger: HTMLElement | null
        onInsert: (size: TableSize) => void
        onClose: (restoreFocus: boolean) => void
    }

    let { trigger, onInsert, onClose }: Props = $props()

    let root: HTMLDivElement | null = $state(null)
    let size: TableSize = $state({ rows: 1, cols: 1 })
    let hover: TableSize | null = $state(null)
    const shown = $derived(hover ?? size)
    const cells = Array.from({ length: TABLE_PICKER_MAX * TABLE_PICKER_MAX }, (_v, i) => ({
        rows: Math.floor(i / TABLE_PICKER_MAX) + 1,
        cols: (i % TABLE_PICKER_MAX) + 1
    }))

    function cellAt(target: TableSize): HTMLButtonElement | null {
        return (
            root?.querySelector<HTMLButtonElement>(
                `[data-rows="${target.rows}"][data-cols="${target.cols}"]`
            ) ?? null
        )
    }

    async function focusSize(): Promise<void> {
        await tick()
        cellAt(size)?.focus()
    }

    function onKeydown(event: KeyboardEvent): void {
        if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            onClose(true)
            return
        }
        const next = moveTableSize(size, event.key)
        if (!next) return
        event.preventDefault()
        hover = null
        size = next
        void focusSize()
    }

    function onFocusOut(event: FocusEvent): void {
        const next = event.relatedTarget as Node | null
        if (!next) return
        if (root?.contains(next) || trigger?.contains(next)) return
        onClose(false)
    }

    onMount(() => {
        void focusSize()
        function onDocPointerDown(event: PointerEvent): void {
            const target = event.target as Node | null
            if (!target || root?.contains(target) || trigger?.contains(target)) return
            onClose(false)
        }
        document.addEventListener('pointerdown', onDocPointerDown, true)
        return () => document.removeEventListener('pointerdown', onDocPointerDown, true)
    })
</script>

<div
    bind:this={root}
    class="absolute top-full left-0 z-30 mt-1 w-max rounded-lg border border-outline-variant bg-surface p-2 shadow-md"
    data-editor-table-picker
    role="dialog"
    aria-label="Insert table"
    tabindex="-1"
    onkeydown={onKeydown}
    onfocusout={onFocusOut}
>
    <div class="mb-2 text-center text-xs text-on-surface-variant" aria-hidden="true">
        {shown.rows} × {shown.cols}
    </div>
    <div
        class="grid grid-cols-8 gap-0.5"
        role="group"
        aria-label="Table size"
        onmouseleave={() => (hover = null)}
    >
        {#each cells as cell (cell.rows * TABLE_PICKER_MAX + cell.cols)}
            {@const on = cell.rows <= shown.rows && cell.cols <= shown.cols}
            <button
                type="button"
                class="size-5 rounded border border-outline-variant focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none {on
                    ? 'border-primary bg-primary'
                    : 'bg-surface-container hover:border-primary/50'}"
                tabindex={cell.rows === size.rows && cell.cols === size.cols ? 0 : -1}
                data-rows={cell.rows}
                data-cols={cell.cols}
                aria-label={`Insert ${cell.rows}×${cell.cols} table`}
                onmouseenter={() => (hover = cell)}
                onmousedown={(event) => {
                    event.preventDefault()
                    onInsert(cell)
                }}
                onclick={() => onInsert(cell)}
            ></button>
        {/each}
    </div>
</div>
