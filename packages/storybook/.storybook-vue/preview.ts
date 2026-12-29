import type {VueRenderer} from '@storybook/vue3-vite'
import type {ProjectAnnotations} from 'storybook/internal/types'

import {annotationsBase} from '../.storybook-shared/annotations'
import {withPlainValue} from '../src/shared/lib/withPlainValue.vue'

const preview: ProjectAnnotations<VueRenderer> = {
	...annotationsBase,
	decorators: [withPlainValue],
}

export default preview