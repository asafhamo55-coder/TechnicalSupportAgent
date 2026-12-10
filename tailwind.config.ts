import type { Config } from 'tailwindcss'
import { createTailwindConfig } from './src/ui/tailwind.preset'
import { SUPPORT_ACCENT } from './src/ui/tokens'

const shared = createTailwindConfig('support')

const config: Config = {
  ...shared,
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    ...shared.theme,
    extend: {
      ...shared.theme?.extend,
      colors: { ...(shared.theme?.extend?.colors as Record<string, unknown>), teal: { brand: SUPPORT_ACCENT } },
    },
  },
}
export default config
