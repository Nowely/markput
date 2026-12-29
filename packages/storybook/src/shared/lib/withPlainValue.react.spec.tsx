import {composeStory} from '@storybook/react-vite'
import {addons, ensureChannel} from 'storybook/preview-api'
import {describe, expect, it} from 'vite-plus/test'
import {render} from 'vitest-browser-react'

import {expectNoWindowErrors} from './windowErrors'

const UPDATE_STORY_ARGS = 'updateStoryArgs'

const getFirstChildDisplay = (root: Element): string | undefined =>
	root.firstElementChild instanceof HTMLElement ? root.firstElementChild.style.display : undefined

const clickUpdate = (root: Element): void => {
	const button = [...root.querySelectorAll('button')].find(el => el.textContent === 'Update')
	expect(button).toBeInstanceOf(HTMLButtonElement)
	button?.click()
}

const createStory = (parameters: Record<string, unknown>, initialGlobals: Record<string, unknown>) =>
	composeStory(
		{
			args: {value: 'initial'},
			parameters,
			render: (args: {value?: unknown; onChange?: unknown}) => (
				<div>
					<output>{typeof args.value === 'string' ? args.value : ''}</output>
					<button
						type="button"
						onClick={() => typeof args.onChange === 'function' && args.onChange('updated')}
					>
						Update
					</button>
				</div>
			),
		},
		{title: 'Test/WithPlainValue'},
		{initialGlobals}
	)

// Mutates Storybook's shared Story.globals reference read by initializeContext on rerender.
const setShowPlainValue = (story: {globals: Record<string, unknown>}, value?: string) => {
	if (value === undefined) {
		delete story.globals.showPlainValue
	} else {
		story.globals.showPlainValue = value
	}
}

describe('withPlainValue (React)', () => {
	it('respects parameters.plainValue when showPlainValue global is unset', async () => {
		const Story = createStory({plainValue: 'bottom'}, {})

		const {container} = await render(<Story />)

		expect(container.querySelector('.pvp-divider')).not.toBeNull()
		expect(container.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)
		expect(container.querySelector('.pvp-pre')?.textContent).toBe('initial')
	})

	it('switches between right, bottom, and hide while keeping PanelContainer state', async () => {
		const Story = createStory({plainValue: 'bottom'}, {showPlainValue: 'right'})

		const {container, rerender} = await render(<Story />)

		expect(getFirstChildDisplay(container)).toBe('flex')
		expect(container.querySelector('.pvp-divider')).toBeNull()
		expect(container.querySelector('.pvp-container')?.classList.contains('pvp-right')).toBe(true)

		clickUpdate(container)
		await expect.poll(() => container.querySelector('output')?.textContent).toBe('updated')
		expect(container.querySelector('.pvp-pre')?.textContent).toBe('updated')

		setShowPlainValue(Story, 'bottom')
		await rerender(<Story />)

		expect(container.querySelector('.pvp-divider')).not.toBeNull()
		expect(container.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)
		expect(container.querySelector('output')?.textContent).toBe('updated')
		expect(container.querySelector('.pvp-pre')?.textContent).toBe('updated')

		setShowPlainValue(Story, 'hide')
		await rerender(<Story />)

		expect(container.querySelector('.pvp-container')).toBeNull()
		expect(container.querySelector('output')?.textContent).toBe('updated')

		setShowPlainValue(Story, 'right')
		await rerender(<Story />)

		expect(getFirstChildDisplay(container)).toBe('flex')
		expect(container.querySelector('.pvp-container')?.classList.contains('pvp-right')).toBe(true)
		expect(container.querySelector('output')?.textContent).toBe('updated')
		expect(container.querySelector('.pvp-pre')?.textContent).toBe('updated')

		setShowPlainValue(Story, undefined)
		await rerender(<Story />)

		expect(container.querySelector('.pvp-divider')).not.toBeNull()
		expect(container.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)
		expect(container.querySelector('output')?.textContent).toBe('updated')
		expect(container.querySelector('.pvp-pre')?.textContent).toBe('updated')
	})

	it('updates value synchronously when editing while hidden', async () => {
		ensureChannel()
		const emitted: unknown[] = []
		const channel = addons.getChannel()
		const listener = (payload: unknown) => emitted.push(payload)
		channel.on(UPDATE_STORY_ARGS, listener)

		try {
			const Story = createStory({plainValue: 'right'}, {showPlainValue: 'hide'})
			const {container, rerender} = await render(<Story />)

			expect(container.querySelector('.pvp-container')).toBeNull()

			clickUpdate(container)

			await expect.poll(() => container.querySelector('output')?.textContent).toBe('updated')
			expect(emitted).toContainEqual({storyId: Story.id, updatedArgs: {value: 'updated'}})

			setShowPlainValue(Story, 'right')
			await rerender(<Story />)

			expect(container.querySelector('.pvp-pre')?.textContent).toBe('updated')
		} finally {
			channel.off(UPDATE_STORY_ARGS, listener)
		}
	})

	it('collapses right layout to bottom when narrower than 600px and re-attaches ResizeObserver after hide', async () => {
		await expectNoWindowErrors(async () => {
			const Story = createStory({plainValue: 'right'}, {showPlainValue: 'right'})
			const {container, rerender} = await render(<Story />)
			container.style.width = '400px'

			await expect.poll(() => container.querySelector('.pvp-divider')).not.toBeNull()
			expect(container.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)

			setShowPlainValue(Story, 'hide')
			await rerender(<Story />)
			expect(container.querySelector('.pvp-container')).toBeNull()

			container.style.width = '800px'
			setShowPlainValue(Story, 'right')
			await rerender(<Story />)

			await expect.poll(() => getFirstChildDisplay(container)).toBe('flex')
			expect(container.querySelector('.pvp-divider')).toBeNull()

			container.style.width = '400px'
			await expect.poll(() => container.querySelector('.pvp-divider')).not.toBeNull()
			expect(container.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)
		})
	})
})