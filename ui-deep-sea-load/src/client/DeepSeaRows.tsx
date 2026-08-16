/**
 * Deep-sea configuration block, registered into the General settings item
 * slot right below the Appearance row. One undivided block titled 深海主题配置
 * holds two columns — the left column carries the hero/active brightness and
 * ocean ambience sliders, the right column carries the wind radar — and
 * full-width calm-time plus wind-front rows below the grid. All sliders share
 * one pointer-driven control: the thumb position is computed from pointer
 * clientX on every pointermove (one render per animation frame), so no native
 * range input is involved. Wind controls stay locked until the calm time is
 * set to the 不停滞 detent.
 */
import type { PropsLocale, PropsRuntime, PropsStore } from '@deepseek-ai/dsh-client-ui-slots'
import {
  BRIGHTNESS_MAX, BRIGHTNESS_MIN, SOUND_VOLUME_MAX, SOUND_VOLUME_MIN,
  STALL_MAX, STALL_MIN, STALL_NEVER, WIND_FRONTS_MAX, WIND_FRONTS_MIN,
  type DeepSeaStall,
} from '../settings.ts'
import type { createDeepSeaSettingsStore } from './settings-store.ts'
import { SliderControl } from './SliderControl.tsx'
import { WindRadarRow } from './WindRadarRow.tsx'
import css from './DeepSeaRows.module.css'

/** Injected business face: the persisted settings writes. */
export interface DeepSeaRowsInjected {
  /** Persist and apply a new calm time (seconds, or the `never` sentinel). */
  setStall: (stall: DeepSeaStall) => void
  /** Persist and apply a new hero (blank-session) average brightness. */
  setHeroBrightness: (brightness: number) => void
  /** Persist and apply a new active (text-bearing) average brightness. */
  setActiveBrightness: (brightness: number) => void
  /** Persist and apply whether the wind radar drives wave generation. */
  setWindEnabled: (enabled: boolean) => void
  /** Persist and apply the wind direction in degrees. */
  setWindDirection: (direction: number) => void
  /** Persist and apply the wind speed in m/s. */
  setWindSpeed: (speed: number) => void
  /** Persist and apply the maximum number of simultaneous wind fronts. */
  setWindMaxFronts: (maxFronts: number) => void
  /** Persist and apply the ocean ambience volume, 0-100. */
  setSoundVolume: (volume: number) => void
}

/** Full component props: runtime share + store share + locale seat + injected face. */
export type DeepSeaRowsComponentProps =
  PropsRuntime<'settings.general.item'> & PropsStore<ReturnType<typeof createDeepSeaSettingsStore>>
  & PropsLocale<'settings.deep-sea'> & DeepSeaRowsInjected

/** Calm-time slider positions: 0-90 = 10-100s (one second per step), 91-119 = gap, 120 = never. */
const POS_NEVER = 120
const POS_GAP_START = 91

/** Committed stall value -> slider position. */
function stallPosOf(stall: DeepSeaStall): number {
  return stall === STALL_NEVER ? POS_NEVER : Math.round(stall - STALL_MIN)
}

/** Slider position -> committed stall value. */
function stallAt(pos: number): DeepSeaStall {
  if (pos < POS_GAP_START) return STALL_MIN + pos
  if (pos === POS_NEVER) return STALL_NEVER
  // Released in the gap: snap back to the longest calm time.
  return STALL_MAX
}

/** Brightness value -> continuous slider position (clamped to 5-25). */
function brightnessPosOf(value: number, posMax: number): number {
  return Math.min(posMax, Math.max(0, Math.round(value - BRIGHTNESS_MIN)))
}

/** Typed numeric text -> slider position, clamped to [min, max]; null reverts. */
function parseClampedPos(text: string, min: number, max: number): number | null {
  const value = Number(text.trim())
  if (!Number.isFinite(value)) return null
  return Math.min(max, Math.max(min, Math.round(value))) - min
}

/** Typed stall seconds -> slider position; 不停滞 text reverts, >100 clamps to 100. */
function parseStallPos(text: string, neverLabel: string): number | null {
  const trimmed = text.trim()
  if (trimmed === '' || trimmed === neverLabel) return null
  const value = Number(trimmed)
  if (!Number.isFinite(value)) return null
  return Math.min(STALL_MAX, Math.max(STALL_MIN, Math.round(value))) - STALL_MIN
}

/**
 * Render the deep-sea configuration block (nothing while the theme is inactive).
 * @param props - composed slot props.
 * @returns the block element tree, or null when hidden.
 */
export function DeepSeaRows({
  t, setStall, setHeroBrightness, setActiveBrightness,
  setWindEnabled, setWindDirection, setWindSpeed, setWindMaxFronts, setSoundVolume, useStore,
}: DeepSeaRowsComponentProps) {
  const state = useStore(s => s)
  if (!state.visible) return null
  const brightnessPosMax = BRIGHTNESS_MAX - BRIGHTNESS_MIN
  const windLocked = state.stall !== STALL_NEVER
  return (
    <div className={css.block}>
      <div className={css.header}>{t('config.title')}</div>
      <div className={css.grid}>
        <div className={css.left}>
          <SliderControl
            title={t('brightness.hero.title')}
            label={t('brightness.hero.label')}
            pos={brightnessPosOf(state.heroBrightness, brightnessPosMax)}
            posMax={brightnessPosMax}
            minLabel={`${BRIGHTNESS_MIN}`}
            maxLabel={`${BRIGHTNESS_MAX}`}
            formatValue={pos => `${BRIGHTNESS_MIN + pos}`}
            parseValue={text => parseClampedPos(text, BRIGHTNESS_MIN, BRIGHTNESS_MAX)}
            onCommitPos={(pos) => { setHeroBrightness(BRIGHTNESS_MIN + pos) }}
          />
          <SliderControl
            title={t('brightness.active.title')}
            label={t('brightness.active.label')}
            pos={brightnessPosOf(state.activeBrightness, brightnessPosMax)}
            posMax={brightnessPosMax}
            minLabel={`${BRIGHTNESS_MIN}`}
            maxLabel={`${BRIGHTNESS_MAX}`}
            formatValue={pos => `${BRIGHTNESS_MIN + pos}`}
            parseValue={text => parseClampedPos(text, BRIGHTNESS_MIN, BRIGHTNESS_MAX)}
            onCommitPos={(pos) => { setActiveBrightness(BRIGHTNESS_MIN + pos) }}
          />
          <SliderControl
            title={t('sound.title')}
            label={t('sound.label')}
            pos={Math.max(SOUND_VOLUME_MIN, Math.min(SOUND_VOLUME_MAX, Math.round(state.soundVolume)))}
            posMax={SOUND_VOLUME_MAX - SOUND_VOLUME_MIN}
            minLabel={`${SOUND_VOLUME_MIN}%`}
            maxLabel={`${SOUND_VOLUME_MAX}%`}
            formatValue={pos => `${pos}%`}
            parseValue={text => parseClampedPos(text, SOUND_VOLUME_MIN, SOUND_VOLUME_MAX)}
            onCommitPos={(pos) => { setSoundVolume(pos) }}
          />
        </div>
        <div className={css.right}>
          <WindRadarRow
            enabled={state.windEnabled}
            direction={state.windDirection}
            speed={state.windSpeed}
            locked={windLocked}
            t={t}
            setWindEnabled={setWindEnabled}
            setWindDirection={setWindDirection}
            setWindSpeed={setWindSpeed}
          />
        </div>
      </div>
      <div className={css.full}>
        <SliderControl
          title={t('stall.title')}
          label={t('stall.label')}
          pos={stallPosOf(state.stall)}
          posMax={POS_NEVER}
          minLabel={`${STALL_MIN} ${t('stall.unit')}`}
          maxLabel={`${STALL_MAX} ${t('stall.unit')}`}
          endLabel={t('stall.never')}
          gapStart={POS_GAP_START}
          formatValue={(pos) => {
            const value = stallAt(pos)
            return value === STALL_NEVER ? t('stall.never') : `${Math.round(value)} ${t('stall.unit')}`
          }}
          parseValue={text => parseStallPos(text, t('stall.never'))}
          onCommitPos={(pos) => { setStall(stallAt(pos)) }}
        />
        <SliderControl
          title={t('wind.fronts.title')}
          label={t('wind.fronts.label')}
          pos={Math.max(0, Math.min(WIND_FRONTS_MAX - WIND_FRONTS_MIN, Math.round(state.windMaxFronts) - WIND_FRONTS_MIN))}
          posMax={WIND_FRONTS_MAX - WIND_FRONTS_MIN}
          minLabel={`${WIND_FRONTS_MIN}`}
          maxLabel={`${WIND_FRONTS_MAX}`}
          formatValue={pos => `${WIND_FRONTS_MIN + pos}`}
          parseValue={text => parseClampedPos(text, WIND_FRONTS_MIN, WIND_FRONTS_MAX)}
          onCommitPos={(pos) => { setWindMaxFronts(WIND_FRONTS_MIN + pos) }}
        />
      </div>
    </div>
  )
}
