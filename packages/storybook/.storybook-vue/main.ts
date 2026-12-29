import {resolve, sep} from 'node:path'

import {defineMain} from '@storybook/vue3-vite/node'
import vue from '@vitejs/plugin-vue'
import type {InlineConfig, Plugin, PluginOption} from 'vite-plus'

import {devPublicStaticDirs, resolveCacheDir, withFrameworkVite} from '../.storybook-shared/vite.ts'

resolveCacheDir()

const vueSrcDir = resolve(import.meta.dirname, '../../vue/markput/src') + sep
const vueIndex = resolve(import.meta.dirname, '../../vue/markput/index.ts')
const coreSrcDir = resolve(import.meta.dirname, '../../core/src') + sep
const coreIndex = resolve(import.meta.dirname, '../../core/index.ts')

const shouldTrackDocgenHotUpdate = (file: string): boolean => {
	if (file.endsWith('.vue')) return true
	const resolved = resolve(file)
	if (/\.(spec|bench)\.ts$/.test(resolved) || resolved.includes(`${sep}__testing__${sep}`)) return false
	return (
		resolved === vueIndex ||
		resolved === coreIndex ||
		resolved.startsWith(vueSrcDir) ||
		resolved.startsWith(coreSrcDir)
	)
}

function scopeVueComponentMeta(option: PluginOption): PluginOption {
	if (Array.isArray(option)) return option.map(scopeVueComponentMeta)
	if (option instanceof Promise) return option.then(scopeVueComponentMeta)
	if (typeof option !== 'object' || option === null) return option
	if (option.name !== 'storybook:vue-component-meta-plugin' || !('transform' in option)) return option

	const {transform} = option
	if (typeof transform !== 'object' || typeof transform.handler !== 'function') return option

	const {filter, handler} = transform
	const nextFilter =
		filter?.id && typeof filter.id === 'object' && !Array.isArray(filter.id) && !(filter.id instanceof RegExp)
			? {...filter, id: {...filter.id, include: /\.vue$/}}
			: filter

	const nextOption: Plugin = {
		...option,
		transform: {
			...transform,
			filter: nextFilter,
			handler(src, id, hookOptions) {
				if (!id.endsWith('.vue')) return undefined
				return handler.call(this, src, id, hookOptions)
			},
		},
	}

	if ('handleHotUpdate' in option && option.handleHotUpdate) {
		const {handleHotUpdate} = option
		if (typeof handleHotUpdate === 'function') {
			nextOption.handleHotUpdate = function (ctx) {
				if (!shouldTrackDocgenHotUpdate(ctx.file)) return undefined
				return handleHotUpdate.call(this, ctx)
			}
		} else if (typeof handleHotUpdate === 'object' && typeof handleHotUpdate.handler === 'function') {
			const hmrHandler = handleHotUpdate.handler
			nextOption.handleHotUpdate = {
				...handleHotUpdate,
				handler(ctx) {
					if (!shouldTrackDocgenHotUpdate(ctx.file)) return undefined
					return hmrHandler.call(this, ctx)
				},
			}
		}
	}

	return nextOption
}

const baseVueVite = withFrameworkVite('vue', vue())

// `vue-component-meta` otherwise transforms every workspace `.ts` file (including `@markput/core`),
// attaching `__docgenInfo` to 140+ non-component exports and bloating `stories.vue` to ~3.5 MB.
// Only `.vue` SFCs (including `MarkedInput.vue`) need `__docgenInfo`, and `handleHotUpdate` is scoped
// to `.vue` plus `@markput/{vue,core}` sources so edits to Storybook `.ts`/`.vue.ts` files keep Vite HMR.
const vueViteFinal = (config: InlineConfig) => {
	const merged = baseVueVite(config)
	return merged.plugins ? {...merged, plugins: merged.plugins.map(scopeVueComponentMeta)} : merged
}

export default defineMain({
	stories: ['../src/pages/**/!(*.react).stories.ts'],
	addons: ['@storybook/addon-docs'],
	framework: {
		name: '@storybook/vue3-vite',
		options: {
			builder: {viteConfigPath: null},
			docgen: {plugin: 'vue-component-meta', tsconfig: 'packages/storybook/tsconfig.vue.json'},
		},
	},
	core: {disableTelemetry: true},
	// Shared *.stories.ts use moduleSuffixes + story() helper, and Storybook 11.1.2's
	// oxc-resolver@11.21.2 / createModuleResolver do not honor moduleSuffixes or docgenTsconfig.
	// Classic builder docgen preserves autodocs prop tables until upstream fixes / Storybook 12.
	features: {docgenServer: false},
	storySorts: [
		{method: 'alphabetical', order: ['Markput', ['Overview', '*'], 'Notion', 'Styled', 'API'], locales: 'en-US'},
	],
	staticDirs: devPublicStaticDirs,
	viteFinal: vueViteFinal,
})