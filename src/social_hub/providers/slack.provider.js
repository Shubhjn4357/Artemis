 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }





import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import {
  BadBody,
  RefreshToken,
  SocialAbstract,

} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import dayjs from 'dayjs';

import { SlackDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/slack.dto';


export class SlackProvider extends SocialAbstract  {constructor(...args) { super(...args); SlackProvider.prototype.__init.call(this);SlackProvider.prototype.__init2.call(this);SlackProvider.prototype.__init3.call(this);SlackProvider.prototype.__init4.call(this);SlackProvider.prototype.__init5.call(this);SlackProvider.prototype.__init6.call(this);SlackProvider.prototype.__init7.call(this); }
   __init() {this.maxConcurrentJob = 10} // Slack limits are per workspace
  __init2() {this.identifier = 'slack'}
  __init3() {this.name = 'Slack'}
  __init4() {this.isBetweenSteps = false}
  __init5() {this.editor = 'normal' }
  // groups:read is left out on purpose: everyone in the Postiz organization
  // sees the same channel picker, and Slack's privacy model forbids showing
  // private channel names to people who aren't members of them.
  __init6() {this.scopes = [
    'channels:read',
    'chat:write',
    'users:read',
    'channels:join',
    'chat:write.customize',
  ]}
  __init7() {this.dto = SlackDto}

  // Media goes out as Block Kit image blocks, which Slack only accepts for
  // png / jpg / gif; an mp4 makes chat.postMessage reject the whole message.
   async checkValidity(
    posts
  ) {
    const hasVideo = _optionalChain([posts, 'optionalAccess', _ => _.some, 'call', _2 => _2((post) =>
      _optionalChain([post, 'optionalAccess', _3 => _3.some, 'call', _4 => _4((item) => (_nullishCoalesce(_optionalChain([item, 'optionalAccess', _5 => _5.path, 'optionalAccess', _6 => _6.indexOf, 'optionalCall', _7 => _7('mp4')]), () => ( -1))) > -1)])
    )]);
    if (hasVideo) {
      return 'No video support for Slack, only images';
    }
    return true;
  }

  maxLength() {
    return 400000;
  }

  async refreshToken(refreshToken) {
    return {
      refreshToken: '',
      expiresIn: 1000000,
      accessToken: '',
      id: '',
      name: '',
      picture: '',
      username: '',
    };
  }
  async generateAuthUrl() {
    const state = makeSecureId(6);

    return {
      url: `https://slack.com/oauth/v2/authorize?client_id=${
        process.env.SLACK_ID
      }&redirect_uri=${encodeURIComponent(
        `${
          _optionalChain([process, 'optionalAccess', _8 => _8.env, 'optionalAccess', _9 => _9.FRONTEND_URL, 'optionalAccess', _10 => _10.indexOf, 'call', _11 => _11('https')]) === -1
            ? 'https://redirectmeto.com/'
            : ''
        }${_optionalChain([process, 'optionalAccess', _12 => _12.env, 'optionalAccess', _13 => _13.FRONTEND_URL])}/integrations/social/slack`
      )}&scope=channels:read,chat:write,users:read,channels:join,chat:write.customize&state=${state}`,
      codeVerifier: makeSecureId(10),
      state,
    };
  }

  async authenticate(params



) {
    const { access_token, team, bot_user_id, scope } = await (
      await this.fetch(`https://slack.com/api/oauth.v2.access`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          client_id: process.env.SLACK_ID,
          client_secret: process.env.SLACK_SECRET,
          code: params.code,
          redirect_uri: `${
            _optionalChain([process, 'optionalAccess', _14 => _14.env, 'optionalAccess', _15 => _15.FRONTEND_URL, 'optionalAccess', _16 => _16.indexOf, 'call', _17 => _17('https')]) === -1
              ? 'https://redirectmeto.com/'
              : ''
          }${_optionalChain([process, 'optionalAccess', _18 => _18.env, 'optionalAccess', _19 => _19.FRONTEND_URL])}/integrations/social/slack${
            params.refresh ? `?refresh=${params.refresh}` : ''
          }`,
        }),
      })
    ).json();

    this.checkScopes(this.scopes, scope.split(','));

    const { user } = await (
      await fetch(`https://slack.com/api/users.info?user=${bot_user_id}`, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${access_token}`,
        },
      })
    ).json();

    return {
      id: team.id,
      name: user.real_name,
      accessToken: access_token,
      refreshToken: 'null',
      expiresIn: dayjs().add(100, 'years').unix() - dayjs().unix(),
      picture: _optionalChain([user, 'optionalAccess', _20 => _20.profile, 'optionalAccess', _21 => _21.image_original]) || '',
      username: user.name,
    };
  }

  @Tool({
    description: 'Get list of channels',
    dataSchema: [],
  })
  async channels(accessToken, params, id) {
    const list = await (
      await fetch(
        `https://slack.com/api/conversations.list?types=public_channel`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      )
    ).json();

    return list.channels.map((p) => ({
      id: p.id,
      name: p.name,
    }));
  }

  // Slack answers HTTP 200 with { ok: false, error } on failures, so the post
  // used to be marked completed with no message in the channel.
   checkApiError(all) {
    if (_optionalChain([all, 'optionalAccess', _22 => _22.ok]) !== false) {
      return;
    }
    const json = JSON.stringify(all);
    const message =
      [all.error, ...(all.errors || [])].filter(Boolean).join(': ') ||
      'Slack rejected the request';
    if (
      [
        'invalid_auth',
        'token_revoked',
        'token_expired',
        'account_inactive',
      ].includes(all.error)
    ) {
      throw new RefreshToken(this.identifier, json, Buffer.from('{}'), message);
    }
    if (all.error === 'ratelimited') {
      throw new Error(message);
    }
    throw new BadBody(this.identifier, json, Buffer.from('{}'), message);
  }

  async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const [firstPost] = postDetails;
    const channel = firstPost.settings.channel;

    // Join the channel first
    await fetch(`https://slack.com/api/conversations.join`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        channel,
      }),
    });

    // Post the main message
    const posted = await (
      await fetch(`https://slack.com/api/chat.postMessage`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          channel,
          username: integration.name,
          icon_url: integration.picture,
          blocks: [
            {
              type: 'section',
              text: {
                type: 'mrkdwn',
                text: firstPost.message,
              },
            },
            ...(_optionalChain([firstPost, 'access', _23 => _23.media, 'optionalAccess', _24 => _24.length])
              ? firstPost.media.map((m) => ({
                  type: 'image',
                  image_url: m.path,
                  alt_text: '',
                }))
              : []),
          ],
        }),
      })
    ).json();
    this.checkApiError(posted);
    const { ts, channel: responseChannel } = posted;

    // Get permalink for the message
    const { permalink } = await (
      await fetch(
        `https://slack.com/api/chat.getPermalink?channel=${responseChannel}&message_ts=${ts}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      )
    ).json();

    return [
      {
        id: firstPost.id,
        postId: ts,
        releaseURL: permalink || '',
        status: 'posted',
      },
    ];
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
    const channel = commentPost.settings.channel;
    const threadTs = lastCommentId || postId;

    // Post the threaded reply
    const posted = await (
      await fetch(`https://slack.com/api/chat.postMessage`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          channel,
          username: integration.name,
          icon_url: integration.picture,
          thread_ts: threadTs,
          blocks: [
            {
              type: 'section',
              text: {
                type: 'mrkdwn',
                text: commentPost.message,
              },
            },
            ...(_optionalChain([commentPost, 'access', _25 => _25.media, 'optionalAccess', _26 => _26.length])
              ? commentPost.media.map((m) => ({
                  type: 'image',
                  image_url: m.path,
                  alt_text: '',
                }))
              : []),
          ],
        }),
      })
    ).json();
    this.checkApiError(posted);
    const { ts, channel: responseChannel } = posted;

    // Get permalink for the comment
    const { permalink } = await (
      await fetch(
        `https://slack.com/api/chat.getPermalink?channel=${responseChannel}&message_ts=${ts}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      )
    ).json();

    return [
      {
        id: commentPost.id,
        postId: ts,
        releaseURL: permalink || '',
        status: 'posted',
      },
    ];
  }

  async changeProfilePicture(id, accessToken, url) {
    return {
      url,
    };
  }

  async changeNickname(id, accessToken, name) {
    return {
      name,
    };
  }
}
