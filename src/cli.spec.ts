import { describe, expect, it } from 'vitest'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import {
    FEATURES,
    dependsOnEditor,
    detectPackageManager,
    editorManifestIn,
    featureSpecs,
    installArgs,
    installedFeatureIds,
    installedVersion,
    packageSpec,
    parseArgs,
    pickerKey,
    pickerLines,
    resolveFeatures,
    usageSnippet,
    versionDrift,
    windowsCommandLine
} from '../bin/cli.js'

const root = fileURLToPath(new URL('..', import.meta.url))
const manifest = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const bin = join(root, 'bin/sv5ui-editor.js')

function withTempDir(files: Record<string, string>, run: (dir: string) => void): void {
    const dir = mkdtempSync(join(tmpdir(), 'sv5ui-editor-cli-'))
    try {
        for (const [name, content] of Object.entries(files)) {
            mkdirSync(dirname(join(dir, name)), { recursive: true })
            writeFileSync(join(dir, name), content)
        }
        run(dir)
    } finally {
        rmSync(dir, { recursive: true, force: true })
    }
}

const app = (dependencies: Record<string, string> = {}) =>
    JSON.stringify({ dependencies: { '@sv5ui/editor': '*', ...dependencies } })

function fakePackage(name: string, version: string): Record<string, string> {
    return {
        [`node_modules/${name}/package.json`]: JSON.stringify({ name, version, main: 'index.js' }),
        [`node_modules/${name}/index.js`]: ''
    }
}

function runCli(cwd: string, args: string[], env: Record<string, string> = {}) {
    return spawnSync(process.execPath, [bin, ...args], {
        cwd,
        encoding: 'utf8',
        env: { ...process.env, npm_config_user_agent: '', ...env }
    })
}

describe('cli', () => {
    it('declares every feature package as an optional peer', () => {
        for (const feature of FEATURES) {
            for (const name of feature.packages) {
                expect(manifest.peerDependencies[name], name).toBeDefined()
                expect(manifest.peerDependenciesMeta[name]?.optional, name).toBe(true)
                expect(manifest.dependencies[name], name).toBeUndefined()
            }
        }
    })

    it('parses commands, features and options', () => {
        expect(parseArgs([])).toMatchObject({ command: 'add', features: [], all: false })
        expect(parseArgs(['init', 'tables'])).toMatchObject({
            command: 'add',
            features: ['tables']
        })
        expect(parseArgs(['add', 'tables', 'markdown', '--pm', 'pnpm', '--dry-run'])).toEqual({
            command: 'add',
            features: ['tables', 'markdown'],
            all: false,
            dryRun: true,
            help: false,
            pm: 'pnpm'
        })
        expect(parseArgs(['--all', '--pm=bun'])).toMatchObject({ all: true, pm: 'bun' })
        expect(parseArgs(['list']).command).toBe('list')
        expect(() => parseArgs(['--force'])).toThrow('Unknown option: --force')
    })

    it('rejects an unknown feature with the list of known ones', () => {
        expect(resolveFeatures(['drag-handle']).map((f) => f.prop)).toEqual(['dragHandle'])
        expect(() => resolveFeatures(['charts'])).toThrow(
            'Unknown feature: charts. Choose from tables, markdown, drag-handle.'
        )
    })

    it('detects the package manager from the lockfile, then the user agent', () => {
        withTempDir({ 'pnpm-lock.yaml': '' }, (dir) => {
            expect(detectPackageManager(dir, 'npm/11.0.0 node/v24')).toBe('pnpm')
        })
        withTempDir({ 'bun.lock': '' }, (dir) =>
            expect(detectPackageManager(dir, undefined)).toBe('bun')
        )
        withTempDir({ 'yarn.lock': '' }, (dir) =>
            expect(detectPackageManager(dir, undefined)).toBe('yarn')
        )
        withTempDir({}, (dir) => {
            expect(detectPackageManager(dir, 'pnpm/10.28.2 npm/? node/v24')).toBe('pnpm')
            expect(detectPackageManager(dir, 'deno/2.0')).toBe('npm')
            expect(detectPackageManager(dir, undefined)).toBe('npm')
        })
    })

    it('builds the install command for each package manager', () => {
        expect(installArgs('npm', ['a'])).toEqual(['install', 'a'])
        expect(installArgs('pnpm', ['a'])).toEqual(['add', 'a'])
        expect(installArgs('yarn', ['a'])).toEqual(['add', 'a'])
        expect(installArgs('bun', ['a'])).toEqual(['add', 'a'])
    })

    it('pins tiptap extensions to the editor tiptap version and uses peer ranges otherwise', () => {
        const peers = { 'tiptap-markdown': '^0.9.0', '@tiptap/y-tiptap': '^3.3.2' }
        expect(packageSpec('@tiptap/extension-table', peers, '3.40.1')).toBe(
            '@tiptap/extension-table@3.40.1'
        )
        expect(packageSpec('@tiptap/y-tiptap', peers, '3.40.1')).toBe('@tiptap/y-tiptap@^3.3.2')
        expect(packageSpec('tiptap-markdown', peers, '3.40.1')).toBe('tiptap-markdown@^0.9.0')
        expect(packageSpec('yjs', peers, undefined)).toBe('yjs')
    })

    it('lists each package once across features', () => {
        const specs = featureSpecs(FEATURES, manifest.peerDependencies, '3.35.2')
        expect(new Set(specs).size).toBe(specs.length)
        expect(specs).toContain('@tiptap/extension-drag-handle@3.35.2')
        expect(specs).toContain(`yjs@${manifest.peerDependencies.yjs}`)
    })

    it('reads the installed tiptap version next to the editor', () => {
        const version = installedVersion(join(root, 'package.json'), '@tiptap/core')
        expect(version).toMatch(/^3\.\d+\.\d+/)
        expect(installedVersion(join(root, 'package.json'), 'not-a-real-package')).toBeUndefined()
    })

    it('treats a feature as installed only when all of its packages are', () => {
        const ids = installedFeatureIds({
            dependencies: { '@tiptap/extension-table': '3.35.2', yjs: '^13' },
            devDependencies: { 'tiptap-markdown': '^0.9.0' }
        })
        expect([...ids].sort()).toEqual(['markdown', 'tables'])
    })

    it('prints the props that turn the chosen features on', () => {
        expect(usageSnippet(resolveFeatures(['tables', 'markdown', 'drag-handle']))).toBe(
            '<Editor tables output="markdown" dragHandle />'
        )
    })

    it('moves, toggles and confirms in the picker', () => {
        let state = { cursor: 0, checked: [true, false, false], status: 'open' as const }
        const press = (name: string, ctrl = false) =>
            (state = pickerKey(state, { name, ctrl }) as typeof state)

        press('up')
        expect(state.cursor).toBe(2)
        press('j')
        expect(state.cursor).toBe(0)
        press('down')
        press('space')
        expect(state.checked).toEqual([true, true, false])
        press('a')
        expect(state.checked).toEqual([true, true, true])
        press('a')
        expect(state.checked).toEqual([false, false, false])
        press('x')
        expect(state.status).toBe('open')
        expect(pickerKey(state, { name: 'return' }).status).toBe('confirmed')
        expect(pickerKey(state, { name: 'escape' }).status).toBe('cancelled')
        expect(pickerKey(state, { name: 'c', ctrl: true }).status).toBe('cancelled')
    })

    it('marks the cursor, the checked boxes and installed features in the picker', () => {
        const lines = pickerLines(
            FEATURES,
            { cursor: 1, checked: [true, false, false], status: 'open' },
            new Set(['tables'])
        )
        expect(lines.slice(2)).toEqual([
            `  ◉ Tables (installed): ${FEATURES[0].hint}`,
            `› ◯ Markdown: ${FEATURES[1].hint}`,
            `  ◯ Drag handle: ${FEATURES[2].hint}`
        ])
    })

    it('prints the install command on a dry run', () => {
        withTempDir({ 'package.json': app(), 'pnpm-lock.yaml': '' }, (dir) => {
            const result = runCli(dir, ['add', 'tables', 'markdown', '--dry-run'])
            const tiptap = installedVersion(join(root, 'package.json'), '@tiptap/core')
            expect(result.status).toBe(0)
            expect(result.stdout).toContain(
                `pnpm add @tiptap/extension-table@${tiptap} tiptap-markdown@${manifest.peerDependencies['tiptap-markdown']}`
            )
            expect(result.stdout).toContain('<Editor tables output="markdown" />')
        })
    })

    it('quotes every part of the command for cmd.exe, so ^ ranges survive', () => {
        expect(windowsCommandLine(['pnpm', 'add', 'tiptap-markdown@^0.9.0'])).toBe(
            '"pnpm" "add" "tiptap-markdown@^0.9.0"'
        )
    })

    it('says so when the package manager cannot be started', () => {
        withTempDir({ 'package.json': app() }, (dir) => {
            const result = runCli(dir, ['add', 'tables', '--pm', 'pnpm'], { PATH: dir })
            expect(result.status).toBe(1)
            expect(result.stderr).toContain('Could not run pnpm')
        })
    })

    it('asks for feature names when it cannot show the picker', () => {
        withTempDir({ 'package.json': app() }, (dir) => {
            const result = runCli(dir, ['add'])
            expect(result.status).toBe(1)
            expect(result.stderr).toContain('Name the features to install, or pass --all')
        })
    })

    it('refuses to run outside an app', () => {
        withTempDir({}, (dir) => {
            const result = runCli(dir, ['add', 'tables', '--dry-run'])
            expect(result.status).toBe(1)
            expect(result.stderr).toContain('No package.json')
        })
    })

    it('lists the features and their install state', () => {
        const tiptap = installedVersion(join(root, 'package.json'), '@tiptap/core')!
        const files = {
            'package.json': app({ '@tiptap/extension-table': tiptap }),
            ...fakePackage('@tiptap/extension-table', tiptap)
        }
        withTempDir(files, (dir) => {
            const result = runCli(dir, ['list'])
            expect(result.status).toBe(0)
            expect(result.stdout).toMatch(/tables\s+installed\s+tables/)
            expect(result.stdout).toMatch(/markdown\s+not installed/)
            expect(result.stdout).not.toContain('the editor uses')
        })
    })

    it('flags a feature package that no longer matches the editor tiptap version', () => {
        const tiptap = installedVersion(join(root, 'package.json'), '@tiptap/core')
        const files = {
            'package.json': app({ '@tiptap/extension-table': '3.0.0' }),
            ...fakePackage('@tiptap/extension-table', '3.0.0')
        }
        withTempDir(files, (dir) => {
            const result = runCli(dir, ['list'])
            expect(result.stdout).toContain(
                `@tiptap/extension-table is 3.0.0, the editor uses ${tiptap}: run npx @sv5ui/editor add tables`
            )
        })
    })

    it('compares only tiptap extensions against the editor version', () => {
        const [, , drag] = FEATURES
        const versions: Record<string, string> = {
            '@tiptap/extension-drag-handle': '3.1.0',
            '@tiptap/extension-collaboration': '3.35.2',
            '@tiptap/y-tiptap': '3.3.2',
            yjs: '13.6.33'
        }
        expect(versionDrift(drag, (name) => versions[name], '3.35.2')).toEqual([
            { name: '@tiptap/extension-drag-handle', version: '3.1.0' }
        ])
        expect(versionDrift(drag, (name) => versions[name], undefined)).toEqual([])
    })

    it('refuses to run in an app that does not depend on the editor', () => {
        expect(dependsOnEditor({ devDependencies: { '@sv5ui/editor': '1.0.0' } })).toBe(true)
        expect(dependsOnEditor({ dependencies: { sv5ui: '2.12.0' } })).toBe(false)
        withTempDir({ 'package.json': '{}' }, (dir) => {
            const result = runCli(dir, ['add', 'tables', '--dry-run'])
            expect(result.status).toBe(1)
            expect(result.stderr).toContain('@sv5ui/editor is not a dependency')
        })
    })

    it('reads the editor installed in the app before its own copy', () => {
        const files = {
            'package.json': app(),
            ...fakePackage('@sv5ui/editor', '1.0.0')
        }
        withTempDir(files, (dir) => {
            expect(editorManifestIn(dir, '/fallback/package.json')).toMatch(
                /node_modules\/@sv5ui\/editor\/package\.json$/
            )
        })
        withTempDir({ 'package.json': app() }, (dir) => {
            expect(editorManifestIn(dir, '/fallback/package.json')).toBe('/fallback/package.json')
        })
    })
})
