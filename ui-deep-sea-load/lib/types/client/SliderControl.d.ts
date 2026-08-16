export interface SliderControlProps {
    /** Control name shown left of the track. */
    title: string;
    /** Accessible name of the slider role and value input. */
    label: string;
    /** Committed position in 0..posMax. */
    pos: number;
    posMax: number;
    minLabel: string;
    maxLabel: string;
    /** Optional right-end detent label (stall only). */
    endLabel?: string;
    /** Optional gap start position (stall only); renders the gapped track. */
    gapStart?: number;
    /** Renders the value box and aria text for a slider position. */
    formatValue: (pos: number) => string;
    /** Parse typed text into a clamped slider position, or null to revert. */
    parseValue: (text: string) => number | null;
    onCommitPos: (pos: number) => void;
}
/** Pointer-driven slider shared by the deep-sea configuration block. */
export declare function SliderControl({ title, label, pos, posMax, minLabel, maxLabel, endLabel, gapStart, formatValue, parseValue, onCommitPos, }: SliderControlProps): import("react").JSX.Element;
//# sourceMappingURL=SliderControl.d.ts.map