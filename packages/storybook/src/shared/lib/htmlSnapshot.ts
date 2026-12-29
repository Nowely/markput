import {userEvent} from 'vite-plus/test/browser'

const INLINE_ELEMENT = 'span'

// `user-select` is non-inherited in CSS UI 4, but Blink propagates it; comparing against
// the parent keeps snapshots quiet while relying on Chromium's inheritance behavior.
const INHERITED_PROPERTIES = [
	'color',
	'white-space',
	'font-size',
	'font-weight',
	'font-style',
	'cursor',
	'visibility',
	'user-select',
] as const

const SIDES = ['top', 'right', 'bottom', 'left'] as const
type Side = (typeof SIDES)[number]

const SKIP_TAGS = new Set(['style', 'script', 'template'])

interface TagBaseline {
	inherited: Record<(typeof INHERITED_PROPERTIES)[number], string>
	display: string
	position: string
	backgroundColor: string
	padding: string
	borders: Record<Side, string>
	borderRadius: string
	textDecorationLine: string
	opacity: string
	boxSizing: string
	overflowX: string
	overflowY: string
}

const settledLinks = new WeakMap<HTMLLinkElement, string>()

let uaIframe: HTMLIFrameElement | undefined
let uaDocument: Document | undefined
let uaBodyBaseline: Record<(typeof INHERITED_PROPERTIES)[number], string> | undefined
const uaTagCache = new Map<string, TagBaseline>()

export function snapshotHtml(html: string): string {
	const template = document.createElement('template')
	template.innerHTML = html
	return formatRoot(template.content)
}

export async function waitForStylesheets(timeoutMs = 5000): Promise<void> {
	const pending = [...document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].flatMap(link => {
		const href = link.getAttribute('href')
		if (link.disabled || !href || link.sheet !== null || settledLinks.get(link) === href) return []
		return [{link, href}]
	})
	if (pending.length === 0) return

	await Promise.all(
		pending.map(
			({link, href}) =>
				new Promise<void>(resolve => {
					const done = () => {
						clearTimeout(timer)
						link.removeEventListener('load', done)
						link.removeEventListener('error', done)
						settledLinks.set(link, href)
						resolve()
					}
					const timer = setTimeout(done, timeoutMs)
					link.addEventListener('load', done)
					link.addEventListener('error', done)
				})
		)
	)
}

/**
 * Clears any lingering Playwright `:hover` state left by an earlier test on the shared page,
 * waits for enabled stylesheets to finish loading, and captures HTML + allowlisted computed styles.
 */
export async function captureStorySnapshot(container: Element): Promise<string> {
	const shield = document.createElement('div')
	shield.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;z-index:2147483647;'
	document.body.append(shield)

	try {
		await userEvent.hover(shield)
		await waitForStylesheets()
		return snapshotDom(container)
	} finally {
		shield.remove()
	}
}

export function snapshotDom(container: Element): string {
	const freezeStyle = document.createElement('style')
	freezeStyle.textContent = '*, *::before, *::after { transition: none !important; animation: none !important; }'
	document.head.append(freezeStyle)

	try {
		const clone = container.cloneNode(true)
		const html = clone instanceof Element ? formatRoot(clone) : ''
		const rulesByDeclarations = new Map<string, string[]>()

		const walk = (parent: Element, parentStyle: CSSStyleDeclaration, parentSelector: string) => {
			const children = parent.children
			for (let i = 0; i < children.length; i++) {
				const el = children[i]
				if (SKIP_TAGS.has(el.localName)) continue

				const style = getComputedStyle(el)
				const segment = children.length === 1 ? el.localName : `${el.localName}:nth-child(${i + 1})`
				const selector = parentSelector ? `${parentSelector} > ${segment}` : segment
				if (el.isConnected) {
					const {tag, body} = getUaBaseline(el)
					const declarations = collectDeclarations(style, parentStyle, tag, body)

					if (declarations.length > 0) {
						const block = declarations.map(line => `  ${line}`).join('\n')
						const selectors = rulesByDeclarations.get(block)
						if (selectors) {
							selectors.push(selector)
						} else {
							rulesByDeclarations.set(block, [selector])
						}
					}
				}

				if (el.localName !== 'svg') {
					walk(el, style, selector)
				}
			}
		}

		walk(container, getComputedStyle(container), '')

		if (rulesByDeclarations.size === 0) return html

		const rules = [...rulesByDeclarations.entries()]
			.map(([block, selectors]) => `${selectors.join(',\n')} {\n${block}\n}`)
			.join('\n')

		return `${html}\n<style>\n${rules}\n</style>`
	} finally {
		freezeStyle.remove()
	}
}

function getUaBaseline(el: Element): {
	tag: TagBaseline
	body: Record<(typeof INHERITED_PROPERTIES)[number], string>
} {
	if (!uaIframe?.isConnected || !uaDocument?.defaultView || !uaBodyBaseline) {
		uaIframe?.remove()
		uaIframe = undefined
		uaDocument = undefined
		uaBodyBaseline = undefined
		uaTagCache.clear()

		const iframe = document.createElement('iframe')
		iframe.setAttribute('aria-hidden', 'true')
		iframe.style.cssText = 'position:fixed;left:-9999px;top:0;width:0;height:0;border:0;visibility:hidden;'
		document.body.append(iframe)

		try {
			const doc = iframe.contentDocument
			const win = doc?.defaultView
			if (!doc || !win) {
				throw new Error('Could not initialize isolated UA baseline iframe')
			}
			// Initialize Standards Mode to match Storybook and Vitest instead of about:blank Quirks Mode.
			doc.open()
			doc.write('<!DOCTYPE html>')
			doc.close()
			uaIframe = iframe
			uaDocument = doc
			uaBodyBaseline = readInherited(win.getComputedStyle(doc.body))
		} catch (error) {
			iframe.remove()
			throw error
		}
	}

	const isSvg = el.namespaceURI === 'http://www.w3.org/2000/svg'
	const rawType = !isSvg && el.localName === 'input' ? el.getAttribute('type') : null
	const inputType = !isSvg && el.localName === 'input' ? (rawType ? rawType.toLowerCase() : 'text') : ''
	const key = isSvg ? `svg:${el.localName}` : inputType ? `input:${inputType}` : el.localName
	const cached = uaTagCache.get(key)
	if (cached) return {tag: cached, body: uaBodyBaseline}

	const probe = isSvg
		? uaDocument.createElementNS('http://www.w3.org/2000/svg', el.localName)
		: uaDocument.createElement(el.localName)
	if (inputType) {
		probe.setAttribute('type', inputType)
	}
	uaDocument.body.append(probe)
	const win = uaDocument.defaultView
	if (!win) {
		probe.remove()
		throw new Error('Isolated UA baseline iframe window disappeared')
	}
	const baseline = readTagBaseline(win.getComputedStyle(probe))
	probe.remove()

	uaTagCache.set(key, baseline)
	return {tag: baseline, body: uaBodyBaseline}
}

function readInherited(style: CSSStyleDeclaration): Record<(typeof INHERITED_PROPERTIES)[number], string> {
	return {
		color: style.getPropertyValue('color'),
		'white-space': style.getPropertyValue('white-space'),
		'font-size': style.getPropertyValue('font-size'),
		'font-weight': style.getPropertyValue('font-weight'),
		'font-style': style.getPropertyValue('font-style'),
		cursor: style.getPropertyValue('cursor'),
		visibility: style.getPropertyValue('visibility'),
		'user-select': style.getPropertyValue('user-select'),
	}
}

function readBorders(style: CSSStyleDeclaration): Record<Side, string> {
	const readSide = (side: Side): string => {
		const borderStyle = style.getPropertyValue(`border-${side}-style`)
		const width = style.getPropertyValue(`border-${side}-width`)
		if (!borderStyle || borderStyle === 'none' || !width || width === '0px') return ''
		return `${width} ${borderStyle} ${style.getPropertyValue(`border-${side}-color`)}`
	}
	return {
		top: readSide('top'),
		right: readSide('right'),
		bottom: readSide('bottom'),
		left: readSide('left'),
	}
}

function readTagBaseline(style: CSSStyleDeclaration): TagBaseline {
	return {
		inherited: readInherited(style),
		display: style.display,
		position: style.position,
		backgroundColor: style.backgroundColor,
		padding: collapseFourValues(style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft),
		borders: readBorders(style),
		borderRadius: collapseBorderRadius(style),
		textDecorationLine: style.textDecorationLine,
		opacity: style.opacity,
		boxSizing: style.boxSizing,
		overflowX: style.overflowX,
		overflowY: style.overflowY,
	}
}

function collapseFourValues(top: string, right: string, bottom: string, left: string): string {
	if (top === right && right === bottom && bottom === left) return top
	if (top === bottom && right === left) return `${top} ${right}`
	if (right === left) return `${top} ${right} ${bottom}`
	return `${top} ${right} ${bottom} ${left}`
}

function splitCssTokens(value: string): string[] {
	const tokens: string[] = []
	let depth = 0
	let start = 0
	for (let i = 0; i < value.length; i++) {
		const ch = value[i]
		if (ch === '(') depth++
		else if (ch === ')') depth = Math.max(0, depth - 1)
		else if (ch === ' ' && depth === 0) {
			if (i > start) tokens.push(value.slice(start, i))
			start = i + 1
		}
	}
	if (start < value.length) tokens.push(value.slice(start))
	return tokens
}

function collapseBorderRadius(style: CSSStyleDeclaration): string {
	const corners = [
		style.borderTopLeftRadius,
		style.borderTopRightRadius,
		style.borderBottomRightRadius,
		style.borderBottomLeftRadius,
	]
	if (corners.every(value => !value)) return ''
	const pairs = corners.map(value => {
		const [horizontal = '', vertical = horizontal] = splitCssTokens(value)
		return {horizontal, vertical}
	})
	if (pairs.some(pair => pair.horizontal !== pair.vertical)) {
		const h = collapseFourValues(pairs[0].horizontal, pairs[1].horizontal, pairs[2].horizontal, pairs[3].horizontal)
		const v = collapseFourValues(pairs[0].vertical, pairs[1].vertical, pairs[2].vertical, pairs[3].vertical)
		return `${h} / ${v}`
	}
	return collapseFourValues(pairs[0].horizontal, pairs[1].horizontal, pairs[2].horizontal, pairs[3].horizontal)
}

function normalizeAlignment(value: string): string {
	return value.replace(/\bflow-(start|end)\b/g, 'flex-$1')
}

function collectDeclarations(
	style: CSSStyleDeclaration,
	parentStyle: CSSStyleDeclaration,
	uaTag: TagBaseline,
	uaBody: Record<(typeof INHERITED_PROPERTIES)[number], string>
): string[] {
	const declarations: string[] = []

	for (const prop of INHERITED_PROPERTIES) {
		const value = style.getPropertyValue(prop)
		if (!value || value === parentStyle.getPropertyValue(prop)) continue
		// Skip form-control / UA overrides like Linux `13.3333px` vs macOS `11px` when unchanged from UA.
		if (uaTag.inherited[prop] !== uaBody[prop] && value === uaTag.inherited[prop]) continue
		declarations.push(`${prop}: ${value};`)
	}

	const display = style.display
	if (display && display !== uaTag.display) {
		declarations.push(`display: ${display};`)
	}

	if (style.position && style.position !== uaTag.position) {
		declarations.push(`position: ${style.position};`)
	}

	const isFlex = display === 'flex' || display === 'inline-flex'
	const isGrid = display === 'grid' || display === 'inline-grid'
	if (isFlex) {
		if (style.flexDirection && style.flexDirection !== 'row') {
			declarations.push(`flex-direction: ${style.flexDirection};`)
		}
		if (style.flexWrap && style.flexWrap !== 'nowrap') {
			declarations.push(`flex-wrap: ${style.flexWrap};`)
		}
	}
	if (isFlex || isGrid) {
		const alignItems = normalizeAlignment(style.alignItems)
		if (alignItems && alignItems !== 'normal') {
			declarations.push(`align-items: ${alignItems};`)
		}
		const justifyContent = normalizeAlignment(style.justifyContent)
		if (justifyContent && justifyContent !== 'normal') {
			declarations.push(`justify-content: ${justifyContent};`)
		}
	}

	const bg = style.backgroundColor
	if (bg && bg !== uaTag.backgroundColor) {
		declarations.push(`background-color: ${bg};`)
	}

	const padding = collapseFourValues(style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft)
	if (padding && padding !== uaTag.padding) {
		declarations.push(`padding: ${padding};`)
	}

	const currentBorders = readBorders(style)
	const changedBorders = SIDES.flatMap(side => {
		const current = currentBorders[side]
		if (current === uaTag.borders[side]) return []
		return [{side, value: current || 'none'}]
	})
	if (changedBorders.length === 4 && changedBorders.every(b => b.value === changedBorders[0].value)) {
		declarations.push(`border: ${changedBorders[0].value};`)
	} else {
		for (const border of changedBorders) {
			declarations.push(`border-${border.side}: ${border.value};`)
		}
	}

	const borderRadius = collapseBorderRadius(style)
	if (borderRadius && borderRadius !== uaTag.borderRadius) {
		declarations.push(`border-radius: ${borderRadius};`)
	}

	const textDecoration = style.textDecorationLine
	if (textDecoration && textDecoration !== uaTag.textDecorationLine) {
		declarations.push(`text-decoration-line: ${textDecoration};`)
	}

	if (style.opacity && style.opacity !== uaTag.opacity) {
		declarations.push(`opacity: ${style.opacity};`)
	}

	if (style.boxSizing && style.boxSizing !== uaTag.boxSizing) {
		declarations.push(`box-sizing: ${style.boxSizing};`)
	}

	const ox = style.overflowX
	const oy = style.overflowY
	const oxChanged = Boolean(ox && ox !== uaTag.overflowX)
	const oyChanged = Boolean(oy && oy !== uaTag.overflowY)
	if (oxChanged && oyChanged && ox === oy) {
		declarations.push(`overflow: ${ox};`)
	} else {
		if (oxChanged) declarations.push(`overflow-x: ${ox};`)
		if (oyChanged) declarations.push(`overflow-y: ${oy};`)
	}

	return declarations
}

function formatRoot(root: ParentNode): string {
	stripUnstableAttributes(root)
	return formatChildren(root, 0).join('\n')
}

function stripUnstableAttributes(parent: ParentNode): void {
	for (const element of parent.querySelectorAll('[class],[style]')) {
		element.removeAttribute('class')
		element.removeAttribute('style')
	}
}

function formatChildren(parent: Node, depth: number): string[] {
	return Array.from(parent.childNodes).flatMap(child => formatNode(child, depth))
}

function formatNode(node: ChildNode, depth: number): string[] {
	if (node instanceof Text) {
		if (node.data === '') return []
		return [`${indent(depth)}${serializeText(node.data)}`]
	}

	// Framework bookkeeping, not rendered content: Vue leaves `<!--v-if-->` and `<!---->`
	// placeholders where a conditional or an empty fragment sits, React leaves nothing. Keeping
	// them would make the two frameworks' snapshots differ over something no user can see.
	if (node instanceof Comment) {
		return []
	}

	if (node instanceof Element) {
		return formatElement(node, depth)
	}

	return []
}

function formatElement(element: Element, depth: number): string[] {
	if (element.childNodes.length === 0 || hasOnlyTextChildren(element)) {
		return [`${indent(depth)}${serializeInline(element.outerHTML)}`]
	}

	const shellElement = element.cloneNode(false)
	if (!(shellElement instanceof Element)) {
		return [`${indent(depth)}${serializeInline(element.outerHTML)}`]
	}

	const shell = shellElement.outerHTML
	const closeTag = `</${element.localName}>`

	if (!shell.endsWith(closeTag)) {
		return [`${indent(depth)}${serializeInline(element.outerHTML)}`]
	}

	const openTag = shell.slice(0, -closeTag.length)
	const children = formatChildren(element, depth + 1)
	// An element whose children all format to nothing renders as EMPTY, and has to print like a
	// genuinely empty one — otherwise the frameworks disagree over something no user can see.
	// The controls layer with nothing open is exactly that shape: React leaves it childless,
	// Vue leaves one `<!--v-if-->` placeholder per unopened piece.
	if (children.length === 0) return [`${indent(depth)}${openTag}${closeTag}`]
	return [`${indent(depth)}${openTag}`, ...children, `${indent(depth)}${closeTag}`]
}

function hasOnlyTextChildren(element: Element): boolean {
	return Array.from(element.childNodes).every(child => child instanceof Text)
}

function serializeText(value: string): string {
	const wrapper = document.createElement(INLINE_ELEMENT)
	wrapper.textContent = value
	return serializeInline(wrapper.innerHTML)
}

function serializeInline(value: string): string {
	return value.replaceAll('\r\n', '&#10;').replaceAll('\n', '&#10;').replaceAll('\r', '&#13;')
}

function indent(depth: number): string {
	return '  '.repeat(depth)
}