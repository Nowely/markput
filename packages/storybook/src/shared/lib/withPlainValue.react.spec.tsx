import type {ReactRenderer, StoryContext} from '@storybook/react-vite'
import {addons, applyHooks, defaultDecorateStory, ensureChannel, HooksContext} from 'storybook/preview-api'
import {describe, expect, it} from 'vite-plus/test'
import {render} from 'vitest-browser-react'

import {withPlainValue} from './withPlainValue.react'

const UPDATE_STORY_ARGS = 'updateStoryArgs'

const getFirstChildDisplay = (root: Element): string | undefined =>
	root.firstElementChild instanceof HTMLElement ? root.firstElementChild.style.display : undefined

const createDecorated = () =>
	applyHooks<ReactRenderer>(defaultDecorateStory)(
		(context: StoryContext) => {
			const onChange = context.args.onChange
			return (
				<div>
					<output>{typeof context.args.value === 'string' ? context.args.value : ''}</output>
					<button type="button" onClick={() => typeof onChange === 'function' && onChange('updated')}>
						Update
					</button>
				</div>
			)
		},
		[withPlainValue]
	)

const createStoryContext = (hooks: HooksContext<ReactRenderer>, overrides: Partial<StoryContext> = {}): StoryContext =>
	// oxlint-disable-next-line no-unsafe-type-assertion
	({
		id: 'test-with-plain-value-react',
		title: 'Test/WithPlainValue',
		name: 'Default',
		componentId: 'test-with-plain-value',
		tags: [],
		viewMode: 'story',
		args: {value: 'initial'},
		initialArgs: {value: 'initial'},
		argTypes: {},
		globals: {},
		parameters: {plainValue: 'right'},
		hooks,
		canvasElement: document.createElement('div'),
		...overrides,
	}) as StoryContext

describe('withPlainValue (React)', () => {
	it('respects parameters.plainValue when showPlainValue global is unset', async () => {
		const decorated = createDecorated()
		const hooks = new HooksContext()
		const element = decorated(
			createStoryContext(hooks, {
				parameters: {plainValue: 'bottom'},
				globals: {},
			})
		)

		const {container} = await render(element)

		expect(container.querySelector('.pvp-divider')).not.toBeNull()
		expect(container.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)
		expect(container.querySelector('.pvp-pre')?.textContent).toBe('initial')
	})

	it('switches between right, bottom, and hide while keeping PanelContainer state', async () => {
		const decorated = createDecorated()
		const hooks = new HooksContext()
		const renderState = (globals: Record<string, unknown>) =>
			decorated(
				createStoryContext(hooks, {
					parameters: {plainValue: 'bottom'},
					globals,
				})
			)

		const {container, rerender} = await render(renderState({showPlainValue: 'right'}))

		expect(getFirstChildDisplay(container)).toBe('flex')
		expect(container.querySelector('.pvp-divider')).toBeNull()
		expect(container.querySelector('.pvp-container')?.classList.contains('pvp-right')).toBe(true)

		await rerender(renderState({showPlainValue: 'bottom'}))

		expect(container.querySelector('.pvp-divider')).not.toBeNull()
		expect(container.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)

		await rerender(renderState({showPlainValue: 'hide'}))

		expect(container.querySelector('.pvp-container')).toBeNull()
		expect(container.querySelector('output')?.textContent).toBe('initial')

		await rerender(renderState({showPlainValue: 'right'}))

		expect(getFirstChildDisplay(container)).toBe('flex')
		expect(container.querySelector('.pvp-container')?.classList.contains('pvp-right')).toBe(true)

		await rerender(renderState({}))

		expect(container.querySelector('.pvp-divider')).not.toBeNull()
		expect(container.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)
	})

	it('updates value synchronously when editing while hidden', async () => {
		ensureChannel()
		const emitted: unknown[] = []
		const channel = addons.getChannel()
		const listener = (payload: unknown) => emitted.push(payload)
		channel.on(UPDATE_STORY_ARGS, listener)

		try {
			const decorated = createDecorated()
			const hooks = new HooksContext()
			const renderState = (globals: Record<string, unknown>) =>
				decorated(
					createStoryContext(hooks, {
						args: {value: 'initial'},
						parameters: {plainValue: 'right'},
						globals,
					})
				)

			const {container, rerender} = await render(renderState({showPlainValue: 'hide'}))

			expect(container.querySelector('.pvp-container')).toBeNull()

			container.querySelector('button')?.click()

			await expect.poll(() => container.querySelector('output')?.textContent).toBe('updated')
			expect(emitted).toContainEqual({storyId: 'test-with-plain-value-react', updatedArgs: {value: 'updated'}})

			await rerender(renderState({showPlainValue: 'right'}))

			expect(container.querySelector('.pvp-pre')?.textContent).toBe('updated')
		} finally {
			channel.off(UPDATE_STORY_ARGS, listener)
		}
	})

	it('collapses right layout to bottom when narrower than 600px and re-attaches ResizeObserver after hide', async () => {
		const decorated = createDecorated()
		const hooks = new HooksContext()
		const renderState = (globals: Record<string, unknown>) =>
			decorated(
				createStoryContext(hooks, {
					parameters: {plainValue: 'right'},
					globals,
				})
			)

		const {container, rerender} = await render(renderState({showPlainValue: 'right'}))
		container.style.width = '400px'

		await expect.poll(() => container.querySelector('.pvp-divider')).not.toBeNull()
		expect(container.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)

		await rerender(renderState({showPlainValue: 'hide'}))
		expect(container.querySelector('.pvp-container')).toBeNull()

		container.style.width = '800px'
		await rerender(renderState({showPlainValue: 'right'}))

		await expect.poll(() => getFirstChildDisplay(container)).toBe('flex')
		expect(container.querySelector('.pvp-divider')).toBeNull()

		container.style.width = '400px'
		await expect.poll(() => container.querySelector('.pvp-divider')).not.toBeNull()
		expect(container.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)
	})
})