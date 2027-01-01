import {describe, expect, it} from 'vite-plus/test'

import type {Markup} from '../types'
import {annotate} from './annotate'

describe(`Utility: ${annotate.name}`, () => {
	it('annotate with value only', () => {
		const markup: Markup = '@[__value__]'
		const result = annotate(markup, {value: 'Hello'})
		expect(result).toBe('@[Hello]')
	})

	it('annotate with value and meta', () => {
		const markup: Markup = '@[__value__](__meta__)'
		const result = annotate(markup, {value: 'Hello', meta: 'world'})
		expect(result).toBe('@[Hello](world)')
	})

	it('annotate with slot only', () => {
		const markup: Markup = '@[__slot__]'
		const result = annotate(markup, {slot: 'content'})
		expect(result).toBe('@[content]')
	})

	it('annotate with value and nested', () => {
		const markup: Markup = '@[__value__](__slot__)'
		const result = annotate(markup, {value: 'user', slot: 'Hello world'})
		expect(result).toBe('@[user](Hello world)')
	})

	it('annotate with all three placeholders', () => {
		const markup: Markup = '<__value__ __meta__>__slot__</__value__>'
		const result = annotate(markup, {value: 'div', meta: 'class', slot: 'Content'})
		expect(result).toBe('<div class>Content</div>')
	})

	it('replace missing optional placeholders with empty strings', () => {
		const markup: Markup = '@[__value__](__meta__)'
		const result = annotate(markup, {value: 'Hello'})
		expect(result).toBe('@[Hello]()')

		expect(annotate('#[__slot__]', {})).toBe('#[]')
	})

	it('handle empty values', () => {
		const markup: Markup = '@[__value__](__meta__)'
		const result = annotate(markup, {value: '', meta: ''})
		expect(result).toBe('@[]()')
	})

	it('handle optional parameters', () => {
		const markup: Markup = '@[__value__]'
		const result = annotate(markup, {})
		expect(result).toBe('@[]')
	})

	it('handle slot content with special characters', () => {
		const markup: Markup = '@[__slot__]'
		const result = annotate(markup, {slot: 'Hello #[world]'})
		expect(result).toBe('@[Hello #[world]]')
	})

	it('does not re-substitute placeholder literals inside substituted values', () => {
		expect(
			annotate('```__meta__\n__value__\n```', {
				value: 'const x = "__meta__"',
				slot: 'const x = "__meta__"',
				meta: 'ts',
			})
		).toBe('```ts\nconst x = "__meta__"\n```')

		expect(
			annotate('```__meta__\n__value__\n```', {
				value: 'a __slot__ b',
				slot: 'a __slot__ b',
				meta: 'ts',
			})
		).toBe('```ts\na __slot__ b\n```')

		expect(annotate('@[__value__](__meta__)', {value: '__meta__ __slot__', meta: 'M', slot: 'S'})).toBe(
			'@[__meta__ __slot__](M)'
		)
	})

	it('preserves dollar replacement sequences literally', () => {
		expect(annotate('@[__value__](__meta__)', {value: "cost $$100 $& $' $`", meta: '$&'})).toBe(
			"@[cost $$100 $& $' $`]($&)"
		)
	})
})