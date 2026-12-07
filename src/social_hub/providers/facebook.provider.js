 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }











import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import dayjs from 'dayjs';
import {
  BadBody,
  SocialAbstract,

} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import {
  FacebookDto,
  FACEBOOK_PRESET_MAX_CHARS,
} from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/facebook.dto';


import { hasExtension } from '@gitroom/helpers/utils/has.extension';
import { timer } from '@gitroom/helpers/utils/timer';
import { createHmac, timingSafeEqual } from 'crypto';
import {

  requestedScopes,
} from '@gitroom/nestjs-libraries/integrations/automation.decorator';
import { automationWebhooksEnabled } from '@gitroom/helpers/utils/automations.enabled';



export const META_GRAPH_API_VERSION = 'v25.0';

// Graph's reaction keys, in the order and with the names Facebook shows them
const reactionNames = {
  like: 'Like',
  love: 'Love',
  haha: 'Haha',
  wow: 'Wow',
  sorry: 'Sad',
  anger: 'Angry',
};

// Graph's post_clicks_by_type keys, in a fixed order
const clickNames = {
  'link clicks': 'Link clicks',
  'photo view': 'Photo views',
  'video play': 'Video plays',
  'other clicks': 'Other clicks',
};

// Editing the AI self-disclosure of a Page post only exists from v27.0
const META_AI_DISCLOSURE_API_VERSION = 'v27.0';
const AI_DISCLOSURE_TIMEOUT = 30000;

@Rules(
  [
    "Facebook posts can be text only, or include photos or a video. If it's a story, it must have at least one attachment (photo or video), and each media is published as a separate story. Video posts (not stories) can carry an optional title.",
    'If the content of the post (text or pictures) was made with AI, ask the user if they want to mark it as AI, and set made_with_ai to true only when they say yes.',
    'made_with_ai applies to text, link and photo posts only - Facebook has no AI label for the video posts and stories published here, so it is discarded for those. Never tell the user that a video post or a story will be marked as AI.',
  ].join(' ')
)
export class FacebookProvider extends SocialAbstract  {constructor(...args) { super(...args); FacebookProvider.prototype.__init.call(this);FacebookProvider.prototype.__init2.call(this);FacebookProvider.prototype.__init3.call(this);FacebookProvider.prototype.__init4.call(this);FacebookProvider.prototype.__init5.call(this);FacebookProvider.prototype.__init6.call(this);FacebookProvider.prototype.__init7.call(this);FacebookProvider.prototype.__init8.call(this);FacebookProvider.prototype.__init9.call(this);FacebookProvider.prototype.__init10.call(this);FacebookProvider.prototype.__init11.call(this); }
  __init() {this.identifier = 'facebook'}
  __init2() {this.name = 'Facebook Page'}
  __init3() {this.isBetweenSteps = true}
  __init4() {this.pageRequiredToPost = true}
  __init5() {this.noRefreshBeforeCall = true}
  // Page insights keep two years and allow 90 days per since/until request
  __init6() {this.analyticsPreviousPeriod = true}
  __init7() {this.scopes = [
    'pages_show_list',
    'business_management',
    'pages_manage_posts',
    'pages_manage_engagement',
    'pages_read_engagement',
    'read_insights',
  ]}
  // automations: page webhooks and private replies to comments
  __init8() {this.optionalScopes = ['pages_manage_metadata', 'pages_messaging']}
   __init9() {this.maxConcurrentJob = 500} // Facebook has reasonable rate limits
  __init10() {this.editor = 'normal' }
  maxLength() {
    return 63206;
  }
  __init11() {this.dto = FacebookDto}

   async checkValidity(
    [firstPost],
    settings
  ) {
    if (_optionalChain([settings, 'optionalAccess', _ => _.post_type]) === 'story') {
      if (!_optionalChain([firstPost, 'optionalAccess', _2 => _2.length])) {
        return 'Story should have at least one media';
      }
    }
    return true;
  }

   handleErrors(
    body,
    status
  )




 {
    // Access token validation errors - require re-authentication
    if (body.indexOf('Error validating access token') > -1) {
      return {
        type: 'refresh-token' ,
        value: 'Please re-authenticate your Facebook account',
      };
    }

    if (body.indexOf('REVOKED_ACCESS_TOKEN') > -1) {
      return {
        type: 'refresh-token' ,
        value: 'Access token has been revoked, please re-authenticate',
      };
    }

    // The token is valid but belongs to the user, not to the page - the page
    // was never granted to the app, so only reconnecting can fix it
    if (
      body.indexOf(
        'Unpublished posts must be posted to a page as the page itself'
      ) > -1
    ) {
      return {
        type: 'refresh-token' ,
        value:
          'Postiz is not authorized to publish as this page, please reconnect the channel',
      };
    }

    if (body.indexOf('(#200)') > -1) {
      return {
        type: 'bad-body' ,
        value:
          'Facebook rejected the post due to missing permissions. Make sure your Facebook account has full content access to the Page, then reconnect the channel.',
      };
    }

    if (body.indexOf('1366046') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Photos should be smaller than 4 MB and saved as JPG, PNG',
      };
    }

    // code 368 "Temporarily blocked for policies violations" (subcode
    // 1390008): Meta documents it as temporary, "wait and retry the operation"
    if (body.indexOf('1390008') > -1) {
      return {
        type: 'retry' ,
        value: 'You are posting too fast, please slow down',
      };
    }

    // Content policy violations
    if (body.indexOf('1346003') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Content flagged as abusive by Facebook',
      };
    }

    if (body.indexOf('1404006') > -1) {
      return {
        type: 'bad-body' ,
        value:
          "We couldn't post your comment, A security check in facebook required to proceed.",
      };
    }

    if (body.indexOf('2069019') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Invalid file',
      };
    }

    if (body.indexOf('1404102') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Content violates Facebook Community Standards',
      };
    }

    // Permission errors
    if (body.indexOf('1404078') > -1) {
      return {
        type: 'refresh-token' ,
        value: 'Page publishing authorization required, please re-authenticate',
      };
    }

    if (body.indexOf('1366051') > -1) {
      return {
        type: 'bad-body' ,
        value: 'These photos were already posted.',
      };
    }

    if (body.indexOf('1609008') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Cannot post Facebook.com links',
      };
    }

    // Parameter validation errors
    if (body.indexOf('2061006') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Invalid URL format in post content',
      };
    }

    if (body.indexOf('1349125') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Invalid content format',
      };
    }

    if (body.indexOf('1404112') > -1) {
      return {
        type: 'bad-body' ,
        value:
          'For security reasons, your account has limited access to the site for a few days',
      };
    }

    if (body.indexOf('Name parameter too long') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Post content is too long',
      };
    }

    // Service errors - checking specific subcodes first
    if (body.indexOf('1363047') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Facebook service temporarily unavailable',
      };
    }

    if (body.indexOf('1609010') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Facebook service temporarily unavailable',
      };
    }

    if (body.indexOf('4854002') > -1) {
      return {
        type: 'bad-body' ,
        value:
          'Confirm your identity before you can publish as this Page. Open the Facebook app on your phone and follow the instructions',
      };
    }
    if (body.indexOf('(#100) No permission to publish the video') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Facebook return: No permission to publish the video',
      };
    }
    if (/"error_subcode":459\b/.test(body)) {
      return {
        type: 'bad-body' ,
        value:
          'Facebook is asking you to resolve a security check. Log in at facebook.com, complete it, then try again',
      };
    }
    if (/"error_subcode":492\b/.test(body)) {
      return {
        type: 'bad-body' ,
        value:
          'Your Facebook user no longer has a role on this Page. Ask a Page admin to grant you a role, then reconnect the channel',
      };
    }
    if (body.indexOf('must be granted before impersonating') > -1) {
      return {
        type: 'refresh-token' ,
        value:
          'Facebook Page permissions are missing, please reconnect the channel and allow all permissions',
      };
    }
    if (
      /"error_subcode":33\b/.test(body) &&
      body.indexOf('does not exist') > -1
    ) {
      return {
        type: 'bad-body' ,
        value:
          'The Facebook Page or post this was targeting no longer exists, please reconnect the channel and schedule again',
      };
    }
    if (body.indexOf('Sorry, something went wrong') > -1) {
      return {
        type: 'retry' ,
        value: 'Facebook is temporarily unavailable, please try again later',
      };
    }
    if (body.indexOf('490') > -1) {
      return {
        type: 'refresh-token' ,
        value: 'Access token expired, please re-authenticate',
      };
    }

    if (status === 401) {
      return {
        type: 'bad-body' ,
        value:
          'An unknown error occurred, please try again later or contact support',
      };
    }

    return undefined;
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
    const state = makeSecureId(6);
    return {
      url:
        `https://www.facebook.com/${META_GRAPH_API_VERSION}/dialog/oauth` +
        `?client_id=${process.env.FACEBOOK_APP_ID}` +
        `&redirect_uri=${encodeURIComponent(
          `${process.env.FRONTEND_URL}/integrations/social/facebook`
        )}` +
        `&state=${state}` +
        `&scope=${requestedScopes(this).join(',')}` +
        // a permission declined once is only asked again with rerequest, a
        // reconnect must be able to grant the optional ones
        `&auth_type=rerequest`,
      codeVerifier: makeSecureId(10),
      state,
    };
  }

  async reConnect(
    id,
    requiredId,
    accessToken
  ) {
    const information = await this.fetchPageInformation(accessToken, {
      page: requiredId,
    });

    return {
      id: information.id,
      name: information.name,
      accessToken: information.access_token,
      picture: information.picture,
      username: information.username,
    };
  }

  async authenticate(params



) {
    const getAccessToken = await (
      await fetch(
        `https://graph.facebook.com/${META_GRAPH_API_VERSION}/oauth/access_token` +
          `?client_id=${process.env.FACEBOOK_APP_ID}` +
          `&redirect_uri=${encodeURIComponent(
            `${process.env.FRONTEND_URL}/integrations/social/facebook${
              params.refresh ? `?refresh=${params.refresh}` : ''
            }`
          )}` +
          `&client_secret=${process.env.FACEBOOK_APP_SECRET}` +
          `&code=${params.code}`
      )
    ).json();

    const { access_token } = await (
      await fetch(
        `https://graph.facebook.com/${META_GRAPH_API_VERSION}/oauth/access_token` +
          '?grant_type=fb_exchange_token' +
          `&client_id=${process.env.FACEBOOK_APP_ID}` +
          `&client_secret=${process.env.FACEBOOK_APP_SECRET}` +
          `&fb_exchange_token=${getAccessToken.access_token}&fields=access_token,expires_in`
      )
    ).json();

    const { data } = await (
      await fetch(
        `https://graph.facebook.com/${META_GRAPH_API_VERSION}/me/permissions?access_token=${access_token}`
      )
    ).json();

    const permissions = data
      .filter((d) => d.status === 'granted')
      .map((p) => p.permission);
    this.checkScopes(this.scopes, permissions);

    const { id, name, picture } = await (
      await fetch(
        `https://graph.facebook.com/${META_GRAPH_API_VERSION}/me?fields=id,name,picture&access_token=${access_token}`
      )
    ).json();

    return {
      id,
      name,
      accessToken: access_token,
      refreshToken: access_token,
      expiresIn: dayjs().add(59, 'days').unix() - dayjs().unix(),
      picture: _optionalChain([picture, 'optionalAccess', _3 => _3.data, 'optionalAccess', _4 => _4.url]) || '',
      username: '',
      scopes: permissions,
    };
  }

  @DashboardFunction()
  async pages(accessToken) {
    const seenIds = new Set();
    const allPages = [];

    const fetchPaginated = async (startUrl) => {
      let nextUrl = startUrl;
      while (nextUrl) {
        const response = await (await fetch(nextUrl)).json();
        if (response.data) {
          for (const page of response.data) {
            if (!seenIds.has(page.id)) {
              seenIds.add(page.id);
              allPages.push(page);
            }
          }
        }
        nextUrl = _optionalChain([response, 'access', _5 => _5.paging, 'optionalAccess', _6 => _6.next]);
      }
    };

    // Fetch pages the user explicitly shared during the OAuth dialog
    await fetchPaginated(
      `https://graph.facebook.com/${META_GRAPH_API_VERSION}/me/accounts?fields=id,username,name,access_token,picture.type(large)&limit=100&access_token=${accessToken}`
    );

    // Also fetch pages via Business Manager API to discover pages
    // not selected during the OAuth page selection step
    try {
      let bizUrl

 = `https://graph.facebook.com/${META_GRAPH_API_VERSION}/me/businesses?access_token=${accessToken}`;

      while (bizUrl) {
        const bizResponse = await (await fetch(bizUrl)).json();
        if (bizResponse.data) {
          for (const business of bizResponse.data) {
            try {
              await fetchPaginated(
                `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${business.id}/owned_pages?fields=id,username,name,access_token,picture.type(large)&limit=100&access_token=${accessToken}`
              );
            } catch (e) {
              // Continue with other businesses
            }

            try {
              await fetchPaginated(
                `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${business.id}/client_pages?fields=id,username,name,access_token,picture.type(large)&limit=100&access_token=${accessToken}`
              );
            } catch (e2) {
              // Continue with other businesses
            }
          }
        }
        bizUrl = _optionalChain([bizResponse, 'access', _7 => _7.paging, 'optionalAccess', _8 => _8.next]);
      }
    } catch (e3) {
      // Business Manager API not available for all users
    }

    // Pages listed without an access_token were never granted to the app in
    // the Facebook dialog, so no page token can be issued for them
    return allPages.map((p) => ({
      ...p,
      disabledReason: !p.access_token ? 'not_granted' : undefined,
    }));
  }

  async fetchPageInformation(accessToken, data) {
    const pageId = data.page;
    const fields = 'id,username,name,access_token,picture.type(large)';
    let foundWithoutToken = false;

    const searchPaginated = async (startUrl) => {
      let url = startUrl;
      while (url) {
        const response = await (await fetch(url)).json();
        if (response.data) {
          const page = response.data.find(
            (p) => String(p.id) === String(pageId)
          );
          // A page listed through a business the user has no role on comes
          // back without a page token, keep looking for a listing that has one
          if (page && !page.access_token) {
            foundWithoutToken = true;
          } else if (page) {
            return {
              id: page.id,
              name: page.name,
              access_token: page.access_token,
              picture: _optionalChain([page, 'access', _9 => _9.picture, 'optionalAccess', _10 => _10.data, 'optionalAccess', _11 => _11.url]) || '',
              username: page.username,
            };
          }
        }
        url = _optionalChain([response, 'access', _12 => _12.paging, 'optionalAccess', _13 => _13.next]);
      }
      return null;
    };

    // 1. Check /me/accounts
    const fromAccounts = await searchPaginated(
      `https://graph.facebook.com/${META_GRAPH_API_VERSION}/me/accounts?fields=${fields}&limit=100&access_token=${accessToken}`
    );
    if (fromAccounts) return fromAccounts;

    // 2. Check Business Manager owned_pages and client_pages
    try {
      let bizUrl

 = `https://graph.facebook.com/${META_GRAPH_API_VERSION}/me/businesses?access_token=${accessToken}`;

      while (bizUrl) {
        const bizResponse = await (await fetch(bizUrl)).json();
        if (bizResponse.data) {
          for (const business of bizResponse.data) {
            try {
              const fromOwned = await searchPaginated(
                `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${business.id}/owned_pages?fields=${fields}&limit=100&access_token=${accessToken}`
              );
              if (fromOwned) return fromOwned;
            } catch (e4) {
              // Continue with other businesses
            }

            try {
              const fromClient = await searchPaginated(
                `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${business.id}/client_pages?fields=${fields}&limit=100&access_token=${accessToken}`
              );
              if (fromClient) return fromClient;
            } catch (e5) {
              // Continue with other businesses
            }
          }
        }
        bizUrl = _optionalChain([bizResponse, 'access', _14 => _14.paging, 'optionalAccess', _15 => _15.next]);
      }
    } catch (e6) {
      // Business Manager API not available for all users
    }

    if (foundWithoutToken) {
      throw new Error(
        'Your Facebook user has no permission to manage this page. Ask a page admin for full content access, then reconnect the channel'
      );
    }

    throw new Error('Page not found in your accounts');
  }

  // Single, read-only status check of a story video - the polling loop that
  // used to live inside post() is now driven by the post workflow.
   async fbVideoStatus(videoId, accessToken) {
    const { status } = await (
      await this.fetch(
        `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${videoId}?fields=status&access_token=${accessToken}`,
        undefined,
        '',
        0,
        true
      )
    ).json();

    const videoStatus = _optionalChain([status, 'optionalAccess', _16 => _16.video_status]) || 'in_progress';

    if (videoStatus === 'error') {
      throw new BadBody(
        this.identifier,
        JSON.stringify({ status }),
        '{}',
        'Video processing failed'
      );
    }

    return videoStatus === 'upload_complete' || videoStatus === 'ready';
  }

  async postPending(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const [firstPost] = postDetails;
    const isStory = _optionalChain([firstPost, 'optionalAccess', _17 => _17.settings, 'optionalAccess', _18 => _18.post_type]) === 'story';

    if (isStory) {
      // Only upload the media here - uploads are invisible until the
      // publish calls, which run one at a time in finalizePost so a failure
      // can never re-publish the stories that already went out.
      const items = [];
      for (const media of _optionalChain([firstPost, 'optionalAccess', _19 => _19.media]) || []) {
        if (hasExtension(media.path, 'mp4')) {
          const { video_id, upload_url } = await (
            await this.fetch(
              `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${id}/video_stories?upload_phase=start&access_token=${accessToken}`,
              {
                method: 'POST',
              },
              'start video story upload'
            )
          ).json();

          await this.fetch(
            upload_url,
            {
              method: 'POST',
              headers: {
                Authorization: `OAuth ${accessToken}`,
                file_url: media.path,
              },
            },
            'upload video story'
          );

          items.push({ kind: 'video', mediaId: video_id });
        } else {
          const { id: photoId } = await (
            await this.fetch(
              `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${id}/photos?access_token=${accessToken}`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  url: media.path,
                  published: false,
                }),
              },
              'upload photo story'
            )
          ).json();

          items.push({ kind: 'photo', mediaId: photoId });
        }
      }

      return [
        {
          id: firstPost.id,
          postId: '',
          releaseURL: '',
          status: 'pending',
          pendingData: {
            postType: 'story',
            items,
            publishedCount: 0,
            lastPostId: '',
          },
        },
      ];
    }

    return this.postNonStory(id, accessToken, postDetails);
  }

   async checkPostStatus(
    accessToken,
    pendingData






,
    integration
  ) {
    // A confirmed publish attempt died without reporting its result: Facebook
    // has no API to ask whether a story was published, so never publish that
    // item again - stop with an explicit warning instead.
    if (pendingData.attempting != null && pendingData.confirmed) {
      throw new BadBody(
        this.identifier,
        '{}',
        '{}',
        'Facebook may have already published part of the story, please check your page before posting again to avoid duplicates'
      );
    }

    // wait for every not-yet-published video to finish processing, photos are
    // ready as soon as they are uploaded
    for (const item of pendingData.items.slice(pendingData.publishedCount)) {
      if (item.kind !== 'video') {
        continue;
      }

      if (!(await this.fbVideoStatus(item.mediaId, accessToken))) {
        return { status: 'pending', pendingData };
      }
    }

    // witness the armed publish so finalizePost knows the attempt is uniquely
    // accounted for before it mutates anything
    if (pendingData.attempting != null && !pendingData.confirmed) {
      return {
        status: 'ready',
        pendingData: { ...pendingData, confirmed: true },
      };
    }

    return { status: 'ready', pendingData };
  }

   async finalizePost(
    accessToken,
    pendingData






,
    integration
  ) {
    // Publish exactly one story per call, with an arm -> confirm -> publish
    // handshake: the publish only runs after checkPostStatus witnessed the
    // intent, so a run that dies mid-publish is detectable and the item is
    // never published twice.
    if (pendingData.attempting == null || !pendingData.confirmed) {
      return {
        status: 'pending',
        pendingData: {
          ...pendingData,
          attempting: pendingData.publishedCount,
          confirmed: false,
        },
      };
    }

    const item = pendingData.items[pendingData.publishedCount];

    const { post_id: storyPostId } = await (
      await this.fetch(
        item.kind === 'video'
          ? `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${integration.internalId}/video_stories?upload_phase=finish&video_id=${item.mediaId}&access_token=${accessToken}`
          : `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${integration.internalId}/photo_stories?photo_id=${item.mediaId}&access_token=${accessToken}`,
        {
          method: 'POST',
        },
        item.kind === 'video'
          ? 'finish video story upload'
          : 'publish photo story'
      )
    ).json();

    const publishedCount = pendingData.publishedCount + 1;

    if (publishedCount < pendingData.items.length) {
      return {
        status: 'pending',
        pendingData: {
          ...pendingData,
          publishedCount,
          lastPostId: storyPostId,
          attempting: null,
          confirmed: false,
        },
      };
    }

    return {
      status: 'completed',
      postId: storyPostId,
      releaseURL: `https://www.facebook.com/stories/${storyPostId}`,
    };
  }

  // Old blocking behavior, kept for workflow versions before v1.0.6 that don't
  // know how to resolve a `pending` response.
  async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const [firstPost] = postDetails;
    const [response] = await this.postPending(
      id,
      accessToken,
      postDetails,
      integration
    );

    if (response.status !== 'pending') {
      return [response];
    }

    let pendingData = response.pendingData;
    const started = Date.now();

    // eslint-disable-next-line no-constant-condition
    while (true) {
      // Cap below the 10-minute activity timeout of the old workflows using
      // this method: failing here (non-retryable) is safe, timing the
      // activity out is not - a retried activity would publish again.
      if (Date.now() - started > 8 * 60 * 1000) {
        throw new BadBody(
          this.identifier,
          '{}',
          '{}',
          'Video processing timed out'
        );
      }

      const check = await this.checkPostStatus(
        accessToken,
        pendingData,
        integration
      );

      if (check.status === 'pending') {
        pendingData = check.pendingData;
        await timer(10000);
        continue;
      }

      const result =
        check.status === 'ready'
          ? await this.finalizePost(accessToken, check.pendingData, integration)
          : check;

      if (result.status === 'completed') {
        return [
          {
            id: firstPost.id,
            postId: result.postId,
            releaseURL: result.releaseURL,
            status: 'success',
          },
        ];
      }

      pendingData = result.pendingData;
    }
  }

  // The feed publish call has no AI parameter: Facebook only takes the AI
  // self-disclosure as an edit of the published post. The post is live at this
  // point, so never fail (and risk re-publishing) it over the label - a call
  // that stalls would do the same through the activity timeout, hence the
  // deadline.
   async markAsAiGenerated(postId, accessToken) {
    try {
      await this.fetch(
        `https://graph.facebook.com/${META_AI_DISCLOSURE_API_VERSION}/${postId}?access_token=${accessToken}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            is_ai_generated: true,
          }),
          signal: AbortSignal.timeout(AI_DISCLOSURE_TIMEOUT),
        },
        'mark as AI generated'
      );
    } catch (err) {
      console.warn('Facebook did not add the AI generated label to the post', {
        postId,
        facebook: _optionalChain([(err ), 'optionalAccess', _20 => _20.details, 'optionalAccess', _21 => _21[0], 'optionalAccess', _22 => _22.json]),
        message: _optionalChain([(err ), 'optionalAccess', _23 => _23.message]),
      });
    }
  }

   async postNonStory(
    id,
    accessToken,
    postDetails
  ) {
    const [firstPost] = postDetails;

    let finalId = '';
    let finalUrl = '';
    if (hasExtension(_optionalChain([firstPost, 'optionalAccess', _24 => _24.media, 'optionalAccess', _25 => _25[0], 'optionalAccess', _26 => _26.path]), 'mp4')) {
      const {
        id: videoId,
        permalink_url,
        ...all
      } = await (
        await this.fetch(
          `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${id}/videos?access_token=${accessToken}&fields=id,permalink_url`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              file_url: _optionalChain([firstPost, 'optionalAccess', _27 => _27.media, 'optionalAccess', _28 => _28[0], 'optionalAccess', _29 => _29.path]),
              description: firstPost.message,
              ...(_optionalChain([firstPost, 'optionalAccess', _30 => _30.settings, 'optionalAccess', _31 => _31.title])
                ? { title: firstPost.settings.title }
                : {}),
              published: true,
            }),
          },
          'upload mp4'
        )
      ).json();

      finalUrl = 'https://www.facebook.com/reel/' + videoId;
      finalId = videoId;
    } else {
      const uploadPhotos = !_optionalChain([firstPost, 'optionalAccess', _32 => _32.media, 'optionalAccess', _33 => _33.length])
        ? []
        : await Promise.all(
            firstPost.media.map(async (media) => {
              const { id: photoId } = await (
                await this.fetch(
                  `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${id}/photos?access_token=${accessToken}`,
                  {
                    method: 'POST',
                    headers: {
                      'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({
                      url: media.path,
                      published: false,
                    }),
                  },
                  'upload images slides'
                )
              ).json();

              return { media_fbid: photoId };
            })
          );

      // Background presets are only valid on text-only posts (no media) and
      // Facebook caps them at ~130 chars, so we only attach the preset when it
      // can apply.
      const presetId =
        !_optionalChain([uploadPhotos, 'optionalAccess', _34 => _34.length]) &&
        _optionalChain([firstPost, 'optionalAccess', _35 => _35.settings, 'optionalAccess', _36 => _36.text_format_preset_id]) &&
        (_optionalChain([firstPost, 'access', _37 => _37.message, 'optionalAccess', _38 => _38.length]) || 0) <= FACEBOOK_PRESET_MAX_CHARS
          ? firstPost.settings.text_format_preset_id
          : undefined;

      const publishFeed = async (withPreset) =>
        (
          await this.fetch(
            `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${id}/feed?access_token=${accessToken}&fields=id,permalink_url`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                ...(_optionalChain([uploadPhotos, 'optionalAccess', _39 => _39.length])
                  ? { attached_media: uploadPhotos }
                  : {}),
                ...(_optionalChain([firstPost, 'optionalAccess', _40 => _40.settings, 'optionalAccess', _41 => _41.url])
                  ? { link: firstPost.settings.url }
                  : {}),
                ...(withPreset && presetId
                  ? { text_format_preset_id: presetId }
                  : {}),
                message: firstPost.message,
                published: true,
              }),
            },
            'finalize upload'
          )
        ).json();

      // Facebook exposes no official preset list and adds/retires backgrounds
      // over time, so a stale text_format_preset_id can make FB reject the whole
      // post. Observed Graph API responses for a bad preset:
      //   - malformed id  -> HTTP 400, code 100, message names
      //                      "text_format_preset_id" explicitly
      //   - retired numeric id -> HTTP 500, code 1, generic "unknown error"
      //     (our fetch() retries 500s and then reports it with the body stripped)
      // So retry once without the preset on an explicit preset error or a
      // generic/unknown failure, but never on a recognized auth/token error
      // (dropping the background can't fix that). A retry that only succeeds once
      // the preset is removed confirms the preset was the cause.
      const isPresetRejection = (err) => {
        const detail = `${_nullishCoalesce(_optionalChain([err, 'optionalAccess', _42 => _42.details, 'optionalAccess', _43 => _43[0], 'optionalAccess', _44 => _44.json]), () => ( ''))} ${_nullishCoalesce(_optionalChain([err, 'optionalAccess', _45 => _45.message]), () => ( ''))}`;
        if (
          /access token|re-authenticate|revoked|"code":\s*190\b/i.test(detail)
        ) {
          return false;
        }
        return (
          /text_format_preset_id/i.test(detail) ||
          /"code":\s*1\b/.test(detail) ||
          String(_optionalChain([err, 'optionalAccess', _46 => _46.message])) === 'Unknown Error'
        );
      };

      let feedResult;
      try {
        feedResult = await publishFeed(!!presetId);
      } catch (err) {
        if (!presetId || !isPresetRejection(err)) {
          throw err;
        }
        // Surface the (recovered) rejection in the logs, since the fallback
        // below makes the activity succeed and Facebook's error would otherwise
        // be swallowed silently.
        console.warn(
          'Facebook rejected text_format_preset_id — dropping the background and publishing as plain text',
          {
            preset: presetId,
            facebook: _optionalChain([(err ), 'optionalAccess', _47 => _47.details, 'optionalAccess', _48 => _48[0], 'optionalAccess', _49 => _49.json]),
            message: _optionalChain([(err ), 'optionalAccess', _50 => _50.message]),
          }
        );
        feedResult = await publishFeed(false);
      }

      const { id: postId, permalink_url, ...all } = feedResult;

      finalUrl = permalink_url;
      finalId = postId;

      if (this.assetBoolean(_optionalChain([firstPost, 'optionalAccess', _51 => _51.settings, 'optionalAccess', _52 => _52.made_with_ai]))) {
        await this.markAsAiGenerated(postId, accessToken);
      }
    }

    return [
      {
        id: firstPost.id,
        postId: finalId,
        releaseURL: finalUrl,
        status: 'success',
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
    const replyToId = lastCommentId || postId;

    const data = await (
      await this.fetch(
        `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${replyToId}/comments?access_token=${accessToken}&fields=id,permalink_url`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            ...(_optionalChain([commentPost, 'access', _53 => _53.media, 'optionalAccess', _54 => _54.length])
              ? { attachment_url: commentPost.media[0].path }
              : {}),
            message: commentPost.message,
          }),
        },
        'add comment'
      )
    ).json();

    return [
      {
        id: commentPost.id,
        postId: data.id,
        releaseURL: data.permalink_url,
        status: 'success',
      },
    ];
  }

  analyticsDays() {
    return [7, 30, 90];
  }

  async analytics(
    id,
    accessToken,
    date,
    offset = 0
  ) {
    // offset moves the window back, its length stays `date` days
    // an earlier window ends the day before the current one starts
    const end = dayjs().subtract(offset ? offset + 1 : 0, 'day');
    const until = end.endOf('day').unix();
    const since = end.subtract(date, 'day').unix();

    // Reach/impression metrics (page_impressions_unique, page_posts_impressions_unique,
    // page_video_views) were deprecated by Meta on 2026-06-15 and now return an
    // "invalid metric" error. They are replaced by the Media Views metrics, which
    // require Graph API v23.0+:
    //   - page_total_media_view_unique: total unique views on the page's media (reach)
    //   - page_media_view: total media views, broken down between paid and organic
    const { data, error } = await (
      await fetch(
        `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${id}/insights?metric=page_total_media_view_unique,page_media_view,page_post_engagements,page_daily_follows&access_token=${accessToken}&period=day&since=${since}&until=${until}`
      )
    ).json();

    // Throw so checkAnalytics doesn't cache the empty result for an hour.
    if (error) {
      console.warn('Facebook page insights returned an error:', { id, error });
      throw new Error(error.message);
    }

    // page_media_view returns paid/organic breakdowns as an object; sum them to
    // keep the single-total UI working.
    const sumValue = (value) => {
      if (value && typeof value === 'object') {
        return Object.values(value ).reduce(
          (sum, v) => sum + (Number(v) || 0),
          0
        );
      }
      return Number(value) || 0;
    };

    return (
      _optionalChain([data, 'optionalAccess', _55 => _55.map, 'call', _56 => _56((d) => ({
        label:
          d.name === 'page_total_media_view_unique'
            ? 'Page Impressions'
            : d.name === 'page_post_engagements'
            ? 'Posts Engagement'
            : d.name === 'page_daily_follows'
            ? 'Page followers'
            : 'Media views',
        percentageChange: 5,
        // daily unique viewers double count when days are added
        aggregation:
          d.name === 'page_total_media_view_unique' ? 'average' : 'sum',
        data: _optionalChain([d, 'optionalAccess', _57 => _57.values, 'optionalAccess', _58 => _58.map, 'call', _59 => _59((v) => ({
          total: sumValue(v.value),
          date: dayjs(v.end_time).format('YYYY-MM-DD'),
        }))]),
      }))]) || []
    );
  }

  async postAnalytics(
    integrationId,
    accessToken,
    postId,
    date
  ) {
    const today = dayjs().format('YYYY-MM-DD');

    // The stored id (releaseId) shape depends on the post type set in post():
    //   - feed post  -> `{pageid}_{postid}` (contains `_`), has an `insights` edge
    //   - reel/video -> bare numeric video id, NO `insights` edge (only `video_insights`)
    //   - story      -> bare story id, no usable insights via this path
    // There is no separate stored type, so id shape is the discriminator. Calling
    // `/{videoId}/insights` on a video/story node returns
    // `(#100) Tried accessing nonexisting field (insights)`, which is what surfaced
    // in prod as "Error fetching Facebook post analytics: ApplicationFailure". Route
    // bare ids to the video-only edge instead.
    if (!postId.includes('_')) {
      return this.videoPostAnalytics(accessToken, postId, today);
    }

    try {
      // Fetch post insights from Facebook Graph API.
      // post_impressions_unique was deprecated by Meta on 2026-06-15; it is replaced
      // by post_total_media_view_unique (unique media views = reach), available on
      // Graph API v23.0+. Engagement metrics below are unaffected.
      const { data } = await (
        await fetch(
          `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${postId}/insights?metric=post_total_media_view_unique,post_reactions_by_type_total,post_clicks,post_clicks_by_type&access_token=${accessToken}`
        )
      ).json();

      if (!data || data.length === 0) {
        return [];
      }

      const result = [];

      for (const metric of data) {
        const value = _optionalChain([metric, 'access', _60 => _60.values, 'optionalAccess', _61 => _61[0], 'optionalAccess', _62 => _62.value]);
        if (value === undefined) continue;

        let label = '';
        let total = '';
        let breakdowns = [];

        switch (metric.name) {
          case 'post_total_media_view_unique':
            label = 'Impressions';
            total = String(value);
            break;
          case 'post_clicks':
            label = 'Clicks';
            total = String(value);
            break;
          case 'post_clicks_by_type':
            // This returns an object with click types
            if (typeof value === 'object') {
              const totalClicks = Object.values(
                value 
              ).reduce((sum, v) => sum + v, 0);
              label = 'Clicks by Type';
              total = String(totalClicks);
              breakdowns = this.toBreakdown('Click type', value, clickNames);
            }
            break;
          case 'post_reactions_by_type_total':
            // This returns an object with reaction types
            if (typeof value === 'object') {
              const totalReactions = Object.values(
                value 
              ).reduce((sum, v) => sum + v, 0);
              label = 'Reactions';
              total = String(totalReactions);
              breakdowns = this.toBreakdown('Reaction', value, reactionNames);
            }
            break;
        }

        if (label) {
          result.push({
            label,
            percentageChange: 0,
            ...(breakdowns.length ? { breakdowns } : {}),
            data: [{ total, date: today }],
          });
        }
      }

      return result;
    } catch (err) {
      console.error('Error fetching Facebook post analytics:', err);
      return [];
    }
  }

  // Video/reel posts store a bare video id whose node has no `insights` edge; their
  // analytics live on the `/{videoId}/video_insights` edge instead. Story posts also
  // store a bare id but have no usable insights here — the video_insights call comes
  // back with an `error` (or empty data), which we swallow to an empty result so a
  // single story/video can't break the statistics page.
   async videoPostAnalytics(
    accessToken,
    videoId,
    today
  ) {
    try {
      // Metric names verified against the Graph API v23.0 video_insights docs:
      //   - total_video_views: 3s+ (or full, if shorter) plays
      //   - total_video_reactions_by_type_total: reactions object, keyed by type
      // total_video_impressions is no longer accepted (Graph answers
      // "The value must be a valid insights metric", which fails the whole
      // request), so it is not requested.
      // Reels never return the total_video_* metrics (the edge answers with an
      // empty data array), only the reels ones, so both sets are requested at
      // once and Graph simply omits the metrics that don't apply:
      //   - fb_reels_total_plays: plays including replays
      //   - post_video_likes_by_reaction_type: reactions object, keyed by type
      //   - post_video_social_actions: comments/shares object, keyed by type
      // Use plain fetch (not this.fetch) so a `(#100) nonexisting field` / story
      // response doesn't throw an ApplicationFailure — we want a quiet `[]` instead.
      const { data, error } = await (
        await fetch(
          `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${videoId}/video_insights?metric=total_video_views,total_video_reactions_by_type_total,fb_reels_total_plays,post_video_likes_by_reaction_type,post_video_social_actions&access_token=${accessToken}`
        )
      ).json();

      // Stories (and videos without this edge) come back with an error / no data —
      // return an empty result quietly rather than logging a scary error. But a
      // `nonexisting field (video_insights)` is the only "expected" error here; any
      // other error (bad metric name, token, permissions) means the fix is silently
      // returning empty when it shouldn't be, so surface it as a warning (not a throw,
      // not a scary error) so it's diagnosable without breaking the statistics page.
      if (error || !data || data.length === 0) {
        if (error && !/nonexisting field/i.test(error.message || '')) {
          console.warn('Facebook video_insights returned an error:', {
            videoId,
            error,
          });
        }
        return [];
      }

      const result = [];

      for (const metric of data) {
        const value = _optionalChain([metric, 'access', _63 => _63.values, 'optionalAccess', _64 => _64[0], 'optionalAccess', _65 => _65.value]);
        if (value === undefined) continue;

        let label = '';
        let total = '';
        let breakdowns = [];

        switch (metric.name) {
          case 'total_video_views':
            label = 'Views';
            total = String(value);
            break;
          case 'fb_reels_total_plays':
            label = 'Plays';
            total = String(value);
            break;
          case 'total_video_reactions_by_type_total':
          case 'post_video_likes_by_reaction_type':
            // This returns an object with reaction types
            if (typeof value === 'object') {
              const totalReactions = Object.values(
                value 
              ).reduce((sum, v) => sum + v, 0);
              label = 'Reactions';
              total = String(totalReactions);
              breakdowns = this.toBreakdown('Reaction', value, reactionNames);
            }
            break;
          case 'post_video_social_actions':
            // This returns an object with action types (comments, shares)
            if (typeof value === 'object') {
              const totalActions = Object.values(
                value 
              ).reduce((sum, v) => sum + v, 0);
              label = 'Engagement';
              total = String(totalActions);
              breakdowns = this.toBreakdown('Action', value);
            }
            break;
        }

        if (label) {
          result.push({
            label,
            percentageChange: 0,
            ...(breakdowns.length ? { breakdowns } : {}),
            data: [{ total, date: today }],
          });
        }
      }

      return result;
    } catch (err) {
      console.error('Error fetching Facebook video post analytics:', err);
      return [];
    }
  }

  // Meta automation helpers, shared with the Instagram providers

  // The permissions a Meta token (a page's or a user's) has now, read with the
  // app's own token. Undefined when Meta can't tell (an expired token) or the
  // token is another app's.
  static async metaGrantedScopes(token) {
    if (
      !token ||
      !process.env.FACEBOOK_APP_ID ||
      !process.env.FACEBOOK_APP_SECRET
    ) {
      return undefined;
    }

    const { data } = await (
      await fetch(
        `https://graph.facebook.com/${META_GRAPH_API_VERSION}/debug_token` +
          `?input_token=${encodeURIComponent(token)}` +
          `&access_token=${encodeURIComponent(
            `${process.env.FACEBOOK_APP_ID}|${process.env.FACEBOOK_APP_SECRET}`
          )}`,
        { signal: AbortSignal.timeout(30000) }
      )
    )
      .json()
      .catch(() => ({}));

    return _optionalChain([data, 'optionalAccess', _66 => _66.is_valid]) &&
      String(_optionalChain([data, 'optionalAccess', _67 => _67.app_id])) === process.env.FACEBOOK_APP_ID &&
      Array.isArray(_optionalChain([data, 'optionalAccess', _68 => _68.scopes]))
      ? data.scopes.map((scope) => String(scope))
      : undefined;
  }

  // Meta webhooks (Facebook Pages and both Instagram flavors): GET is the
  // subscription handshake, POST is signed with the app secret over the raw body
  static async metaWebhookVerification(
    request,
    secret
  ) {
    if (request.method === 'GET') {
      return request.query['hub.mode'] === 'subscribe' &&
        automationWebhooksEnabled() &&
        request.query['hub.verify_token'] ===
          process.env.AUTOMATIONS_VERIFY_TOKEN
        ? String(request.query['hub.challenge'] || '')
        : false;
    }

    const signature = String(request.headers['x-hub-signature-256'] || '');
    if (!signature || !request.rawBody || !secret) {
      return false;
    }

    const expected = Buffer.from(
      'sha256=' +
        createHmac('sha256', secret).update(request.rawBody).digest('hex')
    );
    const received = Buffer.from(signature);
    return (
      received.length === expected.length && timingSafeEqual(received, expected)
    );
  }

  // Meta ids are numbers, page posts and comments join two with "_". Anything
  // else in a webhook is never put in a Graph API url.
  static isMetaId(value) {
    return /^\d{1,40}(_\d{1,40}){0,2}$/.test(String(_nullishCoalesce(value, () => ( ''))));
  }

  // The direct messages of a Meta webhook delivery, the same shape on
  // Messenger and Instagram. Echoes are the messages the account sent itself.
  static metaMessageEvents(payload) {
    return (_optionalChain([payload, 'optionalAccess', _69 => _69.entry]) || []).flatMap((entry) =>
      (_optionalChain([entry, 'optionalAccess', _70 => _70.messaging]) || [])
        .filter(
          (messaging) =>
            !!_optionalChain([messaging, 'optionalAccess', _71 => _71.message, 'optionalAccess', _72 => _72.text]) &&
            !_optionalChain([messaging, 'optionalAccess', _73 => _73.message, 'optionalAccess', _74 => _74.is_echo]) &&
            FacebookProvider.isMetaId(_optionalChain([entry, 'optionalAccess', _75 => _75.id])) &&
            FacebookProvider.isMetaId(_optionalChain([messaging, 'optionalAccess', _76 => _76.sender, 'optionalAccess', _77 => _77.id])) &&
            String(messaging.sender.id) !== String(entry.id)
        )
        .map(
          (messaging) => ({
            type: 'message',
            accountId: String(entry.id),
            senderId: String(messaging.sender.id),
            text: String(messaging.message.text),
          })
        )
    );
  }

  // Subscribes an account to the app's webhooks. On a Facebook Page the
  // Facebook and the Instagram channel of it can need other fields, the list
  // Meta has is read first and only extended. Instagram Login has no such read
  // and its fields are the app's, they are set as they are.
  static async metaSubscribe(
    fetcher



,
    host,
    token,
    appId,
    fields,
    merge = true
  ) {
    const post = (all) =>
      fetcher(
        `https://${host}/${META_GRAPH_API_VERSION}/me/subscribed_apps?subscribed_fields=${all.join(
          ','
        )}&access_token=${token}`,
        {
          method: 'POST',
          signal: AbortSignal.timeout(60000),
        },
        'subscribe automations'
      );

    if (!merge) {
      await post(fields);
      return;
    }

    // The Facebook and the Instagram channel of a page can subscribe at the
    // same moment and each post what it read: the fields are read again after
    // the post and the missing ones added, both end with all of them. A failed
    // read throws, posting only the new fields would remove the other ones.
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data } = await (
        await fetcher(
          `https://${host}/${META_GRAPH_API_VERSION}/me/subscribed_apps?access_token=${token}`,
          { signal: AbortSignal.timeout(60000) },
          'subscribed automations'
        )
      ).json();
      const app =
        (data || []).find((p) => !!appId && String(_optionalChain([p, 'optionalAccess', _78 => _78.id])) === appId) ||
        ((data || []).length === 1 && !_optionalChain([data, 'access', _79 => _79[0], 'optionalAccess', _80 => _80.id]) ? data[0] : undefined);
      const current = _optionalChain([app, 'optionalAccess', _81 => _81.subscribed_fields]) || [];
      if (fields.every((field) => current.includes(field))) {
        return;
      }

      await post([...new Set([...current, ...fields])]);
      await timer(500 + Math.floor(Math.random() * 1000));
    }
  }

  // The comment a webhook named, read back with the channel's own token. Only
  // a clear answer stops the automation: the platform doesn't know the
  // comment, or it is another person's, on another post, or older than the 7
  // days a private reply allows. Anything else (a permission, a timeout) lets
  // it run.
  static async metaCommentExists(
    url,
    comment,
    fields
  ) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(30000),
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok) {
        // (#100) the object does not exist, was deleted or can't be read
        return _optionalChain([json, 'optionalAccess', _82 => _82.error, 'optionalAccess', _83 => _83.code]) !== 100;
      }

      const from = _optionalChain([json, 'optionalAccess', _84 => _84[fields.from], 'optionalAccess', _85 => _85.id]);
      if (from && String(from) !== String(comment.senderId)) {
        return false;
      }

      const post = fields.post ? _optionalChain([json, 'optionalAccess', _86 => _86[fields.post], 'optionalAccess', _87 => _87.id]) : undefined;
      if (post && String(post) !== String(comment.postId)) {
        return false;
      }

      const time = _optionalChain([json, 'optionalAccess', _88 => _88[fields.time]]);
      if (time && Date.now() - new Date(time).getTime() > 7 * 24 * 3600000) {
        return false;
      }

      return true;
    } catch (err) {
      return true;
    }
  }

  async automationVerification(request) {
    return FacebookProvider.metaWebhookVerification(
      request,
      process.env.FACEBOOK_APP_SECRET
    );
  }

  async grantedScopes(integration) {
    return FacebookProvider.metaGrantedScopes(integration.token);
  }

  automationEvents(payload) {
    const comments = (_optionalChain([payload, 'optionalAccess', _89 => _89.entry]) || []).flatMap((entry) =>
      (_optionalChain([entry, 'optionalAccess', _90 => _90.changes]) || [])
        .filter((change) => {
          const value = _optionalChain([change, 'optionalAccess', _91 => _91.value]);
          return (
            _optionalChain([change, 'optionalAccess', _92 => _92.field]) === 'feed' &&
            _optionalChain([value, 'optionalAccess', _93 => _93.item]) === 'comment' &&
            _optionalChain([value, 'optionalAccess', _94 => _94.verb]) === 'add' &&
            FacebookProvider.isMetaId(_optionalChain([entry, 'optionalAccess', _95 => _95.id])) &&
            FacebookProvider.isMetaId(_optionalChain([value, 'optionalAccess', _96 => _96.comment_id])) &&
            FacebookProvider.isMetaId(_optionalChain([value, 'optionalAccess', _97 => _97.post_id])) &&
            // top level comments only, the parent of a reply is a comment
            (!_optionalChain([value, 'optionalAccess', _98 => _98.parent_id]) || value.parent_id === value.post_id) &&
            // the person is needed to answer them once
            FacebookProvider.isMetaId(_optionalChain([value, 'optionalAccess', _99 => _99.from, 'optionalAccess', _100 => _100.id])) &&
            // a comment the page hid
            !_optionalChain([value, 'optionalAccess', _101 => _101.is_hidden]) &&
            // never the page itself, its own replies would trigger it again
            String(_optionalChain([value, 'optionalAccess', _102 => _102.from, 'optionalAccess', _103 => _103.id]) || '') !== String(entry.id)
          );
        })
        .map((change) => {
          const value = change.value;
          const postId = String(value.post_id);
          return {
            type: 'comment',
            accountId: String(entry.id),
            // posts are stored as {page}_{post}, videos with the bare id
            postIds: [postId, postId.split('_').pop()],
            commentId: String(value.comment_id),
            senderId: String(value.from.id),
            senderName: _optionalChain([value, 'access', _104 => _104.from, 'optionalAccess', _105 => _105.name]),
            text: String(value.message || ''),
          };
        })
    );

    return [...comments, ...FacebookProvider.metaMessageEvents(payload)];
  }

  async subscribeToAutomations(integration) {
    const subscribe = (fields) =>
      FacebookProvider.metaSubscribe(
        this.fetch.bind(this),
        'graph.facebook.com',
        integration.token,
        process.env.FACEBOOK_APP_ID,
        fields
      );

    // messages needs pages_messaging: only when the platform refused the
    // subscription itself, the comments are subscribed without them
    await subscribe(['feed', 'messages']).catch((err) =>
      _optionalChain([err, 'optionalAccess', _106 => _106.details, 'optionalAccess', _107 => _107[0], 'optionalAccess', _108 => _108.identifier]) === 'subscribe automations'
        ? subscribe(['feed'])
        : Promise.reject(err)
    );
  }

  async automationCommentExists(
    integration,
    comment
  ) {
    return FacebookProvider.metaCommentExists(
      `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${encodeURIComponent(
        comment.id
      )}?fields=from,created_time&access_token=${integration.token}`,
      comment,
      { from: 'from', time: 'created_time' }
    );
  }

  @AutomationAction({
    type: 'reply',
    title: 'Reply to the comment',
    description: 'A public reply under the comment',
    scopes: ['pages_manage_engagement', 'pages_manage_metadata'],
    maxLength: 8000,
    linksClickable: true,
  })
  async automationReply(
    integration,
    comment,
    message
  ) {
    const { id } = await (
      await this.fetch(
        `https://graph.facebook.com/${META_GRAPH_API_VERSION}/${encodeURIComponent(
          comment.id
        )}/comments?access_token=${integration.token}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ message }),
          signal: AbortSignal.timeout(60000),
        },
        'automation reply'
      )
    ).json();

    return { id };
  }

  @AutomationAction({
    type: 'dm',
    title: 'Send a private message',
    description: 'A Messenger message to the person who commented',
    scopes: ['pages_messaging', 'pages_manage_metadata'],
    maxLength: 2000,
    linksClickable: true,
  })
  async automationDm(
    integration,
    comment,
    message
  ) {
    // a private reply: one per comment, within 7 days of it
    const { message_id, recipient_id } = await (
      await this.fetch(
        `https://graph.facebook.com/${META_GRAPH_API_VERSION}/me/messages?access_token=${integration.token}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            recipient: { comment_id: comment.id },
            message: { text: message },
          }),
          signal: AbortSignal.timeout(60000),
        },
        'automation dm'
      )
    ).json();

    return { id: message_id, recipientId: recipient_id };
  }
}
