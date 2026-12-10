import tseslint from 'typescript-eslint'
import base from './packages/config/eslint.base.mjs'

/**
 * Root lint config. Type-aware rules are left to each package's editor and CI
 * typecheck so `pnpm lint` stays fast and does not need a root tsconfig.
 */
export default tseslint.config(...base)
