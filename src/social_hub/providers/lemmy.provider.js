 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }






import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import {
  BadBody,
  RefreshToken,
  SocialAbstract,

} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import dayjs from 'dayjs';

import { AuthService } from '@gitroom/helpers/auth/auth.service';
import { LemmySettingsDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/lemmy.dto';
import { getSsrfSafeDispatcher } from '@gitroom/nestjs-libraries/dtos/webhooks/ssrf.safe.dispatcher';


export class LemmyProvider extends SocialAbstract  {constructor(...args) { super(...args); LemmyProvider.prototype.__init.call(this);LemmyProvider.prototype.__init2.call(this);LemmyProvider.prototype.__init3.call(this);LemmyProvider.prototype.__init4.call(this);LemmyProvider.prototype.__init5.call(this);LemmyProvider.prototype.__init6.call(this);LemmyProvider.prototype.__init7.call(this); }
   __init() {this.maxConcurrentJob = 3} // Lemmy instances typically have moderate limits
  __init2() {this.identifier = 'lemmy'}
  __init3() {this.name = 'Lemmy'}
  __init4() {this.isBetweenSteps = false}
  __init5() {this.scopes = [] }
  __init6() {this.editor = 'normal' }
  maxLength() {
    return 10000;
  }
  __init7() {this.dto = LemmySettingsDto}

   handleErrors(
    body,
    status
  )

 {
    if (body.includes('rate_limit_error')) {
      return {
        type: 'retry',
        value: 'Lemmy rate limit reached, please try again later',
      };
    }

    if (body.includes('not_logged_in') || body.includes('incorrect_login')) {
      return {
        type: 'refresh-token',
        value: 'Lemmy session is no longer valid, please reconnect the channel',
      };
    }

    if (body.includes('site_ban') || body.includes('"error":"banned"')) {
      return {
        type: 'bad-body',
        value: 'This account is banned on the Lemmy instance',
      };
    }

    if (body.includes('couldnt_find_community')) {
      return {
        type: 'bad-body',
        value:
          'The selected Lemmy community no longer exists, please pick another one',
      };
    }

    if (body.includes('blocked_url')) {
      return {
        type: 'bad-body',
        value: 'The Lemmy instance blocks the URL in this post',
      };
    }

    if (body.includes('"error":"deleted"')) {
      return {
        type: 'bad-body',
        value: 'The selected Lemmy community or post was deleted',
      };
    }

    if (body.includes('"error":"locked"')) {
      return {
        type: 'bad-body',
        value: 'This Lemmy post is locked, comments cannot be added',
      };
    }

    return undefined;
  }

   async checkValidity(
    items
  ) {
    const [firstItems] = _nullishCoalesce(items, () => ( []));
    if (
      _optionalChain([firstItems, 'optionalAccess', _ => _.length]) &&
      (_nullishCoalesce(_optionalChain([firstItems, 'optionalAccess', _2 => _2[0], 'optionalAccess', _3 => _3.path, 'optionalAccess', _4 => _4.indexOf, 'optionalCall', _5 => _5('png')]), () => ( -1))) === -1 &&
      (_nullishCoalesce(_optionalChain([firstItems, 'optionalAccess', _6 => _6[0], 'optionalAccess', _7 => _7.path, 'optionalAccess', _8 => _8.indexOf, 'optionalCall', _9 => _9('jpg')]), () => ( -1))) === -1 &&
      (_nullishCoalesce(_optionalChain([firstItems, 'optionalAccess', _10 => _10[0], 'optionalAccess', _11 => _11.path, 'optionalAccess', _12 => _12.indexOf, 'optionalCall', _13 => _13('jpef')]), () => ( -1))) === -1 &&
      (_nullishCoalesce(_optionalChain([firstItems, 'optionalAccess', _14 => _14[0], 'optionalAccess', _15 => _15.path, 'optionalAccess', _16 => _16.indexOf, 'optionalCall', _17 => _17('gif')]), () => ( -1))) === -1
    ) {
      return 'You can set only one picture for a cover';
    }
    return true;
  }

  async customFields() {
    return [
      {
        key: 'service',
        label: 'Service',
        defaultValue: 'https://lemmy.world',
        validation: `/^https?:\\/\\/(www\\.)?[-a-zA-Z0-9@:%._\\+~#=]{1,256}\\.[a-zA-Z0-9()]{1,6}\\b([-a-zA-Z0-9()@:%_\\+.~#?&//=]*)$/`,
        type: 'text' ,
      },
      {
        key: 'identifier',
        label: 'Identifier',
        validation: `/^.{3,}$/`,
        type: 'text' ,
      },
      {
        key: 'password',
        label: 'Password',
        validation: `/^.{3,}$/`,
        type: 'password' ,
      },
    ];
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
      url: state,
      codeVerifier: makeSecureId(10),
      state,
    };
  }

  async authenticate(params



) {
    const body = JSON.parse(Buffer.from(params.code, 'base64').toString());

    const load = await fetch(body.service + '/api/v3/user/login', {
      // @ts-ignore - undici-only option; blocks SSRF to internal IPs
      dispatcher: getSsrfSafeDispatcher(),
      body: JSON.stringify({
        username_or_email: body.identifier,
        password: body.password,
      }),
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (load.status === 401) {
      return 'Invalid credentials';
    }

    const { jwt } = await load.json();

    try {
      const user = await (
        await fetch(body.service + `/api/v3/user?username=${body.identifier}`, {
          // @ts-ignore - undici-only option; blocks SSRF to internal IPs
          dispatcher: getSsrfSafeDispatcher(),
          headers: {
            Authorization: `Bearer ${jwt}`,
          },
        })
      ).json();

      return {
        refreshToken: jwt,
        expiresIn: dayjs().add(100, 'years').unix() - dayjs().unix(),
        accessToken: jwt,
        id: String(user.person_view.person.id),
        name:
          user.person_view.person.display_name ||
          user.person_view.person.name ||
          '',
        picture: _optionalChain([user, 'optionalAccess', _18 => _18.person_view, 'optionalAccess', _19 => _19.person, 'optionalAccess', _20 => _20.avatar]) || '',
        username: body.identifier || '',
      };
    } catch (e) {
      console.log(e);
      return 'Invalid credentials';
    }
  }

   async getJwtAndService(integration) {
    const body = JSON.parse(
      AuthService.fixedDecryption(integration.customInstanceDetails)
    );

    const options = {
      // @ts-ignore - undici-only option; blocks SSRF to internal IPs
      dispatcher: getSsrfSafeDispatcher(),
      body: JSON.stringify({
        username_or_email: body.identifier,
        password: body.password,
      }),
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
    };

    let login;
    try {
      login = await this.fetch(body.service + '/api/v3/user/login', options);
    } catch (err) {
      // The request body holds the stored password, so the failure is rebuilt
      // without it before it reaches the Temporal history and the Errors table.
      const json = _optionalChain([(err ), 'access', _21 => _21.details, 'optionalAccess', _22 => _22[0], 'optionalAccess', _23 => _23.json]) || '{}';
      if (err instanceof BadBody) {
        throw new BadBody(
          this.identifier,
          json,
          {} ,
          err.message || 'Unknown Error'
        );
      }
      if (err instanceof RefreshToken) {
        throw new RefreshToken(
          this.identifier,
          json,
          {} ,
          err.message || 'Unknown Error'
        );
      }
      throw err;
    }

    const { jwt } = await login.json();

    return { jwt, service: body.service };
  }

  async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const [firstPost] = postDetails;
    const { jwt, service } = await this.getJwtAndService(integration);

    const valueArray = [];

    for (const lemmy of firstPost.settings.subreddit) {
      const { post_view } = await (
        await this.fetch(service + '/api/v3/post', {
          // @ts-ignore - undici-only option; blocks SSRF to internal IPs
          dispatcher: getSsrfSafeDispatcher(),
          body: JSON.stringify({
            community_id: +lemmy.value.id,
            name: lemmy.value.title,
            body: firstPost.message,
            ...(lemmy.value.url
              ? {
                  url:
                    lemmy.value.url.indexOf('http') === -1
                      ? `https://${lemmy.value.url}`
                      : lemmy.value.url,
                }
              : {}),
            ...(_optionalChain([firstPost, 'access', _24 => _24.media, 'optionalAccess', _25 => _25.length])
              ? { custom_thumbnail: firstPost.media[0].path }
              : {}),
            nsfw: false,
          }),
          method: 'POST',
          headers: {
            Authorization: `Bearer ${jwt}`,
            'Content-Type': 'application/json',
          },
        })
      ).json();

      valueArray.push({
        postId: post_view.post.id,
        releaseURL: service + '/post/' + post_view.post.id,
        id: firstPost.id,
        status: 'published',
      });
    }

    return [
      {
        id: firstPost.id,
        postId: valueArray.map((p) => String(p.postId)).join(','),
        releaseURL: valueArray.map((p) => p.releaseURL).join(','),
        status: 'published',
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
    const { jwt, service } = await this.getJwtAndService(integration);

    // postId can be comma-separated if posted to multiple communities
    const postIds = postId.split(',');
    const valueArray = [];

    for (const singlePostId of postIds) {
      const { comment_view } = await (
        await this.fetch(service + '/api/v3/comment', {
          // @ts-ignore - undici-only option; blocks SSRF to internal IPs
          dispatcher: getSsrfSafeDispatcher(),
          body: JSON.stringify({
            post_id: +singlePostId,
            content: commentPost.message,
          }),
          method: 'POST',
          headers: {
            Authorization: `Bearer ${jwt}`,
            'Content-Type': 'application/json',
          },
        })
      ).json();

      valueArray.push({
        postId: String(comment_view.comment.id),
        releaseURL: service + '/comment/' + comment_view.comment.id,
        id: commentPost.id,
        status: 'published',
      });
    }

    return [
      {
        id: commentPost.id,
        postId: valueArray.map((p) => p.postId).join(','),
        releaseURL: valueArray.map((p) => p.releaseURL).join(','),
        status: 'published',
      },
    ];
  }

  async postAnalytics(
    integrationId,
    accessToken,
    postId,
    fromDate,
    integration
  ) {
    const today = dayjs().format('YYYY-MM-DD');

    if (!_optionalChain([integration, 'optionalAccess', _26 => _26.customInstanceDetails])) {
      return [];
    }

    try {
      // No new login here (Lemmy rate limits it): the stored jwt is enough,
      // and Lemmy reads a post anonymously when the jwt is no longer valid
      const { service } = JSON.parse(
        AuthService.fixedDecryption(integration.customInstanceDetails)
      );

      if (!service) {
        return [];
      }

      const totals = { score: 0, upvotes: 0, downvotes: 0, comments: 0 };
      let found = 0;

      // postId can be comma-separated if posted to multiple communities
      const postIds = postId
        .split(',')
        .map((p) => p.trim())
        .filter((p) => /^\d+$/.test(p));

      for (const singlePostId of postIds) {
        // A post removed from one community must not hide the others
        try {
          const { post_view } = await (
            await this.fetch(`${service}/api/v3/post?id=${singlePostId}`, {
              // @ts-ignore - undici-only option; blocks SSRF to internal IPs
              dispatcher: getSsrfSafeDispatcher(),
              headers: {
                Authorization: `Bearer ${accessToken}`,
              },
            })
          ).json();

          if (!_optionalChain([post_view, 'optionalAccess', _27 => _27.counts])) {
            continue;
          }

          totals.score += Number(post_view.counts.score) || 0;
          totals.upvotes += Number(post_view.counts.upvotes) || 0;
          totals.downvotes += Number(post_view.counts.downvotes) || 0;
          totals.comments += Number(post_view.counts.comments) || 0;
          found++;
        } catch (err) {
          // No RefreshToken rethrow: refreshToken() cannot renew a Lemmy
          // session (post() logs in again every time), so a refresh would
          // only flag a working channel
          console.error(
            'Error fetching Lemmy post analytics:',
            _optionalChain([err, 'optionalAccess', _28 => _28.cause, 'optionalAccess', _29 => _29.code]) || _optionalChain([err, 'optionalAccess', _30 => _30.message]) || err
          );
        }
      }

      if (!found) {
        return [];
      }

      return [
        {
          label: 'Score',
          percentageChange: 0,
          data: [{ total: String(totals.score), date: today }],
        },
        {
          label: 'Upvotes',
          percentageChange: 0,
          data: [{ total: String(totals.upvotes), date: today }],
        },
        {
          label: 'Downvotes',
          percentageChange: 0,
          data: [{ total: String(totals.downvotes), date: today }],
        },
        {
          label: 'Comments',
          percentageChange: 0,
          data: [{ total: String(totals.comments), date: today }],
        },
      ];
    } catch (err) {
      // Missing or unreadable instance details
      console.error(
        'Error reading the Lemmy instance for post analytics:',
        _optionalChain([err, 'optionalAccess', _31 => _31.message]) || err
      );
      return [];
    }
  }

  @Tool({
    description: 'Search for Lemmy communities by keyword',
    dataSchema: [
      {
        key: 'word',
        type: 'string',
        description: 'Keyword to search for',
      },
    ],
  })
  async subreddits(
    accessToken,
    data,
    id,
    integration
  ) {
    const { jwt, service } = await this.getJwtAndService(integration);

    const { communities } = await (
      await this.fetch(
        service + `/api/v3/search?type_=Communities&sort=Active&q=${data.word}`,
        {
          // @ts-ignore - undici-only option; blocks SSRF to internal IPs
          dispatcher: getSsrfSafeDispatcher(),
          headers: {
            Authorization: `Bearer ${jwt}`,
          },
        }
      )
    ).json();

    return communities.map((p) => ({
      title: p.community.title,
      name: p.community.title,
      id: p.community.id,
    }));
  }
}
