import {describe, expect, it} from 'vite-plus/test'

import {buildFrameworkUrl, FRAMEWORKS} from '../../../.storybook-shared/frameworkUrl'

const react = FRAMEWORKS[0]
const vue = FRAMEWORKS[1]

describe('buildFrameworkUrl', () => {
	it('switches dev port on localhost and 127.0.0.1 while preserving protocol', () => {
		expect(
			buildFrameworkUrl('react', vue, {protocol: 'http:', hostname: 'localhost'}, {id: 'a--b', type: 'story'})
		).toBe('http://localhost:6007/?path=/story/a--b')
		expect(
			buildFrameworkUrl('vue', react, {protocol: 'https:', hostname: '127.0.0.1'}, {id: 'a--b', type: 'story'})
		).toBe('https://127.0.0.1:6006/?path=/story/a--b')
	})

	it('preserves docs vs story viewMode', () => {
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
				{id: 'markput-drag--markdown', type: 'story'}
			)
		).toBe('https://markput-vue.vercel.app/?path=/story/markput-drag--markdown')
	})

	it('skips react-only stories when switching from react to vue', () => {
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

	it('rewrites Vercel production and branch preview prefixes without touching branch names', () => {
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
	})
})