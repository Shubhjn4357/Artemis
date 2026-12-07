 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }








import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import dayjs from 'dayjs';
import {
  SocialAbstract,

} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { InstagramDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/instagram.dto';
import { InstagramProvider } from '@gitroom/nestjs-libraries/integrations/social/instagram.provider';
import { META_GRAPH_API_VERSION } from '@gitroom/nestjs-libraries/integrations/social/facebook.provider';


import {

  requestedScopes,
} from '@gitroom/nestjs-libraries/integrations/automation.decorator';

const instagramProvider = new InstagramProvider();

@Rules(
  [
    "Instagram should have at least one attachment, if it's a story, it can have only one picture.",
    'If the content of the post (text, pictures or video) was made with AI, ask the user if they want to mark it as AI, and set made_with_ai to true only when they say yes.',
  ].join(' ')
)
export class InstagramStandaloneProvider
  extends SocialAbstract
  
{constructor(...args) { super(...args); InstagramStandaloneProvider.prototype.__init.call(this);InstagramStandaloneProvider.prototype.__init2.call(this);InstagramStandaloneProvider.prototype.__init3.call(this);InstagramStandaloneProvider.prototype.__init4.call(this);InstagramStandaloneProvider.prototype.__init5.call(this);InstagramStandaloneProvider.prototype.__init6.call(this);InstagramStandaloneProvider.prototype.__init7.call(this);InstagramStandaloneProvider.prototype.__init8.call(this);InstagramStandaloneProvider.prototype.__init9.call(this);InstagramStandaloneProvider.prototype.__init10.call(this); }
  __init() {this.identifier = 'instagram-standalone'}
  __init2() {this.name = 'Instagram\n(Standalone)'}
  // one Instagram webhook callback per Meta app, for both logins
  __init3() {this.automationWebhookGroup = 'instagram'}
  __init4() {this.isBetweenSteps = false}
  __init5() {this.refreshCron = true}
  __init6() {this.scopes = [
    'instagram_business_basic',
    'instagram_business_content_publish',
    'instagram_business_manage_comments',
    'instagram_business_manage_insights',
  ]}
  // automations: private replies to comments
  __init7() {this.optionalScopes = ['instagram_business_manage_messages']}
   __init8() {this.maxConcurrentJob = 200} // Instagram standalone has stricter limits
  __init9() {this.dto = InstagramDto}

  __init10() {this.editor = 'normal' }
  maxLength() {
    return 2200;
  }

   async checkValidity(
    [firstPost],
    settings
  ) {
    if (!_optionalChain([firstPost, 'optionalAccess', _ => _.length])) {
      return 'Should have at least one media';
    }
    if (firstPost.length > 20) {
      return 'Instagram carousel only supports up to 20 media attachments';
    }
    if (this.assetBoolean(_optionalChain([settings, 'optionalAccess', _2 => _2.is_trial_reel]))) {
      if ((_nullishCoalesce(_optionalChain([firstPost, 'optionalAccess', _3 => _3.length]), () => ( 0))) > 1) {
        return 'Trial Reels can only have one video';
      }
      const hasVideo = _optionalChain([firstPost, 'optionalAccess', _4 => _4.some, 'call', _5 => _5(
        (f) => (_nullishCoalesce(_optionalChain([f, 'optionalAccess', _6 => _6.path, 'optionalAccess', _7 => _7.indexOf, 'optionalCall', _8 => _8('mp4')]), () => ( -1))) > -1
      )]);
      if (!hasVideo) {
        return 'Trial Reels must be a video';
      }
    }
    if (_optionalChain([firstPost, 'optionalAccess', _9 => _9.some, 'call', _10 => _10((f) => (_nullishCoalesce(_optionalChain([f, 'optionalAccess', _11 => _11.alt, 'optionalAccess', _12 => _12.length]), () => ( 0))) > 1000)])) {
      return 'Instagram alt text can be up to 1000 characters';
    }
    return true;
  }

    handleErrors(
    body,
    status
  )




 {
    return instagramProvider.handleErrors(body, status);
  }

  async refreshToken(refresh_token) {
    const { access_token } = await (
      await fetch(
        `https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${refresh_token}`
      )
    ).json();

    const {
      user_id,
      name,
      username,
      profile_picture_url = '',
    } = await (
      await fetch(
        `https://graph.instagram.com/${META_GRAPH_API_VERSION}/me?fields=user_id,username,name,profile_picture_url&access_token=${access_token}`
      )
    ).json();

    return {
      id: user_id,
      name,
      accessToken: access_token,
      refreshToken: access_token,
      expiresIn: dayjs().add(58, 'days').unix() - dayjs().unix(),
      picture: profile_picture_url || '',
      username,
    };
  }

  async generateAuthUrl() {
    const state = makeSecureId(6);
    return {
      url:
        `https://www.instagram.com/oauth/authorize?enable_fb_login=0&client_id=${
          process.env.INSTAGRAM_APP_ID
        }&redirect_uri=${encodeURIComponent(
          `${
            _optionalChain([process, 'optionalAccess', _13 => _13.env, 'access', _14 => _14.FRONTEND_URL, 'optionalAccess', _15 => _15.indexOf, 'call', _16 => _16('https')]) == -1
              ? `https://redirectmeto.com/${_optionalChain([process, 'optionalAccess', _17 => _17.env, 'access', _18 => _18.FRONTEND_URL])}`
              : `${_optionalChain([process, 'optionalAccess', _19 => _19.env, 'access', _20 => _20.FRONTEND_URL])}`
          }/integrations/social/instagram-standalone`
        )}&response_type=code&scope=${encodeURIComponent(
          requestedScopes(this).join(',')
        )}` + `&state=${state}`,
      codeVerifier: makeSecureId(10),
      state,
    };
  }

  async authenticate(params



) {
    const formData = new FormData();
    formData.append('client_id', process.env.INSTAGRAM_APP_ID);
    formData.append('client_secret', process.env.INSTAGRAM_APP_SECRET);
    formData.append('grant_type', 'authorization_code');
    formData.append(
      'redirect_uri',
      `${
        _optionalChain([process, 'optionalAccess', _21 => _21.env, 'access', _22 => _22.FRONTEND_URL, 'optionalAccess', _23 => _23.indexOf, 'call', _24 => _24('https')]) == -1
          ? `https://redirectmeto.com/${_optionalChain([process, 'optionalAccess', _25 => _25.env, 'access', _26 => _26.FRONTEND_URL])}`
          : `${_optionalChain([process, 'optionalAccess', _27 => _27.env, 'access', _28 => _28.FRONTEND_URL])}`
      }/integrations/social/instagram-standalone`
    );
    formData.append('code', params.code);

    const getAccessToken = await (
      await fetch('https://api.instagram.com/oauth/access_token', {
        method: 'POST',
        body: formData,
      })
    ).json();

    if (!getAccessToken.access_token) {
      console.error(
        'Instagram standalone token exchange failed:',
        JSON.stringify(getAccessToken)
      );
      throw new Error(
        getAccessToken.error_message || 'Instagram token exchange failed'
      );
    }

    const { access_token, expires_in, ...all } = await (
      await fetch(
        'https://graph.instagram.com/access_token' +
          '?grant_type=ig_exchange_token' +
          `&client_id=${process.env.INSTAGRAM_APP_ID}` +
          `&client_secret=${process.env.INSTAGRAM_APP_SECRET}` +
          `&access_token=${getAccessToken.access_token}`
      )
    ).json();

    try {
      this.checkScopes(this.scopes, getAccessToken.permissions);
    } catch (err) {
      const { access_token: shortLivedToken, ...exchange } = getAccessToken;
      console.error(
        'Instagram standalone scope check failed:',
        JSON.stringify({
          ...exchange,
          longLived: { hasToken: !!access_token, expires_in, ...all },
        })
      );
      throw err;
    }

    const { user_id, name, username, profile_picture_url } = await (
      await fetch(
        `https://graph.instagram.com/${META_GRAPH_API_VERSION}/me?fields=user_id,username,name,profile_picture_url&access_token=${access_token}`
      )
    ).json();

    return {
      id: user_id,
      name,
      accessToken: access_token,
      refreshToken: access_token,
      expiresIn: dayjs().add(58, 'days').unix() - dayjs().unix(),
      picture: profile_picture_url,
      username,
      scopes: Array.isArray(getAccessToken.permissions)
        ? getAccessToken.permissions
        : String(getAccessToken.permissions || '')
            .split(',')
            .filter(Boolean),
    };
  }

  async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    return instagramProvider.post(
      id,
      accessToken,
      postDetails,
      integration,
      'graph.instagram.com'
    );
  }

  async postPending(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    return instagramProvider.postPending(
      id,
      accessToken,
      postDetails,
      integration,
      'graph.instagram.com'
    );
  }

  // the graph domain travels inside pendingData, so these are pure delegations
   async checkPostStatus(
    accessToken,
    pendingData,
    integration
  ) {
    return instagramProvider.checkPostStatus(
      accessToken,
      pendingData,
      integration
    );
  }

   async finalizePost(
    accessToken,
    pendingData,
    integration
  ) {
    return instagramProvider.finalizePost(
      accessToken,
      pendingData,
      integration
    );
  }

  async comment(
    id,
    postId,
    lastCommentId,
    accessToken,
    postDetails,
    integration
  ) {
    return instagramProvider.comment(
      id,
      postId,
      lastCommentId,
      accessToken,
      postDetails,
      integration,
      'graph.instagram.com'
    );
  }

  analyticsDays() {
    return [7, 30];
  }

  async analytics(id, accessToken, date, offset = 0) {
    return instagramProvider.analytics(
      id,
      accessToken,
      date,
      offset,
      'graph.instagram.com'
    );
  }

  async postAnalytics(
    integrationId,
    accessToken,
    postId,
    date,
    integration
  ) {
    return instagramProvider.postAnalytics(
      integrationId,
      accessToken,
      postId,
      date,
      integration,
      'graph.instagram.com'
    );
  }

  async automationVerification(request) {
    return instagramProvider.automationVerification(
      request,
      process.env.INSTAGRAM_APP_SECRET
    );
  }

  automationEvents(payload) {
    return instagramProvider.automationEvents(payload);
  }

  async subscribeToAutomations(integration) {
    return instagramProvider.subscribeToAutomations(
      integration,
      'graph.instagram.com',
      ['comments', 'messages'],
      process.env.INSTAGRAM_APP_ID
    );
  }

  async automationCommentExists(
    integration,
    comment
  ) {
    return instagramProvider.automationCommentExists(
      integration,
      comment,
      'graph.instagram.com'
    );
  }

  @AutomationAction({
    type: 'reply',
    title: 'Reply to the comment',
    description: 'A public reply under the comment',
    scopes: ['instagram_business_manage_comments'],
    maxLength: 2200,
    linksClickable: false,
  })
  async automationReply(
    integration,
    comment,
    message
  ) {
    return instagramProvider.automationReply(
      integration,
      comment,
      message,
      'graph.instagram.com'
    );
  }

  @AutomationAction({
    type: 'dm',
    title: 'Send a DM',
    description: 'A private message to the person who commented',
    scopes: ['instagram_business_manage_messages'],
    maxLength: 1000,
    linksClickable: true,
  })
  async automationDm(
    integration,
    comment,
    message
  ) {
    return instagramProvider.automationDm(
      integration,
      comment,
      message,
      'graph.instagram.com'
    );
  }
}
