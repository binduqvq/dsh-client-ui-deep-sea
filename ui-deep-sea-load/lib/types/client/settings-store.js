/** Deep-sea settings rows: persisted calm time, phase brightness, wind values, visibility and revision. */
import { defineStore } from '@deepseek-ai/dsh-client-runtime/client';
import { BRIGHTNESS_ACTIVE_DEFAULT, BRIGHTNESS_HERO_DEFAULT, SOUND_VOLUME_DEFAULT, WIND_DIRECTION_DEFAULT, WIND_ENABLED_DEFAULT, WIND_FRONTS_DEFAULT, WIND_SPEED_DEFAULT, } from "../settings.js";
/**
 * Declares the deep-sea settings row state and write surface.
 * @returns the store handle.
 */
export function createDeepSeaSettingsStore() {
    return defineStore({
        init: () => ({
            stall: 'never',
            heroBrightness: BRIGHTNESS_HERO_DEFAULT,
            activeBrightness: BRIGHTNESS_ACTIVE_DEFAULT,
            windEnabled: WIND_ENABLED_DEFAULT,
            windDirection: WIND_DIRECTION_DEFAULT,
            windSpeed: WIND_SPEED_DEFAULT,
            windMaxFronts: WIND_FRONTS_DEFAULT,
            soundVolume: SOUND_VOLUME_DEFAULT,
            visible: false,
            revision: -1,
        }),
        actions: {
            sync: (d, stall, heroBrightness, activeBrightness, windEnabled, windDirection, windSpeed, windMaxFronts, soundVolume, visible, revision) => {
                if (revision <= d.revision)
                    return;
                d.stall = stall;
                d.heroBrightness = heroBrightness;
                d.activeBrightness = activeBrightness;
                d.windEnabled = windEnabled;
                d.windDirection = windDirection;
                d.windSpeed = windSpeed;
                d.windMaxFronts = windMaxFronts;
                d.soundVolume = soundVolume;
                d.visible = visible;
                d.revision = revision;
            },
        },
    });
}
//# sourceMappingURL=settings-store.js.map