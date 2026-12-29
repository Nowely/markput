export type PanelPosition = 'right' | 'bottom'
export type PanelGlobalPosition = PanelPosition | 'hide'

export const NARROW_BREAKPOINT = 600

export function narrowPosition(v: unknown): PanelPosition | undefined {
	return v === 'right' || v === 'bottom' ? v : undefined
}

export function narrowGlobal(v: unknown): PanelGlobalPosition | undefined {
	return v === 'right' || v === 'bottom' || v === 'hide' ? v : undefined
}

/**
 * Observes `el`'s width and notifies when it falls below {@link NARROW_BREAKPOINT}.
 * Updates are deferred to `requestAnimationFrame` so switching between flex row and
 * stacked layout does not change `el`'s height within the same ResizeObserver cycle
 * (which triggers Chromium's "ResizeObserver loop completed with undelivered notifications").
 */
export function observeNarrow(el: HTMLElement, onChange: (narrow: boolean) => void): () => void {
	let rafId: number | undefined
	const observer = new ResizeObserver(([entry]) => {
		const narrow = entry.contentRect.width < NARROW_BREAKPOINT
		if (rafId !== undefined) cancelAnimationFrame(rafId)
		rafId = requestAnimationFrame(() => {
			rafId = undefined
			onChange(narrow)
		})
	})
	observer.observe(el)

	return () => {
		if (rafId !== undefined) cancelAnimationFrame(rafId)
		observer.disconnect()
	}
}