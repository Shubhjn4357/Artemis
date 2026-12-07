 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }






import { SocialAbstract } from '@gitroom/nestjs-libraries/integrations/social.abstract';
import dayjs from 'dayjs';

import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { DevToSettingsDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/dev.to.settings.dto';


export class DevToProvider extends SocialAbstract  {constructor(...args) { super(...args); DevToProvider.prototype.__init.call(this);DevToProvider.prototype.__init2.call(this);DevToProvider.prototype.__init3.call(this);DevToProvider.prototype.__init4.call(this);DevToProvider.prototype.__init5.call(this);DevToProvider.prototype.__init6.call(this);DevToProvider.prototype.__init7.call(this); }
   __init() {this.maxConcurrentJob = 3} // Dev.to has moderate publishing limits
  __init2() {this.identifier = 'devto'}
  __init3() {this.name = 'Dev.to'}
  __init4() {this.isBetweenSteps = false}
  __init5() {this.editor = 'markdown' }
  __init6() {this.scopes = [] }
  maxLength() {
    return 100000;
  }
  __init7() {this.dto = DevToSettingsDto}

  async generateAuthUrl() {
    const state = makeSecureId(6);
    return {
      url: state,
      codeVerifier: makeSecureId(10),
      state,
    };
  }

   handleErrors(body) {
    if (body.indexOf('Canonical url has already been taken') > -1) {
      return {
        type: 'bad-body' ,
        value: 'Canonical URL already exists',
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
      const { name, id, profile_image, username } = await (
        await fetch('https://dev.to/api/users/me', {
          headers: {
            'api-key': body.apiKey,
          },
        })
      ).json();

      return {
        refreshToken: '',
        expiresIn: dayjs().add(100, 'years').unix() - dayjs().unix(),
        accessToken: body.apiKey,
        id,
        name,
        picture: profile_image || '',
        username,
      };
    } catch (err) {
      return 'Invalid credentials';
    }
  }

  @Tool({ description: 'Tag list', dataSchema: [] })
  async tags(token) {
    const tags = await (
      await fetch('https://dev.to/api/tags?per_page=1000&page=1', {
        headers: {
          'api-key': token,
        },
      })
    ).json();

    return tags.map((p) => ({ value: p.id, label: p.name }));
  }

  @Tool({ description: 'Organization list', dataSchema: [] })
  async organizations(token) {
    const orgs = await (
      await fetch('https://dev.to/api/articles/me/all?per_page=1000', {
        headers: {
          'api-key': token,
        },
      })
    ).json();

    const allOrgs = [
      ...new Set(
        orgs
          .flatMap((org) => _optionalChain([org, 'optionalAccess', _ => _.organization, 'optionalAccess', _2 => _2.username]))
          .filter((f) => f)
      ),
    ] ;
    const fullDetails = await Promise.all(
      allOrgs.map(async (org) => {
        return (
          await fetch(`https://dev.to/api/organizations/${org}`, {
            headers: {
              'api-key': token,
            },
          })
        ).json();
      })
    );

    return fullDetails.map((org) => ({
      id: org.id,
      name: org.name,
      username: org.username,
    }));
  }

  async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const { settings } = _optionalChain([postDetails, 'optionalAccess', _3 => _3[0]]) || { settings: {} };
    const { id: postId, url } = await (
      await this.fetch(`https://dev.to/api/articles`, {
        method: 'POST',
        body: JSON.stringify({
          article: {
            title: settings.title,
            body_markdown: _optionalChain([postDetails, 'optionalAccess', _4 => _4[0], 'access', _5 => _5.message]),
            published: true,
            ...(_optionalChain([settings, 'optionalAccess', _6 => _6.main_image, 'optionalAccess', _7 => _7.path])
              ? { main_image: _optionalChain([settings, 'optionalAccess', _8 => _8.main_image, 'optionalAccess', _9 => _9.path]) }
              : {}),
            tags: _optionalChain([settings, 'optionalAccess', _10 => _10.tags, 'optionalAccess', _11 => _11.map, 'call', _12 => _12((t) => t.label)]),
            organization_id: settings.organization,
            ...(settings.canonical
              ? { canonical_url: settings.canonical }
              : {}),
          },
        }),
        headers: {
          'Content-Type': 'application/json',
          'api-key': accessToken,
        },
      })
    ).json();

    return [
      {
        id: _optionalChain([postDetails, 'optionalAccess', _13 => _13[0], 'access', _14 => _14.id]),
        status: 'completed',
        postId: String(postId),
        releaseURL: url,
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
      // Lifetime totals of a single article, only available to its author
      const data = await (
        await fetch(
          `https://dev.to/api/analytics/totals?article_id=${encodeURIComponent(
            postId
          )}`,
          {
            headers: {
              'api-key': accessToken,
            },
          }
        )
      ).json();

      if (!data || data.error) {
        return [];
      }

      const result = [];

      if (_optionalChain([data, 'access', _15 => _15.page_views, 'optionalAccess', _16 => _16.total]) !== undefined) {
        result.push({
          label: 'Views',
          percentageChange: 0,
          data: [{ total: String(data.page_views.total), date: today }],
        });
      }

      // reactions.total includes bookmarks (readinglist), the article page doesn't
      if (_optionalChain([data, 'access', _17 => _17.reactions, 'optionalAccess', _18 => _18.total]) !== undefined) {
        result.push({
          label: 'Reactions',
          percentageChange: 0,
          data: [
            {
              total: String(
                data.reactions.total - (data.reactions.readinglist || 0)
              ),
              date: today,
            },
          ],
        });
      }

      if (_optionalChain([data, 'access', _19 => _19.reactions, 'optionalAccess', _20 => _20.readinglist]) !== undefined) {
        result.push({
          label: 'Bookmarks',
          percentageChange: 0,
          data: [{ total: String(data.reactions.readinglist), date: today }],
        });
      }

      if (_optionalChain([data, 'access', _21 => _21.comments, 'optionalAccess', _22 => _22.total]) !== undefined) {
        result.push({
          label: 'Comments',
          percentageChange: 0,
          data: [{ total: String(data.comments.total), date: today }],
        });
      }

      return result;
    } catch (err) {
      console.error(
        'Error fetching Dev.to post analytics:',
        _optionalChain([err, 'optionalAccess', _23 => _23.cause, 'optionalAccess', _24 => _24.code]) || _optionalChain([err, 'optionalAccess', _25 => _25.message]) || err
      );
      return [];
    }
  }
}
