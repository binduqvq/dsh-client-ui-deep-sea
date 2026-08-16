/**
 * Deep-sea theme plugin, browser half: registers the `deep-sea` theme into
 * the ui-theme registry (its alias layer makes the app base background
 * transparent while active) and drives the ink-wash water engine lifecycle
 * from the resolved theme snapshot. While the theme is active it also
 * registers the compact 深海主题配置 block right below the Appearance row;
 * all settings persist in the Host user-settings document under
 * `ui-deep-sea`. Wind forcing only runs while the calm time is set to the
 * 不停滞 detent.
 */
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import type { BoundActions } from '@deepseek-ai/dsh-client-ui-slots'
// Type-only: pulls ui-theme's Context merge (ctx.theme) and contract types.
import type { ThemeDefinition, ThemeSnapshot } from '@deepseek-ai/dsh-client-ui-theme/client'
import type {} from '@deepseek-ai/dsh-client-ui-theme/client'
// Type-only: pulls the settings/locale Context merges (ctx.settingsScope, ctx.locale)
// and the General item slot declaration.
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import { DeepSeaEngine } from './engine.ts'
import { OceanAudio } from './audio.ts'
import { DeepSeaRows } from './DeepSeaRows.tsx'
import type { DeepSeaRowsInjected } from './DeepSeaRows.tsx'
import { DEEP_SEA_CSS } from './styles.ts'
import { createDeepSeaSettingsStore } from './settings-store.ts'
import { en, zh, type DeepSeaLocaleKey } from './locales.ts'
import { OCEAN_WAVES_AUDIO } from './ocean-audio.ts'
import {
  BRIGHTNESS_ACTIVE_DEFAULT, BRIGHTNESS_HERO_DEFAULT, BRIGHTNESS_MAX, BRIGHTNESS_MIN,
  DEEP_SEA_ACTIVE_BRIGHTNESS_FIELD, DEEP_SEA_HERO_BRIGHTNESS_FIELD,
  DEEP_SEA_SETTINGS_NAMESPACE, DEEP_SEA_SOUND_VOLUME_FIELD, DEEP_SEA_STALL_FIELD,
  DEEP_SEA_WIND_DIRECTION_FIELD, DEEP_SEA_WIND_ENABLED_FIELD, DEEP_SEA_WIND_FRONTS_FIELD,
  DEEP_SEA_WIND_SPEED_FIELD,
  SOUND_VOLUME_DEFAULT, SOUND_VOLUME_MAX, SOUND_VOLUME_MIN,
  STALL_NEVER, WIND_DIRECTION_DEFAULT, WIND_DIRECTION_MAX,
  WIND_ENABLED_DEFAULT, WIND_FRONTS_DEFAULT, WIND_FRONTS_MAX, WIND_FRONTS_MIN,
  WIND_SPEED_DEFAULT, WIND_SPEED_MAX, WIND_SPEED_MIN,
  type DeepSeaSettings, type DeepSeaStall,
} from '../settings.ts'

/** The registered theme id (also the persisted preference value). */
const DEEP_SEA_THEME_ID = 'deep-sea'

/** The theme definition registered with the ui-theme registry. */
const DEEP_SEA_THEME: ThemeDefinition = {
  id: DEEP_SEA_THEME_ID,
  colorScheme: 'dark',
  label: '深海',
  // While active, app surfaces consuming the base background token become
  // transparent so the water layer (or the fallback gradient) shows through.
  // The remaining overrides re-tint the neutral grays of options, selection,
  // settings cards (plugins, agent presets), the New Session capsule and the
  // composer input one step toward blue.
  // The presenter removes these inline variables when the theme switches away.
  tokens: {
    '--dsw-alias-bg-base': 'transparent',
    '--dsw-specific-sidebar-fill': '#08121C',
    '--dsw-alias-bg-layer-1': 'rgb(32, 38, 50)',
    '--dsw-alias-bg-layer-2': 'rgb(40, 47, 61)',
    '--dsw-alias-bg-layer-3': 'rgb(48, 56, 72)',
    '--dsw-specific-menu': 'rgb(48, 56, 72)',
    '--dsw-specific-selector': 'rgb(50, 58, 74)',
    '--dsw-alias-bg-module-platform': 'rgb(49, 55, 70)',
    '--dsw-specific-sidebar-nav-item-active': 'rgb(58, 69, 89)',
    '--dsw-specific-sidebar-nav-item-hover': 'rgb(42, 50, 64)',
    '--dsw-alias-interactive-bg-hover': 'rgba(148, 177, 220, 0.12)',
    '--dsw-alias-interactive-bg-hover-solid': 'rgb(54, 64, 82)',
    '--dsw-alias-button-elevated-fill': 'rgb(60, 71, 89)',
    '--dsw-alias-button-floating-hover': 'rgb(48, 58, 74)',
    '--dsw-specific-input-major': 'rgb(40, 46, 60)',
    '--dsw-specific-bubble': 'rgb(40, 46, 60)',
    '--dsw-specific-bubble-highlight': 'rgb(58, 69, 89)',
    '--dsw-specific-tip': 'rgb(48, 56, 72)',
    '--dsw-alias-bg-skeleton': 'rgba(148, 177, 220, 0.10)',
    '--dsw-alias-bg-multi-select': 'rgb(40, 46, 60)',
    '--dsw-alias-markdown-citation': 'rgb(48, 56, 72)',
    '--dsw-alias-markdown-code-block': 'rgb(30, 34, 46)',
    '--dsw-alias-markdown-code-block-banner': 'rgb(40, 46, 60)',
    '--dsw-alias-markdown-code-segment-selected': 'rgb(48, 56, 72)',
    '--dsw-alias-markdown-code-segment-unselected': 'rgb(30, 34, 46)',
    '--dsw-alias-markdown-inline-code': 'rgb(40, 46, 60)',
    '--dsw-alias-markdown-placeholder': 'rgb(40, 46, 60)',
    '--dsw-alias-markdown-tag': 'rgb(40, 46, 60)',
  },
}

/** Dictionary namespace owned by the deep-sea settings rows. */
const SETTINGS_NS = 'settings.deep-sea'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap {
    /** The deep-sea settings rows' copy. */
    'settings.deep-sea': DeepSeaLocaleKey
  }
}

/** Required services: theme registry, settings transport, slots and locale. */
export const inject = ['theme', 'settingsScope', 'slots', 'locale']

/** The durable deep-sea settings owned by the plugin apply world. */
interface LocalSettings {
  stall: DeepSeaStall
  heroBrightness: number
  activeBrightness: number
  windEnabled: boolean
  windDirection: number
  windSpeed: number
  windMaxFronts: number
  soundVolume: number
}

type SettingsField =
  | typeof DEEP_SEA_STALL_FIELD
  | typeof DEEP_SEA_HERO_BRIGHTNESS_FIELD
  | typeof DEEP_SEA_ACTIVE_BRIGHTNESS_FIELD
  | typeof DEEP_SEA_WIND_ENABLED_FIELD
  | typeof DEEP_SEA_WIND_DIRECTION_FIELD
  | typeof DEEP_SEA_WIND_SPEED_FIELD
  | typeof DEEP_SEA_WIND_FRONTS_FIELD
  | typeof DEEP_SEA_SOUND_VOLUME_FIELD

type SettingsValue = DeepSeaStall | number | boolean

/** Clamp a brightness read from the durable snapshot into the slider range. */
function clampBrightness(value: number | undefined, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(BRIGHTNESS_MAX, Math.max(BRIGHTNESS_MIN, Math.round(value)))
}

/** Clamp a wind direction read from the durable snapshot. */
function clampDirection(value: number | undefined, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.round(value) % WIND_DIRECTION_MAX + (Math.round(value) < 0 ? WIND_DIRECTION_MAX : 0)
}

/** Clamp a wind speed read from the durable snapshot. */
function clampSpeed(value: number | undefined, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(WIND_SPEED_MAX, Math.max(WIND_SPEED_MIN, value))
}

/** Clamp the simultaneous wind-front cap read from the durable snapshot. */
function clampFronts(value: number | undefined, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(WIND_FRONTS_MAX, Math.max(WIND_FRONTS_MIN, Math.round(value)))
}

/** Clamp the ocean ambience volume read from the durable snapshot. */
function clampSound(value: number | undefined, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(SOUND_VOLUME_MAX, Math.max(SOUND_VOLUME_MIN, Math.round(value)))
}

/**
 * Register the deep-sea theme, run the water engine while it is active, and
 * expose the calm-time and brightness rows below the Appearance row.
 * @param ctx - client cordis context.
 */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => {
    const style = document.createElement('style')
    style.dataset.plugin = '@deepseek-ai/dsh-client-ui-deep-sea'
    style.textContent = DEEP_SEA_CSS
    document.head.appendChild(style)

    const engine = new DeepSeaEngine()
    const audio = new OceanAudio(OCEAN_WAVES_AUDIO)
    const host = ctx.settingsScope.bind<DeepSeaSettings>({ namespace: DEEP_SEA_SETTINGS_NAMESPACE })

    // Settings state: the plugin apply world is the single owner; the rows'
    // store mirrors it, the engine consumes it, the settings document
    // persists it. Local values update immediately on every slider commit,
    // persistence is debounced (one trailing write batch per pause), and host
    // echoes are ignored while a write is in flight — a stale echo must never
    // drag a slider back to an earlier position.
    const store = createDeepSeaSettingsStore()
    let bound: BoundActions<typeof store> | undefined
    const local: LocalSettings = {
      stall: STALL_NEVER,
      heroBrightness: BRIGHTNESS_HERO_DEFAULT,
      activeBrightness: BRIGHTNESS_ACTIVE_DEFAULT,
      windEnabled: WIND_ENABLED_DEFAULT,
      windDirection: WIND_DIRECTION_DEFAULT,
      windSpeed: WIND_SPEED_DEFAULT,
      windMaxFronts: WIND_FRONTS_DEFAULT,
      soundVolume: SOUND_VOLUME_DEFAULT,
    }
    let deepSeaActive = false
    let revision = 0
    let writeTimer: number | undefined
    let pendingWrites = 0
    const pending = new Map<SettingsField, SettingsValue>()

    const applyToEngine = (): void => {
      engine.setStall(local.stall)
      engine.setHeroBrightness(local.heroBrightness)
      engine.setActiveBrightness(local.activeBrightness)
      // Wind forcing only runs at the 不停滞 calm-time detent; a seconds
      // value keeps the persisted preference but pauses the source.
      engine.setWindEnabled(local.windEnabled && local.stall === STALL_NEVER)
      engine.setWindDirection(local.windDirection)
      engine.setWindSpeed(local.windSpeed)
      engine.setWindMaxFronts(local.windMaxFronts)
      audio.setVolume(local.soundVolume)
    }

    const publish = (): void => {
      bound?.sync(
        local.stall, local.heroBrightness, local.activeBrightness,
        local.windEnabled, local.windDirection, local.windSpeed, local.windMaxFronts,
        local.soundVolume,
        deepSeaActive, revision,
      )
    }

    const adopt = (): void => {
      if (writeTimer !== undefined || pendingWrites > 0) return
      const snapshot = host.getSnapshot().value
      if (snapshot === undefined) return
      let changed = false
      const nextStall = snapshot[DEEP_SEA_STALL_FIELD]
      if ((nextStall === STALL_NEVER || typeof nextStall === 'number') && nextStall !== local.stall) {
        local.stall = nextStall
        changed = true
      }
      const nextHero = clampBrightness(snapshot[DEEP_SEA_HERO_BRIGHTNESS_FIELD], local.heroBrightness)
      if (nextHero !== local.heroBrightness) {
        local.heroBrightness = nextHero
        changed = true
      }
      const nextActive = clampBrightness(snapshot[DEEP_SEA_ACTIVE_BRIGHTNESS_FIELD], local.activeBrightness)
      if (nextActive !== local.activeBrightness) {
        local.activeBrightness = nextActive
        changed = true
      }
      const nextWindEnabled = snapshot[DEEP_SEA_WIND_ENABLED_FIELD]
      if (typeof nextWindEnabled === 'boolean' && nextWindEnabled !== local.windEnabled) {
        local.windEnabled = nextWindEnabled
        changed = true
      }
      const nextDirection = clampDirection(snapshot[DEEP_SEA_WIND_DIRECTION_FIELD], local.windDirection)
      if (nextDirection !== local.windDirection) {
        local.windDirection = nextDirection
        changed = true
      }
      const nextSpeed = clampSpeed(snapshot[DEEP_SEA_WIND_SPEED_FIELD], local.windSpeed)
      if (nextSpeed !== local.windSpeed) {
        local.windSpeed = nextSpeed
        changed = true
      }
      const nextFronts = clampFronts(snapshot[DEEP_SEA_WIND_FRONTS_FIELD], local.windMaxFronts)
      if (nextFronts !== local.windMaxFronts) {
        local.windMaxFronts = nextFronts
        changed = true
      }
      const nextSound = clampSound(snapshot[DEEP_SEA_SOUND_VOLUME_FIELD], local.soundVolume)
      if (nextSound !== local.soundVolume) {
        local.soundVolume = nextSound
        changed = true
      }
      if (!changed) return
      applyToEngine()
      revision += 1
      publish()
    }

    const flushWrites = (): void => {
      writeTimer = undefined
      const entries = Array.from(pending.entries())
      pending.clear()
      if (entries.length === 0) return
      pendingWrites += 1
      void Promise.all(entries.map(([field, value]) => host.set(field, value))).then(() => {
        pendingWrites -= 1
        if (pendingWrites === 0) adopt()
      }, () => {
        pendingWrites -= 1
      })
    }

    const scheduleWrite = (field: SettingsField, value: SettingsValue): void => {
      pending.set(field, value)
      window.clearTimeout(writeTimer)
      writeTimer = window.setTimeout(flushWrites, 400)
    }

    ctx.effect(() => host.subscribe(adopt), 'ui-deep-sea: settings adoption')
    adopt()
    applyToEngine()

    const sync = (snapshot: ThemeSnapshot): void => {
      deepSeaActive = snapshot.active.id === DEEP_SEA_THEME_ID
      if (deepSeaActive) {
        // The html class drives the CSS fallback (no WebGL / reduced motion)
        // and the seat mask; the engine adds its own class when it runs.
        document.documentElement.classList.add('dsh-deep-sea')
        engine.activate()
        audio.activate(local.soundVolume)
      } else {
        engine.deactivate()
        audio.deactivate()
        document.documentElement.classList.remove('dsh-deep-sea')
      }
      revision += 1
      publish()
    }
    const themeLabel = (activeLocale: string): string => activeLocale === 'en' ? 'Deepsea' : '深海'
    let themeLabelValue = themeLabel(ctx.locale.getLocale().active)
    let disposeRegistration = ctx.theme.register({ ...DEEP_SEA_THEME, label: themeLabelValue })
    const offLocale = ctx.on('locale/change', (snapshot) => {
      const nextLabel = themeLabel(snapshot.active)
      if (nextLabel === themeLabelValue) return
      // Relabel needs a re-registration (the registry has no update API);
      // restore the active deep-sea preference after the brief swap.
      const wasActive = ctx.theme.getTheme().active.id === DEEP_SEA_THEME_ID
      disposeRegistration()
      themeLabelValue = nextLabel
      disposeRegistration = ctx.theme.register({ ...DEEP_SEA_THEME, label: nextLabel })
      if (wasActive) ctx.theme.setTheme(DEEP_SEA_THEME_ID)
    })
    const off = ctx.on('theme/change', sync)
    // Initial state through the getter once (a registered deep-sea preference
    // resolves to the theme the moment register() publishes it).
    sync(ctx.theme.getTheme())

    ctx.effect(() => ctx.locale.register(SETTINGS_NS, { zh, en }), 'ui-deep-sea: row dictionaries')
    const injected = (actions: BoundActions<typeof store>): DeepSeaRowsInjected => {
      bound = actions
      publish()
      return {
        setStall: (next) => {
          local.stall = next
          engine.setStall(next)
          engine.setWindEnabled(local.windEnabled && next === STALL_NEVER)
          revision += 1
          publish()
          scheduleWrite(DEEP_SEA_STALL_FIELD, next)
        },
        setHeroBrightness: (next) => {
          local.heroBrightness = clampBrightness(next, local.heroBrightness)
          engine.setHeroBrightness(local.heroBrightness)
          revision += 1
          publish()
          scheduleWrite(DEEP_SEA_HERO_BRIGHTNESS_FIELD, local.heroBrightness)
        },
        setActiveBrightness: (next) => {
          local.activeBrightness = clampBrightness(next, local.activeBrightness)
          engine.setActiveBrightness(local.activeBrightness)
          revision += 1
          publish()
          scheduleWrite(DEEP_SEA_ACTIVE_BRIGHTNESS_FIELD, local.activeBrightness)
        },
        setWindEnabled: (next) => {
          local.windEnabled = next
          engine.setWindEnabled(next && local.stall === STALL_NEVER)
          revision += 1
          publish()
          scheduleWrite(DEEP_SEA_WIND_ENABLED_FIELD, next)
        },
        setWindDirection: (next) => {
          local.windDirection = clampDirection(next, local.windDirection)
          engine.setWindDirection(local.windDirection)
          revision += 1
          publish()
          scheduleWrite(DEEP_SEA_WIND_DIRECTION_FIELD, local.windDirection)
        },
        setWindSpeed: (next) => {
          local.windSpeed = clampSpeed(next, local.windSpeed)
          engine.setWindSpeed(local.windSpeed)
          revision += 1
          publish()
          scheduleWrite(DEEP_SEA_WIND_SPEED_FIELD, local.windSpeed)
        },
        setWindMaxFronts: (next) => {
          local.windMaxFronts = clampFronts(next, local.windMaxFronts)
          engine.setWindMaxFronts(local.windMaxFronts)
          revision += 1
          publish()
          scheduleWrite(DEEP_SEA_WIND_FRONTS_FIELD, local.windMaxFronts)
        },
        setSoundVolume: (next) => {
          local.soundVolume = clampSound(next, local.soundVolume)
          audio.setVolume(local.soundVolume)
          revision += 1
          publish()
          scheduleWrite(DEEP_SEA_SOUND_VOLUME_FIELD, local.soundVolume)
        },
      }
    }
    ctx.slots.inject('settings.general.item', () => ctx.slots.register({
      name: 'settings.general.item',
      id: 'deep-sea-settings',
      order: 11, // right below the Appearance row (order 10)
      store,
      locale: SETTINGS_NS,
      inject: injected,
    }, DeepSeaRows))

    return () => {
      window.clearTimeout(writeTimer)
      off()
      offLocale()
      disposeRegistration()
      engine.dispose()
      audio.dispose()
      style.remove()
    }
  }, 'ui-deep-sea: theme registration + water engine + settings rows')
}
