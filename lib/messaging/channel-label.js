/*
 * Label channel ("diteruskan dari …") yang dipakai banyak modul.
 * Dipisah dari channel.js supaya tidak ada impor melingkar.
 */
import { config } from "../core/config.js";

export const channelName = () => config.ChannelName ?? config.name;

export const channelContext = () =>
  config.newsletterJid
    ? {
        isForwarded: true,
        forwardingScore: 1,
        forwardedNewsletterMessageInfo: {
          newsletterJid: config.newsletterJid,
          newsletterName: channelName(),
          serverMessageId: -1,
        },
      }
    : {};
