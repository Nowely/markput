import type {Decorator} from '@storybook/react-vite'
import {useInsertionEffect} from 'react'
import type {ComponentType} from 'react'

const styleLinks = new Map<string, HTMLLinkElement>()
const activeCounts = new Map<string, number>()

const ensureStyleLink = (href: string) => {
	let link = styleLinks.get(href)

	if (!link?.isConnected) {
		link = document.createElement('link')
		link.rel = 'stylesheet'
		link.href = href
		link.disabled = true
		document.head.append(link)
		styleLinks.set(href, link)
	}

	return link
}

function StyleHost({href, Story}: {href: string; Story: ComponentType}) {
	useInsertionEffect((): (() => void) => {
		const link = ensureStyleLink(href)
		const count = (activeCounts.get(href) ?? 0) + 1
		activeCounts.set(href, count)
		link.disabled = false

		return () => {
			const next = (activeCounts.get(href) ?? 1) - 1
			if (next <= 0) {
				activeCounts.delete(href)
				link.disabled = true
				const current = styleLinks.get(href)
				if (current) current.disabled = true
			} else {
				activeCounts.set(href, next)
			}
		}
	}, [href])

	return <Story />
}

export const withStyle =
	(href: string): Decorator =>
	Story => <StyleHost href={href} Story={Story} />