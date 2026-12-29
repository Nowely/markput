import {composeStories} from '@storybook/react-vite'
import {describe, expect, it} from 'vite-plus/test'
import {userEvent} from 'vite-plus/test/browser'
import {render} from 'vitest-browser-react'

import {findEditingHost} from '../../shared/lib/dom'
import {focusAtEnd} from '../../shared/lib/focus'
import {expectNoWindowErrors} from '../../shared/lib/windowErrors'
import * as stories from './Rsuite.react.stories'

const {Overridden} = composeStories(stories)

describe('Rsuite Overridden story', () => {
	it('accepts typed text without throwing on onChange', async () => {
		await expectNoWindowErrors(async () => {
			const {container, unmount} = await render(<Overridden />)

			try {
				const host = findEditingHost(container)
				const tagTexts = () => [...container.querySelectorAll('.rs-tag')].map(el => el.textContent)

				await focusAtEnd(host)
				await userEvent.keyboard('typed')

				await expect.poll(() => host.textContent).toContain('typed')
				expect(tagTexts()).toEqual(['tag', 'Enter'])
				await expect.poll(() => document.querySelector('.rs-popover')?.textContent).toContain('hellotyped')

				await userEvent.keyboard('{Enter}')

				await expect.poll(tagTexts).toEqual(['tag', 'Enter', 'hellotyped'])
				expect(host.textContent).not.toContain('@hello')
			} finally {
				await unmount()
			}
		})
	})
})