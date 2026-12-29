import {composeStories} from '@storybook/react-vite'
import {afterEach, beforeEach, describe, expect, it, vi} from 'vite-plus/test'
import {render} from 'vitest-browser-react'

import {snapshotDom, waitForStylesheets} from '../shared/lib/htmlSnapshot'

const originalFetch = globalThis.fetch.bind(globalThis)

beforeEach(() => {
	vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
		const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
		if (url.startsWith('https://api.github.com/')) {
			const signal = init?.signal ?? (input instanceof Request ? input.signal : undefined)
			if (signal?.aborted) {
				return Promise.reject(
					signal.reason instanceof Error
						? signal.reason
						: new DOMException('The operation was aborted.', 'AbortError')
				)
			}
			return Promise.resolve(
				new Response(JSON.stringify({}), {status: 200, headers: {'Content-Type': 'application/json'}})
			)
		}
		return originalFetch(input, init)
	})
})

afterEach(() => {
	vi.unstubAllGlobals()
})

/** The React-only pages. Everything both frameworks have is swept by the shared `stories.spec.ts`. */

// Automatically import all stories files
const storiesModules = import.meta.glob('./**/*.react.stories.tsx', {eager: true})

// Group stories by category
const storiesByCategory = new Map<string, Record<string, any>>()

for (const [path, module] of Object.entries(storiesModules)) {
	// Extract category from the path: ./Ant/Ant.react.stories.tsx -> Ant
	const match = path.match(/\.\/([^/]+)\//)
	if (!match) continue

	const category = match[1]
	// oxlint-disable-next-line no-unsafe-type-assertion
	const stories = composeStories(module as Parameters<typeof composeStories>[0])

	if (!storiesByCategory.has(category)) {
		storiesByCategory.set(category, {})
	}

	// Merge stories from the same category file
	const categoryStories = storiesByCategory.get(category)!
	Object.assign(categoryStories, stories)
}

const getTests =
	() =>
	([name, Story]: [string, any]) =>
		it(`Story ${name}`, async () => {
			const {container} = await render(<Story />)
			await waitForStylesheets()
			expect(snapshotDom(container)).toMatchSnapshot()
		})

describe('Component: stories', () => {
	for (const [category, stories] of storiesByCategory.entries()) {
		describe(`${category} stories`, () => {
			Object.entries(stories).forEach(getTests())
		})
	}
})