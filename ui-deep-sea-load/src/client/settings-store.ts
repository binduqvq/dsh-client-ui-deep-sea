/** Deep-sea settings rows: persisted calm time, phase brightness, wind values, visibility and revision. */

import { defineStore, type EngineStoreHandle } from '@deepseek-ai/dsh-client-runtime/client'
import {
  BRIGHTNESS_ACTIVE_DEFAULT, BRIGHTNESS_HERO_DEFAULT, SOUND_VOLUME_DEFAULT,
  WIND_DIRECTION_DEFAULT, WIND_ENABLED_DEFAULT, WIND_FRONTS_DEFAULT, WIND_SPEED_DEFAULT,
  type DeepSeaStall,
} from '../settings.ts'

/** Store state mirrored from the plugin apply world. */
export interface DeepSeaSettingsState {
  /** Persisted calm time (seconds, or the `never` sentinel). */
  stall: DeepSeaStall
  /** Persisted hero (blank-session) average brightness. */
  heroBrightness: number
  /** Persisted active (text-bearing) average brightness. */
  activeBrightness: number
  /** Whether the wind radar drives wave generation at the `never` calm time. */
  windEnabled: boolean
  /** Wind direction in degrees (0 = north, clockwise). */
  windDirection: number
  /** Wind speed in m/s. */
  windSpeed: number
  /** Maximum number of simultaneous wind fronts. */
  windMaxFronts: number
  /** Ocean ambience volume, 0-100. */
  soundVolume: number
  /** Whether the deep-sea theme is active (the rows render only then). */
  visible: boolean
  /** Monotonic change counter; -1 until first sync so revision 0 lands as a change. */
  revision: number
}

/** Declared action shape giving the exported factory a stable return type. */
type DeepSeaSettingsActions = {
  sync: (
    draft: DeepSeaSettingsState,
    stall: DeepSeaStall,
    heroBrightness: number,
    activeBrightness: number,
    windEnabled: boolean,
    windDirection: number,
    windSpeed: number,
    windMaxFronts: number,
    soundVolume: number,
    visible: boolean,
    revision: number,
  ) => void
}

/**
 * Declares the deep-sea settings row state and write surface.
 * @returns the store handle.
 */
export function createDeepSeaSettingsStore(): EngineStoreHandle<DeepSeaSettingsState, DeepSeaSettingsActions> {
  return defineStore({
    init: (): DeepSeaSettingsState => ({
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
      sync: (
        d, stall, heroBrightness, activeBrightness, windEnabled,
        windDirection, windSpeed, windMaxFronts, soundVolume, visible, revision,
      ) => {
        if (revision <= d.revision) return
        d.stall = stall
        d.heroBrightness = heroBrightness
        d.activeBrightness = activeBrightness
        d.windEnabled = windEnabled
        d.windDirection = windDirection
        d.windSpeed = windSpeed
        d.windMaxFronts = windMaxFronts
        d.soundVolume = soundVolume
        d.visible = visible
        d.revision = revision
      },
    },
  })
}
