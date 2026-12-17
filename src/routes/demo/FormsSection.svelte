<script lang="ts">
    import * as v from 'valibot'
    import { Alert, Button, Form, FormField, Input, type FormSubmitEvent } from 'sv5ui'
    import { Editor } from '$lib/index.js'
    import DemoSection from './DemoSection.svelte'
    import DemoExample from './DemoExample.svelte'
    import { plainText, wait } from './helpers.js'

    const BODY_MIN = 30
    const BODY_MAX = 600

    const schema = v.object({
        title: v.pipe(
            v.string(),
            v.trim(),
            v.minLength(5, 'Use at least 5 characters.'),
            v.maxLength(80, 'Keep the title under 80 characters.')
        ),
        body: v.pipe(
            v.string(),
            v.check(
                (html) => plainText(html).length >= BODY_MIN,
                `Write at least ${BODY_MIN} characters.`
            )
        )
    })

    type Article = v.InferOutput<typeof schema>

    const initial = (): Article => ({ title: '', body: '' })
    let article = $state<Article>(initial())
    let saved = $state<Article | null>(null)

    async function save(event: FormSubmitEvent<Article>) {
        await wait(700)
        saved = event.data
    }

    function reset() {
        article = initial()
        saved = null
    }

    const formCode = `const schema = v.object({
    title: v.pipe(v.string(), v.trim(), v.minLength(5, 'Use at least 5 characters.')),
    body: v.pipe(v.string(), v.check((html) => plainText(html).length >= 30, 'Write at least 30 characters.'))
})

<Form {schema} state={article} onsubmit={save}>
    <FormField name="body" label="Body" required>
        <Editor bind:value={article.body} maxLength={600} />
    </FormField>
</Form>`
</script>

<DemoSection
    id="forms"
    title="Forms and validation"
    description="Inside an sv5ui FormField the editor is named by the label, reports input, focus and blur to the form, points aria-describedby at the help or error text, and turns red while the field is invalid."
>
    <DemoExample
        title="Publish an article"
        description="A valibot schema validates the title and the text length of the HTML body. Submit empty to see both errors, then fix them as you type."
        code={formCode}
    >
        <Form {schema} state={article} onsubmit={save} class="space-y-5">
            <FormField name="title" label="Title" required help="5 to 80 characters.">
                <Input
                    bind:value={article.title}
                    placeholder="A clear, specific title"
                    class="w-full"
                />
            </FormField>
            <FormField
                name="body"
                label="Body"
                required
                help={`At least ${BODY_MIN} characters of text, at most ${BODY_MAX}.`}
            >
                <Editor
                    bind:value={article.body}
                    placeholder="Write the article…"
                    maxLength={BODY_MAX}
                    showCount
                    bubbleMenu
                    toolbar={[
                        'bold',
                        'italic',
                        '|',
                        'h2',
                        'h3',
                        '|',
                        'bulletList',
                        'orderedList',
                        'blockquote',
                        '|',
                        'link',
                        '|',
                        'undo',
                        'redo'
                    ]}
                />
            </FormField>
            <div class="flex flex-wrap justify-end gap-2">
                <Button
                    type="button"
                    variant="ghost"
                    color="surface"
                    label="Reset"
                    onclick={reset}
                />
                <Button type="submit" color="primary" leadingIcon="lucide:send" label="Publish" />
            </div>
        </Form>
        {#if saved}
            <div aria-live="polite">
                <Alert
                    color="success"
                    variant="soft"
                    icon="lucide:circle-check"
                    title="Published"
                    description={`"${saved.title}", ${plainText(saved.body).length} characters of text.`}
                />
            </div>
        {/if}
    </DemoExample>
</DemoSection>
