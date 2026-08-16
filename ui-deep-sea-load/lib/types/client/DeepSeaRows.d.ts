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
import type { PropsLocale, PropsRuntime, PropsStore } from '@deepseek-ai/dsh-client-ui-slots';
import { type DeepSeaStall } from '../settings.ts';
import type { createDeepSeaSettingsStore } from './settings-store.ts';
/** Injected business face: the persisted settings writes. */
export interface DeepSeaRowsInjected {
    /** Persist and apply a new calm time (seconds, or the `never` sentinel). */
    setStall: (stall: DeepSeaStall) => void;
    /** Persist and apply a new hero (blank-session) average brightness. */
    setHeroBrightness: (brightness: number) => void;
    /** Persist and apply a new active (text-bearing) average brightness. */
    setActiveBrightness: (brightness: number) => void;
    /** Persist and apply whether the wind radar drives wave generation. */
    setWindEnabled: (enabled: boolean) => void;
    /** Persist and apply the wind direction in degrees. */
    setWindDirection: (direction: number) => void;
    /** Persist and apply the wind speed in m/s. */
    setWindSpeed: (speed: number) => void;
    /** Persist and apply the maximum number of simultaneous wind fronts. */
    setWindMaxFronts: (maxFronts: number) => void;
    /** Persist and apply the ocean ambience volume, 0-100. */
    setSoundVolume: (volume: number) => void;
}
/** Full component props: runtime share + store share + locale seat + injected face. */
export type DeepSeaRowsComponentProps = PropsRuntime<'settings.general.item'> & PropsStore<ReturnType<typeof createDeepSeaSettingsStore>> & PropsLocale<'settings.deep-sea'> & DeepSeaRowsInjected;
/**
 * Render the deep-sea configuration block (nothing while the theme is inactive).
 * @param props - composed slot props.
 * @returns the block element tree, or null when hidden.
 */
export declare function DeepSeaRows({ t, setStall, setHeroBrightness, setActiveBrightness, setWindEnabled, setWindDirection, setWindSpeed, setWindMaxFronts, setSoundVolume, useStore, }: DeepSeaRowsComponentProps): import("react").JSX.Element | null;
//# sourceMappingURL=DeepSeaRows.d.ts.map