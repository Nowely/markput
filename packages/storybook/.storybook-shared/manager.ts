import React from 'react'
import {Select} from 'storybook/internal/components'
import {addons, types, useStorybookApi} from 'storybook/manager-api'
import {create} from 'storybook/theming'

import {buildFrameworkUrl, FRAMEWORK_OPTIONS, FRAMEWORKS, type FrameworkId} from './frameworkUrl'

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

	function FrameworkSwitcherTool() {
		const api = useStorybookApi()

		return React.createElement(Select, {
			ariaLabel: 'Framework',
			options: FRAMEWORK_OPTIONS,
			defaultOptions: currentFrameworkId,
			onSelect: value => {
				const target = FRAMEWORKS.find(f => f.id === value)
				if (!target || target.id === currentFrameworkId) return
				window.location.href = buildFrameworkUrl(
					currentFrameworkId,
					target,
					window.location,
					api.getCurrentStoryData()
				)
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