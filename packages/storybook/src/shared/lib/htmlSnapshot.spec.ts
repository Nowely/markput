import {afterEach, describe, expect, it} from 'vite-plus/test'

import {snapshotDom, snapshotHtml} from './htmlSnapshot'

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

	it('groups identical declaration blocks and ignores comment nodes in nth-child selectors', () => {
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
			div > mark:nth-child(2) {
			  background-color: rgb(255, 255, 0);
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
})