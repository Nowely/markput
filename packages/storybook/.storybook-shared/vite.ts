import {resolve} from 'node:path'

import {mergeConfig} from 'vite-plus'
import type {InlineConfig, PluginOption} from 'vite-plus'

const baseExtensions = ['.mjs', '.js', '.mts', '.ts', '.jsx', '.tsx', '.json']

export function resolveCacheDir(): void {
	// `CACHE_DIR` reaches Vite via builder-vite's `storybook-external-globals-plugin`
	// (which ignores `configDir`/`cacheKey` and uses `empathic/package`). Vite cannot
	// resolve a relative alias replacement, so resolve it once against cwd.
	process.env.CACHE_DIR &&= resolve(process.env.CACHE_DIR)
}

// Builder-vite auto-adds `publicDir` in production builds, but not in dev (where the favicon preset only checks `staticDirs`).
export const devPublicStaticDirs = (
	dirs: ({from: string; to: string} | string)[] = [],
	{configType}: {configType?: string}
) => (configType === 'DEVELOPMENT' ? [...dirs, '../public'] : dirs)

/**
 * Applies the framework Vite plugin and `resolve.extensions` used by vitest/tsc (`moduleSuffixes`).
 * Storybook 11's `builder-vite` already isolates Vite's own `cacheDir` by hashing `configDir`.
 */
export const withFrameworkVite =
	(framework: 'react' | 'vue', plugin: PluginOption) =>
	(config: InlineConfig): InlineConfig => {
		const extensions = framework === 'react' ? ['.react.tsx', '.react.ts'] : ['.vue.ts', '.vue.tsx']
		const merged = mergeConfig<InlineConfig, InlineConfig>(config, {plugins: [plugin]})
		const existing = config.resolve?.extensions?.length ? config.resolve.extensions : baseExtensions
		return {
			...merged,
			resolve: {
				...merged.resolve,
				extensions: [...new Set([...extensions, ...existing])],
			},
		}
	}