<script lang="ts">
    import type { Snippet } from 'svelte'

    interface Props {
        id: string
        title: string
        description: string
        children: Snippet
    }

    const { id, title, description, children }: Props = $props()
</script>

<section {id} aria-labelledby="{id}-title" class="scroll-mt-24 space-y-6">
    <div class="space-y-2">
        <h2 id="{id}-title" class="text-2xl font-semibold tracking-tight text-on-surface">
            <a href="#{id}" class="hover:underline">{title}</a>
        </h2>
        <p class="max-w-3xl text-on-surface-variant">{description}</p>
    </div>
    {@render children()}
</section>
