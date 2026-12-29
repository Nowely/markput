import type {Decorator} from '@storybook/react-vite'
import {useCallback, useEffect, useRef, useState} from 'react'
import type {ComponentType} from 'react'
import {useArgs} from 'storybook/preview-api'

import {PlainValuePanel} from '../components/Text'
import {NARROW_BREAKPOINT, narrowGlobal, narrowPosition, type PanelGlobalPosition} from './withPlainValue.shared'

// ─── Proper React component that owns all local state ─────────────────────────
// withPlainValue (a Storybook decorator) is NOT called as a React component —
// it is invoked as a plain function inside Storybook's hookify wrapper.
// Calling React hooks (useState, useEffect) from that context can produce
// undefined initial state on the first render.
// PanelContainer IS a real React component: React creates a dedicated fiber
// for it, so useState always initialises correctly.

interface PanelContainerProps {
	Story: ComponentType<{args?: Record<string, unknown>}>
	args: Record<string, unknown>
	value: string
	position: PanelGlobalPosition
	updateArgs: (update: Record<string, unknown>) => void
}

function PanelContainer({Story, args, value: valueProp, position: positionProp, updateArgs}: PanelContainerProps) {
	const [value, setValue] = useState(valueProp)
	const [prevValueProp, setPrevValueProp] = useState(valueProp)

	// Sync when the external value changes (e.g. Storybook controls panel).
	// getDerivedStateFromProps pattern: call setState during render when prop drifts.
	if (valueProp !== prevValueProp) {
		setPrevValueProp(valueProp)
		setValue(valueProp)
	}

	const wrapperRef = useRef<HTMLDivElement>(null)
	const [isNarrow, setIsNarrow] = useState(false)
	const isHidden = positionProp === 'hide'

	// Responsive: switch to 'bottom' when wrapper is narrower than 600px.
	useEffect(() => {
		if (isHidden) {
			setIsNarrow(false)
			return
		}
		const el = wrapperRef.current
		if (!el) return
		const observer = new ResizeObserver(([entry]) => {
			setIsNarrow(entry.contentRect.width < NARROW_BREAKPOINT)
		})
		observer.observe(el)
		return () => observer.disconnect()
	}, [isHidden])

	const handleChange = useCallback(
		(newValue: string) => {
			setValue(newValue)
			updateArgs({value: newValue})
		},
		[updateArgs]
	)

	const storyArgs = {...args, value, onChange: handleChange}

	// Panel opted in but globally hidden — keep PanelContainer mounted so local state and onChange stay in sync.
	if (positionProp === 'hide') {
		return <Story args={storyArgs} />
	}

	const position = isNarrow ? 'bottom' : positionProp

	if (position === 'right') {
		return (
			<div ref={wrapperRef} style={{display: 'flex', height: '100%'}}>
				<div style={{flex: 3, minWidth: 0, overflowY: 'auto'}}>
					<Story args={storyArgs} />
				</div>
				<PlainValuePanel value={value} position="right" />
			</div>
		)
	}

	return (
		<div ref={wrapperRef}>
			<Story args={storyArgs} />
			<div className="pvp-divider" />
			<PlainValuePanel value={value} position="bottom" />
		</div>
	)
}

// ─── Global Storybook decorator ───────────────────────────────────────────────

export const withPlainValue: Decorator = (Story, context) => {
	// Only Storybook hooks at this level — no React hooks.
	const [args, updateArgs] = useArgs()

	const mergedArgs = {...context.args, ...args}
	const isControlled = 'value' in mergedArgs
	const rawPosition = narrowPosition(context.parameters.plainValue)

	// Stories that don't opt in to the panel, or are uncontrolled.
	if (!rawPosition || !isControlled) {
		return <Story />
	}

	const position = narrowGlobal(context.globals.showPlainValue) ?? rawPosition

	return (
		<PanelContainer
			Story={Story}
			args={mergedArgs}
			value={typeof mergedArgs.value === 'string' ? mergedArgs.value : ''}
			position={position}
			updateArgs={updateArgs}
		/>
	)
}