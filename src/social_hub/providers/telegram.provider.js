 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }





import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { ioRedis } from '@gitroom/nestjs-libraries/redis/redis.service';
import dayjs from 'dayjs';
import {
  BadBody,
  SocialAbstract,
} from '@gitroom/nestjs-libraries/integrations/social.abstract';
//@ts-ignore
import mime from 'mime';
import TelegramBot from 'node-telegram-bot-api';

import striptags from 'striptags';

const telegramBot = new TelegramBot(process.env.TELEGRAM_TOKEN);
// Added to support local storage posting
const frontendURL = process.env.FRONTEND_URL || 'http://localhost:5000';
const mediaStorage = process.env.STORAGE_PROVIDER || 'local';

export class TelegramProvider extends SocialAbstract  {constructor(...args) { super(...args); TelegramProvider.prototype.__init.call(this);TelegramProvider.prototype.__init2.call(this);TelegramProvider.prototype.__init3.call(this);TelegramProvider.prototype.__init4.call(this);TelegramProvider.prototype.__init5.call(this);TelegramProvider.prototype.__init6.call(this);TelegramProvider.prototype.__init7.call(this); }
   __init() {this.maxConcurrentJob = 3} // Telegram has moderate bot API limits
  __init2() {this.identifier = 'telegram'}
  __init3() {this.name = 'Telegram'}
  __init4() {this.isBetweenSteps = false}
  __init5() {this.isWeb3 = true}
  __init6() {this.scopes = [] }
  __init7() {this.editor = 'html' }
  maxLength() {
    return 4096;
  }

  async refreshToken(refresh_token) {
    return {
      refreshToken: '',
      expiresIn: 0,
      accessToken: '',
      id: '',
      name: '',
      picture: '',
      username: '',
    };
  }

  async generateAuthUrl() {
    const state = makeSecureId(17);
    const word = makeSecureId(10);
    return {
      url: `${word}||${state}`,
      codeVerifier: word,
      state,
    };
  }

  async authenticate(params



) {
    const pairKey = `telegramPair:${params.codeVerifier}`;
    const pairedChatId = await ioRedis.get(pairKey);
    if (!pairedChatId) {
      return 'No chat found';
    }
    await ioRedis.del(pairKey);

    const chat = await telegramBot.getChat(pairedChatId);

    console.log(JSON.stringify(chat));
    if (!_optionalChain([chat, 'optionalAccess', _ => _.id])) {
      return 'No chat found';
    }

    const photo = !_optionalChain([chat, 'optionalAccess', _2 => _2.photo, 'optionalAccess', _3 => _3.big_file_id])
      ? ''
      : await telegramBot.getFileLink(chat.photo.big_file_id);

    // Modified id to work with chat.username (public groups/channels) or chat.id (private groups/channels) when chat.username is not available
    return {
      id: String(chat.username ? chat.username : chat.id),
      name: chat.title,
      accessToken: String(chat.id),
      refreshToken: '',
      expiresIn: dayjs().add(200, 'year').unix() - dayjs().unix(),
      picture: photo || '',
      username: chat.username,
    };
  }

  async getBotId(query) {
    // Added allowed_updates Ensure only necessary updates are fetched
    const res = await telegramBot.getUpdates({
      ...(query.id ? { offset: query.id } : {}),
      allowed_updates: ['message', 'channel_post'],
    });
    //message.text is for groups, channel_post.text is for channels
    const match = res.find(
      (p) =>
        (_optionalChain([p, 'optionalAccess', _4 => _4.message, 'optionalAccess', _5 => _5.text]) === `/connect ${query.word}` &&
          _optionalChain([p, 'optionalAccess', _6 => _6.message, 'optionalAccess', _7 => _7.chat, 'optionalAccess', _8 => _8.id])) ||
        (_optionalChain([p, 'optionalAccess', _9 => _9.channel_post, 'optionalAccess', _10 => _10.text]) === `/connect ${query.word}` &&
          _optionalChain([p, 'optionalAccess', _11 => _11.channel_post, 'optionalAccess', _12 => _12.chat, 'optionalAccess', _13 => _13.id]))
    );
    // get correct chatId based on the channel type
    const chatId = _optionalChain([match, 'optionalAccess', _14 => _14.message, 'optionalAccess', _15 => _15.chat, 'optionalAccess', _16 => _16.id]) || _optionalChain([match, 'optionalAccess', _17 => _17.channel_post, 'optionalAccess', _18 => _18.chat, 'optionalAccess', _19 => _19.id]);

    // prevents the code from running while chatId is still undefined to avoid the error 'ETELEGRAM: 400 Bad Request: chat_id is empty'. the code would still work eventually but console spam is not pretty
    if (chatId) {
      await ioRedis.set(
        `telegramPair:${query.word}`,
        String(chatId),
        'EX',
        3600
      );
      //get the numberic ID of the bot
      const botId = (await telegramBot.getMe()).id;
      // check if the bot is an admin in the chat
      const isAdmin = await this.botIsAdmin(chatId, botId);
      // get the messageId of the message that triggered the connection
      const connectMessageId =
        _optionalChain([match, 'optionalAccess', _20 => _20.message, 'optionalAccess', _21 => _21.message_id]) || _optionalChain([match, 'optionalAccess', _22 => _22.channel_post, 'optionalAccess', _23 => _23.message_id]);

      if (!isAdmin) {
        // alternatively you can replace this with a console.log if you do not want to inform the user of the bot's admin status
        telegramBot.sendMessage(
          chatId,
          "Connection Successful. I don't have admin privileges to delete these messages, please go ahead and remove them yourself."
        );
      } else {
        // Delete the message that triggered the connection
        await telegramBot.deleteMessage(chatId, connectMessageId);
        // Send success message to the chat
        const successMessage = await telegramBot.sendMessage(
          chatId,
          'Connection Successful. Message will be deleted in 10 seconds.'
        );
        // Delete the success message after 10 seconds
        setTimeout(async () => {
          await telegramBot.deleteMessage(chatId, successMessage.message_id);
          console.log('Success message deleted.');
        }, 10000);
      }
    }

    // modified lastChatId to work with any type of channel (private/public groups/channels)
    return chatId
      ? { chatId }
      : res.length > 0
      ? {
          lastChatId: res[res.length - 1].update_id + 1,
        }
      : {};
  }

   processMedia(mediaFiles) {
    return (mediaFiles || []).map((media) => {
      let mediaUrl = media.path;
      if (mediaStorage === 'local' && mediaUrl.startsWith(frontendURL)) {
        mediaUrl = mediaUrl.replace(frontendURL, '');
      }
      // node-telegram-bot-api uploads any existing local path it is given, so
      // everything that isn't a url has to be a file of the upload directory
      if (mediaUrl.indexOf('http') !== 0) {
        mediaUrl = this.localMediaPath(mediaUrl, 'telegram-error');
      }
      //get mime type to pass contentType to telegram api.
      //some photos and videos might not pass telegram api restrictions, so they are sent as documents instead of returning errors
      const mimeType = mime.getType(mediaUrl); // Detect MIME type
      let mediaType;

      if (_optionalChain([mimeType, 'optionalAccess', _24 => _24.startsWith, 'call', _25 => _25('image/')])) {
        mediaType = 'photo';
      } else if (_optionalChain([mimeType, 'optionalAccess', _26 => _26.startsWith, 'call', _27 => _27('video/')])) {
        mediaType = 'video';
      } else {
        mediaType = 'document';
      }

      return {
        type: mediaType,
        media: mediaUrl,
        fileOptions: {
          filename: media.path.split('/').pop(),
          contentType: mimeType || 'application/octet-stream',
        },
      };
    });
  }

   async sendMessage(
    accessToken,
    message,
    replyToMessageId
  ) {
    try {
      return await this.sendMessageInternal(
        accessToken,
        message,
        replyToMessageId
      );
    } catch (error) {
      // A Telegram 400 is a permanent rejection of this request (caption too
      // long, media Telegram could not download, ...): retrying it can never
      // succeed, so surface it to the user instead.
      const body = _optionalChain([error, 'optionalAccess', _28 => _28.response, 'optionalAccess', _29 => _29.body]);
      if (_optionalChain([error, 'optionalAccess', _30 => _30.code]) === 'ETELEGRAM' && _optionalChain([body, 'optionalAccess', _31 => _31.error_code]) === 400) {
        const description = (body.description || '').replace(
          'Bad Request: ',
          ''
        );
        throw new BadBody(
          'telegram-error',
          JSON.stringify(body),
          Buffer.from(JSON.stringify(body)),
          description === 'failed to get HTTP URL content'
            ? 'Telegram could not download your media file, please check the file and try again'
            : `Telegram rejected the post: ${description}`
        );
      }
      throw error;
    }
  }

   async sendMessageInternal(
    accessToken,
    message,
    replyToMessageId
  ) {
    let messageId = null;
    const mediaFiles = message.media || [];
    const text = striptags(message.message || '', ['u', 'strong', 'p', 'br'])
      .replace(/<strong>/g, '<b>')
      .replace(/<\/strong>/g, '</b>')
      .replace(/<p>(.*?)<\/p>/g, '$1\n')
      .replace(/<br[^>]*>/gi, '\n');

    const processedMedia = this.processMedia(mediaFiles);

    // if there's no media, bot sends a text message only
    if (processedMedia.length === 0) {
      const response = await telegramBot.sendMessage(accessToken, text, {
        parse_mode: 'HTML',
        ...(replyToMessageId ? { reply_to_message_id: replyToMessageId } : {}),
      });
      messageId = response.message_id;
    }
    // if there's only one media, bot sends the media with the text message as caption
    else if (processedMedia.length === 1) {
      const media = processedMedia[0];
      const options = {
        caption: text,
        parse_mode: 'HTML' ,
        ...(replyToMessageId ? { reply_to_message_id: replyToMessageId } : {}),
      };
      const response =
        media.type === 'video'
          ? await telegramBot.sendVideo(
              accessToken,
              media.media,
              options,
              media.fileOptions
            )
          : media.type === 'photo'
          ? await telegramBot.sendPhoto(
              accessToken,
              media.media,
              options,
              media.fileOptions
            )
          : await telegramBot.sendDocument(
              accessToken,
              media.media,
              options,
              media.fileOptions
            );
      messageId = response.message_id;
    }
    // if there are multiple media, bot sends them as a media group - max 10 media per group - with the text as a caption (if there are more than 1 group, the caption will only be sent with the first group)
    else {
      const mediaGroups = this.chunkMedia(processedMedia, 10);
      for (let i = 0; i < mediaGroups.length; i++) {
        const mediaGroup = mediaGroups[i].map((m, index) => ({
          type: m.type === 'document' ? 'document' : m.type, // Documents are not allowed in media groups
          media: m.media,
          caption: i === 0 && index === 0 ? text : undefined,
          parse_mode: 'HTML',
        }));

        const response = await telegramBot.sendMediaGroup(
          accessToken,
          mediaGroup ,
          {
            ...(replyToMessageId && i === 0
              ? { reply_to_message_id: replyToMessageId }
              : {}),
          }
        );
        if (i === 0) {
          messageId = response[0].message_id;
        }
      }
    }

    return messageId;
  }

  async post(
    id,
    accessToken,
    postDetails
  ) {
    const [firstPost] = postDetails;

    const messageId = await this.sendMessage(accessToken, firstPost);

    // for private groups/channels message.id is undefined so the link generated by Postiz will be unusable "https://t.me/c/undefined/16"
    // to avoid that, we use accessToken instead of message.id and we generate the link manually removing the -100 from the start.
    if (messageId) {
      return [
        {
          id: firstPost.id,
          postId: String(messageId),
          releaseURL: `https://t.me/${
            id !== 'undefined' ? id : `c/${accessToken.replace('-100', '')}`
          }/${messageId}`,
          status: 'completed',
        },
      ];
    }

    return [];
  }

  async comment(
    id,
    postId,
    lastCommentId,
    accessToken,
    postDetails,
    integration
  ) {
    const [commentPost] = postDetails;
    const replyToId = Number(lastCommentId || postId);

    const messageId = await this.sendMessage(accessToken, commentPost, replyToId);

    if (messageId) {
      return [
        {
          id: commentPost.id,
          postId: String(messageId),
          releaseURL: `https://t.me/${
            id !== 'undefined' ? id : `c/${accessToken.replace('-100', '')}`
          }/${messageId}`,
          status: 'completed',
        },
      ];
    }

    return [];
  }
  // chunkMedia is used to split media into groups of "size". 10 is used here because telegram api allows a maximum of 10 media per group
   chunkMedia(media, size) {
    const result = [];
    for (let i = 0; i < media.length; i += size) {
      result.push(media.slice(i, i + size));
    }
    return result;
  }

  async botIsAdmin(chatId, botId) {
    try {
      const chatMember = await telegramBot.getChatMember(chatId, botId);

      if (
        chatMember.status === 'administrator' ||
        chatMember.status === 'creator'
      ) {
        const permissions = chatMember.can_delete_messages;
        return !!permissions; // Return true if bot can delete messages
      }

      return false;
    } catch (error) {
      console.error('Error checking bot privileges:', error);
      return false;
    }
  }
}
