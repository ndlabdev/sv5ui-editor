# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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

[Unreleased]: https://github.com/ndlabdev/sv5ui-editor/compare/v1.0.0-rc.2...HEAD
[1.0.0-rc.2]: https://github.com/ndlabdev/sv5ui-editor/compare/v1.0.0-rc.1...v1.0.0-rc.2
[1.0.0-rc.1]: https://github.com/ndlabdev/sv5ui-editor/releases/tag/v1.0.0-rc.1
