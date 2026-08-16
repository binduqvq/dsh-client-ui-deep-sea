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
import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client';
import { type DeepSeaLocaleKey } from './locales.ts';
declare module '@deepseek-ai/dsh-client-ui-slots' {
    interface LocaleNamespaceMap {
        /** The deep-sea settings rows' copy. */
        'settings.deep-sea': DeepSeaLocaleKey;
    }
}
/** Required services: theme registry, settings transport, slots and locale. */
export declare const inject: string[];
/**
 * Register the deep-sea theme, run the water engine while it is active, and
 * expose the calm-time and brightness rows below the Appearance row.
 * @param ctx - client cordis context.
 */
export declare function apply(ctx: ClientContext): void;
//# sourceMappingURL=index.d.ts.map