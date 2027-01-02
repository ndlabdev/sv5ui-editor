<h1 align="center">@sv5ui/editor</h1>

<p align="center">
  <strong>A rich-text WYSIWYG editor for Svelte 5.</strong><br/>
  Built on Tiptap 3 and ProseMirror, styled and configured like every other
  <a href="https://github.com/ndlabdev/sv5ui">sv5ui</a> component.
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/@sv5ui/editor"><img src="https://img.shields.io/npm/v/@sv5ui/editor/next?style=flat-square&colorA=18181b&colorB=ff3e00&label=npm%40next" alt="npm version" /></a>
  <a href="https://www.npmjs.com/package/@sv5ui/editor"><img src="https://img.shields.io/npm/dm/@sv5ui/editor?style=flat-square&colorA=18181b&colorB=ff3e00" alt="npm downloads" /></a>
  <a href="https://github.com/ndlabdev/sv5ui-editor/blob/main/LICENSE"><img src="https://img.shields.io/npm/l/@sv5ui/editor?style=flat-square&colorA=18181b&colorB=ff3e00" alt="license" /></a>
  <a href="https://ko-fi.com/ndlabdev"><img src="https://img.shields.io/badge/Ko--fi-donate-x?style=flat-square&colorA=18181b&colorB=ff3e00&logo=kofi&logoColor=white" alt="donate on Ko-fi" /></a>
</p>

<p align="center">
  <a href="#quick-start"><strong>Quick start</strong></a> &middot;
  <a href="#features"><strong>Features</strong></a> &middot;
  <a href="#api"><strong>API</strong></a> &middot;
  <a href="#moving-from-sv5uieditor"><strong>Upgrading</strong></a> &middot;
  <a href="https://github.com/ndlabdev/sv5ui-editor/blob/main/CHANGELOG.md"><strong>Changelog</strong></a> &middot;
  <a href="https://github.com/ndlabdev/sv5ui-editor/issues"><strong>Issues</strong></a>
</p>

---

The editor used to ship inside `sv5ui` as `sv5ui/editor`, with every Tiptap
package as an optional peer dependency the app had to install and keep in
step. This package brings its own tested Tiptap set, so the app installs one
package and gets one copy of ProseMirror.

Every prop, method and type carries its own documentation, so your editor
shows the detail on hover. This file is the map.

> [!NOTE]
> `@sv5ui/editor` is a release candidate, published under the `next` tag until
> 1.0.0. Its API is the one `sv5ui/editor` has shipped in sv5ui 2.x.

## Requirements

| Package       | Version                                             |
| ------------- | --------------------------------------------------- |
| `sv5ui`       | `^2.13.0` or `^3.0.0-0`, 3.0.0 prereleases included |
| `svelte`      | `^5.33.0`                                           |
| `tailwindcss` | `^4.0.0`                                            |
| Tiptap        | Included, tested on 3.35                            |

Tables, markdown output and the drag handle need packages that are not
installed with the editor. See [Optional features](#optional-features).

The app must already have sv5ui set up, with its theme imported. See the
[sv5ui installation guide](https://github.com/ndlabdev/sv5ui#quick-start).

## Quick start

```bash
pnpm add sv5ui @sv5ui/editor@next
# npm install sv5ui @sv5ui/editor@next
# yarn add sv5ui @sv5ui/editor@next
# bun add sv5ui @sv5ui/editor@next
```

Import the editor theme after the sv5ui theme, so Tailwind generates the
classes the editor uses:

```css
@import 'tailwindcss';
@import 'sv5ui/theme.css';
@import '@sv5ui/editor/theme.css';
```

Then render it:

```svelte
<script lang="ts">
    import { Editor, type EditorApi } from '@sv5ui/editor'

    let value = $state('<p>Hello</p>')
    let api = $state<EditorApi>()
</script>

<Editor bind:value bind:api placeholder="Write something…" />
```

## Features

Everything beyond the basic toolbar is off by default. Turn on what you need:

```svelte
<Editor
    bind:value
    bubbleMenu
    slash
    tables
    youtube
    dragHandle
    image
    imageCrop
    onImageUpload={upload}
    onMention={findUsers}
    showCount
    maxLength={5000}
/>
```

| Feature           | Prop                               | What it adds                                                                       |
| ----------------- | ---------------------------------- | ---------------------------------------------------------------------------------- |
| Toolbar           | `toolbar` (on by default)          | Formatting buttons; pass an array to pick and order them                           |
| Sticky toolbar    | `stickyToolbar`                    | Keeps the toolbar visible while the page scrolls                                   |
| Bubble menu       | `bubbleMenu`                       | A floating format menu over the selected text                                      |
| Slash commands    | `slash`, `slashCommands`           | A `/` command palette for blocks; see [Slash commands](#slash-commands)            |
| Mentions          | `onMention`, `mentionTrigger`      | An `@` suggestion popup fed by your async lookup                                   |
| Images            | `image`, `onImageUpload`           | Insert by URL, or upload from the picker, a paste or a drop                        |
| Image crop        | `imageCrop`                        | A crop dialog before upload (needs `onImageUpload`)                                |
| Tables            | `tables`                           | A rows × columns picker, mouse or keyboard; [optional install](#optional-features) |
| YouTube           | `youtube`                          | Responsive video embeds from a URL                                                 |
| Drag handle       | `dragHandle`                       | Reorder blocks by drag and drop; [optional install](#optional-features)            |
| Character count   | `showCount`, `maxLength`           | A character and word counter in the footer; `maxLength` is a hard limit            |
| Output formats    | `output`                           | `'html'` (default), `'json'` or `'markdown'` (optional install)                    |
| Headings          | `headingLevels`                    | Which heading levels are allowed (default `[1, 2, 3]`)                             |
| Links             | `autolink`, `linkOpenInNewTab`     | Turn typed URLs into links; open links in a new tab (both on by default)           |
| Read-only, locked | `readonly`, `disabled`             | View-only content, or a fully disabled field                                       |
| Autofocus         | `autofocus`                        | `true`, `'start'`, `'end'` or a document position                                  |
| Form integration  | inside `<FormField>`               | Picks up the field's `id`, `name` and error state                                  |
| Custom extensions | `extensions`, `extensionsOverride` | Add Tiptap extensions, or replace the built-in set                                 |

Tables, markdown, the drag handle, mentions, slash commands and the bubble
menu are loaded through dynamic `import()`, so the bundler splits them out of
the base editor chunk when an editor does not use them.

### Toolbar

`toolbar={true}` shows the default set. Pass an array to choose the buttons,
with `'|'` as a separator:

```svelte
<Editor
    bind:value
    toolbar={[
        'bold',
        'italic',
        'underline',
        '|',
        'h1',
        'h2',
        '|',
        'link',
        'unlink',
        '|',
        'undo',
        'redo'
    ]}
/>
```

The available actions are `bold`, `italic`, `underline`, `strike`, `code`,
`h1`, `h2`, `h3`, `paragraph`, `bulletList`, `orderedList`, `blockquote`,
`codeBlock`, `horizontalRule`, `link`, `unlink`, `alignLeft`, `alignCenter`,
`alignRight`, `alignJustify`, `undo`, `redo`, `clearFormatting`, `image`,
`table` and `youtube`. The last three only work when their feature prop is on.

The toolbar follows the ARIA toolbar pattern. It is one tab stop: Left and
Right arrows move between buttons and wrap, Home and End jump to the ends, and
Tab comes back to the last button used. Alt+F10 moves from the content to the
toolbar and Escape goes back. Actions that cannot run, such as `undo` with no
history, are `aria-disabled` and stay focusable. A `toolbarSlot` toolbar keeps
its own keyboard handling.

To draw the toolbar yourself, pass the `toolbarSlot` snippet. It receives the
reactive `state` and the `api`:

```svelte
<Editor bind:value>
    {#snippet toolbarSlot({ state, api })}
        <button aria-pressed={state.active.bold} onclick={() => api.run('bold')}>Bold</button>
        <button disabled={!state.can.undo} onclick={() => api.run('undo')}>Undo</button>
    {/snippet}
</Editor>
```

`bubbleMenuSlot` works the same way for the bubble menu.

### Slash commands

`slash` turns on the built-in commands: text, headings, lists, blockquote,
code block and divider, plus image, table and YouTube when those features are
on. `slashCommands` replaces the list. To extend it instead, spread the
defaults:

```ts
import { buildDefaultSlashCommands, type SlashCommand } from '@sv5ui/editor'

const slashCommands: SlashCommand[] = [
    ...buildDefaultSlashCommands({ tables: true }),
    {
        id: 'today',
        label: 'Today',
        description: "Insert today's date",
        icon: 'lucide:calendar',
        keywords: ['date'],
        run: ({ editor }) =>
            editor.chain().focus().insertContent(new Date().toLocaleDateString()).run()
    }
]
```

`slashTrigger` changes the `/` character.

### Mentions

```svelte
<script lang="ts">
    import { Editor, type MentionItem } from '@sv5ui/editor'

    let value = $state('')

    async function findUsers(query: string): Promise<MentionItem[]> {
        const res = await fetch(`/api/users?q=${encodeURIComponent(query)}`)
        return res.json()
    }
</script>

<Editor bind:value onMention={findUsers} />
```

Each `MentionItem` has an `id` and a `label`, and may carry an `avatar` URL and
free-form `data`. `mentionTrigger` changes the `@` character.

### Images

Without `onImageUpload`, the image button asks for a URL. With it, the picker,
a paste and a drop all upload the file through your handler, which returns the
URL to insert:

```svelte
<Editor
    bind:value
    image
    imageCrop={{ aspect: 16 / 9, output: { type: 'image/webp', maxWidth: 1600 } }}
    onImageUpload={async (file) => {
        const body = new FormData()
        body.append('file', file)
        const res = await fetch('/api/upload', { method: 'POST', body })
        return (await res.json()).url
    }}
    onImageUploadError={(error) => (uploadError = String(error))}
/>
```

The returned URL is checked before it is inserted: relative, `http(s)` and
raster `data:image/*` URLs pass; `javascript:`, `data:text/*` and
`data:image/svg+xml` are rejected. `imageCrop` applies only to uploaded files,
not to images inserted by URL. Without `onImageUploadError`, a failed upload is
logged to the console.

Every image can carry alt text. The URL dialog and the crop dialog ask for it
when the image goes in, and with an image selected the image button edits its
alt text instead of inserting a new one. Leave it empty only for decorative
images.

YouTube embeds ask for a title, which screen readers announce for the frame; it
falls back to "YouTube video". The saved iframe carries only `src`, `width`,
`height`, `title`, `class` and `allowfullscreen`.

### Optional features

Three features need packages that most apps never use, so they are not
installed with the editor:

| Feature     | Prop                | Packages                                                       | Bundle cost |
| ----------- | ------------------- | -------------------------------------------------------------- | ----------- |
| Tables      | `tables`            | `@tiptap/extension-table`                                      | ~5 KB gzip  |
| Markdown    | `output="markdown"` | `tiptap-markdown`                                              | ~58 KB gzip |
| Drag handle | `dragHandle`        | `@tiptap/extension-drag-handle` and its Yjs peers (6 packages) | ~48 KB gzip |

Install the ones you need with the CLI that ships with the editor. Run it from
the root of the app, after `@sv5ui/editor` itself is installed, and tick the
features:

```bash
npx @sv5ui/editor add
```

Or name them, which also works in CI:

```bash
npx @sv5ui/editor add tables markdown drag-handle
npx @sv5ui/editor add --all
npx @sv5ui/editor list     # what is installed, and what no longer matches
```

The CLI picks the package manager from the lockfile (`--pm` overrides it) and
installs the Tiptap packages at the exact version the editor runs on, so the
app keeps a single Tiptap and ProseMirror. `--dry-run` prints the command
without running it. Run `add` again after upgrading `@sv5ui/editor` to bring
the feature packages in line; `list` names any Tiptap package that no longer
matches the editor.

When a feature is turned on but its packages are missing, the editor skips it,
logs the command that installs it, and still mounts. The table button is left
out of the toolbar. A markdown editor stays read-only, so it never writes HTML
into a value the app stores as markdown.

### Output formats

`output` decides the type of `value` and of `onValueChange`'s argument:

| `output`     | `value` type          |
| ------------ | --------------------- |
| `'html'`     | `string` of HTML      |
| `'json'`     | `EditorJSON` document |
| `'markdown'` | `string` of markdown  |

`output` is read once, when the editor mounts. To switch formats on a live
editor, re-key it with `{#key output}`. In markdown, raw HTML is escaped on
output and stripped on input unless you set `markdownAllowHtml`.

With `output="json"`, load new content by assigning a new document to `value`
(or calling `api.setValue`). Changing the bound document in place, such as
`value.content[0] = ...`, is not picked up: the editor only compares the
document when `value` changes identity, which keeps typing fast in long
documents.

Markdown needs `tiptap-markdown`: run `npx @sv5ui/editor add markdown`.

Markdown has no syntax for some of what the editor holds, so without
`markdownAllowHtml` that part is written as the closest plain markdown and comes
back as such when the value is loaded again:

| In the editor                | In the markdown                                                |
| ---------------------------- | -------------------------------------------------------------- |
| Mention                      | The text it shows, such as `@Bob`. The `id` is not kept        |
| YouTube video                | A link to the video, with the title of the video if it has one |
| Table without a header row   | The same table under an empty header row, which markdown needs |
| Merged table cells           | Separate cells: the first one has the content                  |
| Blocks in a table cell       | One line of text. A list or a line break becomes spaces        |
| Underline and text alignment | Left out                                                       |

When the app has to know who was mentioned, to show the video again or to keep
merged cells, use `output="json"` or `output="html"`. With `markdownAllowHtml`,
a table that markdown cannot hold is written as HTML and comes back unchanged.

`api.getValue(format)` reads the content as HTML or JSON whatever `output` is. Markdown needs `output="markdown"`, since that is what loads the markdown extension; otherwise `getValue('markdown')` returns HTML.

> [!IMPORTANT]
> The editor schema drops unknown tags, attributes and event handlers, links
> keep only safe protocols, and images keep only `http(s)`, relative and raster
> `data:image/*` sources, from any route. The output is still not sanitized. Run the HTML through a sanitizer such as DOMPurify
> before rendering it as raw markup anywhere else.

### Forms

Inside an sv5ui `<FormField>`, the editor takes the field's `id` and `name`,
reports input, focus and blur to the form so validation runs as it does for
`<Input>`, and turns to the `error` color while the field has an error:

```svelte
<Form {schema} {state} onsubmit={save}>
    <FormField name="body" label="Body">
        <Editor bind:value={state.body} />
    </FormField>
</Form>
```

The editor is not a native form control and adds no hidden input, so a plain
`<form method="post">` does not submit its content. Bind `value` and send it
yourself.

## Styling

`size` (`'sm'`, `'md'`, `'lg'`) sets the toolbar button size, text size and
padding. `color` sets the focus ring: `primary` (default), `secondary`,
`tertiary`, `success`, `warning`, `error`, `info` or `surface`.

`class` styles the root element. `ui` styles the inner slots: `root`,
`toolbar`, `toolbarButton`, `toolbarSeparator`, `content`, `footer`,
`countLabel` and `bubbleMenu`.

```svelte
<Editor bind:value size="lg" color="secondary" ui={{ content: 'min-h-80' }} />
```

App-wide defaults go through `defineConfig` from `sv5ui`, as for any sv5ui
component:

```ts
import { defineConfig } from 'sv5ui'

defineConfig({
    editor: {
        defaultVariants: { size: 'sm' },
        slots: { toolbar: 'bg-surface-container' }
    }
})
```

The `header` snippet renders between the toolbar and the content. The `footer`
snippet replaces the character count footer.

## API

`bind:api` gives you an `EditorApi`:

| Member              | Description                                                                        |
| ------------------- | ---------------------------------------------------------------------------------- |
| `focus(position?)`  | Focus the editor, optionally at `'start'`, `'end'` or a position                   |
| `run(action)`       | Run any toolbar action, such as `api.run('bold')`                                  |
| `getValue(format?)` | Read the content as `'html'` or `'json'`, or `'markdown'` with `output="markdown"` |
| `setValue(value)`   | Replace the content and the bound `value`, without firing `onValueChange`          |
| `clear()`           | Empty the editor                                                                   |
| `insert(content)`   | Insert HTML or `EditorJSON` at the cursor                                          |
| `state`             | Reactive state: `active`, `can`, `charCount`, `wordCount`, `isEmpty`, `isFocused`  |
| `editor`            | The underlying Tiptap `Editor`, or `null` before mount                             |

`bind:ref` gives you the root element. `onValueChange`, `onFocus` and `onBlur`
fire on the matching events.

Exported types: `EditorProps`, `EditorApi`, `EditorJSON`,
`EditorReactiveState`, `EditorImageCropOptions`, `MentionItem`, `SlashCommand`
and `ToolbarAction`.

## Custom extensions

Import Tiptap and ProseMirror from this package, not from `@tiptap/*`
directly:

```ts
import { Extension } from '@sv5ui/editor/tiptap'
import { Plugin, PluginKey } from '@sv5ui/editor/tiptap/pm/state'

export const Tracker = Extension.create({
    name: 'tracker',
    addProseMirrorPlugins() {
        return [new Plugin({ key: new PluginKey('tracker') })]
    }
})
```

```svelte
<Editor bind:value extensions={[Tracker]} />
```

`@sv5ui/editor/tiptap` re-exports `@tiptap/core`.
`@sv5ui/editor/tiptap/pm/<module>` re-exports `@tiptap/pm/<module>` for
`state`, `view`, `model`, `transform`, `commands` and `keymap`.

`extensions` adds to the built-in set. `extensionsOverride` replaces it, and
then `headingLevels`, `autolink`, `placeholder` and the other feature props no
longer apply.

### Official Tiptap extensions

To use an official Tiptap extension this package does not include, install it
at the same Tiptap version the editor uses. Tiptap packages pin their peers to
an exact version, so a mismatch installs a second `@tiptap/core`:

```bash
pnpm why @tiptap/core    # shows the version the editor uses
pnpm add @tiptap/extension-highlight@<that version>
```

## Moving from `sv5ui/editor`

`sv5ui/editor` keeps working through sv5ui 2.x and is removed in 3.0.0. To
move:

1. Remove the Tiptap packages from the app, and `tiptap-markdown` unless the
   app uses it on its own:

    ```bash
    pnpm remove @tiptap/core @tiptap/pm @tiptap/starter-kit @tiptap/suggestion \
      @tiptap/extension-bubble-menu @tiptap/extension-character-count \
      @tiptap/extension-drag-handle @tiptap/extension-image @tiptap/extension-mention \
      @tiptap/extension-placeholder @tiptap/extension-table @tiptap/extension-table-cell \
      @tiptap/extension-table-header @tiptap/extension-table-row \
      @tiptap/extension-text-align @tiptap/extension-typography \
      @tiptap/extension-youtube tiptap-markdown
    pnpm add @sv5ui/editor@next
    ```

    With npm or yarn, use `npm uninstall` or `yarn remove` with the same list.
    `valibot` can go too if the app installed it only for the editor.

2. Change the imports:

    ```diff
    - import { Editor, type EditorApi } from 'sv5ui/editor'
    + import { Editor, type EditorApi } from '@sv5ui/editor'

    - import { Extension } from '@tiptap/core'
    + import { Extension } from '@sv5ui/editor/tiptap'
    ```

3. Add the theme import from [Quick start](#quick-start).

4. If the app uses `tables`, `dragHandle` or `output="markdown"`, install
   their packages again through the CLI, at the version the editor runs on:

    ```bash
    npx @sv5ui/editor add tables drag-handle markdown
    ```

Props, events, snippets, `ui` slots, exported types, the `defineConfig` key
`editor` and the `sv5ui-editor-*` class names are unchanged.

## Troubleshooting

**The editor renders without styles.** The theme import is missing, or it
comes before `sv5ui/theme.css`. Add `@import '@sv5ui/editor/theme.css';` after
it.

**`RangeError: Adding different instances of a keyed plugin`, or an extension
silently does nothing.** The app has a second copy of `@tiptap/core` or
`@tiptap/pm`, usually left over from `sv5ui/editor` or pulled in by an
extension at another version. `pnpm why @tiptap/core` should list one version.
Remove the app's own Tiptap packages and import from `@sv5ui/editor/tiptap`
instead.

**Changing `output` does nothing.** It is read once at mount. Wrap the editor
in `{#key output}`.

**The console says a feature "did not load and is skipped".** Its packages
are not installed. Run the `npx @sv5ui/editor add` command from the message.

## Tiptap versions

Tiptap is a regular dependency with a caret range, so patch and minor releases
reach the app through its lockfile. A scheduled CI job runs the type check and
the editor tests against the latest Tiptap every week, so a breaking upstream
release shows up before it reaches a published version.

The optional feature packages live in the app, not in the editor. After
upgrading `@sv5ui/editor`, run `npx @sv5ui/editor add` again so they match its
Tiptap version.

## Contributing

```bash
pnpm install
pnpm dev        # playground
pnpm check      # svelte-check
pnpm lint       # prettier + eslint
pnpm test       # vitest in a real browser (Playwright)
pnpm build      # package + publint
```

The first test run needs the Playwright browser:
`pnpm exec playwright install --only-shell chromium`.

## Support

If the editor saves you time, you can support its development on
[Ko-fi](https://ko-fi.com/ndlabdev).

## License

[MIT](./LICENSE)
