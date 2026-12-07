 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }





import { makeId } from '@gitroom/nestjs-libraries/services/make.is';
import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { SocialAbstract } from '@gitroom/nestjs-libraries/integrations/social.abstract';
import dayjs from 'dayjs';

import { MeweDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/mewe.dto';

import { hasExtension } from '@gitroom/helpers/utils/has.extension';
import { getSsrfSafeDispatcher } from '@gitroom/nestjs-libraries/dtos/webhooks/ssrf.safe.dispatcher';

export class MeweProvider extends SocialAbstract  {constructor(...args) { super(...args); MeweProvider.prototype.__init.call(this);MeweProvider.prototype.__init2.call(this);MeweProvider.prototype.__init3.call(this);MeweProvider.prototype.__init4.call(this);MeweProvider.prototype.__init5.call(this);MeweProvider.prototype.__init6.call(this); }
  __init() {this.identifier = 'mewe'}
  __init2() {this.name = 'MeWe'}
  __init3() {this.isBetweenSteps = false}
  __init4() {this.scopes = [] }
  __init5() {this.editor = 'normal' }
  __init6() {this.dto = MeweDto}

   get meweHost() {
    return process.env.MEWE_HOST || 'https://mewe.com';
  }

   authHeaders(apiToken) {
    return {
      'X-App-Id': process.env.MEWE_APP_ID,
      'X-Api-Key': process.env.MEWE_API_KEY,
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    };
  }

  maxLength() {
    return 63206;
  }

   handleErrors(
    body
  )

 {
    if (body.indexOf('Unauthorized') > -1) {
      return {
        type: 'refresh-token' ,
        value: 'Access token expired, please re-authenticate',
      };
    }

    if (body.indexOf('Enhance Your Calm') > -1 || body.indexOf('420') > -1) {
      return {
        type: 'retry' ,
        value: 'Rate limited, retrying...',
      };
    }

    if (body.indexOf('Forbidden') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Insufficient permissions for this action',
      };
    }

    return undefined;
  }

  async refreshToken(refreshToken) {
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
        `${this.meweHost}/login` +
        `?client_id=${process.env.MEWE_APP_ID}` +
        `&redirect_uri=${encodeURIComponent(
          `${process.env.FRONTEND_URL}/integrations/social/mewe`
        )}` +
        `&state=${state}`,
      codeVerifier: makeSecureId(10),
      state,
    };
  }

  async authenticate(params



) {
    const loginRequestToken = params.code;

    if (!loginRequestToken) {
      return 'No login request token received. Please try again.';
    }

    try {
      // Exchange loginRequestToken for apiToken
      const tokenResponse = await fetch(
        `${this.meweHost}/api/dev/token?loginRequestToken=${loginRequestToken}`,
        {
          method: 'GET',
          headers: {
            'X-App-Id': process.env.MEWE_APP_ID,
            'X-Api-Key': process.env.MEWE_API_KEY,
          },
        }
      );

      if (!tokenResponse.ok) {
        return 'Failed to exchange token. Please try again.';
      }

      const tokenData = await tokenResponse.json();

      if (tokenData.pending) {
        return 'Login request is still pending. Please approve on MeWe and try again.';
      }

      if (!tokenData.apiToken) {
        return 'No API token received. Please try again.';
      }

      const apiToken = tokenData.apiToken;
      const expiresAt = tokenData.expiresAt;

      // Fetch user profile
      const profileResponse = await fetch(`${this.meweHost}/api/dev/me`, {
        method: 'GET',
        headers: this.authHeaders(apiToken),
      });

      if (!profileResponse.ok) {
        return 'Failed to fetch MeWe profile.';
      }

      const profile = await profileResponse.json();

      const expiresIn = expiresAt
        ? dayjs(expiresAt).unix() - dayjs().unix()
        : dayjs().add(30, 'days').unix() - dayjs().unix();

      return {
        id: profile.userId,
        name:
          profile.name ||
          `${profile.firstName || ''} ${profile.lastName || ''}`.trim(),
        accessToken: apiToken,
        refreshToken: '',
        expiresIn,
        picture: '',
        username: profile.handle || '',
      };
    } catch (e) {
      console.log(e);
      return 'MeWe authentication failed. Please try again.';
    }
  }

  @Tool({ description: 'Groups', dataSchema: [] })
  async groups(
    accessToken,
    params,
    id,
    integration
  ) {
    try {
      const allGroups = [];
      let nextUrl = `${this.meweHost}/api/dev/groups`;

      while (nextUrl) {
        const response = await fetch(nextUrl, {
          method: 'GET',
          headers: this.authHeaders(accessToken),
        });

        if (!response.ok) break;

        const data = await response.json();
        allGroups.push(...(data.groups || []));
        nextUrl = data.nextPage ? `${this.meweHost}${data.nextPage}` : null;
      }

      return allGroups.map((group) => ({
        id: String(group.groupId),
        name: group.name,
      }));
    } catch (err) {
      return [];
    }
  }

   async uploadPhoto(
    accessToken,
    mediaPath
  ) {
    const mediaResponse = await fetch(mediaPath, {
      // @ts-ignore - undici-only option; blocks SSRF to internal IPs
      dispatcher: getSsrfSafeDispatcher(),
    });
    const blob = await mediaResponse.blob();
    const fileName = mediaPath.split('/').pop() || 'photo.jpg';

    const form = new FormData();
    form.append('file', blob, fileName);

    const uploadResponse = await fetch(
      `${this.meweHost}/api/dev/photo/upload`,
      {
        method: 'POST',
        headers: {
          'X-App-Id': process.env.MEWE_APP_ID,
          'X-Api-Key': process.env.MEWE_API_KEY,
          Authorization: `Bearer ${accessToken}`,
        },
        body: form,
      }
    );

    if (!uploadResponse.ok) {
      const errorText = await uploadResponse.text();
      throw new Error(`Photo upload failed: ${errorText}`);
    }

    const uploadData = await uploadResponse.json();
    return uploadData.id;
  }

  async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const [firstPost] = postDetails;
    const postType = firstPost.settings.postType || 'group';
    const groupId = firstPost.settings.group;

    // Upload photos if present (exclude videos)
    const imageMedia =
      _optionalChain([firstPost, 'access', _ => _.media, 'optionalAccess', _2 => _2.filter, 'call', _3 => _3((m) => !m.path || !hasExtension(m.path, 'mp4'))]) ||
      [];

    const uploadedPhotoIds = [];
    for (const media of imageMedia) {
      const photoId = await this.uploadPhoto(accessToken, media.path);
      uploadedPhotoIds.push(photoId);
    }

    const postBody = { text: firstPost.message };
    if (uploadedPhotoIds.length > 0) {
      postBody.uploadedPhotoIds = uploadedPhotoIds;
    }

    const postUrl =
      postType === 'timeline'
        ? `${this.meweHost}/api/dev/me/post`
        : `${this.meweHost}/api/dev/group/${groupId}/post`;

    // MeWe post endpoint may return 204 (no content), so use raw fetch
    const postResponse = await fetch(postUrl, {
      method: 'POST',
      headers: this.authHeaders(accessToken),
      body: JSON.stringify(postBody),
    });

    if (!postResponse.ok) {
      const errorText = await postResponse.text();
      const handleError = this.handleErrors(errorText);
      if (handleError) {
        throw new Error(handleError.value);
      }
      throw new Error('Failed to create MeWe post');
    }

    const postId = makeId(12);

    const releaseURL = postType === 'timeline' ? `https://mewe.com/${integration.profile}/posts` : `https://mewe.com/group/${firstPost.settings.group}`;

    return [
      {
        id: firstPost.id,
        postId,
        releaseURL,
        status: 'success',
      },
    ];
  }
}
