import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { BRIGHTNESS_MAX, BRIGHTNESS_MIN, SOUND_VOLUME_MAX, SOUND_VOLUME_MIN, STALL_MAX, STALL_MIN, STALL_NEVER, WIND_FRONTS_MAX, WIND_FRONTS_MIN, } from "../settings.js";
import { SliderControl } from "./SliderControl.js";
import { WindRadarRow } from "./WindRadarRow.js";
import css from './DeepSeaRows.module.css';
/** Calm-time slider positions: 0-90 = 10-100s (one second per step), 91-119 = gap, 120 = never. */
const POS_NEVER = 120;
const POS_GAP_START = 91;
/** Committed stall value -> slider position. */
function stallPosOf(stall) {
    return stall === STALL_NEVER ? POS_NEVER : Math.round(stall - STALL_MIN);
}
/** Slider position -> committed stall value. */
function stallAt(pos) {
    if (pos < POS_GAP_START)
        return STALL_MIN + pos;
    if (pos === POS_NEVER)
        return STALL_NEVER;
    // Released in the gap: snap back to the longest calm time.
    return STALL_MAX;
}
/** Brightness value -> continuous slider position (clamped to 5-25). */
function brightnessPosOf(value, posMax) {
    return Math.min(posMax, Math.max(0, Math.round(value - BRIGHTNESS_MIN)));
}
/** Typed numeric text -> slider position, clamped to [min, max]; null reverts. */
function parseClampedPos(text, min, max) {
    const value = Number(text.trim());
    if (!Number.isFinite(value))
        return null;
    return Math.min(max, Math.max(min, Math.round(value))) - min;
}
/** Typed stall seconds -> slider position; 不停滞 text reverts, >100 clamps to 100. */
function parseStallPos(text, neverLabel) {
    const trimmed = text.trim();
    if (trimmed === '' || trimmed === neverLabel)
        return null;
    const value = Number(trimmed);
    if (!Number.isFinite(value))
        return null;
    return Math.min(STALL_MAX, Math.max(STALL_MIN, Math.round(value))) - STALL_MIN;
}
/**
 * Render the deep-sea configuration block (nothing while the theme is inactive).
 * @param props - composed slot props.
 * @returns the block element tree, or null when hidden.
 */
export function DeepSeaRows({ t, setStall, setHeroBrightness, setActiveBrightness, setWindEnabled, setWindDirection, setWindSpeed, setWindMaxFronts, setSoundVolume, useStore, }) {
    const state = useStore(s => s);
    if (!state.visible)
        return null;
    const brightnessPosMax = BRIGHTNESS_MAX - BRIGHTNESS_MIN;
    const windLocked = state.stall !== STALL_NEVER;
    return (_jsxs("div", { className: css.block, children: [_jsx("div", { className: css.header, children: t('config.title') }), _jsxs("div", { className: css.grid, children: [_jsxs("div", { className: css.left, children: [_jsx(SliderControl, { title: t('brightness.hero.title'), label: t('brightness.hero.label'), pos: brightnessPosOf(state.heroBrightness, brightnessPosMax), posMax: brightnessPosMax, minLabel: `${BRIGHTNESS_MIN}`, maxLabel: `${BRIGHTNESS_MAX}`, formatValue: pos => `${BRIGHTNESS_MIN + pos}`, parseValue: text => parseClampedPos(text, BRIGHTNESS_MIN, BRIGHTNESS_MAX), onCommitPos: (pos) => { setHeroBrightness(BRIGHTNESS_MIN + pos); } }), _jsx(SliderControl, { title: t('brightness.active.title'), label: t('brightness.active.label'), pos: brightnessPosOf(state.activeBrightness, brightnessPosMax), posMax: brightnessPosMax, minLabel: `${BRIGHTNESS_MIN}`, maxLabel: `${BRIGHTNESS_MAX}`, formatValue: pos => `${BRIGHTNESS_MIN + pos}`, parseValue: text => parseClampedPos(text, BRIGHTNESS_MIN, BRIGHTNESS_MAX), onCommitPos: (pos) => { setActiveBrightness(BRIGHTNESS_MIN + pos); } }), _jsx(SliderControl, { title: t('sound.title'), label: t('sound.label'), pos: Math.max(SOUND_VOLUME_MIN, Math.min(SOUND_VOLUME_MAX, Math.round(state.soundVolume))), posMax: SOUND_VOLUME_MAX - SOUND_VOLUME_MIN, minLabel: `${SOUND_VOLUME_MIN}%`, maxLabel: `${SOUND_VOLUME_MAX}%`, formatValue: pos => `${pos}%`, parseValue: text => parseClampedPos(text, SOUND_VOLUME_MIN, SOUND_VOLUME_MAX), onCommitPos: (pos) => { setSoundVolume(pos); } })] }), _jsx("div", { className: css.right, children: _jsx(WindRadarRow, { enabled: state.windEnabled, direction: state.windDirection, speed: state.windSpeed, locked: windLocked, t: t, setWindEnabled: setWindEnabled, setWindDirection: setWindDirection, setWindSpeed: setWindSpeed }) })] }), _jsxs("div", { className: css.full, children: [_jsx(SliderControl, { title: t('stall.title'), label: t('stall.label'), pos: stallPosOf(state.stall), posMax: POS_NEVER, minLabel: `${STALL_MIN} ${t('stall.unit')}`, maxLabel: `${STALL_MAX} ${t('stall.unit')}`, endLabel: t('stall.never'), gapStart: POS_GAP_START, formatValue: (pos) => {
                            const value = stallAt(pos);
                            return value === STALL_NEVER ? t('stall.never') : `${Math.round(value)} ${t('stall.unit')}`;
                        }, parseValue: text => parseStallPos(text, t('stall.never')), onCommitPos: (pos) => { setStall(stallAt(pos)); } }), _jsx(SliderControl, { title: t('wind.fronts.title'), label: t('wind.fronts.label'), pos: Math.max(0, Math.min(WIND_FRONTS_MAX - WIND_FRONTS_MIN, Math.round(state.windMaxFronts) - WIND_FRONTS_MIN)), posMax: WIND_FRONTS_MAX - WIND_FRONTS_MIN, minLabel: `${WIND_FRONTS_MIN}`, maxLabel: `${WIND_FRONTS_MAX}`, formatValue: pos => `${WIND_FRONTS_MIN + pos}`, parseValue: text => parseClampedPos(text, WIND_FRONTS_MIN, WIND_FRONTS_MAX), onCommitPos: (pos) => { setWindMaxFronts(WIND_FRONTS_MIN + pos); } })] })] }));
}
//# sourceMappingURL=DeepSeaRows.js.map