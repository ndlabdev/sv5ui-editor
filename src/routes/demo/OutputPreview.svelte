<script lang="ts">
    interface Props {
        label: string
        value: unknown
    }

    const { label, value }: Props = $props()

    const text = $derived(typeof value === 'string' ? value : JSON.stringify(value, null, 2))
</script>

<details class="text-sm">
    <summary class="cursor-pointer text-on-surface-variant select-none hover:text-on-surface">
        {label}
    </summary>
    <pre
        class="mt-2 max-h-72 overflow-auto rounded-lg bg-surface-container-highest p-3 text-xs leading-relaxed whitespace-pre-wrap">{text}</pre>
</details>
