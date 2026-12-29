import type {ReactRenderer} from '@storybook/react-vite'
import type {ProjectAnnotations} from 'storybook/internal/types'

import {annotationsBase} from '../.storybook-shared/annotations'
import {withPlainValue} from '../src/shared/lib/withPlainValue.react'

const preview: ProjectAnnotations<ReactRenderer> = {
	...annotationsBase,
	decorators: [withPlainValue],
}

export default preview