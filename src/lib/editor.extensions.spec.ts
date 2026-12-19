import { describe, expect, it, vi } from 'vitest'
import { Extension } from '@tiptap/core'
import { loadOptionalFeature, withoutUnsafeImages } from './editor.extensions.js'

describe('loadOptionalFeature', () => {
    it('returns the extensions a feature loads', async () => {
        const extension = Extension.create({ name: 'loaded' })
        await expect(loadOptionalFeature('tables', async () => [extension])).resolves.toEqual([
            extension
        ])
    })

    it('skips a feature whose packages are missing and logs the command that adds them', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {})
        const missing = new Error('Could not resolve "@tiptap/extension-drag-handle"')

        await expect(
            loadOptionalFeature('drag-handle', () => Promise.reject(missing))
        ).resolves.toEqual([])
        expect(error).toHaveBeenCalledWith(
            expect.stringContaining('run: npx @sv5ui/editor add drag-handle'),
            missing
        )
        error.mockRestore()
    })
})

describe('withoutUnsafeImages', () => {
    it('drops unsafe images at any depth and keeps the rest', () => {
        const input = {
            type: 'doc',
            content: [
                { type: 'image', attrs: { src: 'javascript:alert(1)' } },
                { type: 'image', attrs: { src: 'https://example.com/a.png' } },
                {
                    type: 'blockquote',
                    content: [
                        { type: 'image', attrs: { src: 'data:image/svg+xml,<svg/>' } },
                        { type: 'paragraph', content: [{ type: 'text', text: 'kept' }] }
                    ]
                },
                { type: 'image' }
            ]
        }
        expect(withoutUnsafeImages(input)).toEqual({
            type: 'doc',
            content: [
                { type: 'image', attrs: { src: 'https://example.com/a.png' } },
                {
                    type: 'blockquote',
                    content: [{ type: 'paragraph', content: [{ type: 'text', text: 'kept' }] }]
                }
            ]
        })
        expect(input.content).toHaveLength(4)
    })

    it('leaves strings and empty content alone', () => {
        expect(withoutUnsafeImages('<p>html</p>')).toBe('<p>html</p>')
        expect(withoutUnsafeImages(null)).toBeNull()
    })
})
