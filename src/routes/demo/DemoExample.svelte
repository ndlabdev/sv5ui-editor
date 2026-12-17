<script lang="ts">
    import type { Snippet } from 'svelte'

    interface Props {
        title: string
        description?: string
        code?: string
        children: Snippet
        aside?: Snippet
    }

    const { title, description, code, children, aside }: Props = $props()
</script>

<article
    class="space-y-3 rounded-xl border border-outline-variant bg-surface-container-lowest p-4 sm:p-5"
>
    <div class="space-y-1">
        <h3 class="font-semibold text-on-surface">{title}</h3>
        {#if description}
            <p class="text-sm text-on-surface-variant">{description}</p>
        {/if}
    </div>
    {@render children()}
    {#if aside}
        {@render aside()}
    {/if}
    {#if code}
        <details class="text-sm">
            <summary
                class="cursor-pointer text-on-surface-variant select-none hover:text-on-surface"
            >
                Show code
            </summary>
            <pre
                class="mt-2 overflow-x-auto rounded-lg bg-surface-container-highest p-3 text-xs leading-relaxed"><code
                    >{code}</code
                ></pre>
        </details>
    {/if}
</article>
