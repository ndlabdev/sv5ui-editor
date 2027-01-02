const CLOCK_TIME = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/

export function parseAddress(address: unknown): URL | null {
    if (typeof address !== 'string' || address.trim() === '') return null
    try {
        return new URL(address.trim().replace(/^(?:https?:)?\/\/|^/i, 'https://'))
    } catch {
        return null
    }
}

export function startInAddress(address: unknown): number {
    const params = parseAddress(address)?.searchParams
    const time = params?.get('start') || params?.get('t') || ''
    const [, hours, minutes, seconds] = CLOCK_TIME.exec(time) ?? []
    return Number(hours ?? 0) * 3600 + Number(minutes ?? 0) * 60 + Number(seconds ?? 0)
}

export function embedFrom(embed: string, start: number): string {
    const url = parseAddress(embed)
    if (!url || start <= 0) return embed
    url.searchParams.delete('t')
    url.searchParams.set('start', String(start))
    return url.href
}
