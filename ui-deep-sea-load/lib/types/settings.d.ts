/**
 * Durable deep-sea theme settings stored in the Host user-settings document.
 * @module @deepseek-ai/dsh-client-ui-deep-sea
 */
import z from '@deepseek-ai/schemastery';
/** Settings namespace owned by the deep-sea theme plugin. */
export declare const DEEP_SEA_SETTINGS_NAMESPACE = "ui-deep-sea";
/** Field carrying the water calm time. */
export declare const DEEP_SEA_STALL_FIELD = "stall";
/** Field carrying the hero (blank-session) average brightness. */
export declare const DEEP_SEA_HERO_BRIGHTNESS_FIELD = "heroBrightness";
/** Field carrying the active (text-bearing) average brightness. */
export declare const DEEP_SEA_ACTIVE_BRIGHTNESS_FIELD = "activeBrightness";
/** Field carrying whether the wind radar drives wave generation. */
export declare const DEEP_SEA_WIND_ENABLED_FIELD = "windEnabled";
/** Field carrying the wind direction in degrees (0 = north). */
export declare const DEEP_SEA_WIND_DIRECTION_FIELD = "windDirection";
/** Field carrying the wind speed in m/s. */
export declare const DEEP_SEA_WIND_SPEED_FIELD = "windSpeed";
/** Field carrying the maximum number of simultaneous wind fronts. */
export declare const DEEP_SEA_WIND_FRONTS_FIELD = "windMaxFronts";
/** Field carrying the ocean ambience volume (0-100). */
export declare const DEEP_SEA_SOUND_VOLUME_FIELD = "soundVolume";
/** Sentinel value: the water never enters the low-power calm state. */
export declare const STALL_NEVER = "never";
/** Shortest selectable calm time, in seconds. */
export declare const STALL_MIN = 10;
/** Longest selectable calm time, in seconds. */
export declare const STALL_MAX = 100;
/** Calm time: a number of seconds, or the `never` sentinel. */
export type DeepSeaStall = number | typeof STALL_NEVER;
/** Lowest selectable average brightness. */
export declare const BRIGHTNESS_MIN = 5;
/** Highest selectable average brightness. */
export declare const BRIGHTNESS_MAX = 25;
/** Hero (blank-session) brightness default: the shipped design baseline. */
export declare const BRIGHTNESS_HERO_DEFAULT = 10;
/** Active (text-bearing) brightness default: the shipped design baseline. */
export declare const BRIGHTNESS_ACTIVE_DEFAULT = 8;
/** Shader gain divisor: a brightness value of 10 means gain 1. */
export declare const BRIGHTNESS_GAIN_DIVISOR = 10;
/** Wind direction floor/ceiling in degrees. */
export declare const WIND_DIRECTION_MIN = 0;
/** Wind direction wraps at 360 degrees. */
export declare const WIND_DIRECTION_MAX = 360;
/** Lowest selectable wind speed, in m/s. */
export declare const WIND_SPEED_MIN = 0;
/** Highest selectable wind speed, in m/s. */
export declare const WIND_SPEED_MAX = 12;
/** Wind direction default: 45 degrees (northeast). */
export declare const WIND_DIRECTION_DEFAULT = 45;
/** Wind speed default, in m/s. */
export declare const WIND_SPEED_DEFAULT = 3;
/** Wind radar defaults to off until the user confirms the GPU notice. */
export declare const WIND_ENABLED_DEFAULT = false;
/** Lowest selectable simultaneous wind-front count. */
export declare const WIND_FRONTS_MIN = 2;
/** Highest selectable simultaneous wind-front count. */
export declare const WIND_FRONTS_MAX = 12;
/** Default simultaneous wind-front cap. */
export declare const WIND_FRONTS_DEFAULT = 8;
/** Lowest selectable ocean ambience volume. */
export declare const SOUND_VOLUME_MIN = 0;
/** Highest selectable ocean ambience volume. */
export declare const SOUND_VOLUME_MAX = 100;
/** Default ocean ambience volume. */
export declare const SOUND_VOLUME_DEFAULT = 40;
/** Deep-sea theme settings document section. */
export interface DeepSeaSettings {
    /** Seconds of stillness before the water calms down, or `never`. */
    [DEEP_SEA_STALL_FIELD]: DeepSeaStall;
    /** Average brightness while a blank session shows the hero composer. */
    [DEEP_SEA_HERO_BRIGHTNESS_FIELD]: number;
    /** Average brightness while an active session shows transcript text. */
    [DEEP_SEA_ACTIVE_BRIGHTNESS_FIELD]: number;
    /** Whether the wind radar drives wave generation at the `never` calm time. */
    [DEEP_SEA_WIND_ENABLED_FIELD]: boolean;
    /** Wind direction in degrees (0 = north, clockwise). */
    [DEEP_SEA_WIND_DIRECTION_FIELD]: number;
    /** Wind speed in m/s. */
    [DEEP_SEA_WIND_SPEED_FIELD]: number;
    /** Maximum number of simultaneous wind fronts. */
    [DEEP_SEA_WIND_FRONTS_FIELD]: number;
    /** Ocean ambience volume, 0-100. */
    [DEEP_SEA_SOUND_VOLUME_FIELD]: number;
}
/** Durable schema; the settings rows and the engine consume the same values. */
export declare const DeepSeaSettingsSchema: z<Schemastery.ObjectS<{
    stall: z<number | "never", number | "never">;
    heroBrightness: z<number, number>;
    activeBrightness: z<number, number>;
    windEnabled: z<boolean, boolean>;
    windDirection: z<number, number>;
    windSpeed: z<number, number>;
    windMaxFronts: z<number, number>;
    soundVolume: z<number, number>;
}>, Schemastery.ObjectT<{
    stall: z<number | "never", number | "never">;
    heroBrightness: z<number, number>;
    activeBrightness: z<number, number>;
    windEnabled: z<boolean, boolean>;
    windDirection: z<number, number>;
    windSpeed: z<number, number>;
    windMaxFronts: z<number, number>;
    soundVolume: z<number, number>;
}>>;
//# sourceMappingURL=settings.d.ts.map