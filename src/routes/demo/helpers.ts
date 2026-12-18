import type { MentionItem } from '$lib/index.js'

export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export function readAsDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = () => reject(new Error('Could not read the file'))
        reader.readAsDataURL(file)
    })
}

export function plainText(html: string): string {
    return html
        .replace(/<[^>]*>/g, ' ')
        .replace(/&nbsp;/g, ' ')
        .replace(/&[a-z#0-9]+;/gi, 'x')
        .replace(/\s+/g, ' ')
        .trim()
}

function avatar(initials: string, color: string): string {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" rx="16" fill="${color}"/><text x="16" y="21" text-anchor="middle" font-family="system-ui,sans-serif" font-size="13" font-weight="600" fill="#fff">${initials}</text></svg>`
    return `data:image/svg+xml,${encodeURIComponent(svg)}`
}

export const people: MentionItem[] = [
    { id: 'alice', label: 'Alice Nguyen', avatar: avatar('AN', '#7c3aed') },
    { id: 'bao', label: 'Bao Tran', avatar: avatar('BT', '#0891b2') },
    { id: 'chi', label: 'Chi Le', avatar: avatar('CL', '#16a34a') },
    { id: 'duc', label: 'Duc Pham', avatar: avatar('DP', '#ea580c') },
    { id: 'emma', label: 'Emma Vo', avatar: avatar('EV', '#db2777') },
    { id: 'giang', label: 'Giang Hoang', avatar: avatar('GH', '#2563eb') }
]

export async function findPeople(query: string): Promise<MentionItem[]> {
    await wait(250)
    const q = query.trim().toLowerCase()
    return people.filter((person) => person.label.toLowerCase().includes(q)).slice(0, 5)
}
