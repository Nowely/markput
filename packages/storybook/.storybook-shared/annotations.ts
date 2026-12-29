import type {GlobalTypes} from 'storybook/internal/types'

/** The framework-free half of the preview: globals and parameters both instances share. */

const globalTypes = {
	showPlainValue: {
		name: 'Plain Value',
		description: 'Plain value panel position',
		toolbar: {
			icon: 'sidebaralt',
			items: [
				{value: 'right', title: 'Show right', icon: 'sidebaralt'},
				{value: 'bottom', title: 'Show bottom', icon: 'bottombar'},
				{value: 'hide', title: 'Hide', icon: 'eyeclose'},
			],
		},
	},
} satisfies GlobalTypes

export const annotationsBase = {
	globalTypes,
	initialGlobals: {showPlainValue: 'right'},
	parameters: {
		controls: {
			expanded: true,
		},
	},
}