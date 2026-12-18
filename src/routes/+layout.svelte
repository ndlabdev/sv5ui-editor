<script lang="ts">
    import './layout.css'
    import { resolve } from '$app/paths'
    import { Icon, ThemeMode, ThemeModeButton } from 'sv5ui'

    const { children } = $props()
</script>

<ThemeMode />

<a
    href="#main"
    class="sr-only z-50 rounded-md bg-primary px-3 py-2 text-sm font-medium text-on-primary focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
>
    Skip to content
</a>

<header
    class="sticky top-0 z-40 border-b border-outline-variant bg-surface/85 backdrop-blur supports-backdrop-filter:bg-surface/70"
>
    <div class="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <a href={resolve('/')} class="flex items-center gap-2 font-semibold text-on-surface">
            <Icon name="lucide:pen-line" class="size-5 text-primary" />
            <span>@sv5ui/editor</span>
        </a>
        <nav aria-label="Project" class="flex items-center gap-1">
            <a
                href="https://github.com/ndlabdev/sv5ui-editor"
                class="rounded-md px-3 py-1.5 text-sm text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
            >
                GitHub
            </a>
            <a
                href="https://www.npmjs.com/package/@sv5ui/editor"
                class="rounded-md px-3 py-1.5 text-sm text-on-surface-variant hover:bg-surface-container hover:text-on-surface"
            >
                npm
            </a>
            <ThemeModeButton size="sm" variant="ghost" color="surface" />
        </nav>
    </div>
</header>

<main id="main" class="mx-auto max-w-6xl px-4 py-10 sm:px-6">
    {@render children()}
</main>

<footer class="border-t border-outline-variant">
    <div
        class="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-sm text-on-surface-variant sm:px-6"
    >
        <span>MIT licensed. Built with sv5ui, Tiptap 3 and ProseMirror.</span>
        <a
            href="https://github.com/ndlabdev/sv5ui-editor/blob/main/CHANGELOG.md"
            class="hover:text-on-surface"
        >
            Changelog
        </a>
    </div>
</footer>
