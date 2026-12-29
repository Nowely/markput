import React from 'react'
import {Select} from 'storybook/internal/components'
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

// Picked once at load: Storybook's manager cannot switch a custom theme live.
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
	addons.setConfig({
		theme: brandTheme(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
	})

	const getUrlForFramework = (target: FrameworkConfig, storyId?: string): string => {
		const path = storyId ? `?path=/story/${storyId}` : ''

		if (window.location.hostname === 'localhost') {
			return `http://localhost:${target.devPort}/${path}`
		}

		const hostname = window.location.hostname.replace(currentFrameworkId, target.id)
		return `${window.location.protocol}//${hostname}/${path}`
	}

	function FrameworkSwitcherTool() {
		const api = useStorybookApi()
		// oxlint-disable-next-line typescript-eslint/no-unnecessary-condition
		const storyId = api.getCurrentStoryData()?.id

		return React.createElement(Select, {
			ariaLabel: 'Framework',
			options: FRAMEWORK_OPTIONS,
			defaultOptions: currentFrameworkId,
			onSelect: value => {
				const target = FRAMEWORKS.find(f => f.id === value)
				if (!target || target.id === currentFrameworkId) return
				window.location.href = getUrlForFramework(target, storyId)
			},
		})
	}

	addons.register(ADDON_ID, () => {
		addons.add(TOOL_ID, {
			type: types.TOOL,
			title: 'Framework',
			render: FrameworkSwitcherTool,
		})
	})
}