import type {StoryContext} from '@storybook/react-vite'
import {afterEach, describe, expect, it} from 'vite-plus/test'
import {render} from 'vitest-browser-react'

import {withStyle} from './withStyle.react'

const createdHrefs: string[] = []

const uniqueHref = (id: string) => {
	const href = `data:text/css,/*${id}-${Math.random().toString(36).slice(2)}*/`
	createdHrefs.push(href)
	return href
}

const findLink = (href: string) =>
	[...document.head.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].find(el => el.href === href)

// `withStyle` ignores StoryContext.
// oxlint-disable-next-line no-unsafe-type-assertion
const dummyContext = {} as StoryContext

afterEach(() => {
	for (const href of createdHrefs.splice(0)) {
		for (const el of document.head.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')) {
			if (el.href === href) el.remove()
		}
	}
})

describe('withStyle (React)', () => {
	it('enables stylesheet on mount and disables it on unmount', async () => {
		const href = uniqueHref('single')
		const decorator = withStyle(href)
		const Story = () => <div>Story</div>

		const {unmount} = await render(decorator(Story, dummyContext))

		const link = findLink(href)
		expect(link).toBeDefined()
		expect(link?.disabled).toBe(false)

		await unmount()

		expect(link?.disabled).toBe(true)
	})

	it('keeps shared stylesheet enabled until the last mounted story unmounts', async () => {
		const href = uniqueHref('shared')
		const decorator = withStyle(href)
		const Story = () => <div>Story</div>

		const first = await render(decorator(Story, dummyContext))
		const second = await render(decorator(Story, dummyContext))

		const link = findLink(href)
		expect(link?.disabled).toBe(false)

		await first.unmount()

		expect(link?.disabled).toBe(false)

		await second.unmount()

		expect(link?.disabled).toBe(true)
	})

	it('recreates stylesheet link when the cached element was detached from head', async () => {
		const href = uniqueHref('detached')
		const decorator = withStyle(href)
		const Story = () => <div>Story</div>

		const first = await render(decorator(Story, dummyContext))
		const initialLink = findLink(href)
		expect(initialLink?.isConnected).toBe(true)

		await first.unmount()
		initialLink?.remove()
		expect(findLink(href)).toBeUndefined()

		const second = await render(decorator(Story, dummyContext))
		const recreatedLink = findLink(href)

		expect(recreatedLink).toBeDefined()
		expect(recreatedLink).not.toBe(initialLink)
		expect(recreatedLink?.isConnected).toBe(true)
		expect(recreatedLink?.disabled).toBe(false)

		await second.unmount()
	})
})