 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }







import dayjs from 'dayjs';
import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import {
  BadBody,
  Disconnect,
  RefreshToken,
  SocialAbstract,

} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { TikTokDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/tiktok.dto';
import { timer } from '@gitroom/helpers/utils/timer';
import { hasExtension } from '@gitroom/helpers/utils/has.extension';




@Rules(
  [
    'TikTok Business can have one video or one picture or multiple pictures (up to 35), it cannot be without an attachment.',
    'content_posting_method=DIRECT_POST publishes the post to the account. content_posting_method=UPLOAD does NOT publish: it only saves the media as a draft in the user inbox of the TikTok app, where the user must manually complete and publish it. Use DIRECT_POST unless the user explicitly asks to review or edit the post inside the TikTok app first.',
    'With content_posting_method=UPLOAD, TikTok ignores every setting except the title / post content, and keeps those for photo posts only - a video arrives in the inbox without its caption (the description is empty or just "#Postiz"), so the user has to type the caption in the TikTok app. Never tell the user that video_made_with_ai, privacy_level, duet, stitch, comment, autoAddMusic, brand_content_toggle or brand_organic_toggle will be applied in UPLOAD mode - they are silently discarded. If the user asks for any of those settings, tell them it requires DIRECT_POST.',
    'video_made_with_ai, duet and stitch apply to video posts only. privacy_level and autoAddMusic apply to photo posts only - the TikTok Business API has no privacy field for video posts, so those settings are discarded when the attachment is a video.',
    'The music setting attaches a commercial music library track (found via the musicSearch function) to a video or photo post, and the location setting tags the post with a location (found via the locationSearch function). Both apply only with content_posting_method=DIRECT_POST. music.audio_volume / music.video_volume (0-100, default 50) apply to video posts only. For photos, autoAddMusic=yes attaches a RANDOM commercial music library track and overrides any music selection - use autoAddMusic=no when the user wants a specific track.',
    'Media is pulled by TikTok from its URL, so the media must be uploaded to Postiz and the media domain must be a verified URL property of the TikTok Business app.',
  ].join(' ')
)
export class TiktokBusinessProvider
  extends SocialAbstract
  
{constructor(...args) { super(...args); TiktokBusinessProvider.prototype.__init.call(this);TiktokBusinessProvider.prototype.__init2.call(this);TiktokBusinessProvider.prototype.__init3.call(this);TiktokBusinessProvider.prototype.__init4.call(this);TiktokBusinessProvider.prototype.__init5.call(this);TiktokBusinessProvider.prototype.__init6.call(this);TiktokBusinessProvider.prototype.__init7.call(this);TiktokBusinessProvider.prototype.__init8.call(this);TiktokBusinessProvider.prototype.__init9.call(this); }
  __init() {this.identifier = 'tiktok-business'}
  __init2() {this.name = 'TikTok'}
  __init3() {this.isBetweenSteps = false}
  __init4() {this.convertToJPEG = true}
  __init5() {this.scopes = [
    'user.info.basic',
    'user.info.username',
    'user.info.stats',
    'video.list',
    'video.upload',
    'video.publish',
  ]}
   __init6() {this.maxConcurrentJob = 10000}
  __init7() {this.dto = TikTokDto}
  __init8() {this.editor = 'normal' }
  maxLength() {
    // Business API caption limit for videos (photos allow 4,000)
    return 2200;
  }

   __init9() {this.baseUrl = 'https://business-api.tiktok.com/open_api/v1.3'}

  // The TikTok developer portal only accepts redirect URLs that end with "/"
  // for Business apps, so the trailing slash here is not cosmetic - the
  // redirect_uri sent on the token exchange must match the registered one.
   redirectUri() {
    return `${
      _optionalChain([process, 'optionalAccess', _2 => _2.env, 'optionalAccess', _3 => _3.FRONTEND_URL, 'optionalAccess', _4 => _4.indexOf, 'call', _5 => _5('https')]) === -1
        ? 'https://redirectmeto.com/'
        : ''
    }${_optionalChain([process, 'optionalAccess', _6 => _6.env, 'optionalAccess', _7 => _7.FRONTEND_URL])}/integrations/social/tiktok-business/`;
  }

   async checkValidity(
    items
  ) {
    const [firstItems] = _nullishCoalesce(items, () => ( []));
    if ((_nullishCoalesce(_optionalChain([firstItems, 'optionalAccess', _8 => _8.length]), () => ( 0))) === 0) {
      return 'No video / images selected';
    }
    if (
      (_nullishCoalesce(_optionalChain([firstItems, 'optionalAccess', _9 => _9.length]), () => ( 0))) > 1 &&
      _optionalChain([firstItems, 'optionalAccess', _10 => _10.some, 'call', _11 => _11((p) => (_nullishCoalesce(_optionalChain([p, 'optionalAccess', _12 => _12.path, 'optionalAccess', _13 => _13.indexOf, 'optionalCall', _14 => _14('mp4')]), () => ( -1))) > -1)])
    ) {
      return 'Only pictures are supported when selecting multiple items';
    } else if (
      _optionalChain([firstItems, 'optionalAccess', _15 => _15.length]) !== 1 &&
      (_nullishCoalesce(_optionalChain([firstItems, 'optionalAccess', _16 => _16[0], 'optionalAccess', _17 => _17.path, 'optionalAccess', _18 => _18.indexOf, 'optionalCall', _19 => _19('mp4')]), () => ( -1))) > -1
    ) {
      return 'You need one media';
    }
    if ((_nullishCoalesce(_optionalChain([firstItems, 'optionalAccess', _20 => _20.length]), () => ( 0))) > 35) {
      return 'You can select up to 35 pictures';
    }

    // TikTok fails the whole photo post when a single image is oversized, and
    // the status only says `picture_size_check_failed` without naming it.
    if (_optionalChain([firstItems, 'optionalAccess', _21 => _21.every, 'call', _22 => _22((p) => (_nullishCoalesce(_optionalChain([p, 'optionalAccess', _23 => _23.path, 'optionalAccess', _24 => _24.indexOf, 'optionalCall', _25 => _25('mp4')]), () => ( -1))) === -1)])) {
      const dimensions = await Promise.all(
        _nullishCoalesce(_optionalChain([firstItems, 'optionalAccess', _26 => _26.map, 'call', _27 => _27((p) => this.getImageDimensions(_optionalChain([p, 'optionalAccess', _28 => _28.path])))]), () => ( []))
      );
      const tooBig = dimensions.findIndex(
        (p) => Math.min(_nullishCoalesce(_optionalChain([p, 'optionalAccess', _29 => _29.width]), () => ( 0)), _nullishCoalesce(_optionalChain([p, 'optionalAccess', _30 => _30.height]), () => ( 0))) > 1080
      );
      if (tooBig > -1) {
        return `Image ${tooBig + 1} is ${_optionalChain([dimensions, 'access', _31 => _31[tooBig], 'optionalAccess', _32 => _32.width])}x${
          _optionalChain([dimensions, 'access', _33 => _33[tooBig], 'optionalAccess', _34 => _34.height])
        }, TikTok allows a maximum of 1080px on the shorter side`;
      }
    }
    return true;
  }

   handleErrors(body)




 {
    // Authentication/Authorization errors - require re-authentication.
    // The Business API answers HTTP 200 with a non-zero `code`, so token
    // problems are detected from the body, not the status code.
    if (
      body.indexOf('access_token_invalid') > -1 ||
      body.indexOf('Access token is incorrect') > -1 ||
      body.indexOf('Access token has expired') > -1 ||
      // code 40000 wording seen on /business/video/publish/
      body.indexOf('The access token is invalid') > -1 ||
      body.indexOf('auth_removed') > -1
    ) {
      return {
        type: 'refresh-token' ,
        value:
          'Access token invalid, please re-authenticate your TikTok account',
      };
    }

    // Rate limiting errors
    if (
      body.indexOf('rate_limit_exceeded') > -1 ||
      body.indexOf('Too many requests') > -1
    ) {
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

    if (body.indexOf('spam_risk') > -1) {
      return {
        type: 'bad-body' ,
        value: 'TikTok detected potential spam',
      };
    }

    // Unlike the legacy app there is no migration target configured for this
    // provider, so the cap stays a failed post (re-connecting cannot reset a
    // daily quota) - if this app is ever migrated too, switch to 'disconnect'.
    if (body.indexOf('reached_active_user_cap') > -1) {
      return {
        type: 'bad-body' ,
        value: 'TikTok daily user limit reached, please try again tomorrow',
      };
    }

    if (body.indexOf('url_ownership_unverified') > -1) {
      return {
        type: 'bad-body' ,
        value:
          'The media domain is not a verified URL property of the TikTok app',
      };
    }

    if (body.indexOf('publish_cancelled') > -1) {
      return {
        type: 'bad-body' ,
        value: 'TikTok cancelled the upload, please try again',
      };
    }

    if (body.indexOf('picture_size_check_failed') > -1) {
      return {
        type: 'bad-body' ,
        value:
          'Media size not supported by TikTok: images up to 1080px on the shorter side, videos at least 360px on both sides',
      };
    }

    // Content/Format validation errors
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

    if (body.indexOf('TikTok API error') > -1) {
      return {
        type: 'bad-body' ,
        value: 'TikTok API error, please try again',
      };
    }

    // Fall back to parent class error handling
    return undefined;
  }

  // Every Business API endpoint (except OAuth) authenticates with the
  // `Access-Token` header and wraps the payload in {code, message, data} -
  // errors come back as HTTP 200 with a non-zero code.
   async fetchUserInformation(accessToken, businessId) {
    const information = await (
      await this.fetch(
        `${this.baseUrl}/business/get/?business_id=${encodeURIComponent(
          businessId
        )}&fields=${encodeURIComponent(
          JSON.stringify(['username', 'display_name', 'profile_image'])
        )}`,
        {
          method: 'GET',
          headers: {
            'Access-Token': accessToken,
          },
        }
      )
    ).json();

    // A non-zero code arrives as HTTP 200: without this check the auth flow
    // would "succeed" with an undefined name/picture/profile and create a
    // broken channel.
    if (_optionalChain([information, 'optionalAccess', _35 => _35.code]) !== 0) {
      const asString = JSON.stringify(information);
      const handleError = this.handleErrors(asString);
      throw new BadBody(
        'tiktok-business',
        asString,
        Buffer.from('{}'),
        _optionalChain([handleError, 'optionalAccess', _36 => _36.value]) ||
          _optionalChain([information, 'optionalAccess', _37 => _37.message]) ||
          'Could not load the TikTok business account'
      );
    }

    return {
      display_name: _optionalChain([information, 'access', _38 => _38.data, 'optionalAccess', _39 => _39.display_name]),
      profile_image: _optionalChain([information, 'access', _40 => _40.data, 'optionalAccess', _41 => _41.profile_image]),
      username: _optionalChain([information, 'access', _42 => _42.data, 'optionalAccess', _43 => _43.username]),
    };
  }

  async refreshToken(refreshToken) {
    const response = await (
      await fetch(`${this.baseUrl}/tt_user/oauth2/refresh_token/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: process.env.TIKTOK_BUSINESS_CLIENT_ID,
          client_secret: process.env.TIKTOK_BUSINESS_CLIENT_SECRET,
          grant_type: 'refresh_token',
          refresh_token: refreshToken,
        }),
      })
    ).json();

    // OAuth failures also arrive as HTTP 200 with a non-zero code and no data -
    // without this check the destructure below throws an unclassified TypeError.
    if (_optionalChain([response, 'optionalAccess', _44 => _44.code]) !== 0 || !_optionalChain([response, 'optionalAccess', _45 => _45.data, 'optionalAccess', _46 => _46.access_token])) {
      const asString = JSON.stringify(response);
      const handleError = this.handleErrors(asString);
      throw new BadBody(
        'tiktok-business',
        asString,
        Buffer.from('{}'),
        _optionalChain([handleError, 'optionalAccess', _47 => _47.value]) ||
          _optionalChain([response, 'optionalAccess', _48 => _48.message]) ||
          'Could not refresh the TikTok access token'
      );
    }

    const { access_token, refresh_token, open_id } = response.data;

    const { display_name, profile_image, username } =
      await this.fetchUserInformation(access_token, open_id);

    return {
      refreshToken: refresh_token,
      expiresIn: dayjs().add(23, 'hours').unix() - dayjs().unix(),
      accessToken: access_token,
      // open_id is stored verbatim: it doubles as the business_id parameter of
      // every Business API call, so it must not be normalized.
      id: open_id,
      name: display_name,
      picture: profile_image || '',
      username: username,
    };
  }

  async generateAuthUrl() {
    const state = makeSecureId(16);

    return {
      url:
        'https://www.tiktok.com/v2/auth/authorize/' +
        `?client_key=${process.env.TIKTOK_BUSINESS_CLIENT_ID}` +
        `&redirect_uri=${encodeURIComponent(this.redirectUri())}` +
        `&state=${state}` +
        `&response_type=code` +
        `&disable_auto_auth=1` +
        `&scope=${encodeURIComponent(this.scopes.join(','))}`,
      codeVerifier: state,
      state,
    };
  }

  async authenticate(params



) {
    // A redirect without an auth_code (consent declined or TikTok-side error)
    // otherwise reaches the token endpoint and fails as 40002 "Please provide
    // the auth_code", which hides the real cause in the logs.
    if (!params.code) {
      throw new BadBody(
        'tiktok-business',
        JSON.stringify({ reason: 'no auth_code in the redirect' }),
        Buffer.from('{}'),
        'TikTok did not return an authorization code, the authorization was not completed'
      );
    }

    const response = await (
      await fetch(`${this.baseUrl}/tt_user/oauth2/token/`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          client_id: process.env.TIKTOK_BUSINESS_CLIENT_ID,
          client_secret: process.env.TIKTOK_BUSINESS_CLIENT_SECRET,
          grant_type: 'authorization_code',
          auth_code: params.code,
          redirect_uri: this.redirectUri(),
        }),
      })
    ).json();

    // Same HTTP 200 + non-zero code envelope as the refresh call: an expired
    // auth_code or mismatched redirect_uri must surface TikTok's reason instead
    // of a TypeError on the destructure.
    if (_optionalChain([response, 'optionalAccess', _49 => _49.code]) !== 0 || !_optionalChain([response, 'optionalAccess', _50 => _50.data, 'optionalAccess', _51 => _51.access_token])) {
      const asString = JSON.stringify(response);
      const handleError = this.handleErrors(asString);
      throw new BadBody(
        'tiktok-business',
        asString,
        Buffer.from('{}'),
        _optionalChain([handleError, 'optionalAccess', _52 => _52.value]) ||
          _optionalChain([response, 'optionalAccess', _53 => _53.message]) ||
          'Could not authenticate the TikTok business account'
      );
    }

    const { access_token, refresh_token, scope, open_id } = response.data;

    this.checkScopes(this.scopes, scope);

    const { display_name, profile_image, username } =
      await this.fetchUserInformation(access_token, open_id);

    return {
      id: open_id,
      name: display_name,
      accessToken: access_token,
      refreshToken: refresh_token,
      expiresIn: dayjs().add(23, 'hours').unix() - dayjs().unix(),
      picture: profile_image || '',
      username: username,
    };
  }

  // Single status check for a publish_id, no loops and no timers: `post` returns
  // a `pending` PostResponse right after the publish call, and the post workflow
  // polls this method with durable timers, so a stuck/retried check can never
  // re-run the publish and duplicate the post.
   async checkPostStatus(
    accessToken,
    pendingData,
    integration
  ) {
    let body;
    let post;
    try {
      body = await (
        await this.fetch(
          `${
            this.baseUrl
          }/business/publish/status/?business_id=${encodeURIComponent(
            integration.internalId
          )}&publish_id=${encodeURIComponent(pendingData.publishId)}`,
          {
            method: 'GET',
            headers: {
              'Access-Token': accessToken,
            },
          },
          '',
          0,
          true
        )
      ).text();
      post = JSON.parse(body);
    } catch (err) {
      if (err instanceof RefreshToken || err instanceof Disconnect) {
        throw err;
      }

      // Transient API error while checking the status: the post may already
      // be live, so keep polling instead of failing it - if the API stays
      // broken the caller exhausts its checks and warns the user properly.
      return { status: 'pending', pendingData };
    }

    // Errors arrive as HTTP 200 with a non-zero code, invisible to this.fetch:
    // a token error must surface as RefreshToken, anything else is treated as
    // transient and keeps polling (same rationale as the catch above).
    if (_optionalChain([post, 'optionalAccess', _54 => _54.code]) !== 0) {
      const asString = JSON.stringify(post);
      const handleError = this.handleErrors(asString);
      if (_optionalChain([handleError, 'optionalAccess', _55 => _55.type]) === 'refresh-token') {
        throw new RefreshToken(
          'tiktok-business',
          asString,
          '{}',
          handleError.value
        );
      }
      if (_optionalChain([handleError, 'optionalAccess', _56 => _56.type]) === 'disconnect') {
        throw new Disconnect(
          'tiktok-business',
          asString,
          '{}',
          handleError.value
        );
      }
      return { status: 'pending', pendingData };
    }

    const { status, reason } = _optionalChain([post, 'optionalAccess', _57 => _57.data]) || {};

    if (status === 'SEND_TO_USER_INBOX') {
      // the id stays 'missing' until the user publishes the draft - the
      // share id rides in the URL fragment so resolveReleaseId can ask later
      return {
        status: 'completed',
        releaseURL: `https://www.tiktok.com/messages?lang=en#${pendingData.publishId}`,
        postId: 'missing',
      };
    }

    if (status === 'PUBLISH_COMPLETE') {
      // post_ids can lag up to 3 minutes behind PUBLISH_COMPLETE, and never
      // shows up at all for non-public posts - fall back to the profile URL
      // and keep the share_id (resolveReleaseId fixes it later).
      const publicPostId = this.publicPostId(body);

      return {
        status: 'completed',
        releaseURL: !publicPostId
          ? `https://www.tiktok.com/@${integration.profile}`
          : this.postUrl(integration, pendingData.publishId, publicPostId),
        postId: !publicPostId ? pendingData.publishId : publicPostId,
      };
    }

    if (status === 'FAILED') {
      const handleError = this.handleErrors(
        `${reason || ''} ${JSON.stringify(post)}`
      );
      throw new BadBody(
        'tiktok-business-error-upload',
        JSON.stringify(post),
        Buffer.from(JSON.stringify(post)),
        _optionalChain([handleError, 'optionalAccess', _58 => _58.value]) || ''
      );
    }

    return { status: 'pending', pendingData };
  }

  // UPLOAD does not publish - it only drops the media into the user's TikTok
  // inbox as a draft - so only an explicit UPLOAD selects it. A missing value
  // (drafts, or any caller that skipped the setting) publishes instead of
  // silently landing in the inbox.
   contentPostingMethod(
    firstPost
  ) {
    return _optionalChain([firstPost, 'optionalAccess', _59 => _59.settings, 'optionalAccess', _60 => _60.content_posting_method]) === 'UPLOAD'
      ? 'UPLOAD'
      : 'DIRECT_POST';
  }

  // The Business API is PULL_FROM_URL only: TikTok downloads the media from its
  // URL, there is no FILE_UPLOAD / chunked upload variant of these endpoints.
   buildVideoBody(
    businessId,
    firstPost
  ) {
    const isDraft = this.contentPostingMethod(firstPost) === 'UPLOAD';

    return {
      business_id: businessId,
      video_url: _optionalChain([firstPost, 'optionalAccess', _61 => _61.media, 'optionalAccess', _62 => _62[0], 'optionalAccess', _63 => _63.path]),
      ...(_optionalChain([firstPost, 'optionalAccess', _64 => _64.media, 'optionalAccess', _65 => _65[0], 'optionalAccess', _66 => _66.thumbnail])
        ? { custom_thumbnail_url: _optionalChain([firstPost, 'optionalAccess', _67 => _67.media, 'optionalAccess', _68 => _68[0], 'optionalAccess', _69 => _69.thumbnail]) }
        : _optionalChain([firstPost, 'optionalAccess', _70 => _70.media, 'optionalAccess', _71 => _71[0], 'optionalAccess', _72 => _72.thumbnailTimestamp])
        ? { thumbnail_offset: _optionalChain([firstPost, 'optionalAccess', _73 => _73.media, 'optionalAccess', _74 => _74[0], 'optionalAccess', _75 => _75.thumbnailTimestamp]) }
        : {}),
      post_info: {
        ...(firstPost.message ? { caption: firstPost.message } : {}),
        // The video endpoint has no privacy_level field - unlike photos,
        // videos publish with the account default.
        is_brand_organic: this.assetBoolean(
          firstPost.settings.brand_organic_toggle
        ),
        is_branded_content: this.assetBoolean(
          firstPost.settings.brand_content_toggle
        ),
        ...(isDraft
          ? { upload_to_draft: true }
          : {
              disable_comment: !this.assetBoolean(firstPost.settings.comment),
              disable_duet: !this.assetBoolean(firstPost.settings.duet),
              disable_stitch: !this.assetBoolean(firstPost.settings.stitch),
              is_ai_generated: this.assetBoolean(
                firstPost.settings.video_made_with_ai
              ),
              ...(_optionalChain([firstPost, 'access', _76 => _76.settings, 'access', _77 => _77.location, 'optionalAccess', _78 => _78.id])
                ? {
                    location_id: firstPost.settings.location.id,
                    location_name: firstPost.settings.location.name,
                  }
                : {}),
              // The API defaults both volumes to 0 (muted) - the TikTok app
              // defaults to 50, so a selected track without explicit volumes
              // follows the app behavior instead of publishing a silent post.
              ...(_optionalChain([firstPost, 'access', _79 => _79.settings, 'access', _80 => _80.music, 'optionalAccess', _81 => _81.id])
                ? {
                    music_sound_info: {
                      music_sound_id: firstPost.settings.music.id,
                      music_sound_volume:
                        typeof firstPost.settings.music.audio_volume !==
                        'undefined'
                          ? +firstPost.settings.music.audio_volume
                          : 50,
                      video_original_sound_volume:
                        typeof firstPost.settings.music.video_volume !==
                        'undefined'
                          ? +firstPost.settings.music.video_volume
                          : 50,
                    },
                  }
                : {}),
            }),
      },
    };
  }

  // autoAddMusic picks a random commercial-library track instead of TikTok's
  // auto_add_music flag, so the attached music is chosen by Postiz rather than
  // silently by TikTok. Returns undefined when the trending list is empty or
  // unavailable - the photo body then falls back to auto_add_music.
   async pickRandomMusicId(
    accessToken,
    businessId
  ) {
    const tracks = await this.musicSearch(accessToken, {}, businessId);
    if (!tracks.length) {
      return undefined;
    }
    return tracks[Math.floor(Math.random() * tracks.length)].id;
  }

   async buildPhotoBody(
    businessId,
    firstPost,
    accessToken
  ) {
    const isDraft = this.contentPostingMethod(firstPost) === 'UPLOAD';

    // Random music wins over an explicitly selected track: the UI hides the
    // music selector while "add random music" is on, so a stale selection must
    // not silently override it.
    const musicId =
      firstPost.settings.autoAddMusic === 'yes'
        ? !isDraft
          ? await this.pickRandomMusicId(accessToken, businessId)
          : undefined
        : _optionalChain([firstPost, 'access', _82 => _82.settings, 'access', _83 => _83.music, 'optionalAccess', _84 => _84.id]);

    return {
      business_id: businessId,
      photo_images: _optionalChain([firstPost, 'access', _85 => _85.media, 'optionalAccess', _86 => _86.map, 'call', _87 => _87((p) => p.path)]),
      photo_cover_index: 0,
      post_info: {
        ...(firstPost.settings.title
          ? { title: firstPost.settings.title.slice(0, 90) }
          : {}),
        ...(firstPost.message ? { caption: firstPost.message } : {}),
        is_brand_organic: this.assetBoolean(
          firstPost.settings.brand_organic_toggle
        ),
        is_branded_content: this.assetBoolean(
          firstPost.settings.brand_content_toggle
        ),
        ...(isDraft
          ? { is_draft: true }
          : {
              privacy_level:
                firstPost.settings.privacy_level || 'PUBLIC_TO_EVERYONE',
              disable_comment: !this.assetBoolean(firstPost.settings.comment),
              // TikTok's own recommended-music flag is only a fallback for
              // when no track could be picked from the trending list.
              auto_add_music:
                !musicId && firstPost.settings.autoAddMusic === 'yes',
              ...(_optionalChain([firstPost, 'access', _88 => _88.settings, 'access', _89 => _89.location, 'optionalAccess', _90 => _90.id])
                ? {
                    location_id: firstPost.settings.location.id,
                    location_name: firstPost.settings.location.name,
                  }
                : {}),
              // Unlike videos, the photo music_sound_info has no volume fields.
              ...(musicId
                ? {
                    music_sound_info: {
                      music_sound_id: musicId,
                    },
                  }
                : {}),
            }),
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
    const isPhoto = !hasExtension(_optionalChain([firstPost, 'optionalAccess', _91 => _91.media, 'optionalAccess', _92 => _92[0], 'optionalAccess', _93 => _93.path]), 'mp4');

    const body = isPhoto
      ? await this.buildPhotoBody(id, firstPost, accessToken)
      : this.buildVideoBody(id, firstPost);

    const publish = await (
      await this.fetch(
        `${this.baseUrl}${
          isPhoto ? '/business/photo/publish/' : '/business/video/publish/'
        }`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Access-Token': accessToken,
          },
          body: JSON.stringify(body),
        }
      )
    ).json();

    // The Business API reports failures as HTTP 200 with a non-zero code, so
    // this.fetch cannot catch them - classify the body here.
    if (_optionalChain([publish, 'optionalAccess', _94 => _94.code]) !== 0 || !_optionalChain([publish, 'optionalAccess', _95 => _95.data, 'optionalAccess', _96 => _96.share_id])) {
      const asString = JSON.stringify(publish);
      const handleError = this.handleErrors(asString);
      if (_optionalChain([handleError, 'optionalAccess', _97 => _97.type]) === 'refresh-token') {
        throw new RefreshToken(
          'tiktok-business',
          asString,
          JSON.stringify(body),
          handleError.value
        );
      }
      if (_optionalChain([handleError, 'optionalAccess', _98 => _98.type]) === 'disconnect') {
        throw new Disconnect(
          'tiktok-business',
          asString,
          JSON.stringify(body),
          handleError.value
        );
      }
      throw new BadBody(
        'tiktok-business-error-upload',
        asString,
        Buffer.from(JSON.stringify(body)),
        _optionalChain([handleError, 'optionalAccess', _99 => _99.value]) || _optionalChain([publish, 'optionalAccess', _100 => _100.message]) || 'TikTok refused the post'
      );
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
        pendingData: { publishId: publish.data.share_id },
      },
    ];
  }

  // Old blocking behavior, kept for workflow versions before v1.0.6 that still
  // run and don't know how to resolve a `pending` response - they keep polling
  // inside the activity exactly like before.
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
      'tiktok-business-error-upload',
      JSON.stringify({}),
      Buffer.from(JSON.stringify({})),
      'TikTok refused to publish your post'
    );
  }

  // The trending list has no text search parameter - genre / country / date
  // range are the only filters - so the UI filters the returned list locally.
  @Tool({
    description:
      'Load commercial music library tracks that can be attached to a post via the "music" setting',
    dataSchema: [
      {
        key: 'genre',
        type: 'string',
        description:
          'Genre to filter the tracks by (for example POP, ROCK, ELECTRONIC), leave empty for all genres',
      },
    ],
  })
  async musicSearch(accessToken, data, id) {
    const music = await (
      await this.fetch(
        `${
          this.baseUrl
        }/discovery/cml/trending_list/?business_id=${encodeURIComponent(id)}${
          _optionalChain([data, 'optionalAccess', _101 => _101.genre]) ? `&genre=${encodeURIComponent(data.genre)}` : ''
        }`,
        {
          method: 'GET',
          headers: {
            'Access-Token': accessToken,
          },
        }
      )
    ).json();

    // Errors arrive as HTTP 200 with a non-zero code, invisible to this.fetch:
    // a token error must surface as RefreshToken so the function endpoint
    // refreshes and retries, anything else just returns no tracks.
    if (_optionalChain([music, 'optionalAccess', _102 => _102.code]) !== 0) {
      const asString = JSON.stringify(music);
      const handleError = this.handleErrors(asString);
      if (_optionalChain([handleError, 'optionalAccess', _103 => _103.type]) === 'refresh-token') {
        throw new RefreshToken(
          'tiktok-business',
          asString,
          '{}',
          handleError.value
        );
      }
      return [];
    }

    return (_optionalChain([music, 'optionalAccess', _104 => _104.data, 'optionalAccess', _105 => _105.list]) || [])
      .map((track) => ({
        // music_sound_id only accepts a song_clip_id: the publish endpoints
        // reject a commercial_music_id with the generic 51065 "Something is
        // wrong" error (verified against the live API). Chart tracks sometimes
        // have no full_duration_song_clip - their 30-day trending clip is the
        // only publishable id (tracks with neither are filtered out below).
        id:
          _optionalChain([track, 'optionalAccess', _106 => _106.full_duration_song_clip, 'optionalAccess', _107 => _107.song_clip_id]) ||
          _optionalChain([track, 'optionalAccess', _108 => _108.trending_song_clip, 'optionalAccess', _109 => _109.song_clip_id]),
        title: _optionalChain([track, 'optionalAccess', _110 => _110.commercial_music_name]) || '',
        artist: _optionalChain([track, 'optionalAccess', _111 => _111.artist]) || '',
        image: _optionalChain([track, 'optionalAccess', _112 => _112.thumbnail_url]) || '',
        duration:
          (_optionalChain([track, 'optionalAccess', _113 => _113.duration]) || _optionalChain([track, 'optionalAccess', _114 => _114.trending_song_clip, 'optionalAccess', _115 => _115.duration]) || 0) * 1000,
        previewUrl:
          _optionalChain([track, 'optionalAccess', _116 => _116.preview_url]) || _optionalChain([track, 'optionalAccess', _117 => _117.trending_song_clip, 'optionalAccess', _118 => _118.preview_url]) || '',
      }))
      .filter((track) => track.id);
  }

  @Tool({
    description:
      'Search location tags that can be attached to a post via the "location" setting',
    dataSchema: [
      {
        key: 'q',
        type: 'string',
        description: 'Search query for the location',
      },
    ],
  })
  async locationSearch(accessToken, data, id) {
    if (!_optionalChain([data, 'optionalAccess', _119 => _119.q])) {
      return [];
    }

    const locations = await (
      await this.fetch(
        `${
          this.baseUrl
        }/business/publish/location/?business_id=${encodeURIComponent(
          id
        )}&search_query=${encodeURIComponent(data.q.slice(0, 100))}`,
        {
          method: 'GET',
          headers: {
            'Access-Token': accessToken,
          },
        }
      )
    ).json();

    // Same HTTP 200 + non-zero code envelope as musicSearch.
    if (_optionalChain([locations, 'optionalAccess', _120 => _120.code]) !== 0) {
      const asString = JSON.stringify(locations);
      const handleError = this.handleErrors(asString);
      if (_optionalChain([handleError, 'optionalAccess', _121 => _121.type]) === 'refresh-token') {
        throw new RefreshToken(
          'tiktok-business',
          asString,
          '{}',
          handleError.value
        );
      }
      return [];
    }

    return (_optionalChain([locations, 'optionalAccess', _122 => _122.data, 'optionalAccess', _123 => _123.locations]) || []).map((location) => ({
      id: _optionalChain([location, 'optionalAccess', _124 => _124.location_id]),
      name: _optionalChain([location, 'optionalAccess', _125 => _125.location_name]) || '',
      address: _optionalChain([location, 'optionalAccess', _126 => _126.location_address]) || '',
    }));
  }

   async loadVideoList(
    accessToken,
    businessId,
    fields
  ) {
    const videoListData = await (
      await this.fetch(
        `${this.baseUrl}/business/video/list/?business_id=${encodeURIComponent(
          businessId
        )}&fields=${encodeURIComponent(JSON.stringify(fields))}&max_count=20`,
        {
          method: 'GET',
          headers: {
            'Access-Token': accessToken,
          },
        }
      )
    ).json();

    // Same HTTP 200 + non-zero code envelope: a token error must surface as
    // RefreshToken so the analytics/missing callers refresh and retry instead
    // of silently showing empty data until the user reconnects.
    this.throwIfTokenError(videoListData);

    return _optionalChain([videoListData, 'optionalAccess', _127 => _127.data, 'optionalAccess', _128 => _128.videos]);
  }

  // photo posts (p_pub_... / p_inbox_...) live under /photo/, TikTok rejects
  // /video/ for them
   postUrl(integration, publishId, postId) {
    return `https://www.tiktok.com/@${integration.profile}/${
      publishId.indexOf('p_') === 0 ? 'photo' : 'video'
    }/${postId}`;
  }

  // post_ids holds int64 ids that exceed Number.MAX_SAFE_INTEGER, so the id
  // must be read from the raw body instead of the parsed JSON
   publicPostId(body) {
    return _optionalChain([body, 'access', _129 => _129.match, 'call', _130 => _130(/"post_ids"\s*:\s*\[\s*"?(\d+)"?/), 'optionalAccess', _131 => _131[1]]);
  }

   throwIfTokenError(body) {
    if (_optionalChain([body, 'optionalAccess', _132 => _132.code]) === 0) {
      return;
    }
    const asString = JSON.stringify(body);
    const handleError = this.handleErrors(asString);
    if (_optionalChain([handleError, 'optionalAccess', _133 => _133.type]) === 'refresh-token') {
      throw new RefreshToken(
        'tiktok-business',
        asString,
        '{}',
        handleError.value
      );
    }
    if (_optionalChain([handleError, 'optionalAccess', _134 => _134.type]) === 'disconnect') {
      throw new Disconnect(
        'tiktok-business',
        asString,
        '{}',
        handleError.value
      );
    }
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
      // Real-time account stats (followers, following, likes, videos)
      const userStatsData = await (
        await this.fetch(
          `${this.baseUrl}/business/get/?business_id=${encodeURIComponent(
            id
          )}&fields=${encodeURIComponent(
            JSON.stringify([
              'followers_count',
              'following_count',
              'total_likes',
              'videos_count',
            ])
          )}`,
          {
            method: 'GET',
            headers: {
              'Access-Token': accessToken,
            },
          }
        )
      ).json();

      this.throwIfTokenError(userStatsData);

      const userStats = _optionalChain([userStatsData, 'optionalAccess', _135 => _135.data]);

      // Every value is a snapshot taken now (lifetime account counts and the
      // lifetime counts of the latest videos), hence 'latest'. The daily
      // business/get metrics that could load a previous period need the
      // user.insights scope, which this provider does not request.
      const result = [];

      if (userStats) {
        if (userStats.followers_count !== undefined) {
          result.push({
            label: 'Followers',
            percentageChange: 0,
            aggregation: 'latest',
            data: [{ total: String(userStats.followers_count), date: today }],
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

        if (userStats.total_likes !== undefined) {
          result.push({
            label: 'Total Likes',
            percentageChange: 0,
            aggregation: 'latest',
            data: [{ total: String(userStats.total_likes), date: today }],
          });
        }

        if (userStats.videos_count !== undefined) {
          result.push({
            label: 'Videos',
            percentageChange: 0,
            aggregation: 'latest',
            data: [{ total: String(userStats.videos_count), date: today }],
          });
        }
      }

      // Recent posts with their lifetime engagement, aggregated
      const videos = await this.loadVideoList(accessToken, id, [
        'item_id',
        'likes',
        'comments',
        'shares',
        'video_views',
      ]);

      if (videos && videos.length > 0) {
        let totalViews = 0;
        let totalLikes = 0;
        let totalComments = 0;
        let totalShares = 0;

        for (const video of videos) {
          totalViews += video.video_views || 0;
          totalLikes += video.likes || 0;
          totalComments += video.comments || 0;
          totalShares += video.shares || 0;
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

      return result;
    } catch (err) {
      // The callers catch RefreshToken and retry with a refreshed token -
      // swallowing it here would leave the panel empty until a manual reconnect.
      if (err instanceof RefreshToken || err instanceof Disconnect) {
        throw err;
      }
      console.error('Error fetching TikTok Business analytics:', err);
      return [];
    }
  }

  async missing(
    id,
    accessToken
  ) {
    try {
      const videos = await this.loadVideoList(accessToken, id, [
        'item_id',
        'thumbnail_url',
      ]);

      if (!videos || videos.length === 0) {
        return [];
      }

      return videos.map((v) => ({
        id: String(v.item_id),
        url: v.thumbnail_url,
      }));
    } catch (err) {
      if (err instanceof RefreshToken || err instanceof Disconnect) {
        throw err;
      }
      console.error('Error fetching TikTok Business missing content:', err);
      return [];
    }
  }

  // Posts saved before post_ids became available keep their share_id
  // (v_pub_... / p_pub_...) as releaseId - resolve it to the public post id
  async resolveReleaseId(
    accessToken,
    releaseId,
    integration,
    settings,
    releaseURL
  ) {
    // a draft sent to the inbox (UPLOAD) is stored as 'missing' with its
    // share id in the URL fragment
    const draft = releaseId === 'missing';
    const publishId = draft ? _optionalChain([releaseURL, 'optionalAccess', _136 => _136.split, 'call', _137 => _137('#'), 'access', _138 => _138[1]]) || '' : releaseId;
    if (
      publishId.indexOf('_pub_') === -1 &&
      publishId.indexOf('_inbox_') === -1
    ) {
      return undefined;
    }

    // privacy_level only applies to photo posts here (and not to a draft, the
    // user picks it in the app), and TikTok only gives a post id to posts
    // published for public viewership
    if (
      !draft &&
      publishId.indexOf('p_pub_') === 0 &&
      ['SELF_ONLY', 'MUTUAL_FOLLOW_FRIENDS'].includes(_optionalChain([settings, 'optionalAccess', _139 => _139.privacy_level]))
    ) {
      return { unavailable: true  };
    }

    const body = await (
      await this.fetch(
        `${
          this.baseUrl
        }/business/publish/status/?business_id=${encodeURIComponent(
          integration.internalId
        )}&publish_id=${encodeURIComponent(publishId)}`,
        {
          method: 'GET',
          headers: {
            'Access-Token': accessToken,
          },
        }
      )
    ).text();

    const post = JSON.parse(body);
    this.throwIfTokenError(post);

    if (draft && _optionalChain([post, 'optionalAccess', _140 => _140.data, 'optionalAccess', _141 => _141.status]) === 'FAILED') {
      // an inbox item TikTok confirmed and then failed - the only trace of it
      console.log(`TikTok inbox upload ${publishId} failed later: ${body}`);
    }

    const publicPostId = this.publicPostId(body);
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

  // a post connected by hand: /video/<id> also reaches photo posts, TikTok
  // redirects it to /photo/<id>
  async releaseUrl(
    accessToken,
    releaseId,
    integration
  ) {
    return `https://www.tiktok.com/@${integration.profile}/video/${releaseId}`;
  }

  async postAnalytics(
    integrationId,
    accessToken,
    postId,
    fromDate
  ) {
    const today = dayjs().format('YYYY-MM-DD');

    try {
      const videoQueryData = await (
        await this.fetch(
          `${
            this.baseUrl
          }/business/video/list/?business_id=${encodeURIComponent(
            integrationId
          )}&fields=${encodeURIComponent(
            JSON.stringify([
              'item_id',
              'likes',
              'comments',
              'shares',
              'video_views',
            ])
          )}&filters=${encodeURIComponent(
            JSON.stringify({ video_ids: [postId] })
          )}`,
          {
            method: 'GET',
            headers: {
              'Access-Token': accessToken,
            },
          }
        )
      ).json();

      this.throwIfTokenError(videoQueryData);

      const video = _optionalChain([videoQueryData, 'optionalAccess', _142 => _142.data, 'optionalAccess', _143 => _143.videos, 'optionalAccess', _144 => _144[0]]);

      if (!video) {
        return [];
      }

      const result = [];

      if (video.video_views !== undefined) {
        result.push({
          label: 'Views',
          percentageChange: 0,
          data: [{ total: String(video.video_views), date: today }],
        });
      }

      if (video.likes !== undefined) {
        result.push({
          label: 'Likes',
          percentageChange: 0,
          data: [{ total: String(video.likes), date: today }],
        });
      }

      if (video.comments !== undefined) {
        result.push({
          label: 'Comments',
          percentageChange: 0,
          data: [{ total: String(video.comments), date: today }],
        });
      }

      if (video.shares !== undefined) {
        result.push({
          label: 'Shares',
          percentageChange: 0,
          data: [{ total: String(video.shares), date: today }],
        });
      }

      return result;
    } catch (err) {
      if (err instanceof RefreshToken || err instanceof Disconnect) {
        throw err;
      }
      console.error(
        'Error fetching TikTok Business post analytics:',
        _optionalChain([err, 'optionalAccess', _145 => _145.cause, 'optionalAccess', _146 => _146.code]) || _optionalChain([err, 'optionalAccess', _147 => _147.message]) || err
      );
      return [];
    }
  }
}
