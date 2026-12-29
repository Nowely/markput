import {composeStories} from '@storybook/react-vite'
import {describe, expect, it} from 'vite-plus/test'
import {userEvent} from 'vite-plus/test/browser'
import {render} from 'vitest-browser-react'

import {findEditingHost} from '../../shared/lib/dom'
import {focusAtEnd} from '../../shared/lib/focus'
import {expectNoWindowErrors} from '../../shared/lib/windowErrors'
import * as stories from './Material.react.stories'

const {Overridden} = composeStories(stories)

describe('Material Overridden story', () => {
	it('accepts typed text without throwing on onChange', async () => {
		await expectNoWindowErrors(async () => {
			const {container} = await render(<Overridden />)
			const host = findEditingHost(container)

			await focusAtEnd(host)
			await userEvent.keyboard('typed')

			await expect.poll(() => host.textContent).toContain('typed')
			expect([...container.querySelectorAll('.MuiChip-label')].map(el => el.textContent)).toEqual([
				'first',
				'second',
			])
		})
	})
})