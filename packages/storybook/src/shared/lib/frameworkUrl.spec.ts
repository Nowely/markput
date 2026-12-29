import {describe, expect, it} from 'vite-plus/test'

import {buildFrameworkUrl, FRAMEWORKS} from '../../../.storybook-shared/frameworkUrl'

const react = FRAMEWORKS[0]
const vue = FRAMEWORKS[1]

describe('buildFrameworkUrl', () => {
	it('switches dev port on localhost, 127.0.0.1, IPv6 loopback, and matching LAN dev port', () => {
		expect(
			buildFrameworkUrl('react', vue, {protocol: 'http:', hostname: 'localhost'}, {id: 'a--b', type: 'story'})
		).toBe('http://localhost:6007/?path=/story/a--b')
		expect(
			buildFrameworkUrl('vue', react, {protocol: 'https:', hostname: '127.0.0.1'}, {id: 'a--b', type: 'story'})
		).toBe('https://127.0.0.1:6006/?path=/story/a--b')
		expect(
			buildFrameworkUrl(
				'react',
				vue,
				{protocol: 'http:', hostname: '[::1]', port: '6006'},
				{id: 'a--b', type: 'story'}
			)
		).toBe('http://[::1]:6007/?path=/story/a--b')
		expect(
			buildFrameworkUrl(
				'react',
				vue,
				{protocol: 'http:', hostname: '192.168.1.50', port: '6006'},
				{id: 'a--b', type: 'story'}
			)
		).toBe('http://192.168.1.50:6007/?path=/story/a--b')
	})

	it('preserves docs vs story viewMode and ignores non-leaf or empty ids', () => {
		expect(
			buildFrameworkUrl(
				'react',
				vue,
				{protocol: 'https:', hostname: 'markput-react.vercel.app'},
				{id: 'markput-drag--docs', type: 'docs'}
			)
		).toBe('https://markput-vue.vercel.app/?path=/docs/markput-drag--docs')
		expect(
			buildFrameworkUrl(
				'react',
				vue,
				{protocol: 'https:', hostname: 'markput-react.vercel.app'},
				{id: 'markput-drag--markdown', type: 'story', tags: undefined}
			)
		).toBe('https://markput-vue.vercel.app/?path=/story/markput-drag--markdown')
		for (const invalid of [
			{id: 'markput', type: 'root'},
			{id: 'markput-drag', type: 'component'},
			{id: 'markput-group', type: 'group'},
			{id: '', type: 'story'},
		]) {
			expect(
				buildFrameworkUrl('react', vue, {protocol: 'https:', hostname: 'markput-react.vercel.app'}, invalid)
			).toBe('https://markput-vue.vercel.app/')
		}
	})

	it('skips framework-only stories symmetrically when switching frameworks', () => {
		expect(
			buildFrameworkUrl(
				'react',
				vue,
				{protocol: 'https:', hostname: 'markput-react.vercel.app'},
				{id: 'styled-ant--tagged', type: 'story', tags: ['react-only']}
			)
		).toBe('https://markput-vue.vercel.app/')
		expect(
			buildFrameworkUrl(
				'vue',
				react,
				{protocol: 'https:', hostname: 'markput-vue.vercel.app'},
				{id: 'vue-only-page--demo', type: 'story', tags: ['vue-only']}
			)
		).toBe('https://markput-react.vercel.app/')
		expect(
			buildFrameworkUrl(
				'react',
				vue,
				{protocol: 'https:', hostname: 'markput-react.vercel.app'},
				{id: 'markput-drag--markdown', type: 'story', tags: ['autodocs']}
			)
		).toBe('https://markput-vue.vercel.app/?path=/story/markput-drag--markdown')
		expect(buildFrameworkUrl('react', vue, {protocol: 'https:', hostname: 'markput-react.vercel.app'})).toBe(
			'https://markput-vue.vercel.app/'
		)
	})

	it('rewrites paired Vercel production and branch preview hostnames and falls back otherwise', () => {
		expect(buildFrameworkUrl('react', vue, {protocol: 'https:', hostname: 'markput-react.vercel.app'})).toBe(
			'https://markput-vue.vercel.app/'
		)
		expect(buildFrameworkUrl('vue', react, {protocol: 'https:', hostname: 'markput-vue.vercel.app'})).toBe(
			'https://markput-react.vercel.app/'
		)
		expect(
			buildFrameworkUrl('react', vue, {
				protocol: 'https:',
				hostname: 'markput-react-git-fix-vue-nowely.vercel.app',
			})
		).toBe('https://markput-vue-git-fix-vue-nowely.vercel.app/')
		expect(
			buildFrameworkUrl('vue', react, {
				protocol: 'https:',
				hostname: 'markput-vue-git-fix-react-nowely.vercel.app',
			})
		).toBe('https://markput-react-git-fix-react-nowely.vercel.app/')
		expect(
			buildFrameworkUrl(
				'react',
				vue,
				{protocol: 'https:', hostname: 'reactive.example.com'},
				{id: 'a--b', type: 'story'}
			)
		).toBe('https://markput-vue.vercel.app/?path=/story/a--b')
		expect(
			buildFrameworkUrl(
				'react',
				vue,
				{protocol: 'https:', hostname: 'storybook.markput.dev'},
				{id: 'a--b', type: 'story'}
			)
		).toBe('https://markput-vue.vercel.app/?path=/story/a--b')
		expect(
			buildFrameworkUrl(
				'react',
				vue,
				{protocol: 'https:', hostname: 'markput-react-abc123def-nowely.vercel.app'},
				{id: 'a--b', type: 'story'}
			)
		).toBe('https://markput-vue.vercel.app/?path=/story/a--b')
	})
})