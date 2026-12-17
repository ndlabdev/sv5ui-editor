/**
 * @sv5ui/editor: rich-text WYSIWYG for sv5ui, built on Tiptap 3 and ProseMirror.
 *
 * ## Installation
 *
 * ```bash
 * pnpm add sv5ui @sv5ui/editor
 * ```
 *
 * Tiptap ships with this package as a regular dependency, so there is nothing
 * else to install. Import the editor theme after the sv5ui theme, so Tailwind
 * generates the classes the editor uses:
 *
 * ```css
 * @import 'sv5ui/theme.css';
 * @import '@sv5ui/editor/theme.css';
 * ```
 *
 * Do not add `@tiptap/core` or `@tiptap/pm` to the app. Custom extensions
 * import them from `@sv5ui/editor/tiptap` and `@sv5ui/editor/tiptap/pm/*`, so
 * they run on the same Tiptap and ProseMirror instance as the editor.
 *
 * Tables (`tables`) and markdown output (`output="markdown"`) load on demand
 * through dynamic `import()`, so the bundler splits them out of the base
 * editor chunk when they are not used.
 *
 * ## Usage
 *
 * ```svelte
 * <script lang="ts">
 *   import { Editor, type EditorApi } from '@sv5ui/editor'
 *   let value = $state('<p>Hello</p>')
 *   let api = $state<EditorApi>()
 * </script>
 *
 * <Editor bind:value bind:api placeholder="Write something…" />
 * ```
 *
 * See {@link EditorProps} for every option.
 */

export { default as Editor } from './Editor.svelte'
export { buildDefaultSlashCommands } from './editor.slash.svelte.js'
export type {
    EditorProps,
    EditorApi,
    EditorJSON,
    EditorReactiveState,
    EditorImageCropOptions,
    MentionItem,
    SlashCommand,
    ToolbarAction
} from './editor.types.js'
