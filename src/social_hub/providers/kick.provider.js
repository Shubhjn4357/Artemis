 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }





import { makeId } from '@gitroom/nestjs-libraries/services/make.is';
import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { SocialAbstract } from '@gitroom/nestjs-libraries/integrations/social.abstract';


import { KickDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/kick.dto';
import { createHash, randomBytes } from 'crypto';

export class KickProvider extends SocialAbstract  {constructor(...args) { super(...args); KickProvider.prototype.__init.call(this);KickProvider.prototype.__init2.call(this);KickProvider.prototype.__init3.call(this);KickProvider.prototype.__init4.call(this);KickProvider.prototype.__init5.call(this);KickProvider.prototype.__init6.call(this);KickProvider.prototype.__init7.call(this); }
   __init() {this.maxConcurrentJob = 3}
  __init2() {this.identifier = 'kick'}
  __init3() {this.name = 'Kick'}
  __init4() {this.isBetweenSteps = false}
  __init5() {this.editor = 'normal' }
  __init6() {this.scopes = ['chat:write', 'user:read', 'channel:read']}
  __init7() {this.dto = KickDto}

  maxLength() {
    return 500; // Kick chat message max length
  }

   generatePKCE() {
    const codeVerifier = randomBytes(64).toString('base64url');
    const challenge = Buffer.from(
      createHash('sha256').update(codeVerifier).digest()
    )
      .toString('base64')
      .replace(/=*$/g, '')
      .replace(/\+/g, '-')
      .replace(/\//g, '_');

    return { codeVerifier, codeChallenge: challenge };
  }

  async refreshToken(refreshToken) {
    const response = await this.fetch('https://id.kick.com/oauth/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: process.env.KICK_CLIENT_ID,
        client_secret: process.env.KICK_SECRET,
        refresh_token: refreshToken,
      }),
    });

    const { access_token, refresh_token, expires_in } = await response.json();

    // Get user info
    const userInfo = await this.getUserInfo(access_token);

    return {
      refreshToken: refresh_token,
      expiresIn: expires_in,
      accessToken: access_token,
      id: userInfo.id,
      name: userInfo.name,
      picture: userInfo.picture || '',
      username: userInfo.username,
    };
  }

  async generateAuthUrl() {
    const state = makeSecureId(32);
    const { codeVerifier, codeChallenge } = this.generatePKCE();

    const redirectUri = `${process.env.FRONTEND_URL}/integrations/social/kick`;

    const url =
      `https://id.kick.com/oauth/authorize` +
      `?response_type=code` +
      `&client_id=${process.env.KICK_CLIENT_ID}` +
      `&redirect_uri=${encodeURIComponent(redirectUri)}` +
      `&scope=${encodeURIComponent(this.scopes.join(' '))}` +
      `&state=${state}` +
      `&code_challenge=${codeChallenge}` +
      `&code_challenge_method=S256`;

    return {
      url,
      codeVerifier,
      state,
    };
  }

  async authenticate(params



) {
    const redirectUri = `${process.env.FRONTEND_URL}/integrations/social/kick${
      params.refresh ? `?refresh=${params.refresh}` : ''
    }`;

    const tokenResponse = await this.fetch('https://id.kick.com/oauth/token', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: process.env.KICK_CLIENT_ID,
        client_secret: process.env.KICK_SECRET,
        redirect_uri: redirectUri,
        code: params.code,
        code_verifier: params.codeVerifier,
      }),
    });

    const { access_token, refresh_token, expires_in, scope } =
      await tokenResponse.json();

    // Get user info
    const userInfo = await this.getUserInfo(access_token);

    return {
      id: userInfo.id,
      name: userInfo.name,
      accessToken: access_token,
      refreshToken: refresh_token,
      expiresIn: expires_in,
      picture: userInfo.picture || '',
      username: userInfo.username,
    };
  }

   async getUserInfo(
    accessToken
  ) {
    // Use token introspect to get basic info, then fetch user details
    // Try to get full user info from the API
    const userResponse = await fetch('https://api.kick.com/public/v1/users', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    const userData = await userResponse.json();
    const user = _optionalChain([userData, 'access', _ => _.data, 'optionalAccess', _2 => _2[0]]) || userData.data;
    return {
      id: String(user.user_id || user.id),
      name: user.name,
      username: user.name,
      picture: user.profile_picture || '',
    };
  }

  async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const [firstPost] = postDetails;

    // Post chat message to Kick
    // Note: Kick chat doesn't support media attachments directly in messages
    const response = await this.fetch('https://api.kick.com/public/v1/chat', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'user',
        content: firstPost.message.substring(0, 500), // Ensure max length
        broadcaster_user_id: parseInt(id, 10),
      }),
    });

    const data = await response.json();

    return [
      {
        id: firstPost.id,
        postId: _optionalChain([data, 'access', _3 => _3.data, 'optionalAccess', _4 => _4.message_id]) || data.message_id || makeId(10),
        releaseURL: `https://kick.com/${integration.profile || 'channel'}`,
        status: _optionalChain([data, 'access', _5 => _5.data, 'optionalAccess', _6 => _6.is_sent]) || data.is_sent ? 'posted' : 'error',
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

    // Kick supports reply_to_message_id for replies
    const response = await this.fetch('https://api.kick.com/public/v1/chat', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        type: 'user',
        content: commentPost.message.substring(0, 500),
        broadcaster_user_id: parseInt(id, 10),
        reply_to_message_id: lastCommentId || postId,
      }),
    });

    const data = await response.json();

    return [
      {
        id: commentPost.id,
        postId: _optionalChain([data, 'access', _7 => _7.data, 'optionalAccess', _8 => _8.message_id]) || data.message_id || makeId(10),
        releaseURL: `https://kick.com/${integration.profile || 'channel'}`,
        status: _optionalChain([data, 'access', _9 => _9.data, 'optionalAccess', _10 => _10.is_sent]) || data.is_sent ? 'posted' : 'error',
      },
    ];
  }
}
