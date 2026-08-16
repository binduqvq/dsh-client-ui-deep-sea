/**
 * Package-owned invariant companion for `@deepseek-ai/dsh-client-ui-deep-sea`.
 * @module @deepseek-ai/dsh-client-ui-deep-sea/invariant
 */

/* jscpd:ignore-start */
import type { Context } from '@deepseek-ai/cordis'
import type { InvariantInstaller } from '@deepseek-ai/dsh-invariants'

const PACKAGE_NAME = '@deepseek-ai/dsh-client-ui-deep-sea'

/** Cordis companion plugin name. */
export const name = 'client-ui-deep-sea-invariant'
/** Service required before the companion can reserve package ownership. */
export const inject = ['invariants']

/**
 * No runtime invariant: a presentation-only plugin that registers one theme
 * definition and runs a DOM/canvas engine while that theme is active — it
 * emits no cordis events and owns no cross-plugin mutable state; engine
 * behavior is asserted directly by this package's unit specs.
 */
const install: InvariantInstaller = () => {}

/**
 * Register this package's invariant companion.
 * @param ctx - Cordis context carrying the invariant service.
 * @returns the installed registration's disposer after setup succeeds.
 */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
/* jscpd:ignore-end */
