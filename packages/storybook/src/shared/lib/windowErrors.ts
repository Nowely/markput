import {expect} from 'vite-plus/test'

/** Runs `run` while recording `window` `'error'` events and asserts none fired. */
export async function expectNoWindowErrors(run: () => Promise<void>): Promise<void> {
	const errors: string[] = []
	const onError = (event: ErrorEvent) => errors.push(event.message)
	window.addEventListener('error', onError)

	try {
		await run()
		expect(errors).toEqual([])
	} finally {
		window.removeEventListener('error', onError)
	}
}