<script lang="ts" module>
    import type { EditorProps } from './editor.types.js'

    export type Props = EditorProps
</script>

<script lang="ts">
    import { Editor, type AnyExtension } from '@tiptap/core'
    import BubbleMenuExt from '@tiptap/extension-bubble-menu'
    import { untrack } from 'svelte'
    import { editorVariants, editorDefaults } from './editor.variants.js'
    import { Icon, Tooltip, getComponentConfig, useFormField, useFormFieldEmit } from 'sv5ui'
    import { TOOLBAR_ACTIONS, DEFAULT_TOOLBAR, type ToolbarActionDef } from './editor.toolbar.js'
    import { buildExtensions, YOUTUBE_FALLBACK_TITLE } from './editor.extensions.js'
    import { buildMentionSuggestion } from './editor.suggestion.js'
    import { buildDefaultSlashCommands } from './editor.slash.svelte.js'
    import { registerEditorHost } from './editor.host.js'
    import type {
        EditorApi,
        EditorJSON,
        EditorReactiveState,
        ToolbarAction
    } from './editor.types.js'
    import EditorUrlPrompt from './EditorUrlPrompt.svelte'
    import type { UrlPromptResult } from './EditorUrlPrompt.svelte'
    import EditorImageCropDialog from './EditorImageCropDialog.svelte'
    import type { CroppedImage } from './EditorImageCropDialog.svelte'
    import {
        httpUrlSchema,
        youtubeUrlSchema,
        isSafeImageSrc,
        type UrlSchema
    } from './editor.schemas.js'

    const config = getComponentConfig('editor', editorDefaults)

    let {
        ref = $bindable(null),
        api = $bindable(),
        value = $bindable(),
        output = 'html',
        placeholder,
        id,
        name,
        onValueChange,
        onFocus,
        onBlur,
        readonly = false,
        disabled = false,
        autofocus = false,
        maxLength,
        showCount = false,
        toolbar = true,
        stickyToolbar = false,
        bubbleMenu = false,
        headingLevels = [1, 2, 3],
        autolink = true,
        linkOpenInNewTab = true,
        markdownAllowHtml = false,
        image = false,
        imageCrop = false,
        onImageUpload,
        onImageUploadError,
        tables = false,
        onMention,
        mentionTrigger = '@',
        slash = false,
        slashCommands,
        slashTrigger = '/',
        youtube = false,
        dragHandle = false,
        extensions: extraExtensions,
        extensionsOverride,
        size = config.defaultVariants.size ?? 'md',
        color = config.defaultVariants.color ?? 'primary',
        class: className,
        ui,
        toolbarSlot,
        bubbleMenuSlot,
        header,
        footer,
        'aria-label': ariaLabel,
        'aria-labelledby': ariaLabelledBy,
        'aria-describedby': ariaDescribedByProp,
        ...restProps
    }: Props = $props()

    const formFieldContext = useFormField()
    const emit = useFormFieldEmit()

    const resolvedOutput = untrack(() => output)

    function getMarkdownStorage(ed: Editor): { getMarkdown?: () => string } | undefined {
        return (ed.storage as unknown as Record<string, unknown>).markdown as
            { getMarkdown?: () => string } | undefined
    }

    const hasError = $derived(
        formFieldContext?.error !== undefined && formFieldContext?.error !== false
    )
    const resolvedColor = $derived(hasError ? 'error' : color)
    const resolvedId = $derived(id ?? formFieldContext?.ariaId)
    const resolvedName = $derived(name ?? formFieldContext?.name)
    const fieldDescribedBy = $derived(
        !formFieldContext
            ? undefined
            : formFieldContext.describedBy !== undefined
              ? formFieldContext.describedBy
              : hasError
                ? `${formFieldContext.ariaId}-error`
                : `${formFieldContext.ariaId}-description ${formFieldContext.ariaId}-help`
    )
    const ariaDescribedBy = $derived.by(() => {
        const ids = [ariaDescribedByProp, fieldDescribedBy]
            .flatMap((list) => list?.split(/\s+/) ?? [])
            .filter(Boolean)
        return ids.length ? [...new Set(ids)].join(' ') : undefined
    })
    const labelledBy = $derived(
        ariaLabel !== undefined || ariaLabelledBy !== undefined
            ? ariaLabelledBy
            : formFieldContext?.labelId
    )
    const editableAttributes = $derived.by(() => {
        const attributes: Record<string, string> = { 'aria-multiline': 'true' }
        if (resolvedId) attributes.id = resolvedId
        if (resolvedName) attributes['data-name'] = resolvedName
        if (ariaLabel) attributes['aria-label'] = ariaLabel
        if (labelledBy) attributes['aria-labelledby'] = labelledBy
        if (ariaDescribedBy) attributes['aria-describedby'] = ariaDescribedBy
        if (hasError) attributes['aria-invalid'] = 'true'
        if (readonly) attributes['aria-readonly'] = 'true'
        if (disabled) attributes['aria-disabled'] = 'true'
        return attributes
    })

    $effect(() => {
        const current = resolvedId
        formFieldContext?.setControlId?.(current, false)
        return () => formFieldContext?.setControlId?.(undefined)
    })

    let contentElement: HTMLDivElement | null = $state(null)
    let bubbleElement: HTMLDivElement | null = $state(null)
    let editor: Editor | null = $state(null)

    let editorState = $state<EditorReactiveState>({
        active: {},
        can: { undo: false, redo: false },
        charCount: 0,
        wordCount: 0,
        isEmpty: true,
        isFocused: false
    })

    function syncState(ed: Editor): void {
        const cc = ed.storage.characterCount
        const can = ed.can()
        editorState = {
            active: {
                bold: ed.isActive('bold'),
                italic: ed.isActive('italic'),
                underline: ed.isActive('underline'),
                strike: ed.isActive('strike'),
                code: ed.isActive('code'),
                h1: ed.isActive('heading', { level: 1 }),
                h2: ed.isActive('heading', { level: 2 }),
                h3: ed.isActive('heading', { level: 3 }),
                paragraph: ed.isActive('paragraph'),
                bulletList: ed.isActive('bulletList'),
                orderedList: ed.isActive('orderedList'),
                blockquote: ed.isActive('blockquote'),
                codeBlock: ed.isActive('codeBlock'),
                link: ed.isActive('link'),
                alignLeft: ed.isActive({ textAlign: 'left' }),
                alignCenter: ed.isActive({ textAlign: 'center' }),
                alignRight: ed.isActive({ textAlign: 'right' }),
                alignJustify: ed.isActive({ textAlign: 'justify' }),
                image: ed.isActive('image'),
                table: ed.isActive('table'),
                youtube: ed.isActive('youtube')
            },
            can: {
                undo: can.undo(),
                redo: can.redo()
            },
            charCount: typeof cc?.characters === 'function' ? cc.characters() : 0,
            wordCount: typeof cc?.words === 'function' ? cc.words() : 0,
            isEmpty: ed.isEmpty,
            isFocused: ed.isFocused
        }
    }

    function serialize(ed: Editor): string | EditorJSON {
        if (resolvedOutput === 'json') return ed.getJSON() as EditorJSON
        if (resolvedOutput === 'markdown') {
            const md = getMarkdownStorage(ed)
            if (md && typeof md.getMarkdown === 'function') {
                return md.getMarkdown()
            }
            return ed.getHTML()
        }
        return ed.getHTML()
    }

    function isContentEqual(a: unknown, b: unknown): boolean {
        if (a === b) return true
        if (typeof a !== typeof b) return false
        if (typeof a === 'string' && typeof b === 'string') return a === b
        try {
            return JSON.stringify(a) === JSON.stringify(b)
        } catch {
            return false
        }
    }

    function resolveSlashCommands() {
        if (slashCommands) return slashCommands
        if (!slash) return undefined
        return buildDefaultSlashCommands({ image, tables, youtube })
    }

    function resolveExtensions(): AnyExtension[] | Promise<AnyExtension[]> {
        if (extensionsOverride) return extensionsOverride
        return buildExtensions({
            headingLevels,
            placeholder,
            autolink,
            linkOpenInNewTab,
            maxLength,
            image,
            tables,
            youtube,
            dragHandle,
            onImageFiles: onImageUpload ? handleImageFiles : undefined,
            markdown: resolvedOutput === 'markdown',
            markdownAllowHtml,
            mentionTrigger,
            mentionSuggestion: onMention
                ? buildMentionSuggestion({ onQuery: onMention })
                : undefined,
            slashCommands: resolveSlashCommands(),
            slashTrigger,
            extra: [
                ...(extraExtensions ?? []),
                ...(bubbleMenu && bubbleElement
                    ? [
                          BubbleMenuExt.configure({
                              element: bubbleElement,
                              options: {
                                  placement: 'top'
                              }
                          })
                      ]
                    : [])
            ]
        })
    }

    let suppressUpdate = false
    let lastEmitted: string | EditorJSON | undefined

    $effect(() => {
        if (!contentElement) return

        const initialContent = untrack(() => value ?? '')
        const initialEditable = untrack(() => !disabled && !readonly)
        const initialAutofocus = untrack(() => autofocus)
        const initialAttrs = untrack(() => editableAttributes)
        const el = contentElement
        const result = untrack(() => resolveExtensions())

        let ed: Editor | null = null
        let cancelled = false

        const create = (exts: AnyExtension[]) => {
            if (cancelled) return
            ed = new Editor({
                element: el,
                extensions: exts,
                content: initialContent,
                editable: initialEditable,
                autofocus: initialAutofocus,
                editorProps: {
                    attributes: initialAttrs
                },
                onCreate: ({ editor: e }) => syncState(e),
                onUpdate: ({ editor: e }) => {
                    syncState(e)
                    if (suppressUpdate) return
                    const serialized = serialize(e)
                    lastEmitted = serialized
                    value = serialized
                    emit.onInput()
                    onValueChange?.(serialized)
                },
                onSelectionUpdate: ({ editor: e }) => syncState(e),
                onFocus: ({ editor: e }) => {
                    syncState(e)
                    emit.onFocus()
                    onFocus?.()
                },
                onBlur: ({ editor: e }) => {
                    syncState(e)
                    emit.onBlur()
                    onBlur?.()
                }
            })
            unregisterHost = registerEditorHost(ed, {
                openLink: openLinkPrompt,
                openImage: openImagePicker,
                openYoutube: openYoutubePrompt
            })
            editor = ed
        }

        let unregisterHost: (() => void) | undefined

        if (result instanceof Promise) {
            result.then(create).catch((error: unknown) => {
                // eslint-disable-next-line no-console
                console.error('[Editor] failed to load extensions', error)
            })
        } else {
            create(result)
        }

        return () => {
            cancelled = true
            unregisterHost?.()
            ed?.destroy()
            editor = null
        }
    })

    $effect(() => {
        if (!editor) return
        const target = !disabled && !readonly
        if (editor.isEditable !== target) {
            editor.setEditable(target)
        }
    })

    $effect(() => {
        const attributes = editableAttributes
        if (!editor) return
        editor.setOptions({ editorProps: { attributes } })
    })

    $effect(() => {
        const labelId = formFieldContext?.labelId
        const ed = editor
        if (!labelId || !ed || !contentElement) return
        const root = contentElement.getRootNode() as Document | ShadowRoot
        const onClick = (event: Event) => {
            if (disabled) return
            const target = event.target as Element | null
            if (target?.closest?.(`[id="${CSS.escape(labelId)}"]`)) ed.commands.focus()
        }
        root.addEventListener('click', onClick)
        return () => root.removeEventListener('click', onClick)
    })

    $effect(() => {
        if (!editor) return
        if (value === undefined) return
        if (typeof value === 'string' && value === lastEmitted) return
        const current = serialize(editor)
        if (isContentEqual(current, value)) return
        suppressUpdate = true
        editor.commands.setContent(value as string | EditorJSON, { emitUpdate: false })
        suppressUpdate = false
        syncState(editor)
    })

    const apiInstance: EditorApi = {
        get editor() {
            return editor
        },
        get state() {
            return editorState
        },
        focus(position) {
            editor?.commands.focus(position)
        },
        run(action) {
            if (!editor) return
            TOOLBAR_ACTIONS[action].run(editor)
        },
        getValue(format) {
            if (!editor) return resolvedOutput === 'json' ? ({} as EditorJSON) : ''
            const fmt = format ?? resolvedOutput
            if (fmt === 'json') return editor.getJSON() as EditorJSON
            if (fmt === 'markdown') {
                const md = getMarkdownStorage(editor)
                if (md && typeof md.getMarkdown === 'function') return md.getMarkdown()
                return editor.getHTML()
            }
            return editor.getHTML()
        },
        setValue(next) {
            if (!editor) return
            suppressUpdate = true
            editor.commands.setContent(next as string | EditorJSON, { emitUpdate: false })
            suppressUpdate = false
            const serialized = serialize(editor)
            lastEmitted = serialized
            value = serialized
            syncState(editor)
        },
        clear() {
            editor?.chain().focus().clearContent().run()
        },
        insert(content) {
            editor
                ?.chain()
                .focus()
                .insertContent(content as string | EditorJSON)
                .run()
        }
    }

    api = apiInstance

    const resolvedToolbar = $derived.by<(ToolbarAction | '|')[]>(() => {
        if (toolbar === false) return []
        if (toolbar === true) return DEFAULT_TOOLBAR
        return toolbar as (ToolbarAction | '|')[]
    })

    const classes = $derived.by(() => {
        const slots = editorVariants({
            size,
            color: resolvedColor,
            sticky: stickyToolbar
        })
        const c = config.slots
        const u = ui ?? {}
        return {
            root: slots.root({ class: [c.root, className, u.root] }),
            toolbar: slots.toolbar({ class: [c.toolbar, u.toolbar] }),
            toolbarButton: slots.toolbarButton({ class: [c.toolbarButton, u.toolbarButton] }),
            toolbarSeparator: slots.toolbarSeparator({
                class: [c.toolbarSeparator, u.toolbarSeparator]
            }),
            content: slots.content({ class: [c.content, u.content] }),
            footer: slots.footer({ class: [c.footer, u.footer] }),
            countLabel: slots.countLabel({ class: [c.countLabel, u.countLabel] }),
            bubbleMenu: slots.bubbleMenu({ class: [c.bubbleMenu, u.bubbleMenu] })
        }
    })

    interface UrlPromptState {
        open: boolean
        title: string
        description?: string
        placeholder: string
        initialValue: string
        confirmLabel: string
        schema?: UrlSchema
        urlLabel?: string
        urlHelp?: string
        urlIcon?: string
        urlField?: boolean
        textField?: boolean
        textLabel?: string
        textPlaceholder?: string
        textHelp?: string
        textIcon?: string
        initialText?: string
        onConfirm?: (result: UrlPromptResult) => void
        onCancel?: () => void
    }

    let urlPrompt = $state<UrlPromptState>({
        open: false,
        title: 'Enter URL',
        placeholder: 'https://',
        initialValue: '',
        confirmLabel: 'Insert'
    })

    function openUrlPrompt(opts: {
        title: string
        description?: string
        placeholder?: string
        initialValue?: string
        confirmLabel?: string
        schema?: UrlSchema
        urlLabel?: string
        urlHelp?: string
        urlIcon?: string
        urlField?: boolean
        textField?: boolean
        textLabel?: string
        textPlaceholder?: string
        textHelp?: string
        textIcon?: string
        initialText?: string
        onConfirm: (result: UrlPromptResult) => void
        onCancel?: () => void
    }): void {
        urlPrompt = {
            open: true,
            title: opts.title,
            description: opts.description,
            placeholder: opts.placeholder ?? 'https://',
            initialValue: opts.initialValue ?? '',
            confirmLabel: opts.confirmLabel ?? 'Insert',
            schema: opts.schema,
            urlLabel: opts.urlLabel,
            urlHelp: opts.urlHelp,
            urlIcon: opts.urlIcon,
            urlField: opts.urlField,
            textField: opts.textField,
            textLabel: opts.textLabel,
            textPlaceholder: opts.textPlaceholder,
            textHelp: opts.textHelp,
            textIcon: opts.textIcon,
            initialText: opts.initialText,
            onConfirm: opts.onConfirm,
            onCancel: opts.onCancel
        }
    }

    let fileInput: HTMLInputElement | null = $state(null)

    const cropOptions = $derived(
        imageCrop === false || imageCrop === undefined
            ? undefined
            : imageCrop === true
              ? {}
              : imageCrop
    )

    let cropPrompt = $state<{
        open: boolean
        file: File | null
        settle?: (value: CroppedImage | null) => void
    }>({ open: false, file: null })

    function cropBeforeUpload(file: File): Promise<CroppedImage | null> {
        return new Promise((resolve) => {
            let done = false
            const settle = (value: CroppedImage | null): void => {
                if (done) return
                done = true
                resolve(value)
            }

            cropPrompt = { open: true, file, settle }
        })
    }

    async function uploadImage(file: File, position?: number): Promise<void> {
        if (!editor || !onImageUpload) return

        const source = cropOptions ? await cropBeforeUpload(file) : { file, alt: '' }
        if (!source) return

        try {
            const url = await onImageUpload(source.file)
            if (!isSafeImageSrc(url)) {
                // eslint-disable-next-line no-console
                console.warn('[Editor] blocked unsafe image src from onImageUpload:', url)
                return
            }

            const attrs = { src: url, alt: source.alt || null }
            if (position === undefined) {
                editor.chain().focus().insertContent({ type: 'image', attrs }).run()
                return
            }

            editor.chain().focus().insertContentAt(position, { type: 'image', attrs }).run()
        } catch (err) {
            if (onImageUploadError) {
                onImageUploadError(err)
            } else {
                // eslint-disable-next-line no-console
                console.error('[Editor] image upload failed', err)
            }
        }
    }

    function handleImageFiles(files: File[], position?: number): void {
        void files.reduce(
            (queue, file) => queue.then(() => uploadImage(file, position)),
            Promise.resolve()
        )
    }

    async function handleFileSelected(event: Event): Promise<void> {
        const input = event.currentTarget as HTMLInputElement
        const file = input.files?.[0]
        input.value = ''
        if (!file) return

        await uploadImage(file)
    }

    const altTextField = {
        textField: true,
        textLabel: 'Alt text',
        textPlaceholder: 'What the image shows',
        textHelp:
            "Describe the image for people who can't see it. Leave empty if it is only decorative.",
        textIcon: 'lucide:text'
    }

    function openImageAltPrompt(): void {
        if (!editor) return
        openUrlPrompt({
            ...altTextField,
            title: 'Image description',
            description:
                'Alt text is read aloud by screen readers and shown if the image fails to load.',
            confirmLabel: 'Save',
            urlField: false,
            initialText: (editor.getAttributes('image').alt as string | null) ?? '',
            onConfirm: ({ text }) => {
                editor
                    ?.chain()
                    .focus()
                    .updateAttributes('image', { alt: text || null })
                    .run()
            }
        })
    }

    function openImagePicker(): void {
        if (!editor) return
        if (editor.isActive('image')) {
            openImageAltPrompt()
            return
        }
        if (!onImageUpload) {
            openUrlPrompt({
                ...altTextField,
                title: 'Insert image',
                description: 'Paste a link to the image you want to insert.',
                placeholder: 'https://example.com/image.png',
                schema: httpUrlSchema,
                urlLabel: 'Image URL',
                urlIcon: 'lucide:image',
                onConfirm: ({ url, text }) => {
                    editor
                        ?.chain()
                        .focus()
                        .setImage({ src: url, alt: text || undefined })
                        .run()
                }
            })
            return
        }
        fileInput?.click()
    }

    function openYoutubePrompt(): void {
        if (!editor) return
        openUrlPrompt({
            title: 'Embed YouTube video',
            description: 'Paste the share link or full URL.',
            placeholder: 'https://youtu.be/...',
            confirmLabel: 'Embed',
            schema: youtubeUrlSchema,
            urlLabel: 'Video URL',
            urlIcon: 'lucide:youtube',
            textField: true,
            textLabel: 'Video title',
            textPlaceholder: 'What the video is about',
            textHelp: `Announced by screen readers. Defaults to "${YOUTUBE_FALLBACK_TITLE}".`,
            textIcon: 'lucide:text',
            onConfirm: ({ url, text }) => {
                const options: { src: string } = { src: url, ...(text ? { title: text } : {}) }
                editor?.commands.setYoutubeVideo(options)
            }
        })
    }

    function applyLink(url: string, text: string): void {
        if (!editor) return

        // With nothing selected and no text to show, a bare setLink would only
        // arm the mark for whatever the user types next, leaving the document
        // unchanged. Fall back to the url as its own label.
        const fresh = editor.state.selection.empty && !editor.isActive('link')
        const label = text || (fresh ? url : '')

        const chain = editor.chain().focus().extendMarkRange('link')
        if (!label) {
            chain.setLink({ href: url }).run()
            return
        }

        chain
            .insertContent({
                type: 'text',
                text: label,
                marks: [{ type: 'link', attrs: { href: url } }]
            })
            .run()
    }

    function openLinkPrompt(): void {
        if (!editor) return

        const previous = (editor.getAttributes('link').href as string | undefined) ?? ''
        const { from, to, empty } = editor.state.selection
        const selected = empty ? '' : editor.state.doc.textBetween(from, to, ' ')

        openUrlPrompt({
            title: previous ? 'Edit link' : 'Insert link',
            description: 'Link the selected text, or insert a new one.',
            placeholder: 'https://example.com',
            initialValue: previous,
            confirmLabel: previous ? 'Update' : 'Insert',
            schema: httpUrlSchema,
            urlLabel: 'Link URL',
            urlHelp: 'Include the protocol, for example https://',
            textField: true,
            initialText: selected,
            onConfirm: ({ url, text }) => applyLink(url, text)
        })
    }

    let tableMenuOpen = $state(false)
    let tablePickerRows = $state(0)
    let tablePickerCols = $state(0)
    let tablePickerEl: HTMLDivElement | null = $state(null)
    let tableButtonEl: HTMLButtonElement | null = $state(null)
    const TABLE_MAX_ROWS = 8
    const TABLE_MAX_COLS = 8

    function insertTable(rows: number, cols: number): void {
        if (!editor) return
        editor.chain().focus().insertTable({ rows, cols, withHeaderRow: true }).run()
        tableMenuOpen = false
        tablePickerRows = 0
        tablePickerCols = 0
    }

    $effect(() => {
        if (!tableMenuOpen) return
        function onDocPointerDown(event: PointerEvent): void {
            const target = event.target as Node | null
            if (!target) return
            if (tablePickerEl?.contains(target)) return
            if (tableButtonEl?.contains(target)) return
            tableMenuOpen = false
            tablePickerRows = 0
            tablePickerCols = 0
        }
        document.addEventListener('pointerdown', onDocPointerDown, true)
        return () => document.removeEventListener('pointerdown', onDocPointerDown, true)
    })

    function runAction(def: ToolbarActionDef, id: ToolbarAction): void {
        if (!editor) return
        if (id === 'table') {
            tableMenuOpen = !tableMenuOpen
            return
        }
        def.run(editor)
    }
</script>

<div
    bind:this={ref}
    class={classes.root}
    data-disabled={disabled}
    data-readonly={readonly}
    data-error={hasError ? '' : undefined}
    {...restProps}
>
    {#if toolbarSlot}
        {@render toolbarSlot({ state: editorState, api: apiInstance })}
    {:else if toolbar !== false}
        <div class={classes.toolbar} role="toolbar" aria-label="Editor toolbar">
            {#each resolvedToolbar as item, i (i)}
                {#if item === '|'}
                    <span class={classes.toolbarSeparator} aria-hidden="true"></span>
                {:else}
                    {@const def = TOOLBAR_ACTIONS[item]}
                    {@const active = def.isActive?.(editorState) ?? false}
                    {@const inactive = def.isDisabled?.(editorState) ?? false}
                    {#if item === 'table'}
                        <Tooltip text={def.label}>
                            <span class="relative inline-flex">
                                <button
                                    bind:this={tableButtonEl}
                                    type="button"
                                    class={classes.toolbarButton}
                                    data-active={active || tableMenuOpen}
                                    data-action={item}
                                    disabled={disabled || readonly || inactive}
                                    aria-label={def.label}
                                    aria-expanded={tableMenuOpen}
                                    aria-haspopup="dialog"
                                    onclick={() => runAction(def, item)}
                                >
                                    <Icon name={def.icon} />
                                </button>
                                {#if tableMenuOpen}
                                    <div
                                        bind:this={tablePickerEl}
                                        class="absolute top-full left-0 z-30 mt-1 w-max rounded-lg border border-outline-variant bg-surface p-2 shadow-md"
                                        data-editor-table-picker
                                        role="dialog"
                                        aria-label="Insert table"
                                    >
                                        <div
                                            class="mb-2 text-center text-xs text-on-surface-variant"
                                        >
                                            {tablePickerRows || 1} × {tablePickerCols || 1}
                                        </div>
                                        <div
                                            class="grid grid-cols-8 gap-0.5"
                                            role="presentation"
                                            onmouseleave={() => {
                                                tablePickerRows = 0
                                                tablePickerCols = 0
                                            }}
                                        >
                                            {#each Array.from({ length: TABLE_MAX_ROWS * TABLE_MAX_COLS }, (_v, i) => i) as idx (idx)}
                                                {@const r = Math.floor(idx / TABLE_MAX_COLS) + 1}
                                                {@const c = (idx % TABLE_MAX_COLS) + 1}
                                                {@const on =
                                                    r <= tablePickerRows && c <= tablePickerCols}
                                                <button
                                                    type="button"
                                                    class="size-5 rounded border border-outline-variant {on
                                                        ? 'border-primary bg-primary'
                                                        : 'bg-surface-container hover:border-primary/50'}"
                                                    aria-label={`Insert ${r}×${c} table`}
                                                    onmouseenter={() => {
                                                        tablePickerRows = r
                                                        tablePickerCols = c
                                                    }}
                                                    onmousedown={(e) => {
                                                        e.preventDefault()
                                                        insertTable(r, c)
                                                    }}
                                                ></button>
                                            {/each}
                                        </div>
                                    </div>
                                {/if}
                            </span>
                        </Tooltip>
                    {:else}
                        <Tooltip text={def.label}>
                            <button
                                type="button"
                                class={classes.toolbarButton}
                                data-active={active}
                                data-action={item}
                                disabled={disabled || readonly || inactive}
                                aria-label={def.label}
                                aria-pressed={def.isActive ? active : undefined}
                                onclick={() => runAction(def, item)}
                            >
                                <Icon name={def.icon} />
                            </button>
                        </Tooltip>
                    {/if}
                {/if}
            {/each}
        </div>
    {/if}

    {#if header}
        {@render header()}
    {/if}

    <div bind:this={contentElement} class={classes.content} data-editor-content></div>

    {#if footer}
        {@render footer()}
    {:else if showCount || maxLength !== undefined}
        <div class={classes.footer} data-editor-footer>
            <span class={classes.countLabel} data-editor-count>
                {editorState.charCount}{#if maxLength !== undefined}&nbsp;/&nbsp;{maxLength}{/if}
                &nbsp;chars
            </span>
            <span class={classes.countLabel}>{editorState.wordCount}&nbsp;words</span>
        </div>
    {/if}

    {#if image}
        <input
            bind:this={fileInput}
            type="file"
            accept="image/*"
            class="hidden"
            data-editor-image-input
            tabindex="-1"
            aria-hidden="true"
            onchange={handleFileSelected}
        />
    {/if}

    {#if bubbleMenu}
        <div bind:this={bubbleElement} class={classes.bubbleMenu} data-editor-bubble>
            {#if bubbleMenuSlot}
                {@render bubbleMenuSlot({ state: editorState, api: apiInstance })}
            {:else}
                {#each ['bold', 'italic', 'link'] as const as item (item)}
                    {@const def = TOOLBAR_ACTIONS[item]}
                    {@const active = def.isActive?.(editorState) ?? false}
                    <button
                        type="button"
                        class={classes.toolbarButton}
                        data-active={active}
                        data-action={item}
                        aria-label={def.label}
                        aria-pressed={active}
                        onclick={() => runAction(def, item)}
                    >
                        <Icon name={def.icon} />
                    </button>
                {/each}
            {/if}
        </div>
    {/if}
</div>

{#if cropOptions}
    <EditorImageCropDialog
        bind:open={cropPrompt.open}
        file={cropPrompt.file}
        options={cropOptions}
        onConfirm={(cropped) => cropPrompt.settle?.(cropped)}
        onCancel={() => cropPrompt.settle?.(null)}
    />
{/if}

<EditorUrlPrompt
    bind:open={urlPrompt.open}
    title={urlPrompt.title}
    description={urlPrompt.description}
    placeholder={urlPrompt.placeholder}
    initialValue={urlPrompt.initialValue}
    confirmLabel={urlPrompt.confirmLabel}
    schema={urlPrompt.schema}
    urlLabel={urlPrompt.urlLabel}
    urlHelp={urlPrompt.urlHelp}
    urlIcon={urlPrompt.urlIcon}
    urlField={urlPrompt.urlField}
    textField={urlPrompt.textField}
    textLabel={urlPrompt.textLabel}
    textPlaceholder={urlPrompt.textPlaceholder}
    textHelp={urlPrompt.textHelp}
    textIcon={urlPrompt.textIcon}
    initialText={urlPrompt.initialText}
    onConfirm={(result) => urlPrompt.onConfirm?.(result)}
    onCancel={() => urlPrompt.onCancel?.()}
/>
