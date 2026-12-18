import { describe, expect, it, vi } from 'vitest'
import { Extension } from '@tiptap/core'
import { loadOptionalFeature } from './editor.extensions.js'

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
