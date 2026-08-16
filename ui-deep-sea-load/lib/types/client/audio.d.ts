/**
 * Ocean ambience playback for the deep-sea theme. The packaged MP3 is a
 * 2m08s seamless ocean-wave loop (Pixabay Content License; source and
 * attribution live in the generated `ocean-audio.ts` header).
 *
 * Browsers block autoplay until the page has seen a user gesture, so
 * `activate()` attempts playback immediately and installs one-time
 * pointer/key listeners that resume the audio on the first interaction.
 */
export declare class OceanAudio {
    private audio;
    private readonly src;
    private active;
    private volume;
    private resume;
    constructor(src: string);
    /**
     * Start the loop when the deep-sea theme becomes active.
     * @param volume - initial volume, 0-100.
     */
    activate(volume: number): void;
    /**
     * Update the loop volume, 0-100. Zero pauses the element to avoid decoding
     * silent audio; any positive value starts or resumes playback.
     * @param value - volume percentage.
     */
    setVolume(value: number): void;
    /** Pause the loop when the deep-sea theme switches away. */
    deactivate(): void;
    /** Final teardown (plugin fiber disposal). */
    dispose(): void;
    private ensureAudio;
    /** First user gesture after a rejected autoplay resumes the loop once. */
    private installResume;
}
//# sourceMappingURL=audio.d.ts.map