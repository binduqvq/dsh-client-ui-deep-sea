import type { DeepSeaLocaleKey } from './locales.ts';
/** Radar section data and write surface. */
export interface WindRadarRowProps {
    enabled: boolean;
    direction: number;
    speed: number;
    /** Whether the calm-time slider is still on a seconds value. */
    locked: boolean;
    t: (key: DeepSeaLocaleKey) => string;
    setWindEnabled: (enabled: boolean) => void;
    setWindDirection: (direction: number) => void;
    setWindSpeed: (speed: number) => void;
}
/**
 * Render the wind radar section and its enable confirmation.
 * @param props - section data and write callbacks.
 * @returns the section element tree.
 */
export declare function WindRadarRow({ enabled, direction, speed, locked, t, setWindEnabled, setWindDirection, setWindSpeed, }: WindRadarRowProps): import("react").JSX.Element;
//# sourceMappingURL=WindRadarRow.d.ts.map