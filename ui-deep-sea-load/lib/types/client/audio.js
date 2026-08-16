/**
 * Ocean ambience playback for the deep-sea theme. The packaged MP3 is a
 * 2m08s seamless ocean-wave loop (Pixabay Content License; source and
 * attribution live in the generated `ocean-audio.ts` header).
 *
 * Browsers block autoplay until the page has seen a user gesture, so
 * `activate()` attempts playback immediately and installs one-time
 * pointer/key listeners that resume the audio on the first interaction.
 */
export class OceanAudio {
    audio = null;
    src;
    active = false;
    volume = 0;
    resume = null;
    constructor(src) {
        this.src = src;
    }
    /**
     * Start the loop when the deep-sea theme becomes active.
     * @param volume - initial volume, 0-100.
     */
    activate(volume) {
        this.active = true;
        this.ensureAudio();
        this.setVolume(volume);
    }
    /**
     * Update the loop volume, 0-100. Zero pauses the element to avoid decoding
     * silent audio; any positive value starts or resumes playback.
     * @param value - volume percentage.
     */
    setVolume(value) {
        if (!Number.isFinite(value))
            return;
        this.volume = Math.min(100, Math.max(0, value));
        const audio = this.audio;
        if (audio === null)
            return;
        audio.volume = this.volume / 100;
        if (this.volume <= 0 || !this.active) {
            audio.pause();
            return;
        }
        void audio.play().catch(() => { this.installResume(); });
    }
    /** Pause the loop when the deep-sea theme switches away. */
    deactivate() {
        this.active = false;
        this.audio?.pause();
    }
    /** Final teardown (plugin fiber disposal). */
    dispose() {
        this.active = false;
        if (this.resume !== null) {
            window.removeEventListener('pointerdown', this.resume);
            window.removeEventListener('keydown', this.resume);
            this.resume = null;
        }
        this.audio?.pause();
        this.audio?.removeAttribute('src');
        this.audio = null;
    }
    ensureAudio() {
        if (this.audio !== null)
            return;
        this.audio = new Audio(this.src);
        this.audio.loop = true;
        this.audio.preload = 'auto';
        this.audio.volume = this.volume / 100;
    }
    /** First user gesture after a rejected autoplay resumes the loop once. */
    installResume() {
        if (this.resume !== null)
            return;
        const resume = () => {
            window.removeEventListener('pointerdown', resume);
            window.removeEventListener('keydown', resume);
            this.resume = null;
            if (this.active && this.volume > 0)
                void this.audio?.play().catch(() => { });
        };
        this.resume = resume;
        window.addEventListener('pointerdown', resume);
        window.addEventListener('keydown', resume);
    }
}
//# sourceMappingURL=audio.js.map