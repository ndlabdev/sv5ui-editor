import { readFileSync } from 'node:fs'
import { satisfies } from 'semver'
import { describe, expect, it } from 'vitest'

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as {
    peerDependencies: Record<string, string>
}
const sv5ui = manifest.peerDependencies.sv5ui

describe('sv5ui peer range', () => {
    it.each(['2.12.0', '2.13.0', '3.0.0-rc.1', '3.0.0', '3.4.2'])('accepts %s', (version) => {
        expect(satisfies(version, sv5ui)).toBe(true)
    })

    it.each(['2.11.9', '2.13.0-rc.1', '4.0.0-rc.1', '4.0.0'])('rejects %s', (version) => {
        expect(satisfies(version, sv5ui)).toBe(false)
    })
})
