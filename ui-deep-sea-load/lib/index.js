import { settingsNamespace } from "@deepseek-ai/dsh-settings";
import z from "@deepseek-ai/schemastery";
//#region lib/types/settings.js
/**
* Durable deep-sea theme settings stored in the Host user-settings document.
* @module @deepseek-ai/dsh-client-ui-deep-sea
*/
/** Settings namespace owned by the deep-sea theme plugin. */
const DEEP_SEA_SETTINGS_NAMESPACE = "ui-deep-sea";
/** Field carrying the water calm time. */
const DEEP_SEA_STALL_FIELD = "stall";
/** Field carrying the hero (blank-session) average brightness. */
const DEEP_SEA_HERO_BRIGHTNESS_FIELD = "heroBrightness";
/** Field carrying the active (text-bearing) average brightness. */
const DEEP_SEA_ACTIVE_BRIGHTNESS_FIELD = "activeBrightness";
/** Field carrying whether the wind radar drives wave generation. */
const DEEP_SEA_WIND_ENABLED_FIELD = "windEnabled";
/** Field carrying the wind direction in degrees (0 = north). */
const DEEP_SEA_WIND_DIRECTION_FIELD = "windDirection";
/** Field carrying the wind speed in m/s. */
const DEEP_SEA_WIND_SPEED_FIELD = "windSpeed";
/** Field carrying the maximum number of simultaneous wind fronts. */
const DEEP_SEA_WIND_FRONTS_FIELD = "windMaxFronts";
/** Field carrying the ocean ambience volume (0-100). */
const DEEP_SEA_SOUND_VOLUME_FIELD = "soundVolume";
/** Sentinel value: the water never enters the low-power calm state. */
const STALL_NEVER = "never";
/** Durable schema; the settings rows and the engine consume the same values. */
const DeepSeaSettingsSchema = z.object({
	[DEEP_SEA_STALL_FIELD]: z.union([z.number().min(10).max(100), z.const(STALL_NEVER)]).default(STALL_NEVER),
	[DEEP_SEA_HERO_BRIGHTNESS_FIELD]: z.number().min(5).max(25).default(10),
	[DEEP_SEA_ACTIVE_BRIGHTNESS_FIELD]: z.number().min(5).max(25).default(8),
	[DEEP_SEA_WIND_ENABLED_FIELD]: z.boolean().default(false),
	[DEEP_SEA_WIND_DIRECTION_FIELD]: z.number().min(0).max(360).default(45),
	[DEEP_SEA_WIND_SPEED_FIELD]: z.number().min(0).max(12).default(3),
	[DEEP_SEA_WIND_FRONTS_FIELD]: z.number().min(2).max(12).default(8),
	[DEEP_SEA_SOUND_VOLUME_FIELD]: z.number().min(0).max(100).default(40)
});
//#endregion
//#region lib/types/index.js
/** Host registration for the deep-sea theme settings document. */
const NAMESPACE = settingsNamespace(DEEP_SEA_SETTINGS_NAMESPACE);
/**
* Register the durable deep-sea settings section (calm time, the brightness
* pair, wind values, and ocean ambience volume) when the Host settings
* service is composed; the browser scope loads and stores it through the
* same schema.
* @param ctx - Host context that may acquire the settings service.
*/
function apply(ctx) {
	ctx.inject(["settings"], (settingsCtx) => {
		settingsCtx.settings.register(NAMESPACE, DeepSeaSettingsSchema);
	});
}
//#endregion
export { apply };
