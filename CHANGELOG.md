# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- The `sv5ui` peer range starts at `^2.13.0`, the first version with `registerIcons`. 3.0.0 and its prereleases are still accepted.

### Fixed

- Toolbar, slash menu and dialog icons are part of the package, so they are in the server HTML and on the first paint. Before, they loaded from the Iconify API after hydration, which made them pop in and left them out offline.
- Picking a slash command or a mention after typing part of its name removes what was typed. Before, only the `/` or `@` was removed, so `/quote` left "quote" in the text and `@bob` became "@Bob bob". ([#21](https://github.com/ndlabdev/sv5ui-editor/issues/21))
- Markdown output keeps the name of a mention and the address of a YouTube video. They were written as `[mention]` and `[youtube]`. A mention is now the text it shows, such as `@Bob`, and a video is a link. A mention alone in a table cell is kept too; the cell was left empty, also with `markdownAllowHtml`. ([#22](https://github.com/ndlabdev/sv5ui-editor/issues/22))
- Markdown output keeps every table. A table without a header row, with merged cells or with several blocks in a cell was written as `[table]` and its content was lost. It is now a markdown table: an empty header row is added when there is none, merged cells are split with the content in the first one, and the blocks of a cell share one line. With `markdownAllowHtml` these tables are still written as HTML. ([#25](https://github.com/ndlabdev/sv5ui-editor/issues/25))
- A `|` in a table cell no longer cuts the cell when the markdown is loaded again, and an image in a cell is no longer left out. Both also happened with `markdownAllowHtml`. ([#25](https://github.com/ndlabdev/sv5ui-editor/issues/25))
- An image in markdown output is followed by a blank line. The next block was written on the same line, so a heading after an image came back as plain text. ([#25](https://github.com/ndlabdev/sv5ui-editor/issues/25))
- Markdown output keeps text that looks like an HTML entity: `&amp;` typed in the editor came back as `&`. The alt text of an image keeps characters such as `]` and `*`, which were dropped when the markdown was loaded again. A bare link with a `~` or `*` in its address is no longer broken by an added backslash. ([#27](https://github.com/ndlabdev/sv5ui-editor/issues/27))
- A YouTube video starts at the time in its link, such as `?t=30` or `&t=1m30s`. The time was ignored, and `start` was ignored too for a `youtu.be` address. The time is also kept when the HTML is loaded again. ([#28](https://github.com/ndlabdev/sv5ui-editor/issues/28))

## [1.0.0-rc.3] - 2026-12-23

### Changed

- **Upgrade note:** tables, markdown output and the drag handle no longer install with the editor. Their packages (`@tiptap/extension-table`, `tiptap-markdown`, and `@tiptap/extension-drag-handle` with its Yjs peers) are optional peer dependencies, which takes about 15 MB off an install that does not use them. Apps that use `tables`, `output="markdown"` or `dragHandle` run `npx @sv5ui/editor add` once. Props and output are unchanged. ([#6](https://github.com/ndlabdev/sv5ui-editor/issues/6))
- The drag handle, mentions, slash commands and the bubble menu load on demand, like tables and markdown already did. An editor without them ships about 64 KB gzip less JavaScript; the drag handle alone pulled in Yjs for every app. ([#6](https://github.com/ndlabdev/sv5ui-editor/issues/6))
- Toolbar actions that cannot run, such as `undo` with no history, use `aria-disabled` instead of `disabled`, so keyboard and screen reader users can still reach them. Styles that target `disabled:` on `toolbarButton` should also target `aria-disabled:`. The whole toolbar still uses `disabled` when the editor is `disabled` or `readonly`. ([#10](https://github.com/ndlabdev/sv5ui-editor/issues/10))
- A bound JSON `value` that is changed in place, such as `value.content[0] = ...`, no longer updates the editor. Assign a new document instead, or call `api.setValue`. Reassigning `value` works as before. This is what makes the JSON typing fix possible. ([#11](https://github.com/ndlabdev/sv5ui-editor/issues/11))

### Added

- `npx @sv5ui/editor add` installs the packages for optional features, from a checklist or by name (`tables`, `markdown`, `drag-handle`, `--all`). It detects the package manager from the lockfile and pins Tiptap packages to the version of the editor installed in the app. `npx @sv5ui/editor list` shows what is installed and flags Tiptap packages that no longer match the editor. ([#6](https://github.com/ndlabdev/sv5ui-editor/issues/6))
- A feature whose packages are missing is skipped with a console error that names the command to run, and the editor still mounts. The table button and table commands disappear or do nothing. A markdown editor stays read-only, so it never writes HTML into a markdown value. ([#6](https://github.com/ndlabdev/sv5ui-editor/issues/6))

### Fixed

- Images whose `src` is not `http(s)`, relative or a raster `data:image/*` URI are dropped wherever content enters the editor: the initial `value`, `api.setValue`, `api.insert`, paste, drop, and HTML or JSON alike. Before, only uploads were checked, so `<img src="javascript:...">` or an SVG data URI loaded through `value` or a paste stayed in the output. ([#8](https://github.com/ndlabdev/sv5ui-editor/issues/8))
- The `sv5ui` peer range is `^2.12.0 || ^3.0.0-0`, so the sv5ui 3.0.0 release candidates install without a peer conflict. `^3.0.0` alone rejected them. ([#12](https://github.com/ndlabdev/sv5ui-editor/issues/12))
- The table size picker works with the keyboard. It takes focus when it opens and is a single tab stop: arrow keys change the size, Home and End jump within a row, Page Up and Page Down jump within a column, and Enter or Space inserts the table. Escape closes it and returns focus to the table button, and it also closes when focus leaves it. Each cell's name ("Insert 2×3 table") announces the size. Before, cells only reacted to the mouse and all 64 were in the tab order. ([#9](https://github.com/ndlabdev/sv5ui-editor/issues/9))
- The toolbar is one tab stop instead of 31. Each button's tooltip wrapper was also a tab stop, and every button was its own. Left and Right arrows now move between buttons and wrap, Home and End jump to the ends, Tab returns to the last button used, Alt+F10 moves from the content to the toolbar and Escape goes back. With sv5ui 2.12.1 or later, each button is also described by its tooltip, keyboard shortcut included. ([#10](https://github.com/ndlabdev/sv5ui-editor/issues/10))
- Typing in a long document with `output="json"` and a bound `value` is no longer slow. After each keystroke the editor serialized the document again and compared it with `JSON.stringify` through Svelte's deep state proxy of `value`, which took about 65 ms per keystroke on a 2000 paragraph document. It now remembers the value it emitted and skips the comparison, which brings JSON typing from about 92 ms to 17 ms per keystroke, below HTML. ([#11](https://github.com/ndlabdev/sv5ui-editor/issues/11))

## [1.0.0-rc.2] - 2026-12-18

### Fixed

- The Editor is one textbox with an accessible name. Inside a `FormField` the label names it and focuses it when clicked, `aria-label`, `aria-labelledby` and `aria-describedby` on `<Editor>` reach the editable element instead of the root, and the readonly, disabled and invalid states sit on that same element. ([#3](https://github.com/ndlabdev/sv5ui-editor/issues/3))
- `api.run('link')`, `api.run('image')` and `api.run('youtube')` open the Editor's dialogs, with URL validation and `onImageUpload`, instead of the browser's `prompt()`.
- Image and YouTube commands from `buildDefaultSlashCommands`, spread into `slashCommands`, use the same dialogs, and the Image command uploads through `onImageUpload` when it is set.
- `api.setValue` updates the bound `value`, so a form bound to it no longer submits the old content. It still does not fire `onValueChange`.
- Clicking Insert right after fixing an invalid URL in the link, image or YouTube dialog confirms it. The error line used to vanish on mousedown, so the click landed beside the button.
- A failure to load the table or markdown extensions is logged instead of leaving an unhandled promise rejection.
- A sticky toolbar keeps its top border once the Editor's own border has scrolled out of view.
- Images can have alt text. The URL and crop dialogs ask for it, and with an image selected the image button edits its alt text.
- YouTube embeds have a `title` for screen readers, taken from a new field in the YouTube dialog and kept when saved content is loaded again. The saved iframe no longer carries the player options as invalid attributes (`autoplay="false"`, `loop`, `rel` and others).

## [1.0.0-rc.1] - 2026-12-17

### Added

- The Editor from `sv5ui/editor` as its own package, with its history kept. Props, events, snippets, `ui` slots, exported types and class names are unchanged. ([ndlabdev/sv5ui#240](https://github.com/ndlabdev/sv5ui/issues/240))
- Tiptap 3.35 as a regular dependency instead of 18 peer dependencies the app installs by hand. The set is 13 Tiptap packages: `@tiptap/extensions` replaces the character count and placeholder packages, and `@tiptap/extension-table` replaces the table row, cell and header packages.
- `@sv5ui/editor/tiptap` and `@sv5ui/editor/tiptap/pm/*` re-export Tiptap and ProseMirror for custom extensions.
- `@sv5ui/editor/theme.css` registers the editor's classes with Tailwind.
- `valibot` is a dependency, so the link, image and YouTube dialogs no longer depend on the app installing it.

[Unreleased]: https://github.com/ndlabdev/sv5ui-editor/compare/v1.0.0-rc.3...HEAD
[1.0.0-rc.3]: https://github.com/ndlabdev/sv5ui-editor/compare/v1.0.0-rc.2...v1.0.0-rc.3
[1.0.0-rc.2]: https://github.com/ndlabdev/sv5ui-editor/compare/v1.0.0-rc.1...v1.0.0-rc.2
[1.0.0-rc.1]: https://github.com/ndlabdev/sv5ui-editor/releases/tag/v1.0.0-rc.1
