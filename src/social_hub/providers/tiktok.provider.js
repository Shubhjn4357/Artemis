 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }







import dayjs from 'dayjs';
import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import {
  BadBody,
  Disconnect,
  RefreshToken,
  SocialAbstract,

  rangeReadFailure,
} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { TikTokDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/tiktok.dto';
import { timer } from '@gitroom/helpers/utils/timer';
import { setHeartbeatDetails } from '@gitroom/nestjs-libraries/temporal/temporal.heartbeat';
import { hasExtension } from '@gitroom/helpers/utils/has.extension';
import { createReadStream } from 'fs';
import { getSsrfSafeDispatcher } from '@gitroom/nestjs-libraries/dtos/webhooks/ssrf.safe.dispatcher';



@Rules(
  [
    'TikTok can have one video or one picture or multiple pictures, it cannot be without an attachment.',
    'content_posting_method=DIRECT_POST publishes the post to the account. content_posting_method=UPLOAD does NOT publish: it only sends the media to the user inbox of the TikTok app, where the user must manually complete and publish it within 24 hours or it is discarded. Use DIRECT_POST unless the user explicitly asks to review or edit the post inside the TikTok app first.',
    'With content_posting_method=UPLOAD, TikTok ignores every setting except the title / post content, and keeps those for photo posts only - a video arrives in the inbox without its caption (the description is empty or just "#Postiz"), so the user has to type the caption in the TikTok app. Never tell the user that video_made_with_ai, privacy_level, duet, stitch, comment, autoAddMusic, brand_content_toggle or brand_organic_toggle will be applied in UPLOAD mode - they are silently discarded. If the user asks for any of those settings, tell them it requires DIRECT_POST.',
    'video_made_with_ai, duet and stitch apply to video posts only. TikTok has no equivalent field for photo posts, so those settings are discarded when the attachment is a picture.',
  ].join(' ')
)
export class TiktokProvider extends SocialAbstract  {constructor(...args) { super(...args); TiktokProvider.prototype.__init.call(this);TiktokProvider.prototype.__init2.call(this);TiktokProvider.prototype.__init3.call(this);TiktokProvider.prototype.__init4.call(this);TiktokProvider.prototype.__init5.call(this);TiktokProvider.prototype.__init6.call(this);TiktokProvider.prototype.__init7.call(this);TiktokProvider.prototype.__init8.call(this); }
  __init() {this.identifier = 'tiktok'}
  __init2() {this.name = 'Tiktok'}
  __init3() {this.isBetweenSteps = false}
  __init4() {this.convertToJPEG = true}
  __init5() {this.scopes = [
    'video.list',
    'user.info.basic',
    'video.publish',
    'video.upload',
    'user.info.profile',
    'user.info.stats',
  ]}
   __init6() {this.maxConcurrentJob = 10000}
  __init7() {this.dto = TikTokDto}
  __init8() {this.editor = 'normal' }
  maxLength() {
    return 2000;
  }

   async checkValidity(
    items
  ) {
    const [firstItems] = _nullishCoalesce(items, () => ( []));
    if ((_nullishCoalesce(_optionalChain([firstItems, 'optionalAccess', _2 => _2.length]), () => ( 0))) === 0) {
      return 'No video / images selected';
    }
    if (
      (_nullishCoalesce(_optionalChain([firstItems, 'optionalAccess', _3 => _3.length]), () => ( 0))) > 1 &&
      _optionalChain([firstItems, 'optionalAccess', _4 => _4.some, 'call', _5 => _5((p) => (_nullishCoalesce(_optionalChain([p, 'optionalAccess', _6 => _6.path, 'optionalAccess', _7 => _7.indexOf, 'optionalCall', _8 => _8('mp4')]), () => ( -1))) > -1)])
    ) {
      return 'Only pictures are supported when selecting multiple items';
    } else if (
      _optionalChain([firstItems, 'optionalAccess', _9 => _9.length]) !== 1 &&
      (_nullishCoalesce(_optionalChain([firstItems, 'optionalAccess', _10 => _10[0], 'optionalAccess', _11 => _11.path, 'optionalAccess', _12 => _12.indexOf, 'optionalCall', _13 => _13('mp4')]), () => ( -1))) > -1
    ) {
      return 'You need one media';
    }

    // TikTok fails the whole photo post when a single image is oversized, and
    // the status only says `picture_size_check_failed` without naming it.
    if (_optionalChain([firstItems, 'optionalAccess', _14 => _14.every, 'call', _15 => _15((p) => (_nullishCoalesce(_optionalChain([p, 'optionalAccess', _16 => _16.path, 'optionalAccess', _17 => _17.indexOf, 'optionalCall', _18 => _18('mp4')]), () => ( -1))) === -1)])) {
      const dimensions = await Promise.all(
        _nullishCoalesce(_optionalChain([firstItems, 'optionalAccess', _19 => _19.map, 'call', _20 => _20((p) => this.getImageDimensions(_optionalChain([p, 'optionalAccess', _21 => _21.path])))]), () => ( []))
      );
      const tooBig = dimensions.findIndex(
        (p) => Math.min(_nullishCoalesce(_optionalChain([p, 'optionalAccess', _22 => _22.width]), () => ( 0)), _nullishCoalesce(_optionalChain([p, 'optionalAccess', _23 => _23.height]), () => ( 0))) > 1080
      );
      if (tooBig > -1) {
        return `Image ${tooBig + 1} is ${_optionalChain([dimensions, 'access', _24 => _24[tooBig], 'optionalAccess', _25 => _25.width])}x${
          _optionalChain([dimensions, 'access', _26 => _26[tooBig], 'optionalAccess', _27 => _27.height])
        }, TikTok allows a maximum of 1080px on the shorter side`;
      }
    }
    return true;
  }

   handleErrors(body)




 {
    // Authentication/Authorization errors - require re-authentication
    if (body.indexOf('access_token_invalid') > -1) {
      return {
        type: 'refresh-token' ,
        value:
          'Access token invalid, please re-authenticate your TikTok account',
      };
    }

    if (body.indexOf('scope_not_authorized') > -1) {
      return {
        type: 'bad-body' ,
        value:
          'Missing required permissions, please re-authenticate with all scopes',
      };
    }

    if (body.indexOf('scope_permission_missed') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Additional permissions required, please re-authenticate',
      };
    }

    // Rate limiting errors
    if (body.indexOf('rate_limit_exceeded') > -1) {
      return {
        type: 'bad-body' ,
        value: 'TikTok API rate limit exceeded, please try again later',
      };
    }

    if (body.indexOf('file_format_check_failed') > -1) {
      return {
        type: 'bad-body' ,
        value: 'File format is invalid, please check video specifications',
      };
    }

    if (body.indexOf('app_version_check_failed') > -1) {
      return {
        type: 'bad-body' ,
        value:
          'In order to use the TikTok upload feature, you have to update your app to the latest version',
      };
    }

    if (body.indexOf('duration_check_failed') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Video duration is invalid, please check video specifications',
      };
    }

    if (body.indexOf('frame_rate_check_failed') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Video frame rate is invalid, please check video specifications',
      };
    }

    if (body.indexOf('video_pull_failed') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Failed to pull video from URL, please check the URL',
      };
    }

    if (body.indexOf('photo_pull_failed') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Failed to pull photo from URL, please check the URL',
      };
    }

    if (body.indexOf('spam_risk_user_banned_from_posting') > -1) {
      return {
        type: 'bad-body' ,
        value:
          'Account banned from posting, please check TikTok account status',
      };
    }

    if (body.indexOf('spam_risk_text') > -1) {
      return {
        type: 'bad-body' ,
        value: 'TikTok detected potential spam in the post text',
      };
    }

    if (body.indexOf('spam_risk_too_many_posts') > -1) {
      return {
        type: 'bad-body' ,
        value:
          'TikTok says your daily post limit reached, please try again tomorrow',
      };
    }

    if (body.indexOf('spam_risk_too_many_pending_share') > -1) {
      return {
        type: 'bad-body' ,
        value:
          'TikTok limits pending posts to 5 within any 24-hour period. Please check your TikTok inbox in the TikTok mobile app and try again after 24 hours.',
      };
    }

    if (body.indexOf('spam_risk_user_banned_from_posting') > -1) {
      return {
        type: 'bad-body' ,
        value:
          'Account banned from posting, please check TikTok account status',
      };
    }

    if (body.indexOf('spam_risk') > -1) {
      return {
        type: 'bad-body' ,
        value: 'TikTok detected potential spam',
      };
    }

    // TikTok limits how many users of this app can post per day: refreshing
    // the token cannot help, the channel must be re-connected (and can be
    // migrated to another app via MIGRATE_PROVIDERS).
    if (body.indexOf('reached_active_user_cap') > -1) {
      return {
        type: 'disconnect' ,
        value:
          'TikTok daily user limit reached, please re-connect your account',
      };
    }

    if (
      body.indexOf('unaudited_client_can_only_post_to_private_accounts') > -1
    ) {
      return {
        type: 'bad-body' ,
        value: 'App not approved for public posting, contact support',
      };
    }

    if (body.indexOf('url_ownership_unverified') > -1) {
      return {
        type: 'bad-body' ,
        value:
          'You have to upload the picture/video to Postiz when sending a URL',
      };
    }

    if (body.indexOf('privacy_level_option_mismatch') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Privacy level mismatch, please check privacy settings',
      };
    }

    // Content/Format validation errors
    if (body.indexOf('invalid_file_upload') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Invalid file format or specifications not met',
      };
    }

    if (body.indexOf('invalid_params') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Invalid request parameters, please check content format',
      };
    }

    // Server errors
    if (body.indexOf('internal') > -1) {
      return {
        type: 'bad-body' ,
        value: 'There is a problem with TikTok servers, please try again later',
      };
    }

    // Generic TikTok API errors
    if (body.indexOf('picture_size_check_failed') > -1) {
      return {
        type: 'bad-body' ,
        value:
          'Media size not supported by TikTok: images up to 1080px on the shorter side, videos at least 360px on both sides',
      };
    }

    if (body.indexOf('TikTok API error') > -1) {
      return {
        type: 'bad-body' ,
        value: 'TikTok API error, please try again',
      };
    }

    // Fall back to parent class error handling
    return undefined;
  }

  async refreshToken(refreshToken) {
    const value = {
      client_key: process.env.TIKTOK_CLIENT_ID,
      client_secret: process.env.TIKTOK_CLIENT_SECRET,
      grant_type: 'refresh_token',
      refresh_token: refreshToken,
    };

    const { access_token, refresh_token, expires_in } = await (
      await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        method: 'POST',
        body: new URLSearchParams(value).toString(),
      })
    ).json();

    const {
      data: {
        user: { avatar_url, display_name, open_id, username },
      },
    } = await (
      await fetch(
        'https://open.tiktokapis.com/v2/user/info/?fields=open_id,avatar_url,display_name,union_id,username',
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${access_token}`,
          },
        }
      )
    ).json();

    return {
      refreshToken: refresh_token,
      expiresIn: Math.min(Number(expires_in) || 7200, 7200),
      accessToken: access_token,
      id: open_id.replace(/-/g, ''),
      name: display_name,
      picture: avatar_url || '',
      username: username,
    };
  }

  async generateAuthUrl() {
    const state = makeSecureId(16);

    return {
      url:
        'https://www.tiktok.com/v2/auth/authorize/' +
        `?client_key=${process.env.TIKTOK_CLIENT_ID}` +
        `&redirect_uri=${encodeURIComponent(
          `${
            _optionalChain([process, 'optionalAccess', _28 => _28.env, 'optionalAccess', _29 => _29.FRONTEND_URL, 'optionalAccess', _30 => _30.indexOf, 'call', _31 => _31('https')]) === -1
              ? 'https://redirectmeto.com/'
              : ''
          }${_optionalChain([process, 'optionalAccess', _32 => _32.env, 'optionalAccess', _33 => _33.FRONTEND_URL])}/integrations/social/tiktok`
        )}` +
        `&state=${state}` +
        `&response_type=code` +
        `&scope=${encodeURIComponent(this.scopes.join(','))}`,
      codeVerifier: state,
      state,
    };
  }

  async authenticate(params



) {
    const value = {
      client_key: process.env.TIKTOK_CLIENT_ID,
      client_secret: process.env.TIKTOK_CLIENT_SECRET,
      code: params.code,
      grant_type: 'authorization_code',
      code_verifier: params.codeVerifier,
      redirect_uri: `${
        _optionalChain([process, 'optionalAccess', _34 => _34.env, 'optionalAccess', _35 => _35.FRONTEND_URL, 'optionalAccess', _36 => _36.indexOf, 'call', _37 => _37('https')]) === -1
          ? 'https://redirectmeto.com/'
          : ''
      }${_optionalChain([process, 'optionalAccess', _38 => _38.env, 'optionalAccess', _39 => _39.FRONTEND_URL])}/integrations/social/tiktok`,
    };

    const { access_token, refresh_token, scope, expires_in } = await (
      await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        method: 'POST',
        body: new URLSearchParams(value).toString(),
      })
    ).json();

    this.checkScopes(this.scopes, scope);

    const {
      data: {
        user: { avatar_url, display_name, open_id, username },
      },
    } = await (
      await fetch(
        'https://open.tiktokapis.com/v2/user/info/?fields=open_id,avatar_url,display_name,union_id,username',
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${access_token}`,
          },
        }
      )
    ).json();

    return {
      id: open_id.replace(/-/g, ''),
      name: display_name,
      accessToken: access_token,
      refreshToken: refresh_token,
      expiresIn: Math.min(Number(expires_in) || 7200, 7200),
      picture: avatar_url,
      username: username,
    };
  }

  async maxVideoLength(accessToken) {
    const {
      data: { max_video_post_duration_sec },
    } = await (
      await fetch(
        'https://open.tiktokapis.com/v2/post/publish/creator_info/query/',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json; charset=UTF-8',
            Authorization: `Bearer ${accessToken}`,
          },
        }
      )
    ).json();

    return {
      maxDurationSeconds: max_video_post_duration_sec,
    };
  }

  // Single status check for a publish_id, no loops and no timers: `post` returns
  // a `pending` PostResponse right after the upload, and the post workflow polls
  // this method with durable timers, so a stuck/retried check can never re-run
  // the publish and duplicate the post.
   async checkPostStatus(
    accessToken,
    pendingData,
    integration
  ) {
    let post;
    let publicPostId;
    try {
      const raw = await (
        await this.fetch(
          'https://open.tiktokapis.com/v2/post/publish/status/fetch/',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json; charset=UTF-8',
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({
              publish_id: pendingData.publishId,
            }),
          },
          '',
          0,
          true
        )
      ).text();
      ({ post, publicPostId } = this.parsePublishStatus(raw));
    } catch (err) {
      if (err instanceof RefreshToken || err instanceof Disconnect) {
        throw err;
      }

      // Transient API error while checking the status: the post may already
      // be live, so keep polling instead of failing it - if the API stays
      // broken the caller exhausts its checks and warns the user properly.
      return { status: 'pending', pendingData };
    }

    const { status } = _optionalChain([post, 'optionalAccess', _40 => _40.data]) || {};

    if (status === 'SEND_TO_USER_INBOX') {
      // the id stays 'missing' until the user publishes the draft - the
      // publish id rides in the URL fragment so resolveReleaseId can ask later
      return {
        status: 'completed',
        releaseURL: `https://www.tiktok.com/messages?lang=en#${pendingData.publishId}`,
        postId: 'missing',
      };
    }

    if (status === 'PUBLISH_COMPLETE') {
      // the id only shows up once moderation approves the post - fall back to
      // the profile URL and keep the publish_id (resolveReleaseId fixes it later)
      return {
        status: 'completed',
        releaseURL: !publicPostId
          ? `https://www.tiktok.com/@${integration.profile}`
          : this.postUrl(integration, pendingData.publishId, publicPostId),
        postId: !publicPostId ? pendingData.publishId : publicPostId,
      };
    }

    if (status === 'FAILED') {
      const handleError = this.handleErrors(JSON.stringify(post));
      throw new BadBody(
        'titok-error-upload',
        JSON.stringify(post),
        Buffer.from(JSON.stringify(post)),
        _optionalChain([handleError, 'optionalAccess', _41 => _41.value]) || ''
      );
    }

    return { status: 'pending', pendingData };
  }

  // photo posts (p_pub_... / p_inbox_...) live under /photo/, TikTok rejects
  // /video/ for them
   postUrl(integration, publishId, postId) {
    return `https://www.tiktok.com/@${integration.profile}/${
      publishId.indexOf('p_') === 0 ? 'photo' : 'video'
    }/${postId}`;
  }

  // TikTok returns publicaly_available_post_id as an int64, which JSON.parse
  // rounds past 2^53 - pull the digits out of the raw body before parsing.
   parsePublishStatus(raw) {
    const [, publicPostId] =
      raw.match(/"publicaly_available_post_id"\s*:\s*\[\s*"?(\d+)/) || [];

    return { post: JSON.parse(raw), publicPostId };
  }

  // UPLOAD does not publish - it only drops the media into the user's TikTok
  // inbox - so only an explicit UPLOAD selects it. A missing value (drafts, or
  // any caller that skipped the setting) publishes instead of silently landing
  // in the inbox.
   contentPostingMethod(
    firstPost
  ) {
    return _optionalChain([firstPost, 'optionalAccess', _42 => _42.settings, 'optionalAccess', _43 => _43.content_posting_method]) === 'UPLOAD'
      ? 'UPLOAD'
      : 'DIRECT_POST';
  }

   postingMethod(
    method,
    isPhoto
  ) {
    switch (method) {
      case 'UPLOAD':
        return isPhoto ? '/content/init/' : '/inbox/video/init/';
      case 'DIRECT_POST':
      default:
        return isPhoto ? '/content/init/' : '/video/init/';
    }
  }

   buildTikokPostInfoBody(firstPost) {
    const isPhoto = !hasExtension(_optionalChain([firstPost, 'optionalAccess', _44 => _44.media, 'optionalAccess', _45 => _45[0], 'optionalAccess', _46 => _46.path]), 'mp4');
    const method = this.contentPostingMethod(firstPost);

    if (method === 'DIRECT_POST') {
      return {
        post_info: {
          ...(isPhoto && firstPost.settings.title
            ? { title: firstPost.settings.title.slice(0, 90) }
            : {}),
          ...(!isPhoto && firstPost.message
            ? { title: firstPost.message }
            : {}),
          ...(isPhoto ? { description: firstPost.message } : {}),
          privacy_level:
            firstPost.settings.privacy_level || 'PUBLIC_TO_EVERYONE',
          ...(isPhoto
            ? {}
            : { disable_duet: !this.assetBoolean(firstPost.settings.duet) }),
          disable_comment: !this.assetBoolean(firstPost.settings.comment),
          ...(isPhoto
            ? {}
            : {
                disable_stitch: !this.assetBoolean(firstPost.settings.stitch),
              }),
          ...(isPhoto
            ? {}
            : {
                is_aigc: this.assetBoolean(
                  firstPost.settings.video_made_with_ai
                ),
              }),
          brand_content_toggle: this.assetBoolean(
            firstPost.settings.brand_content_toggle
          ),
          brand_organic_toggle: this.assetBoolean(
            firstPost.settings.brand_organic_toggle
          ),
          ...(isPhoto
            ? {
                auto_add_music: firstPost.settings.autoAddMusic === 'yes',
              }
            : {}),
          ...(!isPhoto && _optionalChain([firstPost, 'optionalAccess', _47 => _47.media, 'optionalAccess', _48 => _48[0], 'optionalAccess', _49 => _49.thumbnailTimestamp]) != null
            ? {
                video_cover_timestamp_ms:
                  _optionalChain([firstPost, 'optionalAccess', _50 => _50.media, 'optionalAccess', _51 => _51[0], 'optionalAccess', _52 => _52.thumbnailTimestamp]),
              }
            : {}),
        },
      };
    }

    return {
      post_info: {
        ...(isPhoto && firstPost.settings.title
          ? { title: firstPost.settings.title }
          : {}),
        ...(!isPhoto && firstPost.message ? { title: firstPost.message } : {}),
        ...(isPhoto ? { description: firstPost.message } : {}),
      },
    };
  }

  // ---------------------------------------------------------------------------
  // OLD PULL_FROM_URL IMPLEMENTATION (kept for when the TikTok PULL bug is fixed)
  // ---------------------------------------------------------------------------
  // private buildTikokSourceInfoBody(firstPost: PostDetails<TikTokDto>) {
  //   const isPhoto = !hasExtension(firstPost?.media?.[0]?.path, 'mp4');
  //
  //   if (isPhoto) {
  //     return {
  //       post_mode:
  //         firstPost?.settings?.content_posting_method === 'DIRECT_POST'
  //           ? 'DIRECT_POST'
  //           : 'MEDIA_UPLOAD',
  //       media_type: 'PHOTO',
  //       source_info: {
  //         source: 'PULL_FROM_URL',
  //         photo_cover_index: 0,
  //         photo_images: firstPost.media?.map((p) => p.path),
  //       },
  //     };
  //   }
  //
  //   return {
  //     source_info: {
  //       source: 'PULL_FROM_URL',
  //       video_url: firstPost?.media?.[0]?.path!,
  //       ...(firstPost?.media?.[0]?.thumbnailTimestamp!
  //         ? {
  //             video_cover_timestamp_ms:
  //               firstPost?.media?.[0]?.thumbnailTimestamp!,
  //           }
  //         : {}),
  //     },
  //   };
  // }
  //
  // async post(
  //   id: string,
  //   accessToken: string,
  //   postDetails: PostDetails<TikTokDto>[],
  //   integration: Integration
  // ): Promise<PostResponse[]> {
  //   const [firstPost] = postDetails;
  //   const isPhoto = !hasExtension(firstPost?.media?.[0]?.path, 'mp4');
  //
  //   console.log({
  //     ...this.buildTikokPostInfoBody(firstPost),
  //     ...this.buildTikokSourceInfoBody(firstPost),
  //   });
  //   const {
  //     data: { publish_id },
  //   } = await (
  //     await this.fetch(
  //       `https://open.tiktokapis.com/v2/post/publish${this.postingMethod(
  //         firstPost.settings.content_posting_method,
  //         !hasExtension(firstPost?.media?.[0]?.path, 'mp4')
  //       )}`,
  //       {
  //         method: 'POST',
  //         headers: {
  //           'Content-Type': 'application/json; charset=UTF-8',
  //           Authorization: `Bearer ${accessToken}`,
  //         },
  //         body: JSON.stringify({
  //           ...this.buildTikokPostInfoBody(firstPost),
  //           ...this.buildTikokSourceInfoBody(firstPost),
  //         }),
  //       }
  //     )
  //   ).json();
  //
  //   const { url, id: videoId } = await this.uploadedVideoSuccess(
  //     integration.profile!,
  //     publish_id,
  //     accessToken
  //   );
  //
  //   return [
  //     {
  //       id: firstPost.id,
  //       releaseURL: url,
  //       postId: String(videoId),
  //       status: 'success',
  //     },
  //   ];
  // }

  // ---------------------------------------------------------------------------
  // NEW FILE_UPLOAD IMPLEMENTATION (no PULL_FROM_URL for videos)
  // ---------------------------------------------------------------------------
  // TikTok video chunk constraints: a chunk must be between 5MB and 64MB.
  // When the whole file fits in a single chunk (<= 64MB) we upload it in one
  // request; otherwise we split it into 10MB chunks (the final chunk carries
  // the remainder, which TikTok allows to exceed chunk_size).
   static  __initStatic() {this.TIKTOK_MAX_SINGLE_CHUNK = 64 * 1024 * 1024}
   static  __initStatic2() {this.TIKTOK_CHUNK_SIZE = 10 * 1024 * 1024}

   tiktokChunkPlan(videoSize) {
    if (videoSize <= TiktokProvider.TIKTOK_MAX_SINGLE_CHUNK) {
      return { chunkSize: videoSize, totalChunkCount: 1 };
    }

    const chunkSize = TiktokProvider.TIKTOK_CHUNK_SIZE;
    return {
      chunkSize,
      totalChunkCount: Math.floor(videoSize / chunkSize),
    };
  }

  // Returns a streaming body for the [start, end] byte range of the media so we
  // never hold the whole file in memory: a ranged GET for remote URLs, a ranged
  // read stream for local files. `release` drops the source when the upload
  // ends without reading it to the end, so its connection is not held open.
   async tiktokChunkStream(path, start, end) {
    if (path.indexOf('http') === 0) {
      const controller = new AbortController();
      // identity encoding so the store keeps content-length and can answer
      // with the requested range, matching every other media read
      const response = await fetch(path, {
        headers: {
          Range: `bytes=${start}-${end}`,
          'accept-encoding': 'identity',
        },
        dispatcher: getSsrfSafeDispatcher(),
        signal: controller.signal,
      } );

      // A store that ignores Range (200 with the full file) or answers with an
      // error page would corrupt the upload at this offset.
      if (response.status !== 206) {
        await _optionalChain([response, 'access', _53 => _53.body, 'optionalAccess', _54 => _54.cancel, 'call', _55 => _55(), 'access', _56 => _56.catch, 'call', _57 => _57(() => {})]);
        throw new BadBody(
          'tiktok-error-upload',
          rangeReadFailure(response),
          '{}',
          'The media storage did not return the requested byte range, please try again'
        );
      }

      return { body: response.body, release: () => controller.abort() };
    }

    const stream = createReadStream(
      this.localMediaPath(path, 'tiktok-error-upload'),
      { start, end }
    );
    return { body: stream, release: () => stream.destroy() };
  }

  // Streams the video bytes to the upload_url returned by the init call.
  // We use the global fetch (not this.fetch) because chunked uploads answer
  // with 206 (Partial Content), which this.fetch would treat as an error.
   async uploadTikTokVideoBytes(
    uploadUrl,
    path,
    videoSize,
    contentType
  ) {
    const { chunkSize, totalChunkCount } = this.tiktokChunkPlan(videoSize);

    for (let i = 0; i < totalChunkCount; i++) {
      const start = i * chunkSize;
      const end =
        i === totalChunkCount - 1 ? videoSize - 1 : start + chunkSize - 1;

      await this.uploadTikTokChunk(
        uploadUrl,
        path,
        start,
        end,
        videoSize,
        contentType
      );
    }
  }

  // TikTok documents a 5xx on a chunk as a gateway or internal error and asks
  // to submit the chunk again, so the source stream is re-opened per attempt.
  // 429 is retried the same way this.fetch does.
   async uploadTikTokChunk(
    uploadUrl,
    path,
    start,
    end,
    videoSize,
    contentType,
    totalRetries = 0
  ) {
    const { body, release } = await this.tiktokChunkStream(path, start, end);

    setHeartbeatDetails(`tiktok: upload chunk ${start}-${end}`);

    const upload = await fetch(uploadUrl, {
      method: 'PUT',
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(end - start + 1),
        'Content-Range': `bytes ${start}-${end}/${videoSize}`,
      },
      body,
      // Required by undici when streaming a request body.
      duplex: 'half',
    } ).catch((err) => {
      release();
      throw err;
    });

    if (
      upload.status === 200 ||
      upload.status === 201 ||
      upload.status === 206
    ) {
      return;
    }

    // TikTok can answer before reading the whole chunk
    release();
    const text = await upload.text().catch(() => '{}');

    if (
      (upload.status >= 500 || upload.status === 429) &&
      totalRetries <= 2
    ) {
      await timer(5000);
      return this.uploadTikTokChunk(
        uploadUrl,
        path,
        start,
        end,
        videoSize,
        contentType,
        totalRetries + 1
      );
    }

    const handleError = this.handleErrors(text);
    throw new BadBody(
      'tiktok-error-upload',
      text,
      Buffer.from(text),
      _optionalChain([handleError, 'optionalAccess', _58 => _58.value]) || 'Failed to upload the video to TikTok'
    );
  }

   buildTikokSourceInfoBody(
    firstPost,
    videoSize
  ) {
    const isPhoto = !hasExtension(_optionalChain([firstPost, 'optionalAccess', _59 => _59.media, 'optionalAccess', _60 => _60[0], 'optionalAccess', _61 => _61.path]), 'mp4');

    // TikTok photo posts only support PULL_FROM_URL, there is no FILE_UPLOAD
    // path for photos, so this branch keeps pulling from the URL.
    if (isPhoto) {
      return {
        post_mode:
          this.contentPostingMethod(firstPost) === 'DIRECT_POST'
            ? 'DIRECT_POST'
            : 'MEDIA_UPLOAD',
        media_type: 'PHOTO',
        source_info: {
          source: 'PULL_FROM_URL',
          photo_cover_index: 0,
          photo_images: _optionalChain([firstPost, 'access', _62 => _62.media, 'optionalAccess', _63 => _63.map, 'call', _64 => _64((p) => p.path)]),
        },
      };
    }

    const { chunkSize, totalChunkCount } = this.tiktokChunkPlan(videoSize || 0);

    return {
      source_info: {
        source: 'FILE_UPLOAD',
        video_size: videoSize,
        chunk_size: chunkSize,
        total_chunk_count: totalChunkCount,
      },
    };
  }

  async postPending(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const [firstPost] = postDetails;
    const isPhoto = !hasExtension(_optionalChain([firstPost, 'optionalAccess', _65 => _65.media, 'optionalAccess', _66 => _66[0], 'optionalAccess', _67 => _67.path]), 'mp4');
    const videoPath = _optionalChain([firstPost, 'optionalAccess', _68 => _68.media, 'optionalAccess', _69 => _69[0], 'optionalAccess', _70 => _70.path]);

    // For videos we only need the total size up front (HEAD / statSync) so we
    // can init the upload; the bytes themselves are streamed later, never fully
    // loaded into memory.
    const videoSize = isPhoto
      ? undefined
      : await this.mediaSize(videoPath, 'tiktok-error-upload');

    const {
      data: { publish_id, upload_url },
    } = await (
      await this.fetch(
        `https://open.tiktokapis.com/v2/post/publish${this.postingMethod(
          this.contentPostingMethod(firstPost),
          isPhoto
        )}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json; charset=UTF-8',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            ...this.buildTikokPostInfoBody(firstPost),
            ...this.buildTikokSourceInfoBody(firstPost, videoSize),
          }),
        }
      )
    ).json();

    // Videos: stream the bytes to the upload_url returned by the init call.
    if (!isPhoto && upload_url && videoSize) {
      try {
        await this.uploadTikTokVideoBytes(
          upload_url,
          videoPath,
          videoSize,
          'video/mp4'
        );
      } catch (err) {
        // An explicit rejection from TikTok: the post won't publish, fail it
        if (err instanceof BadBody) {
          throw err;
        }

        // A network error here is ambiguous - TikTok may have received all
        // the bytes and still publish. Return pending and let checkPostStatus
        // deliver TikTok's own verdict instead of letting the caller retry
        // the publish.
      }
    }

    // The publish is now irreversible on TikTok's side: return `pending` so the
    // workflow polls checkPostStatus instead of blocking (and possibly timing
    // out and re-posting) inside this activity.
    return [
      {
        id: firstPost.id,
        releaseURL: '',
        postId: '',
        status: 'pending',
        pendingData: { publishId: publish_id },
      },
    ];
  }

  // Old blocking behavior, kept for workflow versions before v1.0.6 that still
  // run (scheduled posts sleep inside them until publish time) and don't know
  // how to resolve a `pending` response - they keep polling inside the
  // activity exactly like before.
  async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const [response] = await this.postPending(
      id,
      accessToken,
      postDetails,
      integration
    );

    const started = Date.now();

    for (const _ of Array(27).keys()) {
      // ~9 minutes at 20s interval
      const check = await this.checkPostStatus(
        accessToken,
        response.pendingData,
        integration
      );

      if (check.status === 'completed') {
        return [
          {
            id: response.id,
            releaseURL: check.releaseURL,
            postId: String(check.postId),
            status: 'success',
          },
        ];
      }

      // Cap below the 10-minute activity timeout of the old workflows using
      // this method: failing here (non-retryable) is safe, timing the activity
      // out is not - a retried activity would publish the post again.
      if (Date.now() - started > 8 * 60 * 1000) {
        break;
      }

      await timer(20000);
    }

    throw new BadBody(
      'titok-error-upload',
      JSON.stringify({}),
      Buffer.from(JSON.stringify({})),
      'TikTok refused to publish your post'
    );
  }

  analyticsDays() {
    return [7, 30];
  }

  async analytics(
    id,
    accessToken,
    date
  ) {
    const today = dayjs().format('YYYY-MM-DD');

    try {
      // Get user stats (follower_count, following_count, likes_count, video_count)
      const userStatsResponse = await fetch(
        'https://open.tiktokapis.com/v2/user/info/?fields=follower_count,following_count,likes_count,video_count',
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      const userStatsData = await userStatsResponse.json();
      const userStats = _optionalChain([userStatsData, 'optionalAccess', _71 => _71.data, 'optionalAccess', _72 => _72.user]);

      // Every value is a snapshot taken now (account levels and the lifetime
      // counts of the latest videos), hence 'latest'. The API has no date
      // range for any of them, so there is no previous period to load.
      const result = [];

      if (userStats) {
        if (userStats.follower_count !== undefined) {
          result.push({
            label: 'Followers',
            percentageChange: 0,
            aggregation: 'latest',
            data: [{ total: String(userStats.follower_count), date: today }],
          });
        }

        if (userStats.following_count !== undefined) {
          result.push({
            label: 'Following',
            percentageChange: 0,
            aggregation: 'latest',
            data: [{ total: String(userStats.following_count), date: today }],
          });
        }

        if (userStats.likes_count !== undefined) {
          result.push({
            label: 'Total Likes',
            percentageChange: 0,
            aggregation: 'latest',
            data: [{ total: String(userStats.likes_count), date: today }],
          });
        }

        if (userStats.video_count !== undefined) {
          result.push({
            label: 'Videos',
            percentageChange: 0,
            aggregation: 'latest',
            data: [{ total: String(userStats.video_count), date: today }],
          });
        }
      }

      // Get recent videos and aggregate their stats
      const videoListResponse = await fetch(
        'https://open.tiktokapis.com/v2/video/list/?fields=id',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ max_count: 20 }),
        }
      );

      const videoListData = await videoListResponse.json();
      const videos = _optionalChain([videoListData, 'optionalAccess', _73 => _73.data, 'optionalAccess', _74 => _74.videos]);

      if (videos && videos.length > 0) {
        const videoIds = videos.map((v) => v.id);

        // Query video details to get engagement metrics
        const videoQueryResponse = await fetch(
          'https://open.tiktokapis.com/v2/video/query/?fields=id,like_count,comment_count,share_count,view_count',
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${accessToken}`,
            },
            body: JSON.stringify({
              filters: { video_ids: videoIds },
            }),
          }
        );

        const videoQueryData = await videoQueryResponse.json();
        const videoDetails = _optionalChain([videoQueryData, 'optionalAccess', _75 => _75.data, 'optionalAccess', _76 => _76.videos]);

        if (videoDetails && videoDetails.length > 0) {
          let totalViews = 0;
          let totalLikes = 0;
          let totalComments = 0;
          let totalShares = 0;

          for (const video of videoDetails) {
            totalViews += video.view_count || 0;
            totalLikes += video.like_count || 0;
            totalComments += video.comment_count || 0;
            totalShares += video.share_count || 0;
          }

          result.push({
            label: 'Views',
            percentageChange: 0,
            aggregation: 'latest',
            data: [{ total: String(totalViews), date: today }],
          });

          result.push({
            label: 'Recent Likes',
            percentageChange: 0,
            aggregation: 'latest',
            data: [{ total: String(totalLikes), date: today }],
          });

          result.push({
            label: 'Recent Comments',
            percentageChange: 0,
            aggregation: 'latest',
            data: [{ total: String(totalComments), date: today }],
          });

          result.push({
            label: 'Recent Shares',
            percentageChange: 0,
            aggregation: 'latest',
            data: [{ total: String(totalShares), date: today }],
          });
        }
      }

      return result;
    } catch (err) {
      console.error('Error fetching TikTok analytics:', err);
      return [];
    }
  }

  async missing(
    id,
    accessToken
  ) {
    try {
      const videoListResponse = await this.fetch(
        'https://open.tiktokapis.com/v2/video/list/?fields=id,cover_image_url,title',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ max_count: 20 }),
        }
      );

      const videoListData = await videoListResponse.json();
      const videos = _optionalChain([videoListData, 'optionalAccess', _77 => _77.data, 'optionalAccess', _78 => _78.videos]);

      if (!videos || videos.length === 0) {
        return [];
      }

      return videos.map((v) => ({
        id: String(v.id),
        url: v.cover_image_url,
      }));
    } catch (err) {
      console.error('Error fetching TikTok missing content:', err);
      return [];
    }
  }

  // Posts published before moderation finished keep their publish_id
  // (v_pub_file~... / p_pub_url~...) as releaseId - resolve it to the post id
  async resolveReleaseId(
    accessToken,
    releaseId,
    integration,
    settings,
    releaseURL
  ) {
    // a draft sent to the inbox (UPLOAD) is stored as 'missing' with its
    // publish id in the URL fragment
    const draft = releaseId === 'missing';
    const publishId = draft ? _optionalChain([releaseURL, 'optionalAccess', _79 => _79.split, 'call', _80 => _80('#'), 'access', _81 => _81[1]]) || '' : releaseId;
    if (
      publishId.indexOf('_pub_') === -1 &&
      publishId.indexOf('_inbox_') === -1
    ) {
      return undefined;
    }

    // TikTok only gives a post id to posts published for public viewership
    // (a draft ignores the privacy setting, the user picks it in the app)
    if (
      !draft &&
      ['SELF_ONLY', 'MUTUAL_FOLLOW_FRIENDS'].includes(_optionalChain([settings, 'optionalAccess', _82 => _82.privacy_level]))
    ) {
      return { unavailable: true  };
    }

    const raw = await (
      await this.fetch(
        'https://open.tiktokapis.com/v2/post/publish/status/fetch/',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json; charset=UTF-8',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            publish_id: publishId,
          }),
        }
      )
    ).text();
    const { post, publicPostId } = this.parsePublishStatus(raw);

    if (draft && _optionalChain([post, 'optionalAccess', _83 => _83.data, 'optionalAccess', _84 => _84.status]) === 'FAILED') {
      // an inbox item TikTok confirmed and then failed - the only trace of it
      console.log(`TikTok inbox upload ${publishId} failed later: ${raw}`);
    }

    if (!publicPostId) {
      // a draft with no public post (not published yet, or published as
      // non-public) keeps opening the inbox instead of asking to retry
      return draft ? undefined : { pending: true  };
    }

    return {
      postId: publicPostId,
      releaseURL: this.postUrl(integration, publishId, publicPostId),
    };
  }

  async releaseUrl(accessToken, releaseId) {
    const data = await (
      await this.fetch(
        'https://open.tiktokapis.com/v2/video/query/?fields=id,share_url',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            filters: {
              video_ids: [releaseId],
            },
          }),
        }
      )
    ).json();

    // share_url carries tracking params (the app's client key among them)
    return _optionalChain([data, 'optionalAccess', _85 => _85.data, 'optionalAccess', _86 => _86.videos, 'optionalAccess', _87 => _87[0], 'optionalAccess', _88 => _88.share_url, 'optionalAccess', _89 => _89.split, 'call', _90 => _90('?'), 'access', _91 => _91[0]]) 

;
  }

  async postAnalytics(
    integrationId,
    accessToken,
    postId,
    fromDate
  ) {
    const today = dayjs().format('YYYY-MM-DD');

    try {
      // Query video details using the video ID
      const response = await fetch(
        'https://open.tiktokapis.com/v2/video/query/?fields=id,like_count,comment_count,share_count,view_count',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            filters: {
              video_ids: [postId],
            },
          }),
        }
      );

      const data = await response.json();
      const video = _optionalChain([data, 'optionalAccess', _92 => _92.data, 'optionalAccess', _93 => _93.videos, 'optionalAccess', _94 => _94[0]]);

      if (!video) {
        return [];
      }

      const result = [];

      if (video.view_count !== undefined) {
        result.push({
          label: 'Views',
          percentageChange: 0,
          data: [{ total: String(video.view_count), date: today }],
        });
      }

      if (video.like_count !== undefined) {
        result.push({
          label: 'Likes',
          percentageChange: 0,
          data: [{ total: String(video.like_count), date: today }],
        });
      }

      if (video.comment_count !== undefined) {
        result.push({
          label: 'Comments',
          percentageChange: 0,
          data: [{ total: String(video.comment_count), date: today }],
        });
      }

      if (video.share_count !== undefined) {
        result.push({
          label: 'Shares',
          percentageChange: 0,
          data: [{ total: String(video.share_count), date: today }],
        });
      }

      return result;
    } catch (err) {
      console.error('Error fetching TikTok post analytics:', err);
      return [];
    }
  }
} TiktokProvider.__initStatic(); TiktokProvider.__initStatic2();
