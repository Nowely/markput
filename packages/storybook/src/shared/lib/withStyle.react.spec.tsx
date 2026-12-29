import {composeStory} from '@storybook/react-vite'
import {afterEach, describe, expect, it} from 'vite-plus/test'
import {cleanup, render} from 'vitest-browser-react'

import {withStyle} from './withStyle.react'

const createdHrefs: string[] = []

const uniqueHref = (id: string) => {
	const href = `data:text/css,/*${id}-${Math.random().toString(36).slice(2)}*/`
	createdHrefs.push(href)
	return href
}

const findLink = (href: string) =>
	[...document.head.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].find(el => el.href === href)

const createStyledStory = (href: string) =>
	composeStory(
		{
			render: () => <div>Story</div>,
			decorators: [withStyle(href)],
		},
		{}
	)

describe('withStyle (React)', () => {
	afterEach(async () => {
		await cleanup()
		for (const href of createdHrefs.splice(0)) {
			for (const el of document.head.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')) {
				if (el.href === href) el.remove()
			}
		}
	})

	it('enables stylesheet on mount and disables it on unmount', async () => {
		const href = uniqueHref('single')
		const Story = createStyledStory(href)

		const {unmount} = await render(<Story />)

		const link = findLink(href)
		expect(link).toBeDefined()
		expect(link?.disabled).toBe(false)

		await unmount()

		expect(link?.disabled).toBe(true)
	})

	it('keeps shared stylesheet enabled until the last mounted story unmounts', async () => {
		const href = uniqueHref('shared')
		const Story = createStyledStory(href)

		const first = await render(<Story />)
		const second = await render(<Story />)

		const link = findLink(href)
		expect(link?.disabled).toBe(false)

		await first.unmount()

		expect(link?.disabled).toBe(false)

		await second.unmount()

		expect(link?.disabled).toBe(true)
	})

	it('recreates stylesheet link when the cached element was detached from head', async () => {
		const href = uniqueHref('detached')
		const Story = createStyledStory(href)

		const first = await render(<Story />)
		const initialLink = findLink(href)
		expect(initialLink?.isConnected).toBe(true)

		await first.unmount()
		initialLink?.remove()
		expect(findLink(href)).toBeUndefined()

		const second = await render(<Story />)
		const recreatedLink = findLink(href)

		expect(recreatedLink).toBeDefined()
		expect(recreatedLink).not.toBe(initialLink)
		expect(recreatedLink?.isConnected).toBe(true)
		expect(recreatedLink?.disabled).toBe(false)

		await second.unmount()
	})

	it('disables the recreated stylesheet link when the earlier mount unmounts last', async () => {
		const href = uniqueHref('detached-active')
		const Story = createStyledStory(href)

		const first = await render(<Story />)
		const initialLink = findLink(href)
		expect(initialLink?.isConnected).toBe(true)

		initialLink?.remove()
		expect(findLink(href)).toBeUndefined()

		const second = await render(<Story />)
		const recreatedLink = findLink(href)
		expect(recreatedLink).toBeDefined()
		expect(recreatedLink).not.toBe(initialLink)
		expect(recreatedLink?.disabled).toBe(false)

		await second.unmount()
		expect(recreatedLink?.disabled).toBe(false)

		await first.unmount()
		expect(recreatedLink?.disabled).toBe(true)
	})
})