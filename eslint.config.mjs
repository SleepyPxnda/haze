// @ts-check
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt({
  ignores: ['app/components/ui/**', 'drizzle/**'],
}, {
  rules: {
    'vue/multi-word-component-names': 'off',
  },
})
