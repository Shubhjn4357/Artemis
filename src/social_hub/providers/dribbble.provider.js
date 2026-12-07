 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }






import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import FormData from 'form-data';
import {
  BadBody,
  SocialAbstract,

} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { DribbbleDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/dribbble.dto';
import mime from 'mime-types';



export class DribbbleProvider extends SocialAbstract  {constructor(...args) { super(...args); DribbbleProvider.prototype.__init.call(this);DribbbleProvider.prototype.__init2.call(this);DribbbleProvider.prototype.__init3.call(this);DribbbleProvider.prototype.__init4.call(this);DribbbleProvider.prototype.__init5.call(this);DribbbleProvider.prototype.__init6.call(this);DribbbleProvider.prototype.__init7.call(this); }
   __init() {this.maxConcurrentJob = 3} // Dribbble has moderate API limits
  __init2() {this.identifier = 'dribbble'}
  __init3() {this.name = 'Dribbble'}
  __init4() {this.isBetweenSteps = false}
  __init5() {this.scopes = ['public', 'upload']}
  __init6() {this.editor = 'normal' }
  maxLength() {
    return 40000;
  }
  __init7() {this.dto = DribbbleDto}

   async checkValidity([firstItem])

 {
    const isMp4 = _optionalChain([firstItem, 'optionalAccess', _ => _.find, 'call', _2 => _2(
      (item) => (_nullishCoalesce(_optionalChain([item, 'optionalAccess', _3 => _3.path, 'optionalAccess', _4 => _4.indexOf, 'optionalCall', _5 => _5('mp4')]), () => ( -1))) > -1
    )]);
    if (_optionalChain([firstItem, 'optionalAccess', _6 => _6.length]) !== 1) {
      return 'Requires one item';
    }
    if (isMp4) {
      return 'Does not support mp4 files';
    }
    const details = await this.getImageDimensions(_optionalChain([firstItem, 'optionalAccess', _7 => _7[0], 'optionalAccess', _8 => _8.path]));
    if (
      (_optionalChain([details, 'optionalAccess', _9 => _9.width]) === 400 && _optionalChain([details, 'optionalAccess', _10 => _10.height]) === 300) ||
      (_optionalChain([details, 'optionalAccess', _11 => _11.width]) === 800 && _optionalChain([details, 'optionalAccess', _12 => _12.height]) === 600)
    ) {
      return true;
    }
    return 'Invalid image size. Requires 400x300 or 800x600 px images.';
  }

  async refreshToken(refreshToken) {
    const { access_token, expires_in } = await (
      await this.fetch('https://api-sandbox.pinterest.com/v5/oauth/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${Buffer.from(
            `${process.env.PINTEREST_CLIENT_ID}:${process.env.PINTEREST_CLIENT_SECRET}`
          ).toString('base64')}`,
        },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: refreshToken,
          scope: `${this.scopes.join(',')}`,
          redirect_uri: `${process.env.FRONTEND_URL}/integrations/social/pinterest`,
        }),
      })
    ).json();

    const { id, profile_image, username } = await (
      await this.fetch('https://api-sandbox.pinterest.com/v5/user_account', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${access_token}`,
        },
      })
    ).json();

    return {
      id: id,
      name: username,
      accessToken: access_token,
      refreshToken: refreshToken,
      expiresIn: expires_in,
      picture: profile_image || '',
      username,
    };
  }

  @Tool({ description: 'Teams list', dataSchema: [] })
  async teams(accessToken) {
    const { teams } = await (
      await this.fetch('https://api.dribbble.com/v2/user', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })
    ).json();

    return (
      _optionalChain([teams, 'optionalAccess', _13 => _13.map, 'call', _14 => _14((team) => ({
        id: team.id,
        name: team.name,
      }))]) || []
    );
  }

  async generateAuthUrl() {
    const state = makeSecureId(6);
    return {
      url: `https://dribbble.com/oauth/authorize?client_id=${
        process.env.DRIBBBLE_CLIENT_ID
      }&redirect_uri=${encodeURIComponent(
        `${process.env.FRONTEND_URL}/integrations/social/dribbble`
      )}&response_type=code&scope=${this.scopes.join('+')}&state=${state}`,
      codeVerifier: makeSecureId(10),
      state,
    };
  }

  async authenticate(params



) {
    const { access_token, scope } = await (
      await this.fetch(
        `https://dribbble.com/oauth/token?client_id=${process.env.DRIBBBLE_CLIENT_ID}&client_secret=${process.env.DRIBBBLE_CLIENT_SECRET}&code=${params.code}&redirect_uri=${process.env.FRONTEND_URL}/integrations/social/dribbble`,
        {
          method: 'POST',
        }
      )
    ).json();

    this.checkScopes(this.scopes, scope);

    const { id, name, avatar_url, login } = await (
      await this.fetch('https://api.dribbble.com/v2/user', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${access_token}`,
        },
      })
    ).json();

    return {
      id: id,
      name,
      accessToken: access_token,
      refreshToken: '',
      expiresIn: 999999999,
      picture: avatar_url,
      username: login,
    };
  }

  async post(
    id,
    accessToken,
    postDetails
  ) {
    const { data, status } = await this.getSsrfSafeAxios().get(
      _optionalChain([postDetails, 'optionalAccess', _15 => _15[0], 'optionalAccess', _16 => _16.media, 'optionalAccess', _17 => _17[0], 'optionalAccess', _18 => _18.path]),
      {
        responseType: 'stream',
      }
    );

    const slash = _optionalChain([postDetails, 'optionalAccess', _19 => _19[0], 'optionalAccess', _20 => _20.media, 'optionalAccess', _21 => _21[0], 'optionalAccess', _22 => _22.path, 'access', _23 => _23.split, 'call', _24 => _24('/'), 'access', _25 => _25.at, 'call', _26 => _26(-1)]);

    const formData = new FormData();
    formData.append('image', data, {
      filename: slash,
      contentType: mime.lookup(slash) || '',
    });

    formData.append('title', postDetails[0].settings.title);
    formData.append('description', postDetails[0].message);

    let data2;
    try {
      data2 = await this.getSsrfSafeAxios().post(
        'https://api.dribbble.com/v2/shots',
        formData,
        {
          headers: {
            ...formData.getHeaders(),
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
    } catch (err) {
      const status = _optionalChain([err, 'optionalAccess', _27 => _27.response, 'optionalAccess', _28 => _28.status]);
      if (status >= 400 && status < 500 && status !== 429) {
        throw new BadBody(
          this.identifier,
          JSON.stringify(_nullishCoalesce(_optionalChain([err, 'optionalAccess', _29 => _29.response, 'optionalAccess', _30 => _30.data]), () => ( {}))),
          '{}',
          _optionalChain([err, 'optionalAccess', _31 => _31.response, 'optionalAccess', _32 => _32.data, 'optionalAccess', _33 => _33.message]) ||
            `Dribbble rejected the shot with status ${status}`
        );
      }
      throw err;
    }

    const location = data2.headers['location'];
    const newId = location.split('/').at(-1);

    return [
      {
        id: _optionalChain([postDetails, 'optionalAccess', _34 => _34[0], 'optionalAccess', _35 => _35.id]),
        status: 'completed',
        postId: newId,
        releaseURL: `https://dribbble.com/shots/${newId}`,
      },
    ];
  }

  analytics(
    id,
    accessToken,
    date
  ) {
    return Promise.resolve([]);
  }

  async postAnalytics(
    integrationId,
    accessToken,
    postId,
    date
  ) {
    // Dribbble doesn't provide detailed post-level analytics via their API
    return [];
  }
}
