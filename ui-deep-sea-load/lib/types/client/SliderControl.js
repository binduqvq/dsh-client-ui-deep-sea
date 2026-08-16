import { jsx as _jsx, Fragment as _Fragment, jsxs as _jsxs } from "react/jsx-runtime";
/**
 * Pointer-driven slider shared by the deep-sea configuration block. One row
 * puts the control name on the left, the track in the middle, and an editable
 * value box on the right; min/max tick labels sit under the track endpoints.
 * Typed values commit on blur and are clamped through `parseValue` (invalid
 * text reverts to the committed value). The thumb position is computed from
 * pointer clientX on every pointermove (one render per animation frame), so
 * no native range input is involved. The calm-time variant draws a thinner
 * track past 90% and a grey end dot for the 不停滞 detent.
 */
import { useEffect, useRef, useState } from 'react';
import css from './DeepSeaRows.module.css';
/** Pointer-driven slider shared by the deep-sea configuration block. */
export function SliderControl({ title, label, pos, posMax, minLabel, maxLabel, endLabel, gapStart, formatValue, parseValue, onCommitPos, }) {
    const [livePos, setLivePos] = useState(null);
    const [draft, setDraft] = useState(null);
    const trackRef = useRef(null);
    const dragging = useRef(false);
    const raf = useRef(0);
    useEffect(() => () => {
        if (raf.current !== 0)
            cancelAnimationFrame(raf.current);
    }, []);
    const shown = livePos ?? pos;
    const display = formatValue(shown);
    const inputValue = draft ?? display;
    const posFromClientX = (clientX) => {
        const track = trackRef.current;
        /* v8 ignore next -- the track element is rendered by this component; the null arm guards detached refs only. */
        if (!track)
            return pos;
        const rect = track.getBoundingClientRect();
        const ratio = (clientX - rect.left) / Math.max(1, rect.width);
        return Math.min(posMax, Math.max(0, Math.round(ratio * posMax)));
    };
    const scheduleLive = (next) => {
        if (raf.current !== 0)
            cancelAnimationFrame(raf.current);
        raf.current = requestAnimationFrame(() => { setLivePos(next); });
    };
    const finishDrag = (next) => {
        dragging.current = false;
        if (raf.current !== 0) {
            cancelAnimationFrame(raf.current);
            raf.current = 0;
        }
        setLivePos(null);
        onCommitPos(next);
    };
    const commitDraft = () => {
        if (draft === null)
            return;
        setDraft(null);
        const next = parseValue(draft);
        if (next !== null)
            onCommitPos(next);
    };
    /** One keyboard step, jumping over the stall gap to the end detent. */
    const stepPos = (from, delta) => {
        let next = Math.min(posMax, Math.max(0, from + delta));
        if (gapStart !== undefined && next >= gapStart && next < posMax) {
            next = delta > 0 ? posMax : gapStart - 1;
        }
        return next;
    };
    const trackClass = gapStart === undefined ? '' : css.trackGapped;
    const ticksClass = endLabel === undefined ? css.ticks : `${css.ticks} ${css.ticksGapped}`;
    return (_jsxs("div", { className: css.row, children: [_jsx("span", { className: css.name, children: title }), _jsxs("div", { className: css.trackColumn, children: [_jsx("div", { ref: trackRef, className: css.slider, role: "slider", tabIndex: 0, "aria-label": label, "aria-valuemin": 0, "aria-valuemax": posMax, "aria-valuenow": shown, "aria-valuetext": display, onPointerDown: (e) => {
                            e.preventDefault();
                            dragging.current = true;
                            setDraft(null);
                            try {
                                e.currentTarget.setPointerCapture(e.pointerId);
                            }
                            catch { /* pointer capture is an enhancement */ }
                            scheduleLive(posFromClientX(e.clientX));
                        }, onPointerMove: (e) => {
                            if (!dragging.current)
                                return;
                            scheduleLive(posFromClientX(e.clientX));
                        }, onPointerUp: (e) => {
                            if (!dragging.current)
                                return;
                            finishDrag(posFromClientX(e.clientX));
                        }, onPointerCancel: () => {
                            if (!dragging.current)
                                return;
                            dragging.current = false;
                            if (raf.current !== 0) {
                                cancelAnimationFrame(raf.current);
                                raf.current = 0;
                            }
                            setLivePos(null);
                        }, onKeyDown: (e) => {
                            let next = pos;
                            if (e.key === 'ArrowLeft' || e.key === 'ArrowDown')
                                next = stepPos(pos, -1);
                            else if (e.key === 'ArrowRight' || e.key === 'ArrowUp')
                                next = stepPos(pos, 1);
                            else if (e.key === 'Home')
                                next = 0;
                            else if (e.key === 'End')
                                next = posMax;
                            else
                                return;
                            e.preventDefault();
                            onCommitPos(next);
                        }, children: _jsxs("div", { className: `${css.sliderTrack} ${trackClass}`, children: [_jsx("div", { className: css.sliderThumb, style: { left: `${shown / posMax * 100}%` } }), gapStart !== undefined ? (_jsxs(_Fragment, { children: [_jsx("div", { className: css.gapThin, style: { left: `${(gapStart - 1) / posMax * 100}%` } }), _jsx("span", { className: css.endDot })] })) : null] }) }), _jsxs("div", { className: ticksClass, children: [_jsx("span", { children: minLabel }), _jsx("span", { children: maxLabel }), endLabel !== undefined ? _jsx("span", { children: endLabel }) : null] })] }), _jsx("input", { className: css.value, type: "text", inputMode: "decimal", "aria-label": label, value: inputValue, onFocus: (e) => { e.currentTarget.select(); }, onChange: (e) => { setDraft(e.currentTarget.value); }, onBlur: () => { commitDraft(); }, onKeyDown: (e) => {
                    if (e.key === 'Enter')
                        e.currentTarget.blur();
                    else if (e.key === 'Escape') {
                        const input = e.currentTarget;
                        setDraft(null);
                        requestAnimationFrame(() => { input.blur(); });
                    }
                } })] }));
}
//# sourceMappingURL=SliderControl.js.map