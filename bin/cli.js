import { existsSync, readFileSync, realpathSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'

/**
 * @typedef {object} Feature
 * @property {string} id
 * @property {string} label
 * @property {string} hint
 * @property {string} prop
 * @property {string[]} packages
 */

/** @type {Feature[]} */
export const FEATURES = [
    {
        id: 'tables',
        label: 'Tables',
        hint: 'table picker and table slash command, about 5 KB gzip',
        prop: 'tables',
        packages: ['@tiptap/extension-table']
    },
    {
        id: 'markdown',
        label: 'Markdown',
        hint: 'output="markdown" and markdown paste, about 58 KB gzip',
        prop: 'output="markdown"',
        packages: ['tiptap-markdown']
    },
    {
        id: 'drag-handle',
        label: 'Drag handle',
        hint: 'reorder blocks by drag and drop, about 48 KB gzip',
        prop: 'dragHandle',
        packages: [
            '@tiptap/extension-drag-handle',
            '@tiptap/extension-collaboration',
            '@tiptap/extension-node-range',
            '@tiptap/y-tiptap',
            'yjs',
            'y-protocols'
        ]
    }
]

export const PACKAGE_MANAGERS = ['npm', 'pnpm', 'yarn', 'bun']

/**
 * @typedef {object} ParsedArgs
 * @property {string} command
 * @property {string[]} features
 * @property {boolean} all
 * @property {boolean} dryRun
 * @property {boolean} help
 * @property {string | undefined} pm
 */

/** @type {Record<string, (parsed: ParsedArgs, rest: string[]) => void>} */
const OPTIONS = {
    '--all': (parsed) => {
        parsed.all = true
    },
    '--dry-run': (parsed) => {
        parsed.dryRun = true
    },
    '--help': (parsed) => {
        parsed.help = true
    },
    '-h': (parsed) => {
        parsed.help = true
    },
    '--pm': (parsed, rest) => {
        parsed.pm = rest.shift()
    }
}

/**
 * @param {ParsedArgs} parsed
 * @param {string} arg
 * @param {string[]} rest
 */
function applyArg(parsed, arg, rest) {
    const [flag, inline] = arg.startsWith('--pm=') ? ['--pm', arg.slice(5)] : [arg, undefined]
    const option = OPTIONS[flag]
    if (option) option(parsed, inline === undefined ? rest : [inline])
    else if (arg.startsWith('-')) throw new Error(`Unknown option: ${arg}`)
    else parsed.features.push(arg)
}

/**
 * @param {string[]} argv
 * @returns {ParsedArgs}
 */
export function parseArgs(argv) {
    /** @type {ParsedArgs} */
    const parsed = {
        command: 'add',
        features: [],
        all: false,
        dryRun: false,
        help: false,
        pm: undefined
    }
    const rest = [...argv]
    if (rest[0] && !rest[0].startsWith('-')) {
        const first = /** @type {string} */ (rest.shift())
        parsed.command = first === 'init' ? 'add' : first
    }
    while (rest.length > 0) applyArg(parsed, /** @type {string} */ (rest.shift()), rest)
    return parsed
}

/**
 * @param {string[]} ids
 * @returns {Feature[]}
 */
export function resolveFeatures(ids) {
    return ids.map((id) => {
        const feature = FEATURES.find((f) => f.id === id)
        if (!feature) {
            const known = FEATURES.map((f) => f.id).join(', ')
            throw new Error(`Unknown feature: ${id}. Choose from ${known}.`)
        }
        return feature
    })
}

/**
 * @param {string} cwd
 * @param {string | undefined} userAgent
 * @returns {string}
 */
export function detectPackageManager(cwd, userAgent) {
    const lockfiles = [
        ['pnpm-lock.yaml', 'pnpm'],
        ['bun.lock', 'bun'],
        ['bun.lockb', 'bun'],
        ['yarn.lock', 'yarn'],
        ['package-lock.json', 'npm']
    ]
    for (const [file, pm] of lockfiles) {
        if (existsSync(join(cwd, file))) return pm
    }
    const fromAgent = userAgent?.split('/')[0]
    if (fromAgent && PACKAGE_MANAGERS.includes(fromAgent)) return fromAgent
    return 'npm'
}

/**
 * @param {string} pm
 * @param {string[]} specs
 * @returns {string[]}
 */
export function installArgs(pm, specs) {
    return pm === 'npm' ? ['install', ...specs] : ['add', ...specs]
}

/**
 * @param {string[]} command
 * @returns {string}
 */
export function windowsCommandLine(command) {
    return command.map((part) => `"${part}"`).join(' ')
}

/**
 * @param {string} from
 * @param {string} name
 * @returns {string | undefined}
 */
export function installedVersion(from, name) {
    let entry
    try {
        entry = createRequire(from).resolve(name)
    } catch {
        return undefined
    }
    let dir = dirname(entry)
    while (dir !== dirname(dir)) {
        const manifest = join(dir, 'package.json')
        if (existsSync(manifest)) {
            const pkg = JSON.parse(readFileSync(manifest, 'utf8'))
            if (pkg.name === name) return pkg.version
        }
        dir = dirname(dir)
    }
    return undefined
}

/**
 * @param {string} name
 * @param {Record<string, string>} peers
 * @param {string | undefined} tiptapVersion
 * @returns {string}
 */
export function packageSpec(name, peers, tiptapVersion) {
    if (tiptapVersion && name.startsWith('@tiptap/extension-')) return `${name}@${tiptapVersion}`
    const range = peers[name]
    return range ? `${name}@${range}` : name
}

/**
 * @param {Feature[]} features
 * @param {Record<string, string>} peers
 * @param {string | undefined} tiptapVersion
 * @returns {string[]}
 */
export function featureSpecs(features, peers, tiptapVersion) {
    const names = [...new Set(features.flatMap((f) => f.packages))]
    return names.map((name) => packageSpec(name, peers, tiptapVersion))
}

/**
 * @param {Record<string, unknown>} appManifest
 * @returns {Record<string, string>}
 */
function appDependencies(appManifest) {
    return {
        .../** @type {Record<string, string>} */ (appManifest.dependencies ?? {}),
        .../** @type {Record<string, string>} */ (appManifest.devDependencies ?? {})
    }
}

/**
 * @param {Record<string, unknown>} appManifest
 * @returns {Set<string>}
 */
export function installedFeatureIds(appManifest) {
    const deps = appDependencies(appManifest)
    return new Set(FEATURES.filter((f) => f.packages.every((p) => p in deps)).map((f) => f.id))
}

/**
 * @param {Record<string, unknown>} appManifest
 * @returns {boolean}
 */
export function dependsOnEditor(appManifest) {
    return '@sv5ui/editor' in appDependencies(appManifest)
}

/**
 * @param {string} cwd
 * @param {string} fallback
 * @returns {string}
 */
export function editorManifestIn(cwd, fallback) {
    const local = join(cwd, 'node_modules', '@sv5ui', 'editor', 'package.json')
    return existsSync(local) ? realpathSync(local) : fallback
}

/**
 * @param {Feature} feature
 * @param {(name: string) => string | undefined} versionOf
 * @param {string | undefined} tiptapVersion
 * @returns {{ name: string, version: string }[]}
 */
export function versionDrift(feature, versionOf, tiptapVersion) {
    if (!tiptapVersion) return []
    return feature.packages
        .filter((name) => name.startsWith('@tiptap/extension-'))
        .map((name) => ({ name, version: versionOf(name) ?? '' }))
        .filter(({ version }) => version !== '' && version !== tiptapVersion)
}

/**
 * @param {Feature[]} features
 * @returns {string}
 */
export function usageSnippet(features) {
    return `<Editor ${features.map((f) => f.prop).join(' ')} />`
}

export const HELP = `Usage: npx @sv5ui/editor <command> [features...] [options]

Installs the packages that optional @sv5ui/editor features need, at versions
that match the editor.

Commands
  add [features...]   Install features. Without names, pick them from a list.
  init                Same as add.
  list                Show each feature and whether it is installed.

Features
${FEATURES.map((f) => `  ${f.id.padEnd(20)}${f.label}: ${f.hint}`).join('\n')}

Options
  --all               Install every feature.
  --pm <name>         Package manager: ${PACKAGE_MANAGERS.join(', ')}. Detected from the lockfile by default.
  --dry-run           Print the install command without running it.
  -h, --help          Show this help.

Run add again after upgrading @sv5ui/editor to bring feature packages in line.`

/**
 * @typedef {object} PickerState
 * @property {number} cursor
 * @property {boolean[]} checked
 * @property {'open' | 'confirmed' | 'cancelled'} status
 */

/** @type {Record<string, (state: PickerState) => Partial<PickerState>>} */
const PICKER_KEYS = {
    up: (s) => ({ cursor: (s.cursor - 1 + s.checked.length) % s.checked.length }),
    k: (s) => PICKER_KEYS.up(s),
    down: (s) => ({ cursor: (s.cursor + 1) % s.checked.length }),
    j: (s) => PICKER_KEYS.down(s),
    space: (s) => ({ checked: s.checked.map((c, i) => (i === s.cursor ? !c : c)) }),
    a: (s) => ({ checked: s.checked.map(() => !s.checked.every(Boolean)) }),
    return: () => ({ status: 'confirmed' }),
    escape: () => ({ status: 'cancelled' })
}

/**
 * @param {PickerState} state
 * @param {{ name?: string, ctrl?: boolean }} key
 * @returns {PickerState}
 */
export function pickerKey(state, key) {
    if (key.ctrl && key.name === 'c') return { ...state, status: 'cancelled' }
    const handler = key.name ? PICKER_KEYS[key.name] : undefined
    return handler ? { ...state, ...handler(state) } : state
}

/**
 * @param {Feature[]} features
 * @param {PickerState} state
 * @param {Set<string>} installed
 * @returns {string[]}
 */
export function pickerLines(features, state, installed) {
    return [
        'Which optional features do you need?',
        '  ↑/↓ move, space toggles, a toggles all, enter confirms',
        ...features.map((f, i) => {
            const pointer = i === state.cursor ? '›' : ' '
            const box = state.checked[i] ? '◉' : '◯'
            const note = installed.has(f.id) ? ' (installed)' : ''
            return `${pointer} ${box} ${f.label}${note}: ${f.hint}`
        })
    ]
}
