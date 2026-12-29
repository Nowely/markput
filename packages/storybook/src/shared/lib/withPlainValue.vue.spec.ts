import {composeStory, vueProjectAnnotations} from '@storybook/vue3-vite'
import {addons, ensureChannel} from 'storybook/preview-api'
import {afterEach, describe, expect, it} from 'vite-plus/test'
import {defineComponent, h, nextTick} from 'vue'

const UPDATE_STORY_ARGS = 'updateStoryArgs'

type RenderContext = Parameters<NonNullable<typeof vueProjectAnnotations.renderToCanvas>>[0]

let cleanup: (() => void | Promise<void>) | undefined
let canvas: HTMLDivElement | undefined

const getFirstChildDisplay = (root: Element): string | undefined =>
	root.firstElementChild instanceof HTMLElement ? root.firstElementChild.style.display : undefined

const createHarness = (parameters: Record<string, unknown>, initialGlobals: Record<string, unknown>) => {
	const element = document.createElement('div')
	document.body.append(element)
	canvas = element

	let capturedRenderContext: RenderContext | undefined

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
				const unmount = await vueProjectAnnotations.renderToCanvas!(renderContext, canvasElement)
				cleanup = unmount || undefined
				return unmount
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
		cleanup = unmount || undefined
		await nextTick()
	}

	return {canvas: element, storyId: Story.id, mount, updateGlobals}
}

describe('withPlainValue (Vue)', () => {
	afterEach(async () => {
		await cleanup?.()
		cleanup = undefined
		canvas?.remove()
		canvas = undefined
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

		expect(getFirstChildDisplay(canvas)).toBe('flex')
		expect(canvas.querySelector('.pvp-divider')).toBeNull()
		expect(canvas.querySelector('.pvp-container')?.classList.contains('pvp-right')).toBe(true)

		await updateGlobals({showPlainValue: 'bottom'})

		expect(canvas.querySelector('.pvp-divider')).not.toBeNull()
		expect(canvas.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)

		await updateGlobals({showPlainValue: 'hide'})

		expect(canvas.querySelector('.pvp-container')).toBeNull()
		expect(canvas.querySelector('output')?.textContent).toBe('initial')

		await updateGlobals({showPlainValue: 'right'})

		expect(getFirstChildDisplay(canvas)).toBe('flex')
		expect(canvas.querySelector('.pvp-container')?.classList.contains('pvp-right')).toBe(true)

		await updateGlobals({})

		expect(canvas.querySelector('.pvp-divider')).not.toBeNull()
		expect(canvas.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)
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

			canvas.querySelector('button')?.click()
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
		const errors: string[] = []
		const onError = (event: ErrorEvent) => errors.push(event.message)
		window.addEventListener('error', onError)

		try {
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
			expect(errors).toEqual([])
		} finally {
			window.removeEventListener('error', onError)
		}
	})
})