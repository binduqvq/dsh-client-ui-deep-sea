/** Host registration for the deep-sea theme settings document. */

import type { Context } from '@deepseek-ai/cordis'
import { settingsNamespace } from '@deepseek-ai/dsh-settings'
import { DEEP_SEA_SETTINGS_NAMESPACE, DeepSeaSettingsSchema } from './settings.ts'

const NAMESPACE = settingsNamespace(DEEP_SEA_SETTINGS_NAMESPACE)

/**
 * Register the durable deep-sea settings section (calm time, the brightness
 * pair, wind values, and ocean ambience volume) when the Host settings
 * service is composed; the browser scope loads and stores it through the
 * same schema.
 * @param ctx - Host context that may acquire the settings service.
 */
export function apply(ctx: Context): void {
  ctx.inject(['settings'], (settingsCtx) => {
    settingsCtx.settings.register(NAMESPACE, DeepSeaSettingsSchema)
  })
}
