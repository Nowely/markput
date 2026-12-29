import React from 'react'
import {ActionList, Button, PopoverProvider} from 'storybook/internal/components'
import {addons, types, useStorybookApi} from 'storybook/manager-api'
import {create} from 'storybook/theming'

import {buildFrameworkUrl, FRAMEWORKS, type FrameworkId} from './frameworkUrl'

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

	const currentFramework = FRAMEWORKS.find(f => f.id === currentFrameworkId) ?? FRAMEWORKS[0]

	const CheckIcon = () =>
		React.createElement(
			'svg',
			{
				width: 14,
				height: 14,
				viewBox: '0 0 14 14',
				fill: 'none',
				stroke: 'currentColor',
				strokeWidth: 1.75,
				strokeLinecap: 'round',
				strokeLinejoin: 'round',
				'aria-hidden': true,
			},
			React.createElement('path', {d: 'M3 7.5 5.5 10 11 4'})
		)

	function FrameworkSwitcherTool() {
		const api = useStorybookApi()

		return React.createElement(PopoverProvider, {
			ariaLabel: 'Framework',
			placement: 'bottom-start',
			padding: 0,
			popover: ({onHide}) =>
				React.createElement(
					ActionList,
					null,
					FRAMEWORKS.map(framework => {
						if (framework.id === currentFrameworkId) {
							return React.createElement(
								ActionList.Item,
								{key: framework.id, active: true},
								React.createElement(
									ActionList.Action,
									{ariaLabel: false, onClick: onHide, 'aria-current': 'page'},
									React.createElement(ActionList.Icon, null, React.createElement(CheckIcon)),
									React.createElement(ActionList.Text, null, framework.label)
								)
							)
						}
						const href = buildFrameworkUrl(
							currentFrameworkId,
							framework,
							window.location,
							api.getCurrentStoryData()
						)
						return React.createElement(
							ActionList.Item,
							{key: framework.id},
							React.createElement(
								ActionList.Link,
								{
									ariaLabel: false,
									href,
									onClick: onHide,
									onAuxClick: (event: React.MouseEvent<HTMLElement>) => {
										if (event.button === 1) onHide()
									},
								},
								// Leading icon slot avoids Storybook 11's 8px first-child padding mismatch between <a> and <button>.
								React.createElement(ActionList.Icon, null),
								React.createElement(ActionList.Text, null, framework.label)
							)
						)
					})
				),
			// oxlint-disable-next-line no-unsafe-type-assertion -- PopoverProviderProps types children with type `string`, though Storybook's Button forwards refs as expected at runtime.
			children: React.createElement(
				Button,
				{
					variant: 'ghost',
					padding: 'small',
					ariaLabel: `Framework: ${currentFramework.label}`,
					tooltip: 'Switch framework',
				},
				currentFramework.label
			) as unknown as React.ReactElement<React.DOMAttributes<Element>, string>,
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