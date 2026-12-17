<script lang="ts">
    import './layout.css'

    const { children } = $props()
</script>

<main class="mx-auto max-w-5xl p-6">
    {@render children()}
</main>
