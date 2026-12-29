import {afterEach, describe, expect, it} from 'vite-plus/test'
import {userEvent} from 'vite-plus/test/browser'

import {captureStorySnapshot, snapshotDom, snapshotHtml, waitForStylesheets} from './htmlSnapshot'

describe('snapshotHtml', () => {
	it('formats nested html, strips unstable attributes and drops framework comments', () => {
		const html =
			'<div class="wrapper" style="color: red"><span contenteditable="true">Hello</span><mark tabindex="0"><strong>wor</strong><em>ld</em></mark><!--v-if--></div>'

		expect(snapshotHtml(html)).toMatchInlineSnapshot(`
			"<div>
			  <span contenteditable="true">Hello</span>
			  <mark tabindex="0">
			    <strong>wor</strong>
			    <em>ld</em>
			  </mark>
			</div>"
		`)
	})

	it('represents multiline text and attribute values without raw snapshot line breaks', () => {
		const html = '<div><span contenteditable="true">hello\n</span><pre data-value="a\nb">a\nb</pre></div>'

		expect(snapshotHtml(html)).toMatchInlineSnapshot(`
			"<div>
			  <span contenteditable="true">hello&#10;</span>
			  <pre data-value="a&#10;b">a&#10;b</pre>
			</div>"
		`)
	})

	it('keeps browser serialization for void elements', () => {
		const html = '<div><input class="checkbox" style="color: red" type="checkbox"><span>Done</span></div>'

		expect(snapshotHtml(html)).toMatchInlineSnapshot(`
			"<div>
			  <input type="checkbox">
			  <span>Done</span>
			</div>"
		`)
	})

	it('escapes serialized text and attribute content', () => {
		const html = '<div data-value="a &amp; b &quot;c&quot;">Tom &amp; Jerry &lt;3</div>'

		expect(snapshotHtml(html)).toBe('<div data-value="a &amp; b &quot;c&quot;">Tom &amp; Jerry &lt;3</div>')
	})
})

describe('waitForStylesheets', () => {
	const added: HTMLElement[] = []

	afterEach(() => {
		for (const el of added.splice(0)) el.remove()
	})

	it('resolves immediately for a link without href, settles failed links without hanging, and re-checks reused links when href changes', async () => {
		const emptyLink = document.createElement('link')
		emptyLink.rel = 'stylesheet'
		document.head.append(emptyLink)
		added.push(emptyLink)

		const emptyStart = performance.now()
		await expect(waitForStylesheets(2000)).resolves.toBeUndefined()
		expect(performance.now() - emptyStart).toBeLessThan(500)

		const stalledLink = document.createElement('link')
		stalledLink.rel = 'stylesheet'
		stalledLink.href = 'data:text/css,/*a*/'
		await new Promise<void>(resolve => {
			stalledLink.addEventListener('load', () => resolve(), {once: true})
			document.head.append(stalledLink)
			added.push(stalledLink)
		})
		// Simulate an unloaded stylesheet with no browser event in flight.
		Object.defineProperty(stalledLink, 'sheet', {configurable: true, value: null})

		const firstStart = performance.now()
		await expect(waitForStylesheets(50)).resolves.toBeUndefined()
		expect(performance.now() - firstStart).toBeGreaterThanOrEqual(40)

		const secondStart = performance.now()
		await expect(waitForStylesheets(2000)).resolves.toBeUndefined()
		expect(performance.now() - secondStart).toBeLessThan(500)

		await new Promise<void>(resolve => {
			stalledLink.addEventListener('load', () => resolve(), {once: true})
			stalledLink.href = 'data:text/css,/*b*/'
		})

		let resolved = false
		const waitPromise = waitForStylesheets(2000).then(() => {
			resolved = true
			return undefined
		})
		await new Promise(resolve => setTimeout(resolve, 20))
		expect(resolved).toBe(false)

		const thirdStart = performance.now()
		stalledLink.dispatchEvent(new Event('load'))
		await expect(waitPromise).resolves.toBeUndefined()
		expect(performance.now() - thirdStart).toBeLessThan(500)
	})
})

describe('snapshotDom', () => {
	const mounted: HTMLElement[] = []

	const mountHtml = (html: string): HTMLDivElement => {
		const root = document.createElement('div')
		root.innerHTML = html
		document.body.append(root)
		mounted.push(root)
		return root
	}

	afterEach(() => {
		for (const el of mounted.splice(0)) el.remove()
	})

	it('omits the style block when elements have only default and inherited styles', () => {
		const root = mountHtml('<div><span>plain</span></div>')

		expect(snapshotDom(root)).toBe('<div>\n  <span>plain</span>\n</div>')
	})

	it('captures allowlisted computed styles and skips default values', () => {
		const root = mountHtml(
			'<div style="color: rgb(255, 0, 0); display: flex; flex-direction: column; border: 1px solid rgb(0, 0, 255); border-radius: 4px; padding: 2px 6px;"><span style="border: 0px none rgb(0, 0, 0); opacity: 0.5;">hi</span></div>'
		)

		expect(snapshotDom(root)).toMatchInlineSnapshot(`
			"<div>
			  <span>hi</span>
			</div>
			<style>
			div {
			  color: rgb(255, 0, 0);
			  display: flex;
			  flex-direction: column;
			  padding: 2px 6px;
			  border: 1px solid rgb(0, 0, 255);
			  border-radius: 4px;
			}
			div > span {
			  display: block;
			  opacity: 0.5;
			}
			</style>"
		`)
	})

	it('groups identical declaration blocks and ignores comment nodes and UA mark background', () => {
		const root = mountHtml(
			'<div><!--v-if--><span style="color: rgb(0, 128, 0);">a</span><mark>b</mark><span style="color: rgb(0, 128, 0);">c</span></div>'
		)

		expect(snapshotDom(root)).toMatchInlineSnapshot(`
			"<div>
			  <span>a</span>
			  <mark>b</mark>
			  <span>c</span>
			</div>
			<style>
			div > span:nth-child(1),
			div > span:nth-child(3) {
			  color: rgb(0, 128, 0);
			}
			</style>"
		`)
	})

	it('emits per-side borders when sides differ and collapses uniform padding shorthands', () => {
		const root = mountHtml(
			'<div style="padding: 8px 8px 8px 8px; border-top: 2px solid rgb(1, 2, 3); border-bottom: 1px dashed rgb(4, 5, 6);">box</div>'
		)

		expect(snapshotDom(root)).toMatchInlineSnapshot(`
			"<div>box</div>
			<style>
			div {
			  padding: 8px;
			  border-top: 2px solid rgb(1, 2, 3);
			  border-bottom: 1px dashed rgb(4, 5, 6);
			}
			</style>"
		`)
	})

	it('filters UA defaults on li, checkbox input, and button elements', () => {
		const root = mountHtml('<ul><li>item</li></ul><input type="checkbox"><button type="button">ok</button>')

		expect(snapshotDom(root)).toBe(
			'<ul>\n  <li>item</li>\n</ul>\n<input type="checkbox">\n<button type="button">ok</button>'
		)
	})

	it('collapses equal overflow axes and formats elliptical border-radius', () => {
		const root = mountHtml('<div style="overflow: hidden; border-radius: 10px 20px / 30px 40px;">box</div>')

		expect(snapshotDom(root)).toMatchInlineSnapshot(`
			"<div>box</div>
			<style>
			div {
			  border-radius: 10px 20px / 30px 40px;
			  overflow: hidden;
			}
			</style>"
		`)
	})

	it('keeps selectors aligned with markup when a table has direct tr children', () => {
		const root = document.createElement('div')
		const table = document.createElement('table')
		const tr = document.createElement('tr')
		const td = document.createElement('td')
		td.textContent = 'cell'
		td.style.color = 'rgb(10, 20, 30)'
		tr.append(td)
		table.append(tr)
		root.append(table)
		document.body.append(root)
		mounted.push(root)

		expect(snapshotDom(root)).toMatchInlineSnapshot(`
			"<table>
			  <tr>
			    <td>cell</td>
			  </tr>
			</table>
			<style>
			table > tr > td {
			  color: rgb(10, 20, 30);
			}
			</style>"
		`)
	})

	it('handles detached elements without emitting empty or spurious declarations', () => {
		const root = document.createElement('div')
		root.innerHTML = '<div>detached</div><button type="button">detached</button>'

		expect(snapshotDom(root)).toBe('<div>detached</div>\n<button type="button">detached</button>')
	})

	it('preserves calc() values in border-radius without splitting on internal spaces', () => {
		const root = mountHtml('<div style="border-radius: calc(50% - 2px);">box</div>')

		expect(snapshotDom(root)).toMatchInlineSnapshot(`
			"<div>box</div>
			<style>
			div {
			  border-radius: calc(50% - 2px);
			}
			</style>"
		`)
	})

	it('re-initializes the isolated UA baseline iframe after it is removed from the document', () => {
		const first = mountHtml('<div>warm</div>')
		expect(snapshotDom(first)).toBe('<div>warm</div>')

		document.querySelector('iframe[aria-hidden="true"]')?.remove()

		const second = mountHtml('<select><option>a</option></select>')
		expect(snapshotDom(second)).toBe('<select>\n  <option>a</option>\n</select>')
	})

	it('snaps an active CSS transition to its target value', () => {
		const style = document.createElement('style')
		style.textContent =
			'.tr-box { background-color: rgb(0, 0, 0); transition: background-color 1s linear; } .tr-box.active { background-color: rgb(255, 0, 0); }'
		document.head.append(style)
		mounted.push(style)

		const root = mountHtml('<div class="tr-box">box</div>')
		const box = root.firstElementChild
		expect(box).toBeInstanceOf(HTMLElement)
		if (!(box instanceof HTMLElement)) return
		expect(getComputedStyle(box).backgroundColor).toBe('rgb(0, 0, 0)')
		box.classList.add('active')

		expect(snapshotDom(root)).toContain('background-color: rgb(255, 0, 0);')
	})

	it('clears active hover state in captureStorySnapshot', async () => {
		const style = document.createElement('style')
		style.textContent = '.hv-box { width: 80px; height: 40px; } .hv-box:hover { background-color: rgb(255, 0, 0); }'
		document.head.append(style)
		mounted.push(style)

		const root = mountHtml('<div class="hv-box">hover</div>')
		const box = root.firstElementChild
		expect(box).toBeInstanceOf(HTMLElement)
		if (!(box instanceof HTMLElement)) return
		await userEvent.hover(box)

		expect(getComputedStyle(box).backgroundColor).toBe('rgb(255, 0, 0)')
		expect(await captureStorySnapshot(root)).not.toContain('rgb(255, 0, 0)')
	})
})