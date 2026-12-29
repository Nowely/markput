export type PanelPosition = 'right' | 'bottom'
export type PanelGlobalPosition = PanelPosition | 'hide'

export const NARROW_BREAKPOINT = 600

export function narrowPosition(v: unknown): PanelPosition | undefined {
	return v === 'right' || v === 'bottom' ? v : undefined
}

export function narrowGlobal(v: unknown): PanelGlobalPosition | undefined {
	return v === 'right' || v === 'bottom' || v === 'hide' ? v : undefined
}