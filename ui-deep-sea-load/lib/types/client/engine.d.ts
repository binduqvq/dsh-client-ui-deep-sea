/**
 * Deep-sea ink-wash water engine.
 *
 * Physics follows the classic 2D wave-equation heightfield used by Evan
 * Wallace's WebGL Water: h'' = c2 * laplacian(h) with per-step damping, so
 * every disturbance decays exponentially into a calm surface — nothing ever
 * freezes. The simulation advances in FIXED 1/60s steps decoupled from the
 * display refresh rate, so wave speed and decay are identical on 60/120/144Hz
 * screens and no frame-rate throttling can make the waves appear to jump.
 *
 * Disturbances come in two shapes: clicks are multi-lobe ring pulses
 * (gaussian x radial cosine) that fan out into fine concentric ripples,
 * while pointer movement and scrolling feed CONTINUOUS line sources — each
 * pointer event adds a capsule disturbance spanning the real path segment,
 * so the wake has no gaps regardless of speed. Because the wave equation is
 * non-dispersive, a source moving faster than the wave speed automatically
 * builds the V-shaped Mach wake behind it (a Kelvin-like pattern whose
 * angle widens as the pointer slows), while slow drags leave an even ribbon
 * of fine ripples. Amplitude scales continuously with pointer speed.
 *
 * Rendering: the ink-wash gradient + soft input-card glow, gentle crest/trough
 * shading, slow low-contrast ink diffusion refracted by the surface, a faint
 * gathered light at the resting pointer (which never stirs the water), and a
 * mirrored "veil" canvas over the composer seat so the transcript fades under
 * the input card into the same water.
 *
 * Coordinates are GL bottom-left everywhere (splats, card/pointer uniforms and
 * the heightfield sample mapping share one frame), keeping cursor, contact
 * light and ripples exactly aligned. All pointer events stay with the app
 * (canvases are pointer-events: none; wheel is passive).
 *
 * Performance: half-ish-resolution simulation, two texture fetches in the
 * render pass (screen-space derivatives for normals), a 1.0 dpr cap, a
 * per-frame disturbance-pass budget, deterministic whole-display-frame
 * skipping for the full (~60fps) and calm (~15fps) repaint rates, a throttled
 * veil copy taken synchronously after rendering (no preserved drawing
 * buffer), and a configurable calm time — after that many still seconds the
 * surface stops stepping, or never calms at all when the user picks 不停滞
 * (any touch resumes full rate instantly). Wind forcing only runs at the
 * 不停滞 detent, so a seconds calm time always settles.
 */
import { type DeepSeaStall } from '../settings.ts';
/**
 * The water engine: owns its canvases, GL resources and listeners; the
 * plugin activates it while `deep-sea` is the active theme and disposes it
 * otherwise. `activate()` polls briefly for the app frame because the
 * plugin tree applies before the React shell has mounted.
 */
export declare class DeepSeaEngine {
    private running;
    private failed;
    private disposed;
    private gl;
    private canvas;
    private veil;
    private vctx;
    private W;
    private H;
    private SW;
    private SH;
    private dpr;
    private simTex;
    private simFbo;
    private prog;
    private quadVao;
    private els;
    private workLeft;
    private splats;
    private pointer;
    private lastActivity;
    private lastNow;
    private acc;
    private glowC;
    private seatRect;
    private phase;
    private rafId;
    private resizeTimer;
    private finder;
    private lastMeasureT;
    private lastVeilT;
    private vw;
    private vh;
    /** Fractional render debt toward the current full/idle frame interval. */
    private renderAcc;
    private lastFrameT;
    private settingsOpen;
    private lastSuspended;
    private uiScrollUntil;
    /** Seconds of stillness before the water calms down; Infinity = never. */
    private stallMs;
    private heroBrightness;
    private activeBrightness;
    private windEnabled;
    private windDirection;
    private windSpeed;
    private windMaxFronts;
    private windGusts;
    private windSpawnAt;
    private windSeed;
    private windAcc;
    private readonly listeners;
    private readonly reduced;
    /** Start the engine when the deep-sea theme becomes active. */
    activate(): void;
    /**
     * Set the calm time: after this many seconds without any disturbance the
     * surface stops stepping and repaints drop to the idle rate; the `never`
     * sentinel keeps the water animating forever.
     * @param stall - seconds of stillness, or the `never` sentinel.
     */
    setStall(stall: DeepSeaStall): void;
    /**
     * Set the hero (blank-session) average brightness, 5-25.
     * @param brightness - target average brightness.
     */
    setHeroBrightness(brightness: number): void;
    /**
     * Set the active (text-bearing) average brightness, 5-25.
     * @param brightness - target average brightness.
     */
    setActiveBrightness(brightness: number): void;
    /** Clamp a brightness value into the slider range. */
    private clampBrightness;
    /** Publish the phase-brightness-driven sidebar selection color as CSS variables. */
    private publishSidebarTint;
    /**
     * Enable or disable wind-driven wave generation.
     * @param enabled - whether the wind source runs.
     */
    setWindEnabled(enabled: boolean): void;
    /**
     * Set the wind direction in degrees (0 = north, clockwise).
     * @param direction - base direction.
     */
    setWindDirection(direction: number): void;
    /**
     * Set the wind speed in m/s.
     * @param speed - base speed, clamped to the radar range.
     */
    setWindSpeed(speed: number): void;
    /**
     * Set the maximum number of simultaneous wind fronts.
     * @param maxFronts - front cap, clamped to the radar slider range.
     */
    setWindMaxFronts(maxFronts: number): void;
    /** Force one full-rate repaint so a brightness change is visible instantly. */
    private wakeRender;
    /** Stop the engine and retract everything it added. */
    deactivate(): void;
    /** Final teardown (plugin fiber disposal). */
    dispose(): void;
    private find;
    private boot;
    /** Locate the app frame, conversation column and composer by their stable data attributes. */
    private locate;
    private teardown;
    private on;
    private bind;
    /** The live GL context; every caller runs after initGL established it. */
    private requireGl;
    /** A linked GL program; initGL links all three before any draw call. */
    private requireProgram;
    private uni;
    private shader;
    private link;
    private makeTexture;
    private makeFbo;
    private initGL;
    private resize;
    /** Reanimate the freshly allocated field so a window resize never looks frozen. */
    private reseedAfterResize;
    /** Release the simulation textures and framebuffers before a reallocation. */
    private freeSimTargets;
    private simX;
    private simY;
    /** One point disturbance (a tap): a fine multi-ring pulse. */
    private addPoint;
    /**
     * One continuous wake segment: the disturbance spans the REAL path between
     * the previous and current pointer position, so the trail has no gaps no
     * matter how fast the pointer crossed it.
     */
    private addWake;
    private commitSplat;
    /** Drain at most `splatBudgetPerFrame` disturbance passes per frame. */
    private drawSplats;
    private simStep;
    private renderMain;
    /** Brightness slider value -> shader gain (10 is the design baseline). */
    private currentGain;
    private drawVeil;
    /** Keep a transient app node reference fresh without a querySelector per measure. */
    private rebindNode;
    private measure;
    /** Whether the settings dialog is currently mounted (blocks all wakes). */
    private isSettingsOpen;
    /** Whether the event belongs to a floating or composing UI surface. */
    private isUiInteractive;
    private onPointerMove;
    private onPointerDown;
    private onPointerLeave;
    private onWheel;
    /** Cheap deterministic pseudo-random in [0,1), keyed by wall time and salt. */
    private windRandom;
    /** Spawn one short-lived gust on the upwind edge at a random cross position. */
    private spawnWindGust;
    /**
     * Wind-driven wave generation. Short-lived gust fronts spawn at random
     * positions INSIDE the viewport, biased upwind but spanning the full fetch,
     * so east/west winds keep seeding waves across the whole width instead of
     * decaying before the far edge. Each gust has its own jittered heading,
     * speed, radius, lifetime, and sway phase; overlapping gusts plus occasional
     * micro-pulses make the forcing aperiodic, so no pattern settles into a
     * visible loop.
     * @param dt - fixed wind step in seconds (1/30).
     * @param t - elapsed wall time in seconds.
     */
    private stepWind;
    private readonly tick;
}
//# sourceMappingURL=engine.d.ts.map