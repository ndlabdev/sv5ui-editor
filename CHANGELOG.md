# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0-rc.1] - 2026-12-17

### Added

- The Editor from `sv5ui/editor` as its own package, with its history kept. Props, events, snippets, `ui` slots, exported types and class names are unchanged. ([ndlabdev/sv5ui#240](https://github.com/ndlabdev/sv5ui/issues/240))
- Tiptap 3.35 as a regular dependency instead of 18 peer dependencies the app installs by hand. The set is 13 Tiptap packages: `@tiptap/extensions` replaces the character count and placeholder packages, and `@tiptap/extension-table` replaces the table row, cell and header packages.
- `@sv5ui/editor/tiptap` and `@sv5ui/editor/tiptap/pm/*` re-export Tiptap and ProseMirror for custom extensions.
- `@sv5ui/editor/theme.css` registers the editor's classes with Tailwind.
- `valibot` is a dependency, so the link, image and YouTube dialogs no longer depend on the app installing it.

[Unreleased]: https://github.com/ndlabdev/sv5ui-editor/compare/v1.0.0-rc.1...HEAD
[1.0.0-rc.1]: https://github.com/ndlabdev/sv5ui-editor/releases/tag/v1.0.0-rc.1
