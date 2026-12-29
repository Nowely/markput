import {defineMain} from '@storybook/vue3-vite/node'
import vue from '@vitejs/plugin-vue'

import {devPublicStaticDirs, resolveCacheDir, withFrameworkVite} from '../.storybook-shared/vite.ts'

resolveCacheDir()

export default defineMain({
	stories: ['../src/pages/**/*.stories.ts'],
	addons: ['@storybook/addon-docs'],
	framework: {
		name: '@storybook/vue3-vite',
		options: {
			builder: {viteConfigPath: null},
		},
	},
	core: {disableTelemetry: true},
	// Shared *.stories.ts use moduleSuffixes + story() helper, and Storybook 11.1.2's
	// oxc-resolver@11.21.2 / createModuleResolver do not honor moduleSuffixes or docgenTsconfig.
	// Classic builder docgen preserves autodocs prop tables until upstream fixes / Storybook 12.
	features: {docgenServer: false},
	storySorts: [
		{method: 'alphabetical', order: ['Markput', 'Notion', 'Styled', 'API', 'Clipboard'], locales: 'en-US'},
	],
	staticDirs: devPublicStaticDirs,
	viteFinal: withFrameworkVite('vue', vue()),
})