 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }






import {
  BadBody,
  SocialAbstract,
} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { tags } from '@gitroom/nestjs-libraries/integrations/social/hashnode.tags';
import { jsonToGraphQLQuery } from 'json-to-graphql-query';
import { HashnodeSettingsDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/hashnode.settings.dto';
import dayjs from 'dayjs';

import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';



export class HashnodeProvider extends SocialAbstract  {constructor(...args) { super(...args); HashnodeProvider.prototype.__init.call(this);HashnodeProvider.prototype.__init2.call(this);HashnodeProvider.prototype.__init3.call(this);HashnodeProvider.prototype.__init4.call(this);HashnodeProvider.prototype.__init5.call(this);HashnodeProvider.prototype.__init6.call(this);HashnodeProvider.prototype.__init7.call(this); }
   __init() {this.maxConcurrentJob = 3} // Hashnode has lenient publishing limits
  __init2() {this.identifier = 'hashnode'}
  __init3() {this.name = 'Hashnode'}
  __init4() {this.isBetweenSteps = false}
  __init5() {this.scopes = [] }
  __init6() {this.editor = 'markdown' }
  maxLength() {
    return 10000;
  }
  __init7() {this.dto = HashnodeSettingsDto}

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
        data: {
          me: { name, id, profilePicture, username },
        },
      } = await (
        await fetch('https://gql-beta.hashnode.com', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `${body.apiKey}`,
          },
          body: JSON.stringify({
            query: `
                    query {
                      me {
                        name,
                        id,
                        profilePicture
                        username
                      }
                    }
                `,
          }),
        })
      ).json();

      return {
        refreshToken: '',
        expiresIn: dayjs().add(100, 'years').unix() - dayjs().unix(),
        accessToken: body.apiKey,
        id,
        name,
        picture: profilePicture || '',
        username,
      };
    } catch (err) {
      return 'Invalid credentials';
    }
  }

  @DashboardFunction()
  async tags() {
    return tags.map((tag) => ({ value: tag.objectID, label: tag.name }));
  }

  @Tool({ description: 'Tags', dataSchema: [] })
  tagsList() {
    return tags;
  }

  @Tool({ description: 'Publications', dataSchema: [] })
  async publications(accessToken) {
    const {
      data: {
        me: {
          publications: { edges },
        },
      },
    } = await (
      await fetch('https://gql-beta.hashnode.com', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `${accessToken}`,
        },
        body: JSON.stringify({
          query: `
            query {
              me {
                publications (first: 50) {
                  edges{
                    node {
                      id
                      title
                    }
                  }
                }
              }
            }
                `,
        }),
      })
    ).json();

    return edges.map(
      ({ node: { id, title } }) => ({
        id,
        name: title,
      })
    );
  }

  async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const { settings } = _optionalChain([postDetails, 'optionalAccess', _ => _[0]]) || { settings: {} };
    const query = jsonToGraphQLQuery(
      {
        mutation: {
          publishPost: {
            __args: {
              input: {
                title: settings.title,
                publicationId: settings.publication,
                ...(settings.canonical
                  ? { originalArticleURL: settings.canonical }
                  : {}),
                contentMarkdown: _optionalChain([postDetails, 'optionalAccess', _2 => _2[0], 'access', _3 => _3.message]),
                tags: settings.tags.map((tag) => ({
                  slug: _optionalChain([tags, 'access', _4 => _4.find, 'call', _5 => _5((t) => t.objectID === tag.value), 'optionalAccess', _6 => _6.slug]),
                })),
                ...(settings.subtitle ? { subtitle: settings.subtitle } : {}),
                ...(settings.main_image
                  ? {
                      coverImage: `${
                        _optionalChain([settings, 'optionalAccess', _7 => _7.main_image, 'optionalAccess', _8 => _8.path, 'optionalAccess', _9 => _9.indexOf, 'call', _10 => _10('http')]) === -1
                          ? `${process.env.NEXT_PUBLIC_BACKEND_URL}/${process.env.NEXT_PUBLIC_UPLOAD_STATIC_DIRECTORY}`
                          : ``
                      }${_optionalChain([settings, 'optionalAccess', _11 => _11.main_image, 'optionalAccess', _12 => _12.path])}`,
                    }
                  : {}),
              },
            },
            post: {
              id: true,
              url: true,
            },
          },
        },
      },
      { pretty: true }
    );

    const { data, errors } = await (
      await this.fetch('https://gql-beta.hashnode.com', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `${accessToken}`,
        },
        body: JSON.stringify({
          query,
        }),
      })
    ).json();

    if (_optionalChain([errors, 'optionalAccess', _13 => _13.length]) || !_optionalChain([data, 'optionalAccess', _14 => _14.publishPost, 'optionalAccess', _15 => _15.post])) {
      throw new BadBody(
        this.identifier,
        JSON.stringify(errors || data || {}),
        '{}',
        _optionalChain([errors, 'optionalAccess', _16 => _16[0], 'optionalAccess', _17 => _17.message]) || 'Hashnode could not publish the post'
      );
    }

    const {
      publishPost: {
        post: { id: postId, url },
      },
    } = data;

    return [
      {
        id: _optionalChain([postDetails, 'optionalAccess', _18 => _18[0], 'access', _19 => _19.id]),
        status: 'completed',
        postId: postId,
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
      const query = jsonToGraphQLQuery({
        query: {
          post: {
            __args: { id: postId },
            views: true,
            reactionCount: true,
            responseCount: true,
            replyCount: true,
          },
        },
      });

      const { data } = await (
        await fetch('https://gql-beta.hashnode.com', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `${accessToken}`,
          },
          body: JSON.stringify({ query }),
        })
      ).json();

      const post = _optionalChain([data, 'optionalAccess', _20 => _20.post]);
      if (!post) {
        return [];
      }

      const result = [];

      if (post.views !== undefined && post.views !== null) {
        result.push({
          label: 'Views',
          percentageChange: 0,
          data: [{ total: String(post.views), date: today }],
        });
      }

      if (post.reactionCount !== undefined) {
        result.push({
          label: 'Likes',
          percentageChange: 0,
          data: [{ total: String(post.reactionCount), date: today }],
        });
      }

      if (post.responseCount !== undefined) {
        result.push({
          label: 'Comments',
          percentageChange: 0,
          data: [{ total: String(post.responseCount), date: today }],
        });
      }

      if (post.replyCount !== undefined) {
        result.push({
          label: 'Replies',
          percentageChange: 0,
          data: [{ total: String(post.replyCount), date: today }],
        });
      }

      return result;
    } catch (err) {
      console.error(
        'Error fetching Hashnode post analytics:',
        _optionalChain([err, 'optionalAccess', _21 => _21.cause, 'optionalAccess', _22 => _22.code]) || _optionalChain([err, 'optionalAccess', _23 => _23.message]) || err
      );
      return [];
    }
  }
}
