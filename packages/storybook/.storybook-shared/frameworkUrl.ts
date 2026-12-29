export type FrameworkId = 'react' | 'vue'
type FrameworkConfig = {id: FrameworkId; label: string; devPort: number}
type FrameworkLocation = {protocol: string; hostname: string; port?: string}
type FrameworkStoryRef = {id: string; type: string; tags?: readonly string[]}

export const FRAMEWORKS: readonly FrameworkConfig[] = [
	{id: 'react', label: 'React', devPort: 6006},
	{id: 'vue', label: 'Vue', devPort: 6007},
]

export function buildFrameworkUrl(
	currentFrameworkId: FrameworkId,
	target: FrameworkConfig,
	location: FrameworkLocation,
	storyData?: FrameworkStoryRef
): string {
	const skipStory =
		target.id !== currentFrameworkId && Boolean(storyData?.tags?.includes(`${currentFrameworkId}-only`))
	const isNavigable = Boolean(
		storyData &&
		storyData.id.trim().length > 0 &&
		(storyData.type === 'story' || storyData.type === 'docs') &&
		!skipStory
	)
	const path = isNavigable && storyData ? `?path=/${storyData.type}/${encodeURIComponent(storyData.id)}` : ''

	const current = FRAMEWORKS.find(f => f.id === currentFrameworkId)
	if (
		location.hostname === 'localhost' ||
		location.hostname === '127.0.0.1' ||
		location.hostname === '[::1]' ||
		(current !== undefined && location.port === String(current.devPort))
	) {
		return `${location.protocol}//${location.hostname}:${target.devPort}/${path}`
	}

	// Anchor hosted rewrites strictly to the paired Vercel project hostnames so branch names
	// or unrelated domains containing `react`/`vue` are never corrupted.
	const vercelPrefix = new RegExp(`^markput-${currentFrameworkId}(?=(?:-git-[^.]+)?\\.vercel\\.app$)`)
	if (vercelPrefix.test(location.hostname)) {
		return `${location.protocol}//${location.hostname.replace(vercelPrefix, `markput-${target.id}`)}/${path}`
	}

	return `https://markput-${target.id}.vercel.app/${path}`
}