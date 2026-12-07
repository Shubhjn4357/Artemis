 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }






import {
  BadBody,
  SocialAbstract,

} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { TumblrDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/tumblr.dto';

import FormDataUpload from 'form-data';
import { lookup } from 'mime-types';
import { hasExtension } from '@gitroom/helpers/utils/has.extension';

import dayjs from 'dayjs';

const TUMBLR_API_URL = 'https://api.tumblr.com/v2';
const TUMBLR_USER_AGENT = 'Postiz/1.0 (+https://postiz.com)';
const TUMBLR_TEXT_BLOCK_LIMIT = 4096;
const TUMBLR_DEFAULT_VIDEO_WIDTH = 540;
const TUMBLR_DEFAULT_VIDEO_HEIGHT = 405;





























































export class TumblrProvider extends SocialAbstract  {constructor(...args) { super(...args); TumblrProvider.prototype.__init.call(this);TumblrProvider.prototype.__init2.call(this);TumblrProvider.prototype.__init3.call(this);TumblrProvider.prototype.__init4.call(this);TumblrProvider.prototype.__init5.call(this);TumblrProvider.prototype.__init6.call(this);TumblrProvider.prototype.__init7.call(this);TumblrProvider.prototype.__init8.call(this); }
   __init() {this.maxConcurrentJob = 3}
  __init2() {this.identifier = 'tumblr'}
  __init3() {this.name = 'Tumblr'}
  __init4() {this.isBetweenSteps = true}
  __init5() {this.scopes = ['write', 'offline_access']}
  // postAnalytics reads with the app API key, refreshing the short-lived user
  // token for it would only rotate it
  __init6() {this.noRefreshBeforeCall = true}
  __init7() {this.editor = 'normal' }
  __init8() {this.dto = TumblrDto}

  maxLength() {
    return 32768;
  }

   async checkValidity(
    posts
  ) {
    const [firstPost] = _nullishCoalesce(posts, () => ( []));
    const images =
      _optionalChain([firstPost, 'optionalAccess', _ => _.filter, 'call', _2 => _2((item) => !this.isVideoPath(_optionalChain([item, 'optionalAccess', _3 => _3.path])))]) || [];
    const videos =
      _optionalChain([firstPost, 'optionalAccess', _4 => _4.filter, 'call', _5 => _5((item) => this.isVideoPath(_optionalChain([item, 'optionalAccess', _6 => _6.path])))]) || [];

    if (images.length > 30) {
      return 'Tumblr supports up to 30 images in one post.';
    }

    if (videos.length > 1) {
      return 'Tumblr supports one uploaded video in one post.';
    }

    return true;
  }

   handleErrors(
    body,
    status
  )




 {
    if (
      status === 401 ||
      body.includes('Unauthorized') ||
      body.includes('invalid_grant') ||
      body.includes('invalid_token')
    ) {
      return {
        type: 'refresh-token',
        value: 'Please re-authenticate your Tumblr account.',
      };
    }

    if (body.includes('daily posting limit') || this.hasErrorCode(body, 8023)) {
      return {
        type: 'bad-body',
        value: 'Tumblr daily posting limit reached.',
      };
    }

    if (this.hasErrorCode(body, 8001)) {
      return {
        type: 'bad-body',
        value: 'Tumblr rejected the post content format.',
      };
    }

    if (this.hasErrorCode(body, 8002)) {
      return {
        type: 'bad-body',
        value: 'Tumblr rejected the reblog parent post information.',
      };
    }

    if (this.hasErrorCode(body, 8004)) {
      return {
        type: 'bad-body',
        value: 'Tumblr daily media upload limit reached.',
      };
    }

    if (this.hasErrorCode(body, 8005)) {
      return {
        type: 'bad-body',
        value: 'Tumblr rejected one of the uploaded media files.',
      };
    }

    if (this.hasErrorCode(body, 8006)) {
      return {
        type: 'retry',
        value: 'Tumblr had a media upload error.',
      };
    }

    if (this.hasErrorCode(body, 8008)) {
      return {
        type: 'bad-body',
        value: 'Tumblr does not allow uploaded videos in reblog content.',
      };
    }

    if (this.hasErrorCode(body, 8010)) {
      return {
        type: 'bad-body',
        value:
          'Tumblr is still transcoding a video upload for this blog. Please try again later.',
      };
    }

    if (this.hasErrorCode(body, 8011)) {
      return {
        type: 'bad-body',
        value: 'Tumblr daily video upload limit reached.',
      };
    }

    if (this.hasErrorCode(body, 8016)) {
      return {
        type: 'bad-body',
        value: 'Tumblr rejected the ask content or layout.',
      };
    }

    if (this.hasErrorCode(body, 8022)) {
      return {
        type: 'bad-body',
        value: 'Tumblr blog queue limit reached.',
      };
    }

    if (this.hasErrorCode(body, 8009)) {
      return {
        type: 'retry',
        value: 'Tumblr had a video upload error.',
      };
    }

    if (status === 429) {
      return {
        type: 'retry',
        value: 'Tumblr API rate limit reached.',
      };
    }

    if (status === 503) {
      return {
        type: 'retry',
        value: 'Tumblr posting via the API is temporarily unavailable.',
      };
    }

    return undefined;
  }

  async refreshToken(refreshToken) {
    const token = await this.requestToken(
      new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        client_id: process.env.TUMBLR_CLIENT_ID,
        client_secret: process.env.TUMBLR_CLIENT_SECRET,
      })
    );

    const userInfo = await this.getUserInfo(token.access_token);
    const user = _optionalChain([userInfo, 'access', _7 => _7.response, 'optionalAccess', _8 => _8.user]);
    const primaryBlog = this.getPrimaryBlog(_optionalChain([user, 'optionalAccess', _9 => _9.blogs]) || []);

    return {
      id: _optionalChain([user, 'optionalAccess', _10 => _10.name]) || _optionalChain([primaryBlog, 'optionalAccess', _11 => _11.name]) || '',
      name: _optionalChain([user, 'optionalAccess', _12 => _12.name]) || _optionalChain([primaryBlog, 'optionalAccess', _13 => _13.title]) || _optionalChain([primaryBlog, 'optionalAccess', _14 => _14.name]) || 'Tumblr',
      accessToken: token.access_token,
      refreshToken: token.refresh_token || refreshToken,
      expiresIn: token.expires_in,
      picture: primaryBlog ? this.getAvatarUrl(primaryBlog.name) : '',
      username: _optionalChain([user, 'optionalAccess', _15 => _15.name]) || '',
    };
  }

  async generateAuthUrl() {
    const state = makeSecureId(6);
    const redirectUri = this.redirectUri();
    const params = new URLSearchParams({
      client_id: process.env.TUMBLR_CLIENT_ID,
      response_type: 'code',
      scope: this.scopes.join(' '),
      state,
      redirect_uri: redirectUri,
    });

    return {
      url: `https://www.tumblr.com/oauth2/authorize?${params.toString()}`,
      codeVerifier: makeSecureId(10),
      state,
    };
  }

  async authenticate(params) {
    const token = await this.requestToken(
      new URLSearchParams({
        grant_type: 'authorization_code',
        code: params.code,
        client_id: process.env.TUMBLR_CLIENT_ID,
        client_secret: process.env.TUMBLR_CLIENT_SECRET,
        redirect_uri: this.redirectUri(),
      })
    );

    this.checkScopes(this.scopes, token.scope || '');

    const userInfo = await this.getUserInfo(token.access_token);
    const user = _optionalChain([userInfo, 'access', _16 => _16.response, 'optionalAccess', _17 => _17.user]);
    const primaryBlog = this.getPrimaryBlog(_optionalChain([user, 'optionalAccess', _18 => _18.blogs]) || []);

    return {
      id: _optionalChain([user, 'optionalAccess', _19 => _19.name]) || _optionalChain([primaryBlog, 'optionalAccess', _20 => _20.name]) || '',
      name: _optionalChain([user, 'optionalAccess', _21 => _21.name]) || _optionalChain([primaryBlog, 'optionalAccess', _22 => _22.title]) || _optionalChain([primaryBlog, 'optionalAccess', _23 => _23.name]) || 'Tumblr',
      accessToken: token.access_token,
      refreshToken: token.refresh_token || '',
      expiresIn: token.expires_in,
      picture: primaryBlog ? this.getAvatarUrl(primaryBlog.name) : '',
      username: _optionalChain([user, 'optionalAccess', _24 => _24.name]) || '',
    };
  }

  @DashboardFunction()
  async pages(accessToken) {
    const userInfo = await this.getUserInfo(accessToken);
    const blogs = _optionalChain([userInfo, 'access', _25 => _25.response, 'optionalAccess', _26 => _26.user, 'optionalAccess', _27 => _27.blogs]) || [];

    return blogs.map((blog) => ({
      id: blog.name,
      name: blog.title || blog.name,
      username: blog.url || `https://${blog.name}.tumblr.com/`,
      followers: blog.followers || 0,
      primary: !!blog.primary,
      picture: {
        data: {
          url: this.getAvatarUrl(blog.name),
        },
      },
    }));
  }

  async fetchPageInformation(accessToken, data) {
    const blogs = await this.pages(accessToken);
    const blog = blogs.find((item) => item.id === data.id);

    if (!blog) {
      throw new Error('Tumblr blog not found');
    }

    return {
      id: blog.id,
      name: blog.name,
      access_token: accessToken,
      picture: blog.picture.data.url,
      username: blog.username,
    };
  }

  async reConnect(
    id,
    requiredId,
    accessToken
  ) {
    const information = await this.fetchPageInformation(accessToken, {
      id: requiredId,
    });

    return {
      id: information.id,
      name: information.name,
      accessToken: information.access_token,
      picture: information.picture,
      username: information.username,
    };
  }

  async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const [post] = postDetails;
    const content = await this.createContentBlocks(post);
    const payload = {
      content,
      state: 'published',
      ...(_optionalChain([post, 'access', _28 => _28.settings, 'optionalAccess', _29 => _29.tags]) ? { tags: post.settings.tags } : {}),
      ...(_optionalChain([post, 'access', _30 => _30.settings, 'optionalAccess', _31 => _31.sourceUrl])
        ? { source_url: this.normalizeUrl(post.settings.sourceUrl) }
        : {}),
    };

    const response = _optionalChain([post, 'access', _32 => _32.media, 'optionalAccess', _33 => _33.length])
      ? await this.createMultipartPost(id, accessToken, payload, post.media)
      : await this.createJsonPost(id, accessToken, payload);

    const postId = String(
      _optionalChain([response, 'access', _34 => _34.response, 'optionalAccess', _35 => _35.id_string]) ||
        _optionalChain([response, 'access', _36 => _36.response, 'optionalAccess', _37 => _37.post_id]) ||
        _optionalChain([response, 'access', _38 => _38.response, 'optionalAccess', _39 => _39.id]) ||
        ''
    );
    return [
      {
        id: post.id,
        status: 'completed',
        postId,
        releaseURL: `https://www.tumblr.com/${id}/${postId}`,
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
      // The posts and notes endpoints authenticate with the app's API key
      // (the OAuth consumer key), not with the user token
      const posts = await (
        await this.fetch(
          `${TUMBLR_API_URL}/blog/${encodeURIComponent(
            integrationId
          )}/posts?id=${postId}&api_key=${process.env.TUMBLR_CLIENT_ID}`,
          {
            headers: {
              'User-Agent': TUMBLR_USER_AGENT,
            },
          }
        )
      ).json();

      const post = _optionalChain([posts, 'access', _40 => _40.response, 'optionalAccess', _41 => _41.posts, 'optionalAccess', _42 => _42[0]]);

      if (!post) {
        return [];
      }

      // Only the conversation mode returns the likes and reblogs totals
      let notes = {};
      try {
        notes = await (
          await this.fetch(
            `${TUMBLR_API_URL}/blog/${encodeURIComponent(
              integrationId
            )}/notes?id=${postId}&mode=conversation&api_key=${
              process.env.TUMBLR_CLIENT_ID
            }`,
            {
              headers: {
                'User-Agent': TUMBLR_USER_AGENT,
              },
            }
          )
        ).json();
      } catch (err) {
        // The notes count above is still shown
        console.error(
          'Error fetching Tumblr post analytics:',
          _optionalChain([err, 'optionalAccess', _43 => _43.cause, 'optionalAccess', _44 => _44.code]) || _optionalChain([err, 'optionalAccess', _45 => _45.message]) || err
        );
      }

      const result = [];

      if (post.note_count !== undefined) {
        result.push({
          label: 'Notes',
          percentageChange: 0,
          data: [{ total: String(post.note_count), date: today }],
        });
      }

      if (_optionalChain([notes, 'access', _46 => _46.response, 'optionalAccess', _47 => _47.total_likes]) !== undefined) {
        result.push({
          label: 'Likes',
          percentageChange: 0,
          data: [{ total: String(notes.response.total_likes), date: today }],
        });
      }

      if (_optionalChain([notes, 'access', _48 => _48.response, 'optionalAccess', _49 => _49.total_reblogs]) !== undefined) {
        result.push({
          label: 'Reblogs',
          percentageChange: 0,
          data: [{ total: String(notes.response.total_reblogs), date: today }],
        });
      }

      return result;
    } catch (err) {
      // No user token is sent, so refreshing it would not help
      console.error(
        'Error fetching Tumblr post analytics:',
        _optionalChain([err, 'optionalAccess', _50 => _50.cause, 'optionalAccess', _51 => _51.code]) || _optionalChain([err, 'optionalAccess', _52 => _52.message]) || err
      );
      return [];
    }
  }

   redirectUri() {
    return `${process.env.FRONTEND_URL}/integrations/social/tumblr`;
  }

   getAvatarUrl(blogName) {
    return `${TUMBLR_API_URL}/blog/${encodeURIComponent(
      `${blogName}.tumblr.com`
    )}/avatar/128`;
  }

   normalizeUrl(url) {
    return url.startsWith('http') ? url : `https://${url}`;
  }

   getMediaUrl(path) {
    return _optionalChain([path, 'optionalAccess', _53 => _53.indexOf, 'call', _54 => _54('http')]) === -1
      ? `${process.env.FRONTEND_URL}/${path}`
      : path;
  }

   getMimeType(path) {
    return lookup(path.split('?')[0]) || 'application/octet-stream';
  }

   isVideoPath(path) {
    return hasExtension(path, 'mp4');
  }

   async getVideoDimensions(
    media
  ) {
    if (!media.thumbnail) {
      return {
        width: TUMBLR_DEFAULT_VIDEO_WIDTH,
        height: TUMBLR_DEFAULT_VIDEO_HEIGHT,
      };
    }

    try {
      return await this.getImageDimensions(media.thumbnail);
    } catch (e) {
      return {
        width: TUMBLR_DEFAULT_VIDEO_WIDTH,
        height: TUMBLR_DEFAULT_VIDEO_HEIGHT,
      };
    }
  }

   getPrimaryBlog(blogs) {
    return blogs.find((blog) => blog.primary) || blogs[0];
  }

   async requestToken(body) {
    return (await (
      await this.fetch(`${TUMBLR_API_URL}/oauth2/token`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': TUMBLR_USER_AGENT,
        },
        body,
      })
    ).json()) ;
  }

   async getUserInfo(accessToken) {
    return (await (
      await this.fetch(`${TUMBLR_API_URL}/user/info`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'User-Agent': TUMBLR_USER_AGENT,
        },
      })
    ).json()) ;
  }

   async createJsonPost(
    blogName,
    accessToken,
    payload
  ) {
    return (await (
      await this.fetch(
        `${TUMBLR_API_URL}/blog/${encodeURIComponent(blogName)}/posts`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
            'User-Agent': TUMBLR_USER_AGENT,
          },
          body: JSON.stringify(payload),
        }
      )
    ).json()) ;
  }

   async createMultipartPost(
    blogName,
    accessToken,
    payload,
    media
  ) {
    // Each media part is streamed from its source into the multipart request
    // (with its size from a HEAD request) so files are never held in memory.
    // runStreamedUpload rebuilds the whole form per attempt (a consumed
    // stream can't be replayed) and keeps handleErrors classification.
    return this.runStreamedUpload(async () => {
      const formData = new FormDataUpload();
      formData.append('json', JSON.stringify(payload), {
        contentType: 'application/json',
      });

      for (const [index, item] of media.entries()) {
        const mediaUrl = this.getMediaUrl(item.path);
        const mimeType = this.getMimeType(item.path);
        const fileSize = await this.mediaSize(mediaUrl, this.identifier);
        const stream = await this.mediaStream(mediaUrl, this.identifier);
        formData.append(`media-${index}`, stream, {
          filename: item.path.split('/').pop() || `media-${index}`,
          contentType: mimeType,
          knownLength: fileSize,
        });
      }

      const { data: response } = await this.getSsrfSafeAxios().post(
        `${TUMBLR_API_URL}/blog/${encodeURIComponent(blogName)}/posts`,
        formData,
        {
          headers: {
            ...formData.getHeaders(),
            Authorization: `Bearer ${accessToken}`,
            'User-Agent': TUMBLR_USER_AGENT,
          },
        }
      );

      // axios parses JSON silently: a non-JSON 200 (proxy/WAF page) comes
      // back as a raw string, which would publish the post with an empty id.
      if (!response || typeof response !== 'object' || !response.response) {
        throw new BadBody(
          this.identifier,
          String(response || '{}'),
          '{}',
          'Tumblr did not return a valid post response'
        );
      }

      return response ;
    }, this.identifier);
  }

   async createContentBlocks(post) {
    const content = [];

    if (_optionalChain([post, 'access', _55 => _55.settings, 'optionalAccess', _56 => _56.title])) {
      content.push({
        type: 'text',
        subtype: 'heading1',
        text: post.settings.title,
      });
    }

    content.push(...this.textBlocks(post.message || ''));

    if (_optionalChain([post, 'access', _57 => _57.settings, 'optionalAccess', _58 => _58.link])) {
      content.push({
        type: 'link',
        url: this.normalizeUrl(post.settings.link),
      });
    }

    for (const [index, item] of (post.media || []).entries()) {
      const identifier = `media-${index}`;
      const media = {
        type: this.getMimeType(item.path),
        identifier,
      };

      if (this.isVideoPath(item.path)) {
        const details = await this.getVideoDimensions(item);
        content.push({
          type: 'video',
          provider: 'tumblr',
          media: {
            ...media,
            width: details.width,
            height: details.height,
          },
        });
        continue;
      }

      const details = await this.getImageDimensions(item.path);
      content.push({
        type: 'image',
        media: [
          {
            ...media,
            width: details.width,
            height: details.height,
          },
        ],
        ...(item.alt ? { alt_text: item.alt } : {}),
      });
    }

    if (!content.length) {
      content.push({
        type: 'text',
        text: '',
      });
    }

    return content;
  }

   textBlocks(message) {
    return message
      .split(/\n{2,}/g)
      .flatMap((part) => this.chunkText(part.trim()))
      .filter(Boolean)
      .map((text) => ({
        type: 'text' ,
        text,
      }));
  }

   chunkText(text) {
    const codePoints = Array.from(text);
    const chunks = [];
    for (let i = 0; i < codePoints.length; i += TUMBLR_TEXT_BLOCK_LIMIT) {
      chunks.push(codePoints.slice(i, i + TUMBLR_TEXT_BLOCK_LIMIT).join(''));
    }
    return chunks;
  }

   hasErrorCode(body, code) {
    return new RegExp(`(?:\\b|\\.)${code}\\b`).test(body);
  }
}
