import React from 'react'
import {Select} from 'storybook/internal/components'
import type {API_LeafEntry} from 'storybook/internal/types'
import {addons, types, useStorybookApi} from 'storybook/manager-api'
import {create} from 'storybook/theming'

type FrameworkId = 'react' | 'vue'
type FrameworkConfig = {id: FrameworkId; label: string; devPort: number}

const FRAMEWORKS: readonly FrameworkConfig[] = [
	{id: 'react', label: 'React', devPort: 6006},
	{id: 'vue', label: 'Vue', devPort: 6007},
]

const FRAMEWORK_OPTIONS = FRAMEWORKS.map(f => ({value: f.id, title: f.label}))

const ADDON_ID = 'framework-switcher'
const TOOL_ID = `${ADDON_ID}/tool`

let removeMediaListener: (() => void) | undefined

const brandTheme = (base: 'light' | 'dark') =>
	create({
		base,
		brandTitle: 'Markput',
		brandUrl: 'https://markput.vercel.app',
		brandImage: base === 'dark' ? './markput-lockup-dark.svg' : './markput-lockup.svg',
		colorPrimary: base === 'dark' ? '#ffce70' : '#9c6a00',
		colorSecondary: base === 'dark' ? '#a97c00' : '#9c6a00',
	})

export function registerManager(currentFrameworkId: FrameworkId): void {
	const darkMedia = window.matchMedia('(prefers-color-scheme: dark)')

	addons.setConfig({
		theme: brandTheme(darkMedia.matches ? 'dark' : 'light'),
	})

	const getUrlForFramework = (target: FrameworkConfig, storyData?: API_LeafEntry): string => {
		const skipStory = target.id === 'vue' && storyData?.tags.includes('react-only')
		const path =
			storyData && !skipStory ? `?path=/${storyData.type === 'docs' ? 'docs' : 'story'}/${storyData.id}` : ''

		if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') {
			return `${window.location.protocol}//${window.location.hostname}:${target.devPort}/${path}`
		}

		// Replace the explicit currentFrameworkId (first match, i.e. the `markput-<fw>` prefix)
		// instead of sniffing with `hostname.includes()` so Vercel branch names are not misread.
		const hostname = window.location.hostname.replace(currentFrameworkId, target.id)
		return `${window.location.protocol}//${hostname}/${path}`
	}

	function FrameworkSwitcherTool() {
		const api = useStorybookApi()

		return React.createElement(Select, {
			ariaLabel: 'Framework',
			options: FRAMEWORK_OPTIONS,
			defaultOptions: currentFrameworkId,
			onSelect: value => {
				const target = FRAMEWORKS.find(f => f.id === value)
				if (!target || target.id === currentFrameworkId) return
				window.location.href = getUrlForFramework(target, api.getCurrentStoryData())
			},
		})
	}

	addons.register(ADDON_ID, api => {
		removeMediaListener?.()
		const handleThemeChange = (event: MediaQueryListEvent) => {
			api.setOptions({theme: brandTheme(event.matches ? 'dark' : 'light')})
		}
		darkMedia.addEventListener('change', handleThemeChange)
		removeMediaListener = () => darkMedia.removeEventListener('change', handleThemeChange)

		addons.add(TOOL_ID, {
			type: types.TOOL,
			title: 'Framework',
			render: FrameworkSwitcherTool,
		})
	})
}