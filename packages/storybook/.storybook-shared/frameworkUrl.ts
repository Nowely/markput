export type FrameworkId = 'react' | 'vue'
export type FrameworkConfig = {id: FrameworkId; label: string; devPort: number}
export type FrameworkLocation = {protocol: string; hostname: string}
export type FrameworkStoryRef = {id: string; type: string; tags?: readonly string[]}

export const FRAMEWORKS: readonly FrameworkConfig[] = [
	{id: 'react', label: 'React', devPort: 6006},
	{id: 'vue', label: 'Vue', devPort: 6007},
]

export const FRAMEWORK_OPTIONS = FRAMEWORKS.map(f => ({value: f.id, title: f.label}))

export function buildFrameworkUrl(
	currentFrameworkId: FrameworkId,
	target: FrameworkConfig,
	location: FrameworkLocation,
	storyData?: FrameworkStoryRef
): string {
	const skipStory = target.id === 'vue' && storyData?.tags?.includes('react-only')
	const path = storyData && !skipStory ? `?path=/${storyData.type === 'docs' ? 'docs' : 'story'}/${storyData.id}` : ''

	if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') {
		return `${location.protocol}//${location.hostname}:${target.devPort}/${path}`
	}

	// Replace the explicit currentFrameworkId (first match, i.e. the `markput-<fw>` prefix)
	// instead of sniffing with `hostname.includes()` so Vercel branch names are not misread.
	const hostname = location.hostname.replace(currentFrameworkId, target.id)
	return `${location.protocol}//${hostname}/${path}`
}