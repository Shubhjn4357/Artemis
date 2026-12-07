 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }





import { SocialAbstract } from '@gitroom/nestjs-libraries/integrations/social.abstract';
import dayjs from 'dayjs';

import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { MediumSettingsDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/medium.settings.dto';


export class MediumProvider extends SocialAbstract  {constructor(...args) { super(...args); MediumProvider.prototype.__init.call(this);MediumProvider.prototype.__init2.call(this);MediumProvider.prototype.__init3.call(this);MediumProvider.prototype.__init4.call(this);MediumProvider.prototype.__init5.call(this);MediumProvider.prototype.__init6.call(this);MediumProvider.prototype.__init7.call(this); }
   __init() {this.maxConcurrentJob = 3} // Medium has lenient publishing limits
  __init2() {this.identifier = 'medium'}
  __init3() {this.name = 'Medium'}
  __init4() {this.isBetweenSteps = false}
  __init5() {this.scopes = [] }
  __init6() {this.editor = 'markdown' }
  __init7() {this.dto = MediumSettingsDto}
  maxLength() {
    return 100000;
  }

  async generateAuthUrl() {
    const state = makeSecureId(6);
    return {
      url: state,
      codeVerifier: makeSecureId(10),
      state,
    };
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

  async customFields() {
    return [
      {
        key: 'apiKey',
        label: 'API key',
        validation: `/^.{3,}$/`,
        type: 'password' ,
      },
    ];
  }

  async authenticate(params



) {
    const body = JSON.parse(Buffer.from(params.code, 'base64').toString());
    try {
      const {
        data: { name, id, imageUrl, username },
      } = await (
        await fetch('https://api.medium.com/v1/me', {
          headers: {
            Authorization: `Bearer ${body.apiKey}`,
          },
        })
      ).json();

      return {
        refreshToken: '',
        expiresIn: dayjs().add(100, 'years').unix() - dayjs().unix(),
        accessToken: body.apiKey,
        id,
        name,
        picture: imageUrl || '',
        username,
      };
    } catch (err) {
      return 'Invalid credentials';
    }
  }

  @Tool({ description: 'List of publications', dataSchema: [] })
  async publications(accessToken, _, id) {
    const { data } = await (
      await fetch(`https://api.medium.com/v1/users/${id}/publications`, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })
    ).json();

    return data;
  }

  async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const { settings } = _optionalChain([postDetails, 'optionalAccess', _2 => _2[0]]) || { settings: {} };
    const { data } = await (
      await fetch(
        _optionalChain([settings, 'optionalAccess', _3 => _3.publication])
          ? `https://api.medium.com/v1/publications/${_optionalChain([settings, 'optionalAccess', _4 => _4.publication])}/posts`
          : `https://api.medium.com/v1/users/${id}/posts`,
        {
          method: 'POST',
          body: JSON.stringify({
            title: settings.title,
            contentFormat: 'markdown',
            content: _optionalChain([postDetails, 'optionalAccess', _5 => _5[0], 'access', _6 => _6.message]),
            ...(settings.canonical ? { canonicalUrl: settings.canonical } : {}),
            ...(_optionalChain([settings, 'optionalAccess', _7 => _7.tags, 'optionalAccess', _8 => _8.length])
              ? { tags: _optionalChain([settings, 'optionalAccess', _9 => _9.tags, 'optionalAccess', _10 => _10.map, 'call', _11 => _11((p) => p.value)]) }
              : {}),
            publishStatus: _optionalChain([settings, 'optionalAccess', _12 => _12.publication]) ? 'draft' : 'public',
          }),
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      )
    ).json();

    return [
      {
        id: _optionalChain([postDetails, 'optionalAccess', _13 => _13[0], 'access', _14 => _14.id]),
        status: 'completed',
        postId: data.id,
        releaseURL: data.url,
      },
    ];
  }
}
