import {composeStory, vueProjectAnnotations} from '@storybook/vue3-vite'
import {addons, ensureChannel} from 'storybook/preview-api'
import {afterEach, describe, expect, it} from 'vite-plus/test'
import {defineComponent, h, nextTick} from 'vue'

import {expectNoWindowErrors} from './windowErrors'

const UPDATE_STORY_ARGS = 'updateStoryArgs'

type RenderContext = Parameters<NonNullable<typeof vueProjectAnnotations.renderToCanvas>>[0]

const cleanups: (() => void | Promise<void>)[] = []
const canvases: HTMLDivElement[] = []

const getFirstChildDisplay = (root: Element): string | undefined =>
	root.firstElementChild instanceof HTMLElement ? root.firstElementChild.style.display : undefined

const clickUpdate = (root: Element): void => {
	const button = [...root.querySelectorAll('button')].find(el => el.textContent === 'Update')
	expect(button).toBeInstanceOf(HTMLButtonElement)
	button?.click()
}

const createHarness = (parameters: Record<string, unknown>, initialGlobals: Record<string, unknown>) => {
	const element = document.createElement('div')
	document.body.append(element)
	canvases.push(element)

	let capturedRenderContext: RenderContext | undefined
	let latestUnmount: (() => void | Promise<void>) | undefined

	cleanups.push(async () => {
		try {
			await latestUnmount?.()
		} finally {
			latestUnmount = undefined
			if (capturedRenderContext) {
				const hooks: unknown = Reflect.get(capturedRenderContext.storyContext, 'hooks')
				if (
					typeof hooks === 'object' &&
					hooks !== null &&
					'clean' in hooks &&
					typeof hooks.clean === 'function'
				) {
					Reflect.apply(hooks.clean, hooks, [])
				}
			}
		}
	})

	const Story = composeStory(
		{
			args: {value: 'initial'},
			parameters,
			render: args =>
				defineComponent({
					setup(_, {attrs}) {
						return () =>
							h('div', [
								h('output', typeof args.value === 'string' ? args.value : ''),
								h(
									'button',
									{
										type: 'button',
										onClick: () => {
											if (typeof attrs.onChange === 'function') attrs.onChange('updated')
										},
									},
									'Update'
								),
							])
					},
				}),
		},
		{title: 'Test/WithPlainValue'},
		{
			initialGlobals,
			renderToCanvas: async (renderContext, canvasElement) => {
				capturedRenderContext = renderContext
				latestUnmount = undefined
				const unmount = await vueProjectAnnotations.renderToCanvas!(renderContext, canvasElement)
				latestUnmount = unmount || undefined
				// Intentionally return nothing so Story.run() does not register a second unmount call.
			},
		}
	)

	const mount = async () => {
		await Story.run({canvasElement: element})
		await nextTick()
	}

	const updateGlobals = async (nextGlobals: Record<string, unknown>) => {
		if (!capturedRenderContext) throw new Error('Story must be mounted before updating globals')
		const unmount = await vueProjectAnnotations.renderToCanvas!(
			{
				...capturedRenderContext,
				forceRemount: false,
				storyContext: {
					...capturedRenderContext.storyContext,
					globals: nextGlobals,
				},
			},
			element
		)
		if (unmount) latestUnmount = unmount
		await nextTick()
	}

	return {canvas: element, storyId: Story.id, mount, updateGlobals}
}

describe('withPlainValue (Vue)', () => {
	afterEach(async () => {
		let firstError: unknown
		let hasError = false
		try {
			for (const cleanup of cleanups.splice(0)) {
				try {
					await cleanup()
				} catch (error) {
					if (!hasError) {
						hasError = true
						firstError = error
					}
				}
			}
		} finally {
			for (const canvas of canvases.splice(0)) {
				canvas.remove()
			}
		}
		if (hasError) throw firstError
	})

	it('respects parameters.plainValue when showPlainValue global is unset', async () => {
		const {canvas, mount} = createHarness({plainValue: 'bottom'}, {})

		await mount()

		expect(canvas.querySelector('.pvp-divider')).not.toBeNull()
		expect(canvas.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)
		expect(canvas.querySelector('.pvp-pre')?.textContent).toBe('initial')
	})

	it('switches panel position live on forceRemount false without remounting the Vue app', async () => {
		const {canvas, mount, updateGlobals} = createHarness({plainValue: 'bottom'}, {showPlainValue: 'right'})

		await mount()

		const app: unknown = Reflect.get(canvas, '__vue_app__')
		expect(app).toBeDefined()
		expect(getFirstChildDisplay(canvas)).toBe('flex')
		expect(canvas.querySelector('.pvp-divider')).toBeNull()
		expect(canvas.querySelector('.pvp-container')?.classList.contains('pvp-right')).toBe(true)

		clickUpdate(canvas)
		await nextTick()
		expect(canvas.querySelector('output')?.textContent).toBe('updated')
		expect(canvas.querySelector('.pvp-pre')?.textContent).toBe('updated')

		await updateGlobals({showPlainValue: 'bottom'})

		expect(Reflect.get(canvas, '__vue_app__')).toBe(app)
		expect(canvas.querySelector('.pvp-divider')).not.toBeNull()
		expect(canvas.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)
		expect(canvas.querySelector('output')?.textContent).toBe('updated')
		expect(canvas.querySelector('.pvp-pre')?.textContent).toBe('updated')

		await updateGlobals({showPlainValue: 'hide'})

		expect(Reflect.get(canvas, '__vue_app__')).toBe(app)
		expect(canvas.querySelector('.pvp-container')).toBeNull()
		expect(canvas.querySelector('output')?.textContent).toBe('updated')

		await updateGlobals({showPlainValue: 'right'})

		expect(Reflect.get(canvas, '__vue_app__')).toBe(app)
		expect(getFirstChildDisplay(canvas)).toBe('flex')
		expect(canvas.querySelector('.pvp-container')?.classList.contains('pvp-right')).toBe(true)
		expect(canvas.querySelector('output')?.textContent).toBe('updated')
		expect(canvas.querySelector('.pvp-pre')?.textContent).toBe('updated')

		await updateGlobals({})

		expect(Reflect.get(canvas, '__vue_app__')).toBe(app)
		expect(canvas.querySelector('.pvp-divider')).not.toBeNull()
		expect(canvas.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)
		expect(canvas.querySelector('output')?.textContent).toBe('updated')
		expect(canvas.querySelector('.pvp-pre')?.textContent).toBe('updated')
	})

	it('keeps value in sync when editing while hidden and reveals updated value when shown again', async () => {
		ensureChannel()
		const emitted: unknown[] = []
		const channel = addons.getChannel()
		const listener = (payload: unknown) => emitted.push(payload)
		channel.on(UPDATE_STORY_ARGS, listener)

		try {
			const {canvas, storyId, mount, updateGlobals} = createHarness(
				{plainValue: 'right'},
				{showPlainValue: 'hide'}
			)

			await mount()
			expect(canvas.querySelector('.pvp-container')).toBeNull()

			clickUpdate(canvas)
			await nextTick()

			expect(canvas.querySelector('output')?.textContent).toBe('updated')
			expect(emitted).toContainEqual({storyId, updatedArgs: {value: 'updated'}})

			await updateGlobals({showPlainValue: 'right'})

			expect(canvas.querySelector('.pvp-pre')?.textContent).toBe('updated')
		} finally {
			channel.off(UPDATE_STORY_ARGS, listener)
		}
	})

	it('collapses right layout to bottom when narrower than 600px and recovers after hide', async () => {
		await expectNoWindowErrors(async () => {
			const {canvas, mount, updateGlobals} = createHarness({plainValue: 'right'}, {showPlainValue: 'right'})
			canvas.style.width = '400px'

			await mount()

			await expect.poll(() => canvas.querySelector('.pvp-divider')).not.toBeNull()
			expect(canvas.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)

			await updateGlobals({showPlainValue: 'hide'})
			expect(canvas.querySelector('.pvp-container')).toBeNull()

			canvas.style.width = '800px'
			await updateGlobals({showPlainValue: 'right'})

			await expect.poll(() => getFirstChildDisplay(canvas)).toBe('flex')
			expect(canvas.querySelector('.pvp-divider')).toBeNull()

			canvas.style.width = '400px'
			await expect.poll(() => canvas.querySelector('.pvp-divider')).not.toBeNull()
			expect(canvas.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)
		})
	})
})