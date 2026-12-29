const INLINE_ELEMENT = 'span'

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

const BLOCK_TAGS = new Set([
	'div',
	'section',
	'p',
	'pre',
	'h1',
	'h2',
	'h3',
	'h4',
	'h5',
	'h6',
	'ul',
	'ol',
	'li',
	'blockquote',
	'hr',
	'header',
	'footer',
	'main',
	'nav',
	'article',
	'aside',
])

const INLINE_TAGS = new Set(['span', 'mark', 'strong', 'em', 'b', 'i', 'code', 'a', 'label', 'small', 'sub', 'sup'])
const INLINE_BLOCK_TAGS = new Set(['button', 'input', 'textarea', 'select'])
const SIDES = ['top', 'right', 'bottom', 'left'] as const

export function snapshotHtml(html: string): string {
	const template = document.createElement('template')
	template.innerHTML = html
	stripUnstableAttributes(template.content)

	return formatChildren(template.content, 0).join('\n')
}

export async function waitForStylesheets(): Promise<void> {
	const pending = [...document.head.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]')].filter(
		link => !link.disabled && link.sheet === null
	)
	if (pending.length === 0) return

	await Promise.all(
		pending.map(
			link =>
				new Promise<void>(resolve => {
					const done = () => {
						link.removeEventListener('load', done)
						link.removeEventListener('error', done)
						resolve()
					}
					link.addEventListener('load', done)
					link.addEventListener('error', done)
				})
		)
	)
	await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
}

export function snapshotDom(container: Element): string {
	const html = snapshotHtml(container.innerHTML)
	const rulesByDeclarations = new Map<string, string[]>()

	const walk = (parent: Element, parentStyle: CSSStyleDeclaration, parentSelector: string) => {
		const children = parent.children
		for (let i = 0; i < children.length; i++) {
			const el = children[i]
			const style = getComputedStyle(el)
			const segment = children.length === 1 ? el.localName : `${el.localName}:nth-child(${i + 1})`
			const selector = parentSelector ? `${parentSelector} > ${segment}` : segment
			const declarations = collectDeclarations(el, style, parentStyle)

			if (declarations.length > 0) {
				const block = declarations.map(line => `  ${line}`).join('\n')
				const selectors = rulesByDeclarations.get(block)
				if (selectors) {
					selectors.push(selector)
				} else {
					rulesByDeclarations.set(block, [selector])
				}
			}

			walk(el, style, selector)
		}
	}

	walk(container, getComputedStyle(container), '')

	if (rulesByDeclarations.size === 0) return html

	const rules = [...rulesByDeclarations.entries()]
		.map(([block, selectors]) => `${selectors.join(',\n')} {\n${block}\n}`)
		.join('\n')

	return `${html}\n<style>\n${rules}\n</style>`
}

function defaultDisplayFor(tag: string): string | undefined {
	if (BLOCK_TAGS.has(tag)) return 'block'
	if (INLINE_TAGS.has(tag)) return 'inline'
	if (INLINE_BLOCK_TAGS.has(tag)) return 'inline-block'
	return undefined
}

function collapseFourValues(top: string, right: string, bottom: string, left: string): string {
	if (top === right && right === bottom && bottom === left) return top
	if (top === bottom && right === left) return `${top} ${right}`
	if (right === left) return `${top} ${right} ${bottom}`
	return `${top} ${right} ${bottom} ${left}`
}

function collectDeclarations(el: Element, style: CSSStyleDeclaration, parentStyle: CSSStyleDeclaration): string[] {
	const declarations: string[] = []

	for (const prop of INHERITED_PROPERTIES) {
		const value = style.getPropertyValue(prop)
		if (value && value !== parentStyle.getPropertyValue(prop)) {
			declarations.push(`${prop}: ${value};`)
		}
	}

	const display = style.display
	if (display && display !== defaultDisplayFor(el.localName)) {
		declarations.push(`display: ${display};`)
	}

	if (style.position && style.position !== 'static') {
		declarations.push(`position: ${style.position};`)
	}

	if (display === 'flex' || display === 'inline-flex') {
		if (style.flexDirection && style.flexDirection !== 'row') {
			declarations.push(`flex-direction: ${style.flexDirection};`)
		}
		if (style.flexWrap && style.flexWrap !== 'nowrap') {
			declarations.push(`flex-wrap: ${style.flexWrap};`)
		}
		if (style.alignItems && style.alignItems !== 'normal') {
			declarations.push(`align-items: ${style.alignItems};`)
		}
		if (style.justifyContent && style.justifyContent !== 'normal') {
			declarations.push(`justify-content: ${style.justifyContent};`)
		}
	}

	const bg = style.backgroundColor
	if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') {
		declarations.push(`background-color: ${bg};`)
	}

	const padding = collapseFourValues(style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft)
	if (padding !== '0px') {
		declarations.push(`padding: ${padding};`)
	}

	const activeBorders = SIDES.flatMap(side => {
		const borderStyle = style.getPropertyValue(`border-${side}-style`)
		const width = style.getPropertyValue(`border-${side}-width`)
		if (!borderStyle || borderStyle === 'none' || !width || width === '0px') return []
		const color = style.getPropertyValue(`border-${side}-color`)
		return [{side, value: `${width} ${borderStyle} ${color}`}]
	})
	if (activeBorders.length === 4 && activeBorders.every(b => b.value === activeBorders[0].value)) {
		declarations.push(`border: ${activeBorders[0].value};`)
	} else {
		for (const border of activeBorders) {
			declarations.push(`border-${border.side}: ${border.value};`)
		}
	}

	const borderRadius = collapseFourValues(
		style.borderTopLeftRadius,
		style.borderTopRightRadius,
		style.borderBottomRightRadius,
		style.borderBottomLeftRadius
	)
	if (borderRadius !== '0px') {
		declarations.push(`border-radius: ${borderRadius};`)
	}

	const textDecoration = style.textDecorationLine
	if (textDecoration && textDecoration !== 'none') {
		declarations.push(`text-decoration-line: ${textDecoration};`)
	}

	if (style.opacity && style.opacity !== '1') {
		declarations.push(`opacity: ${style.opacity};`)
	}

	if (style.boxSizing && style.boxSizing !== 'content-box') {
		declarations.push(`box-sizing: ${style.boxSizing};`)
	}

	if (style.overflowX && style.overflowX !== 'visible') {
		declarations.push(`overflow-x: ${style.overflowX};`)
	}

	if (style.overflowY && style.overflowY !== 'visible') {
		declarations.push(`overflow-y: ${style.overflowY};`)
	}

	return declarations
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