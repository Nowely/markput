import type {StoryContext, VueRenderer} from '@storybook/vue3-vite'
import {useArgs} from 'storybook/preview-api'
import {defineComponent, h, reactive, ref, watch} from 'vue'

import PlainValuePanel from '../components/Text/PlainValuePanel.vue'
import {NARROW_BREAKPOINT, narrowGlobal, narrowPosition} from './withPlainValue.shared'

// `VueRenderer['storyResult']`, not `VNode`: a decorated story may also be a component
// options object, and the narrower annotation makes this decorator unassignable to `Decorator`,
// which only surfaced once the preview started being typechecked.
export const withPlainValue = (story: () => VueRenderer['storyResult'], context: StoryContext) => {
	// Storybook hooks — ok to call here (hookify wrapper active at decorator level)
	const [args, updateArgs] = useArgs()

	const mergedArgs = {...context.args, ...args}
	const isControlled = 'value' in mergedArgs
	const rawPosition = narrowPosition(context.parameters.plainValue)

	// Stories that don't opt in to the panel, or are uncontrolled.
	if (!rawPosition || !isControlled) {
		return story()
	}

	// Vue has no counterpart to React's `<Story args={...} />`. The component `story()` builds
	// closes over `context.args` and ignores the props it is rendered with (its own args land
	// there through Vue's functional fallthrough, which passes only `class`, `style` and `on*`),
	// and every `story()` call builds a NEW component object. So this decorator:
	//   - builds the story ONCE — calling it per render gives the vnode a fresh type, and Vue
	//     remounts the editor on every keystroke, losing its content, caret and focus;
	//   - writes the value INTO `context.args` and reads `context.globals` through a reactive
	//     proxy so the mounted component patches in place on `forceRemount: false` (in the
	//     Storybook preview `renderToCanvas` already wraps both, and `reactive(proxy) === proxy`;
	//     wrapping here too keeps portable stories and browser specs aligned);
	//   - keeps passing `onChange` on the vnode: `on*` is what fallthrough lets through, and an
	//     `onChange` injected into args would be dropped again by Storybook's own arg sync.
	const liveArgs = reactive(context.args)
	context.args = liveArgs
	const liveGlobals = reactive(context.globals)
	context.globals = liveGlobals
	const Story = story()

	// Args are untyped (`Args` is an index signature), so the panel's string prop is narrowed here.
	const plainValue = () => (typeof liveArgs.value === 'string' ? liveArgs.value : '')

	const onChange = (next: string) => {
		liveArgs.value = next
		// Storybook owns the args; the controls panel and the docs args table read them.
		updateArgs({value: next})
	}

	return defineComponent({
		setup() {
			const wrapperRef = ref<HTMLElement | null>(null)
			const isNarrow = ref(false)

			watch(wrapperRef, (el, _prev, onCleanup) => {
				if (!el) {
					isNarrow.value = false
					return
				}
				const observer = new ResizeObserver(([entry]) => {
					isNarrow.value = entry.contentRect.width < NARROW_BREAKPOINT
				})
				observer.observe(el)
				onCleanup(() => observer.disconnect())
			})

			return () => {
				const requestedPosition = narrowGlobal(liveGlobals.showPlainValue) ?? rawPosition
				const storyNode = h(Story, {onChange})

				// Panel opted in but globally hidden — still wire onChange so controls stay in sync.
				if (requestedPosition === 'hide') {
					return storyNode
				}

				const position = isNarrow.value ? 'bottom' : requestedPosition
				// The layout mirrors withPlainValue.react.tsx element for element: the same story
				// renders in both frameworks, so their HTML snapshots have to be comparable.
				const panel = h(PlainValuePanel, {value: plainValue(), position})

				if (position === 'right') {
					return h('div', {ref: wrapperRef, style: {display: 'flex', height: '100%'}}, [
						h('div', {style: {flex: 3, minWidth: 0, overflowY: 'auto'}}, [storyNode]),
						panel,
					])
				}

				return h('div', {ref: wrapperRef}, [storyNode, h('div', {class: 'pvp-divider'}), panel])
			}
		},
	})
}