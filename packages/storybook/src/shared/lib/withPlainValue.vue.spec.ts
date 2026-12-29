import type {StoryContext, VueRenderer} from '@storybook/vue3-vite'
import {vueProjectAnnotations} from '@storybook/vue3-vite'
import {addons, applyHooks, ensureChannel, HooksContext} from 'storybook/preview-api'
import {afterEach, describe, expect, it} from 'vite-plus/test'
import {defineComponent, h, nextTick} from 'vue'

import {withPlainValue} from './withPlainValue.vue'

const UPDATE_STORY_ARGS = 'updateStoryArgs'

let cleanup: (() => void | Promise<void>) | undefined
let canvas: HTMLDivElement | undefined

const getFirstChildDisplay = (root: Element): string | undefined =>
	root.firstElementChild instanceof HTMLElement ? root.firstElementChild.style.display : undefined

type RenderStoryContext = Parameters<NonNullable<typeof vueProjectAnnotations.renderToCanvas>>[0]['storyContext']

const createStoryContext = (overrides: Partial<RenderStoryContext> = {}): RenderStoryContext => {
	const hooks = new HooksContext<VueRenderer>()
	// oxlint-disable-next-line no-unsafe-type-assertion
	const ctx = {
		id: 'test-with-plain-value-vue',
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
	} as RenderStoryContext
	ctx.context = ctx
	return ctx
}

const createHarness = (initialContext: RenderStoryContext) => {
	canvas = document.createElement('div')
	document.body.append(canvas)

	const decorated = applyHooks<VueRenderer>(vueProjectAnnotations.applyDecorators!)(
		(context: StoryContext) =>
			defineComponent({
				setup(_, {attrs}) {
					return () =>
						h('div', [
							h('output', typeof context.args.value === 'string' ? context.args.value : ''),
							h(
								'button',
								{
									type: 'button',
									onClick: () => {
										const onChange = attrs.onChange
										if (typeof onChange === 'function') onChange('updated')
									},
								},
								'Update'
							),
						])
				},
			}),
		[withPlainValue]
	)

	let currentContext = initialContext

	const renderWith = async (overrides: Partial<RenderStoryContext>, forceRemount = false) => {
		currentContext = {
			...currentContext,
			...overrides,
			args: overrides.args ?? currentContext.args,
			globals: overrides.globals ?? currentContext.globals,
			parameters: overrides.parameters ?? currentContext.parameters,
		}
		currentContext.context = currentContext
		const unmount = await vueProjectAnnotations.renderToCanvas!(
			{
				id: currentContext.id,
				name: currentContext.name,
				title: currentContext.title,
				componentId: currentContext.componentId,
				tags: currentContext.tags,
				storyFn: () => decorated(currentContext),
				unboundStoryFn: context => decorated(context),
				forceRemount,
				showMain: () => undefined,
				showError: error => {
					throw new Error(`${error.title}: ${error.description}`)
				},
				showException: error => {
					throw error
				},
				storyContext: currentContext,
			},
			canvas!
		)
		cleanup = unmount || undefined
		await nextTick()
	}

	return {canvas, renderWith}
}

describe('withPlainValue (Vue)', () => {
	afterEach(async () => {
		await cleanup?.()
		cleanup = undefined
		canvas?.remove()
		canvas = undefined
	})

	it('respects parameters.plainValue when showPlainValue global is unset', async () => {
		const {canvas, renderWith} = createHarness(
			createStoryContext({
				parameters: {plainValue: 'bottom'},
				globals: {},
			})
		)

		await renderWith({}, true)

		expect(canvas.querySelector('.pvp-divider')).not.toBeNull()
		expect(canvas.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)
		expect(canvas.querySelector('.pvp-pre')?.textContent).toBe('initial')
	})

	it('switches panel position live on forceRemount false without remounting the Vue app', async () => {
		const {canvas, renderWith} = createHarness(
			createStoryContext({
				parameters: {plainValue: 'bottom'},
				globals: {showPlainValue: 'right'},
			})
		)

		await renderWith({}, true)

		expect(getFirstChildDisplay(canvas)).toBe('flex')
		expect(canvas.querySelector('.pvp-divider')).toBeNull()
		expect(canvas.querySelector('.pvp-container')?.classList.contains('pvp-right')).toBe(true)

		await renderWith({globals: {showPlainValue: 'bottom'}}, false)

		expect(canvas.querySelector('.pvp-divider')).not.toBeNull()
		expect(canvas.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)

		await renderWith({globals: {showPlainValue: 'hide'}}, false)

		expect(canvas.querySelector('.pvp-container')).toBeNull()
		expect(canvas.querySelector('output')?.textContent).toBe('initial')

		await renderWith({globals: {showPlainValue: 'right'}}, false)

		expect(getFirstChildDisplay(canvas)).toBe('flex')
		expect(canvas.querySelector('.pvp-container')?.classList.contains('pvp-right')).toBe(true)

		await renderWith({globals: {}}, false)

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
			const {canvas, renderWith} = createHarness(
				createStoryContext({
					parameters: {plainValue: 'right'},
					globals: {showPlainValue: 'hide'},
				})
			)

			await renderWith({}, true)
			expect(canvas.querySelector('.pvp-container')).toBeNull()

			canvas.querySelector('button')?.click()
			await nextTick()

			expect(canvas.querySelector('output')?.textContent).toBe('updated')
			expect(emitted).toContainEqual({storyId: 'test-with-plain-value-vue', updatedArgs: {value: 'updated'}})

			await renderWith({globals: {showPlainValue: 'right'}}, false)

			expect(canvas.querySelector('.pvp-pre')?.textContent).toBe('updated')
		} finally {
			channel.off(UPDATE_STORY_ARGS, listener)
		}
	})

	it('collapses right layout to bottom when narrower than 600px and recovers after hide', async () => {
		const {canvas, renderWith} = createHarness(
			createStoryContext({
				parameters: {plainValue: 'right'},
				globals: {showPlainValue: 'right'},
			})
		)
		canvas.style.width = '400px'

		await renderWith({}, true)

		await expect.poll(() => canvas.querySelector('.pvp-divider')).not.toBeNull()
		expect(canvas.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)

		await renderWith({globals: {showPlainValue: 'hide'}}, false)
		expect(canvas.querySelector('.pvp-container')).toBeNull()

		canvas.style.width = '800px'
		await renderWith({globals: {showPlainValue: 'right'}}, false)

		await expect.poll(() => getFirstChildDisplay(canvas)).toBe('flex')
		expect(canvas.querySelector('.pvp-divider')).toBeNull()

		canvas.style.width = '400px'
		await expect.poll(() => canvas.querySelector('.pvp-divider')).not.toBeNull()
		expect(canvas.querySelector('.pvp-container')?.classList.contains('pvp-bottom')).toBe(true)
	})
})