import {defineMain} from '@storybook/react-vite/node'
import react from '@vitejs/plugin-react'

import {devPublicStaticDirs, resolveCacheDir, withFrameworkVite} from '../.storybook-shared/vite.ts'

resolveCacheDir()

export default defineMain({
	stories: ['../src/pages/**/!(*.vue).stories.ts', '../src/pages/**/*.react.stories.tsx'],
	addons: ['@storybook/addon-docs'],
	framework: {
		name: '@storybook/react-vite',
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
		{method: 'alphabetical', order: ['Markput', ['Overview', '*'], 'Notion', 'Styled', 'API'], locales: 'en-US'},
	],
	staticDirs: devPublicStaticDirs,
	viteFinal: withFrameworkVite('react', react()),
})