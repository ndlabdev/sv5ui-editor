export interface TableSize {
    rows: number
    cols: number
}

export const TABLE_PICKER_MAX = 8

const clamp = (value: number): number => Math.min(TABLE_PICKER_MAX, Math.max(1, value))

export function moveTableSize(size: TableSize, key: string): TableSize | null {
    switch (key) {
        case 'ArrowRight':
            return { rows: size.rows, cols: clamp(size.cols + 1) }
        case 'ArrowLeft':
            return { rows: size.rows, cols: clamp(size.cols - 1) }
        case 'ArrowDown':
            return { rows: clamp(size.rows + 1), cols: size.cols }
        case 'ArrowUp':
            return { rows: clamp(size.rows - 1), cols: size.cols }
        case 'Home':
            return { rows: size.rows, cols: 1 }
        case 'End':
            return { rows: size.rows, cols: TABLE_PICKER_MAX }
        case 'PageUp':
            return { rows: 1, cols: size.cols }
        case 'PageDown':
            return { rows: TABLE_PICKER_MAX, cols: size.cols }
        default:
            return null
    }
}
