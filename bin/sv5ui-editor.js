#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { emitKeypressEvents } from 'node:readline'
import { fileURLToPath } from 'node:url'
import {
    FEATURES,
    HELP,
    PACKAGE_MANAGERS,
    detectPackageManager,
    featureSpecs,
    installArgs,
    installedFeatureIds,
    installedVersion,
    parseArgs,
    pickerKey,
    pickerLines,
    resolveFeatures,
    usageSnippet
} from './cli.js'

const editorManifestPath = fileURLToPath(new URL('../package.json', import.meta.url))

/**
 * @param {string} path
 * @returns {Record<string, any>}
 */
function readJson(path) {
    return JSON.parse(readFileSync(path, 'utf8'))
}

/**
 * @param {Set<string>} installed
 * @returns {Promise<import('./cli.js').Feature[] | null>}
 */
function pickFeatures(installed) {
    const { stdin, stdout } = process
    /** @type {import('./cli.js').PickerState} */
    let state = { cursor: 0, checked: FEATURES.map((f) => installed.has(f.id)), status: 'open' }
    let drawn = 0

    const draw = () => {
        if (drawn > 0) stdout.write(`\x1b[${drawn}A\x1b[0J`)
        const lines = pickerLines(FEATURES, state, installed)
        stdout.write(lines.join('\n') + '\n')
        drawn = lines.length
    }

    return new Promise((resolve) => {
        /**
         * @param {string | undefined} _input
         * @param {{ name?: string, ctrl?: boolean }} key
         */
        const onKey = (_input, key) => {
            state = pickerKey(state, key)
            if (state.status === 'open') return draw()
            stdin.off('keypress', onKey)
            stdin.setRawMode(false)
            stdin.pause()
            stdout.write('\x1b[?25h')
            const confirmed = state.status === 'confirmed'
            resolve(confirmed ? FEATURES.filter((_, i) => state.checked[i]) : null)
        }

        emitKeypressEvents(stdin)
        stdin.setRawMode(true)
        stdin.resume()
        stdout.write('\x1b[?25l')
        stdin.on('keypress', onKey)
        draw()
    })
}

/**
 * @param {import('./cli.js').ParsedArgs} args
 * @param {Record<string, any>} appManifest
 * @returns {Promise<import('./cli.js').Feature[] | null>}
 */
async function chooseFeatures(args, appManifest) {
    if (args.all) return FEATURES
    if (args.features.length > 0) return resolveFeatures(args.features)
    if (!process.stdin.isTTY) {
        throw new Error(
            'Name the features to install, or pass --all, when not running in a terminal.'
        )
    }
    return pickFeatures(installedFeatureIds(appManifest))
}

/** @param {Record<string, any>} appManifest */
function list(appManifest) {
    const installed = installedFeatureIds(appManifest)
    for (const f of FEATURES) {
        const status = installed.has(f.id) ? 'installed' : 'not installed'
        console.log(`${f.id.padEnd(14)}${status.padEnd(16)}${f.prop}`)
    }
    return 0
}

/**
 * @param {import('./cli.js').ParsedArgs} args
 * @param {import('./cli.js').Feature[]} features
 * @param {string} cwd
 * @returns {number}
 */
function install(args, features, cwd) {
    const editorManifest = readJson(editorManifestPath)
    const tiptapVersion = installedVersion(editorManifestPath, '@tiptap/core')
    const specs = featureSpecs(features, editorManifest.peerDependencies ?? {}, tiptapVersion)
    const pm = args.pm ?? detectPackageManager(cwd, process.env.npm_config_user_agent)
    const command = [pm, ...installArgs(pm, specs)]

    console.log(`\n${command.join(' ')}\n`)
    if (!args.dryRun) {
        const result = spawnSync(command[0], command.slice(1), {
            cwd,
            stdio: 'inherit',
            shell: process.platform === 'win32'
        })
        if (result.status !== 0) return result.status ?? 1
    }

    console.log(`\nTurn them on in your editor:\n\n    ${usageSnippet(features)}\n`)
    return 0
}

/**
 * @param {import('./cli.js').ParsedArgs} args
 * @param {Record<string, any>} appManifest
 * @param {string} cwd
 * @returns {Promise<number>}
 */
async function add(args, appManifest, cwd) {
    if (args.pm && !PACKAGE_MANAGERS.includes(args.pm)) {
        throw new Error(`Unknown package manager: ${args.pm}. Use ${PACKAGE_MANAGERS.join(', ')}.`)
    }
    const features = await chooseFeatures(args, appManifest)
    if (features === null) {
        console.log('Cancelled.')
        return 1
    }
    if (features.length === 0) {
        console.log('No feature selected, nothing to install.')
        return 0
    }
    return install(args, features, cwd)
}

async function main() {
    const args = parseArgs(process.argv.slice(2))
    if (args.help) {
        console.log(HELP)
        return 0
    }

    const cwd = process.cwd()
    const appManifestPath = join(cwd, 'package.json')
    if (!existsSync(appManifestPath)) {
        throw new Error(`No package.json in ${cwd}. Run this from the root of your app.`)
    }
    const appManifest = readJson(appManifestPath)

    if (args.command === 'list') return list(appManifest)
    if (args.command === 'add') return add(args, appManifest, cwd)
    throw new Error(`Unknown command: ${args.command}\n\n${HELP}`)
}

main().then(
    (code) => process.exit(code),
    (error) => {
        console.error(error instanceof Error ? error.message : error)
        process.exit(1)
    }
)
