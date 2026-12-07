 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }






import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import dayjs from 'dayjs';
import {
  BadBody,
  RefreshToken,
  SocialAbstract,
} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { createHash, randomBytes } from 'crypto';
import FormDataNew from 'form-data';
import mime from 'mime-types';

import { hasExtension } from '@gitroom/helpers/utils/has.extension';

export class VkProvider extends SocialAbstract  {constructor(...args) { super(...args); VkProvider.prototype.__init.call(this);VkProvider.prototype.__init2.call(this);VkProvider.prototype.__init3.call(this);VkProvider.prototype.__init4.call(this);VkProvider.prototype.__init5.call(this);VkProvider.prototype.__init6.call(this); }
   __init() {this.maxConcurrentJob = 5} // VK limits are per user token
  __init2() {this.identifier = 'vk'}
  __init3() {this.name = 'VK'}
  __init4() {this.isBetweenSteps = false}
  __init5() {this.scopes = [
    'vkid.personal_info',
    'email',
    'wall',
    'status',
    'docs',
    'photos',
    'video',
  ]}

  __init6() {this.editor = 'normal' }
  maxLength() {
    return 2048;
  }

  async refreshToken(refresh) {
    const [oldRefreshToken, device_id] = refresh.split('&&&&');
    const formData = new FormData();
    formData.append('grant_type', 'refresh_token');
    formData.append('refresh_token', oldRefreshToken);
    formData.append('client_id', process.env.VK_ID);
    formData.append('device_id', device_id);
    formData.append('state', makeSecureId(32));
    formData.append('scope', this.scopes.join(' '));

    const { access_token, refresh_token, expires_in } = await (
      await this.fetch('https://id.vk.ru/oauth2/auth', {
        method: 'POST',
        body: formData,
      })
    ).json();

    const newFormData = new FormData();
    newFormData.append('client_id', process.env.VK_ID);
    newFormData.append('access_token', access_token);

    const {
      user: { user_id, first_name, last_name, avatar },
    } = await (
      await this.fetch('https://id.vk.ru/oauth2/user_info', {
        method: 'POST',
        body: newFormData,
      })
    ).json();

    return {
      id: user_id,
      name: first_name + ' ' + last_name,
      accessToken: access_token,
      refreshToken: refresh_token + '&&&&' + device_id,
      expiresIn: dayjs().add(expires_in, 'seconds').unix() - dayjs().unix(),
      picture: avatar || '',
      username: first_name.toLowerCase(),
    };
  }

  async generateAuthUrl() {
    const state = makeSecureId(32);
    const codeVerifier = randomBytes(64).toString('base64url');
    const challenge = Buffer.from(
      createHash('sha256').update(codeVerifier).digest()
    )
      .toString('base64')
      .replace(/=*$/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');

    return {
      url:
        'https://id.vk.ru/authorize' +
        `?response_type=code` +
        `&client_id=${process.env.VK_ID}` +
        `&code_challenge_method=S256` +
        `&code_challenge=${challenge}` +
        `&redirect_uri=${encodeURIComponent(
          `${
            _optionalChain([process, 'optionalAccess', _ => _.env, 'access', _2 => _2.FRONTEND_URL, 'optionalAccess', _3 => _3.indexOf, 'call', _4 => _4('https')]) == -1
              ? `https://redirectmeto.com/${_optionalChain([process, 'optionalAccess', _5 => _5.env, 'access', _6 => _6.FRONTEND_URL])}`
              : `${_optionalChain([process, 'optionalAccess', _7 => _7.env, 'access', _8 => _8.FRONTEND_URL])}`
          }/integrations/social/vk`
        )}` +
        `&state=${state}` +
        `&scope=${encodeURIComponent(this.scopes.join(' '))}`,
      codeVerifier,
      state,
    };
  }

  async authenticate(params



) {
    const [code, device_id] = params.code.split('&&&&');

    const formData = new FormData();
    formData.append('client_id', process.env.VK_ID);
    formData.append('grant_type', 'authorization_code');
    formData.append('code_verifier', params.codeVerifier);
    formData.append('device_id', device_id);
    formData.append('code', code);
    formData.append(
      'redirect_uri',
      `${
        _optionalChain([process, 'optionalAccess', _9 => _9.env, 'access', _10 => _10.FRONTEND_URL, 'optionalAccess', _11 => _11.indexOf, 'call', _12 => _12('https')]) == -1
          ? `https://redirectmeto.com/${_optionalChain([process, 'optionalAccess', _13 => _13.env, 'access', _14 => _14.FRONTEND_URL])}`
          : `${_optionalChain([process, 'optionalAccess', _15 => _15.env, 'access', _16 => _16.FRONTEND_URL])}`
      }/integrations/social/vk`
    );

    const { access_token, scope, refresh_token, expires_in } = await (
      await this.fetch('https://id.vk.ru/oauth2/auth', {
        method: 'POST',
        body: formData,
      })
    ).json();

    const newFormData = new FormData();
    newFormData.append('client_id', process.env.VK_ID);
    newFormData.append('access_token', access_token);

    const {
      user: { user_id, first_name, last_name, avatar },
    } = await (
      await this.fetch('https://id.vk.ru/oauth2/user_info', {
        method: 'POST',
        body: newFormData,
      })
    ).json();

    return {
      id: user_id,
      name: first_name + ' ' + last_name,
      accessToken: access_token,
      refreshToken: refresh_token + '&&&&' + device_id,
      expiresIn: dayjs().add(expires_in, 'seconds').unix() - dayjs().unix(),
      picture: avatar || '',
      username: first_name.toLowerCase(),
    };
  }

   async uploadMedia(
    userId,
    accessToken,
    post
  ) {
    return await Promise.all(
      (_optionalChain([post, 'optionalAccess', _17 => _17.media]) || []).map(async (media) => {
        const all = await (
          await this.fetch(
            hasExtension(media.path, 'mp4')
              ? `https://api.vk.ru/method/video.save?access_token=${accessToken}&v=5.251`
              : `https://api.vk.ru/method/photos.getWallUploadServer?owner_id=${userId}&access_token=${accessToken}&v=5.251`
          )
        ).json();
        this.checkApiError(all);

        const { data } = await this.getSsrfSafeAxios().get(media.path, {
          responseType: 'stream',
        });

        const slash = media.path.split('/').at(-1);

        const formData = new FormDataNew();
        formData.append('photo', data, {
          filename: slash,
          contentType: mime.lookup(slash) || '',
        });
        const value = (
          await this.getSsrfSafeAxios().post(
            all.response.upload_url,
            formData,
            {
              headers: {
                ...formData.getHeaders(),
              },
            }
          )
        ).data;

        if (hasExtension(media.path, 'mp4')) {
          return {
            id: all.response.video_id,
            type: 'video',
          };
        }

        const formSend = new FormData();
        formSend.append('photo', value.photo);
        formSend.append('server', value.server);
        formSend.append('hash', value.hash);

        const saved = await (
          await fetch(
            `https://api.vk.ru/method/photos.saveWallPhoto?access_token=${accessToken}&v=5.251`,
            {
              method: 'POST',
              body: formSend,
            }
          )
        ).json();
        this.checkApiError(saved);
        const { id } = saved.response[0];

        return {
          id,
          type: 'photo',
        };
      })
    );
  }

  // VK answers HTTP 200 with { error } instead of { response } on failures,
  // so this.fetch never sees them and the post used to be marked completed.
   checkApiError(all) {
    if (!_optionalChain([all, 'optionalAccess', _18 => _18.error])) {
      return;
    }
    const json = JSON.stringify(all);
    const message = all.error.error_msg || 'VK rejected the request';
    if (all.error.error_code === 5) {
      throw new RefreshToken(this.identifier, json, Buffer.from('{}'), message);
    }
    if ([6, 9, 29].includes(all.error.error_code)) {
      throw new Error(message);
    }
    throw new BadBody(this.identifier, json, Buffer.from('{}'), message);
  }

  async post(
    userId,
    accessToken,
    postDetails
  ) {
    const [firstPost] = postDetails;

    // Upload media for the first post
    const mediaList = await this.uploadMedia(userId, accessToken, firstPost);

    const body = new FormData();
    body.append('message', firstPost.message);

    if (mediaList.length) {
      body.append(
        'attachments',
        mediaList.map((p) => `${p.type}${userId}_${p.id}`).join(',')
      );
    }

    const all = await (
      await this.fetch(
        `https://api.vk.ru/method/wall.post?v=5.251&access_token=${accessToken}&client_id=${process.env.VK_ID}`,
        {
          method: 'POST',
          body,
        }
      )
    ).json();
    this.checkApiError(all);
    const { response } = all;

    return [
      {
        id: firstPost.id,
        postId: String(_optionalChain([response, 'optionalAccess', _19 => _19.post_id])),
        releaseURL: `https://vk.com/feed?w=wall${userId}_${_optionalChain([response, 'optionalAccess', _20 => _20.post_id])}`,
        status: 'completed',
      },
    ];
  }

  async comment(
    userId,
    postId,
    lastCommentId,
    accessToken,
    postDetails,
    integration
  ) {
    const [commentPost] = postDetails;

    // Upload media for the comment
    const mediaList = await this.uploadMedia(userId, accessToken, commentPost);

    const body = new FormData();
    body.append('message', commentPost.message);
    body.append('post_id', postId);

    if (mediaList.length) {
      body.append(
        'attachments',
        mediaList.map((p) => `${p.type}${userId}_${p.id}`).join(',')
      );
    }

    const all = await (
      await this.fetch(
        `https://api.vk.ru/method/wall.createComment?v=5.251&access_token=${accessToken}&client_id=${process.env.VK_ID}`,
        {
          method: 'POST',
          body,
        }
      )
    ).json();
    this.checkApiError(all);
    const { response } = all;

    return [
      {
        id: commentPost.id,
        postId: String(_optionalChain([response, 'optionalAccess', _21 => _21.comment_id])),
        releaseURL: `https://vk.com/feed?w=wall${userId}_${postId}`,
        status: 'completed',
      },
    ];
  }

  async postAnalytics(
    integrationId,
    accessToken,
    postId,
    date
  ) {
    const today = dayjs().format('YYYY-MM-DD');

    try {
      // post() publishes on the user's own wall, so the owner is the user id
      const all = await (
        await this.fetch(
          `https://api.vk.ru/method/wall.getById?v=5.251&access_token=${accessToken}&posts=${integrationId}_${postId}`
        )
      ).json();
      this.checkApiError(all);

      const post = _optionalChain([all, 'access', _22 => _22.response, 'optionalAccess', _23 => _23.items, 'optionalAccess', _24 => _24[0]]);

      if (!post) {
        return [];
      }

      const result = [];

      if (_optionalChain([post, 'access', _25 => _25.views, 'optionalAccess', _26 => _26.count]) !== undefined) {
        result.push({
          label: 'Views',
          percentageChange: 0,
          data: [{ total: String(post.views.count), date: today }],
        });
      }

      if (_optionalChain([post, 'access', _27 => _27.likes, 'optionalAccess', _28 => _28.count]) !== undefined) {
        result.push({
          label: 'Likes',
          percentageChange: 0,
          data: [{ total: String(post.likes.count), date: today }],
        });
      }

      if (_optionalChain([post, 'access', _29 => _29.reposts, 'optionalAccess', _30 => _30.count]) !== undefined) {
        result.push({
          label: 'Reposts',
          percentageChange: 0,
          data: [{ total: String(post.reposts.count), date: today }],
        });
      }

      if (_optionalChain([post, 'access', _31 => _31.comments, 'optionalAccess', _32 => _32.count]) !== undefined) {
        result.push({
          label: 'Comments',
          percentageChange: 0,
          data: [{ total: String(post.comments.count), date: today }],
        });
      }

      return result;
    } catch (err) {
      // Expired or revoked token, checkPostAnalytics refreshes it and retries once
      if (err instanceof RefreshToken) {
        throw err;
      }
      console.error(
        'Error fetching VK post analytics:',
        _optionalChain([err, 'optionalAccess', _33 => _33.cause, 'optionalAccess', _34 => _34.code]) || _optionalChain([err, 'optionalAccess', _35 => _35.message]) || err
      );
      return [];
    }
  }
}
