import {PLACEHOLDER} from '../constants'
import type {Markup} from '../types'

const PLACEHOLDER_PATTERN = new RegExp(`${PLACEHOLDER.Value}|${PLACEHOLDER.Meta}|${PLACEHOLDER.Slot}`, 'g')

/**
 * Make annotation from the markup for Parser
 *
 * @param markup - Markup pattern with __value__, __meta__, and/or __slot__ placeholders
 * @param params - Object with optional value, meta, and slot strings
 * @returns Annotated string with placeholders replaced
 *
 * @example
 * ```typescript
 * annotate('@[__value__]', { value: 'Hello' }) // '@[Hello]'
 * annotate('@[__value__](__meta__)', { value: 'Hello', meta: 'world' }) // '@[Hello](world)'
 * annotate('@[__slot__]', { slot: 'content' }) // '@[content]'
 * ```
 */
export function annotate(
	markup: Markup,
	params: {
		value?: string
		meta?: string
		slot?: string
	}
): string {
	return (markup as string).replace(PLACEHOLDER_PATTERN, placeholder => {
		switch (placeholder) {
			case PLACEHOLDER.Value:
				return params.value ?? ''
			case PLACEHOLDER.Meta:
				return params.meta ?? ''
			case PLACEHOLDER.Slot:
				return params.slot ?? ''
			default:
				return placeholder
		}
	})
}