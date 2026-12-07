 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { createHash, randomBytes } from 'crypto';







import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { timer } from '@gitroom/helpers/utils/timer';
import {
  BadBody,
  SocialAbstract,
} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { getSsrfSafeDispatcher } from '@gitroom/nestjs-libraries/dtos/webhooks/ssrf.safe.dispatcher';
import { WhopDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/whop.dto';



export class WhopProvider extends SocialAbstract  {constructor(...args) { super(...args); WhopProvider.prototype.__init.call(this);WhopProvider.prototype.__init2.call(this);WhopProvider.prototype.__init3.call(this);WhopProvider.prototype.__init4.call(this);WhopProvider.prototype.__init5.call(this);WhopProvider.prototype.__init6.call(this);WhopProvider.prototype.__init7.call(this);WhopProvider.prototype.__init8.call(this);WhopProvider.prototype.__init9.call(this); }
   __init() {this.maxConcurrentJob = 3} // Whop limits are per token
  __init2() {this.identifier = 'whop'}
  __init3() {this.name = 'Whop'}
  __init4() {this.isBetweenSteps = false}
  __init5() {this.scopes = ['openid', 'profile', 'email', 'forum:post:create', 'forum:read', 'company:basic:read']}
  __init6() {this.refreshCron = false}
  __init7() {this.editor = 'markdown' }
  __init8() {this.dto = WhopDto}
  __init9() {this.toolTip = 'Schedule posts to forums'}

  maxLength() {
    return 50000;
  }

   generateCodeChallenge(codeVerifier) {
    return createHash('sha256').update(codeVerifier).digest('base64url');
  }

   handleErrors(
    body
  )

 {
    if (body.includes('invalid_grant')) {
      return {
        type: 'refresh-token' ,
        value: 'Invalid token, please re-authenticate',
      };
    }

    if (body.includes('insufficient_scope')) {
      return {
        type: 'refresh-token' ,
        value:
          'Insufficient permissions, please re-authenticate with required scopes',
      };
    }

    if (body.includes('invalid_request')) {
      return {
        type: 'bad-body' ,
        value: 'Invalid request parameters',
      };
    }

    if (body.includes('not_found')) {
      return {
        type: 'bad-body' ,
        value: 'Forum or experience not found',
      };
    }

    return undefined;
  }

  async refreshToken(refreshToken) {
    const response = await (
      await fetch('https://api.whop.com/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'refresh_token',
          refresh_token: refreshToken,
          client_id: process.env.WHOP_CLIENT_ID,
        }),
      })
    ).json();

    const userInfo = await (
      await fetch('https://api.whop.com/oauth/userinfo', {
        headers: { Authorization: `Bearer ${response.access_token}` },
      })
    ).json();

    return {
      id: userInfo.sub,
      name: userInfo.name || userInfo.preferred_username || '',
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      expiresIn: response.expires_in || 3600,
      picture: userInfo.picture || '',
      username: userInfo.preferred_username || '',
    };
  }

  async generateAuthUrl() {
    const state = makeSecureId(6);
    const codeVerifier = randomBytes(32).toString('base64url');
    const codeChallenge = this.generateCodeChallenge(codeVerifier);
    const nonce = makeSecureId(16);

    return {
      url:
        'https://api.whop.com/oauth/authorize' +
        `?response_type=code` +
        `&client_id=${process.env.WHOP_CLIENT_ID}` +
        `&redirect_uri=${encodeURIComponent(
          `${process.env.FRONTEND_URL}/integrations/social/whop`
        )}` +
        `&scope=${encodeURIComponent(this.scopes.join(' '))}` +
        `&state=${state}` +
        `&nonce=${nonce}` +
        `&code_challenge=${codeChallenge}` +
        `&code_challenge_method=S256`,
      codeVerifier,
      state,
    };
  }

  async authenticate(params



) {
    const redirectUri = `${process.env.FRONTEND_URL}/integrations/social/whop${
      params.refresh ? `?refresh=${params.refresh}` : ''
    }`;

    const tokenResponse = await (
      await fetch('https://api.whop.com/oauth/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'authorization_code',
          code: params.code,
          redirect_uri: redirectUri,
          client_id: process.env.WHOP_CLIENT_ID,
          code_verifier: params.codeVerifier,
        }),
      })
    ).json();

    if (tokenResponse.error) {
      return `Authentication failed: ${
        tokenResponse.error_description || tokenResponse.error
      }`;
    }

    const userInfo = await (
      await fetch('https://api.whop.com/oauth/userinfo', {
        headers: { Authorization: `Bearer ${tokenResponse.access_token}` },
      })
    ).json();

    return {
      id: userInfo.sub,
      name: userInfo.name || userInfo.preferred_username || '',
      accessToken: tokenResponse.access_token,
      refreshToken: tokenResponse.refresh_token,
      expiresIn: tokenResponse.expires_in || 3600,
      picture: userInfo.picture || '',
      username: userInfo.preferred_username || '',
    };
  }

  @Tool({ description: 'Companies', dataSchema: [] })
  async companies(accessToken, params, id) {
    try {
      const response = await fetch(
        'https://api.whop.com/api/v1/companies?first=50',
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      const { data } = await response.json();

      return (data || []).map((company) => ({
        id: company.id,
        name: company.title,
      }));
    } catch (e) {
      return [];
    }
  }

  @Tool({ description: 'Experiences', dataSchema: [] })
  async experiences(accessToken, params, id) {
    try {
      if (!_optionalChain([params, 'optionalAccess', _ => _.id])) return [];

      const response = await fetch(
        `https://api.whop.com/api/v1/forums?company_id=${params.id}&first=50`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      const { data } = await response.json();

      return (data || []).map((forum) => ({
        id: _optionalChain([forum, 'access', _2 => _2.experience, 'optionalAccess', _3 => _3.id]) || forum.id,
        name: _optionalChain([forum, 'access', _4 => _4.experience, 'optionalAccess', _5 => _5.name]) || forum.id,
      }));
    } catch (e2) {
      return [];
    }
  }

   async uploadMediaToWhop(
    media,
    accessToken
  ) {
    if (!media || media.length === 0) return [];

    const attachments = [];

    for (const item of media) {
      // The size comes from a HEAD request; the PUT below streams the bytes
      // so the file is never buffered in memory (it used to stay resident
      // through the whole ~9 minute status poll).
      const headResponse = await fetch(item.path, {
        method: 'HEAD',
        // identity encoding so content-length matches the bytes the GET streams
        headers: { 'accept-encoding': 'identity' },
        // @ts-ignore - undici-only option; blocks SSRF to internal IPs
        dispatcher: getSsrfSafeDispatcher(),
      });
      const contentLength = Number(
        headResponse.headers.get('content-length') || 0
      );
      if (!headResponse.ok || !contentLength) {
        // A permanent condition - fail fast instead of letting Temporal retry
        throw new BadBody(
          this.identifier,
          '{}',
          '{}',
          'Could not determine the media size for upload'
        );
      }
      const fileName = item.path.split('/').pop() || 'file';

      const createFileResponse = await (
        await this.fetch(
          'https://api.whop.com/api/v1/files',
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              filename: fileName,
            }),
          },
          'create file record'
        )
      ).json();

      if (createFileResponse.upload_url) {
        const fileResponse = await fetch(item.path, {
          headers: { 'accept-encoding': 'identity' },
          // @ts-ignore - undici-only option; blocks SSRF to internal IPs
          dispatcher: getSsrfSafeDispatcher(),
        });
        if (!fileResponse.ok || !fileResponse.body) {
          throw new Error(`Failed to fetch media: ${fileResponse.statusText}`);
        }
        const uploadResponse = await fetch(createFileResponse.upload_url, {
          method: 'PUT',
          headers: {
            // Whop's own upload_headers win if they ever include a length.
            'Content-Length': String(contentLength),
            ...(createFileResponse.upload_headers || {}),
          },
          body: fileResponse.body,
          // Required by undici when streaming a request body.
          duplex: 'half',
        } );
        // A rejected PUT leaves the file pending forever - fail fast instead
        // of burning the ~9 minute status poll below.
        if (!uploadResponse.ok) {
          throw new BadBody(
            this.identifier,
            await uploadResponse.text().catch(() => '{}'),
            '{}',
            'Failed to upload the media file'
          );
        }

        let uploadStatus = 'pending';
        let attempts = 0;
        const maxAttempts = 108; // ~9 minutes at 5s interval
        while (uploadStatus !== 'ready') {
          if (attempts++ >= maxAttempts) {
            throw new Error('File upload timed out');
          }

          const fileStatus = await (
            await this.fetch(
              `https://api.whop.com/api/v1/files/${createFileResponse.id}`,
              {
                headers: {
                  Authorization: `Bearer ${accessToken}`,
                },
              },
              'check file status',
              0,
              true
            )
          ).json();
          uploadStatus = fileStatus.upload_status;
          if (uploadStatus === 'failed') {
            throw new Error('File upload failed');
          }
          if (uploadStatus !== 'ready') {
            await timer(5000);
          }
        }
      }

      attachments.push({ id: createFileResponse.id });
    }

    return attachments;
  }

  async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const [post] = postDetails;

    const attachments = await this.uploadMediaToWhop(
      post.media || [],
      accessToken
    );

    const data = await (
      await this.fetch(
        'https://api.whop.com/api/v1/forum_posts',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            experience_id: post.settings.experience,
            content: post.message,
            ...(post.settings.title ? { title: post.settings.title } : {}),
            ...(attachments.length ? { attachments } : {}),
          }),
        },
        'create forum post'
      )
    ).json();

    return [
      {
        id: post.id,
        postId: data.id,
        releaseURL: `https://whop.com/experiences/${post.settings.experience}/${data.id}`,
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
    const [post] = postDetails;
    const replyToId = lastCommentId || postId;

    const attachments = await this.uploadMediaToWhop(
      post.media || [],
      accessToken
    );

    const data = await (
      await this.fetch(
        'https://api.whop.com/api/v1/forum_posts',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            experience_id: post.settings.experience,
            content: post.message,
            parent_id: replyToId,
            ...(attachments.length ? { attachments } : {}),
          }),
        },
        'create comment'
      )
    ).json();

    return [
      {
        id: post.id,
        postId: data.id,
        releaseURL: `https://whop.com/experiences/${post.settings.experience}/${postId}`,
        status: 'success',
      },
    ];
  }
}
