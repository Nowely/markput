import type {Meta, StoryObj} from '@storybook/react-vite'
import type {ComponentType} from 'react'
import {useEffect, useState} from 'react'
import {Input, Popover, Tag} from 'rsuite'
import type {TagProps} from 'rsuite'

import type {MarkProps, MarkedInputProps} from '@markput/react'
import {MarkedInput, useOverlay} from '@markput/react'

import {MarkedInputStory} from '../../shared/lib/markedInput.react'
import {withStyle} from '../../shared/lib/withStyle.react'

import rsuiteCssUrl from 'rsuite/dist/rsuite.min.css?url'

export default {
	title: 'Styled/Rsuite',
	tags: ['react-only'],
	component: MarkedInput,
	decorators: [withStyle(rsuiteCssUrl)],
	/** A plain annotated field: this page never splits its value into rows (ADR-0011). */
	args: {separator: null},
} as Meta<typeof MarkedInput>

const Overlay = () => {
	const {style, match, select, close} = useOverlay()

	useEffect(() => {
		const handleEnter = (ev: KeyboardEvent) => {
			if (ev.key === 'Enter') {
				ev.preventDefault()
				if (!match) return
				select({value: match.value})
				close()
			}
		}

		document.addEventListener('keydown', handleEnter)
		return () => document.removeEventListener('keydown', handleEnter)
	}, [match])

	return (
		<Popover style={style} visible>
			<i>
				{' '}
				Press the <b>'Enter'</b> to create: <b>{match?.value}</b>{' '}
			</i>
		</Popover>
	)
}

const initialState =
	"Type the '@' to begin creating a @[tag](common). Then press the @[Enter](common) to finish. For example: @hello"

export const Overridden = () => {
	const [value, setValue] = useState(initialState)

	return (
		<Input
			as={MarkedInputStory}
			separator={null}
			Mark={Tag as ComponentType<MarkProps>}
			Overlay={Overlay}
			value={value}
			// Rsuite's InputBase invokes onChange(event.target?.value, event);
			// MarkedInput passes a string rather than an event, so the value arrives as the second arg.
			onChange={(_: unknown, next: unknown) => {
				if (typeof next === 'string') setValue(next)
			}}
			// Rsuite's InputBase passes data-size="md" to `as`, which MarkedInput does not forward to its container slot.
			slotProps={{container: {dataSize: 'md'}}}
			options={[
				{
					markup: '@[__value__](common)',
					mark: ({value}: {value?: string}) => ({children: value}),
					overlay: {trigger: '@'},
				},
			]}
		/>
	)
}

export const TaggedInput: StoryObj<MarkedInputProps<TagProps>> = {
	args: {
		Mark: Tag as ComponentType<TagProps>,
		Overlay,
		defaultValue: initialState,
		className: 'rs-input',
		options: [
			{
				markup: '@[__value__](common)',
				mark: ({value}: MarkProps) => ({children: value}),
				overlay: {trigger: '@'},
			},
		],
		slotProps: {
			container: {
				dataSize: 'md',
				onKeyDown: (e: React.KeyboardEvent) => e.key === 'Enter' && e.preventDefault(),
			},
		},
	},
}