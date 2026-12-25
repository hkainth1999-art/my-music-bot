import {
    ContainerBuilder,
    TextDisplayBuilder,
    MessageFlags,
} from 'discord.js';
import { Colors } from './constants.js';

/**
 * Build a Components V2 text reply payload
 * @param {string} content - Markdown text content
 * @param {number} [color] - Accent color (defaults to PRIMARY)
 * @returns {{ components: Array, flags: number }}
 */
export function v2Reply(content) {
    const container = new ContainerBuilder();

    container.addTextDisplayComponents(
        new TextDisplayBuilder().setContent(content)
    );

    return {
        components: [container],
        flags: MessageFlags.IsComponentsV2,
    };
}

/**
 * Reply to a context (slash or prefix) with Components V2
 * @param {Interaction|Message} ctx
 * @param {boolean} isSlash
 * @param {string} content
 * @param {number} [color]
 * @param {boolean} [ephemeral]
 */
export async function v2ReplyCtx(ctx, isSlash, content, color = Colors.PRIMARY, ephemeral = false) {
    const payload = v2Reply(content, color);
    if (ephemeral && isSlash) {
        payload.flags |= MessageFlags.Ephemeral;
    }
    if (isSlash) {
        if (ctx.deferred || ctx.replied) {
            return ctx.editReply(payload).catch(() => {});
        }
        return ctx.reply(payload).catch(() => {});
    }
    return ctx.reply(payload).catch(() => {});
}

/**
 * Edit a deferred slash reply or send a new prefix reply with V2
 * @param {Interaction|Message} ctx
 * @param {boolean} isSlash
 * @param {string} content
 * @param {number} [color]
 */
export async function v2EditReply(ctx, isSlash, content, color = Colors.PRIMARY) {
    const payload = v2Reply(content, color);
    if (isSlash) {
        return ctx.editReply(payload).catch(() => {});
    }
    return ctx.reply(payload).catch(() => {});
}
