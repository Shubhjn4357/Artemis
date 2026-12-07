 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }





import {
  BadBody,
  SocialAbstract,
} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import dayjs from 'dayjs';

import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { WordpressDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/wordpress.dto';
import slugify from 'slugify';
import { isPlainObject } from 'lodash';



import { getSsrfSafeDispatcher } from '@gitroom/nestjs-libraries/dtos/webhooks/ssrf.safe.dispatcher';


const WORDPRESS_USER_AGENT = 'Postiz/1.0 (+https://postiz.com)';

@Rules(
  'WordPress publishes the content as an article: pictures go inside the content as <img src="..."> where they should appear, the src must be a picture from the media library (upload it with uploadFromUrlTool first), attachments are not published, the cover picture is the main_image setting'
)
export class WordpressProvider
  extends SocialAbstract
  
{constructor(...args) { super(...args); WordpressProvider.prototype.__init.call(this);WordpressProvider.prototype.__init2.call(this);WordpressProvider.prototype.__init3.call(this);WordpressProvider.prototype.__init4.call(this);WordpressProvider.prototype.__init5.call(this);WordpressProvider.prototype.__init6.call(this);WordpressProvider.prototype.__init7.call(this); }
  __init() {this.identifier = 'wordpress'}
  __init2() {this.name = 'WordPress'}
  __init3() {this.isBetweenSteps = false}
  __init4() {this.editor = 'html' }
  __init5() {this.scopes = [] }
   __init6() {this.maxConcurrentJob = 8} // WordPress sites are the customer's own servers
  __init7() {this.dto = WordpressDto}
  maxLength() {
    return 100000;
  }

  inlineImages() {
    return true;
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
   handleErrors(
    body
  )

 {
    if (body.indexOf('rest_cannot_create') > -1) {
      return {
        type: 'bad-body',
        value: 'The connect user has insufficient permissions to create posts',
      };
    }
    return undefined;
  }

  async customFields() {
    return [
      {
        key: 'domain',
        label: 'Domain URL',
        validation: `/^https?:\\/\\/(?:www\\.)?[\\w\\-]+(\\.[\\w\\-]+)+([\\/?#][^\\s]*)?$/`,
        type: 'text' ,
      },
      {
        key: 'username',
        label: 'Username',
        validation: `/.+/`,
        type: 'text' ,
      },
      {
        key: 'password',
        label: 'Password',
        validation: `/.+/`,
        type: 'password' ,
        hint: 'Application password, create in User->Profile',
      },
    ];
  }

  async authenticate(params



) {
    const body = JSON.parse(Buffer.from(params.code, 'base64').toString()) 



;

    // Normalize the domain - users often paste it with surrounding whitespace
    // or a trailing slash, which would otherwise build `https://site.com//wp-json/...`.
    const domain = body.domain.trim().replace(/\/+$/, '');

    const auth = Buffer.from(`${body.username}:${body.password}`).toString(
      'base64'
    );

    // Direct fetch (not `this.fetch`) so we can branch on the HTTP status and
    // return a specific message instead of throwing a generic error.
    let response;
    try {
      response = await fetch(`${domain}/wp-json/wp/v2/users/me`, {
        headers: {
          Authorization: `Basic ${auth}`,
          'User-Agent': WORDPRESS_USER_AGENT,
        },
        // @ts-ignore - undici-only option; blocks SSRF to internal IPs
        dispatcher: getSsrfSafeDispatcher(),
      });
    } catch (err) {
      // DNS failure, connection refused, TLS error, site unreachable, etc.
      console.log(err);
      return 'Could not reach your WordPress site. Check the Domain URL and that the site is publicly accessible.';
    }

    // A security plugin (e.g. Wordfence), a WAF, or the server config commonly
    // strips the Authorization header or locks down the REST API. We don't try
    // to work around that - surface a distinct, actionable message instead.
    if (!response.ok) {
      // Log what WordPress actually returned (REST errors carry a `code` and
      // `message`) so failures can be diagnosed without guessing.
      const errorBody = await response.text().catch(() => '');
      let wpCode = '';
      let wpMessage = '';
      try {
        const parsed = JSON.parse(errorBody);
        wpCode = _optionalChain([parsed, 'optionalAccess', _ => _.code]) || '';
        wpMessage = _optionalChain([parsed, 'optionalAccess', _2 => _2.message]) || '';
      } catch (err) {
        // Non-JSON error body (e.g. an HTML page from a security plugin).
      }
      console.log(
        `WordPress auth failed for ${domain} (HTTP ${response.status})`,
        JSON.stringify({
          code: wpCode,
          message: wpMessage,
          ...(wpCode ? {} : { body: errorBody.slice(0, 500) }),
        })
      );

      if (response.status === 401 || response.status === 403) {
        return 'WordPress rejected the login. A security plugin or server setting may be blocking the REST API or stripping the Authorization header, or the username / Application Password is incorrect.';
      }

      return `WordPress returned an unexpected error (HTTP ${response.status}). Make sure the REST API is enabled and Application Passwords are available.`;
    }

    // Even on a 200, a security plugin / maintenance page can return HTML
    // instead of JSON, which would otherwise throw on `.json()`.
    let data;
    try {
      data = await response.json();
    } catch (err) {
      console.log(err);
      return 'WordPress did not return a valid response. The REST API may be disabled or blocked by a security plugin.';
    }

    const { id, name, avatar_urls, code } = data || {};

    if (code) {
      return 'Invalid credentials';
    }

    const biggestImage = Object.entries(avatar_urls || {}).reduce(
      (all, current) => {
        if (all > Number(current[0])) {
          return all;
        }
        return Number(current[0]);
      },
      0
    );

    return {
      refreshToken: '',
      expiresIn: dayjs().add(100, 'years').unix() - dayjs().unix(),
      accessToken: params.code,
      id: body.domain + '_' + id,
      name,
      picture: _optionalChain([avatar_urls, 'optionalAccess', _3 => _3[String(biggestImage)]]) || '',
      username: body.username,
    };
  }

  // Custom provider functions below are invoked from the backend HTTP endpoint
  // (`/integrations/function`) - which is NOT a Temporal activity - so they must
  // use a plain `fetch` (with the SSRF guard) rather than `this.fetch`, which
  // calls `Context.current()` and throws outside an activity. This mirrors how
  // `authenticate` issues its request.
   async wpGet(token, path) {
    const body = JSON.parse(Buffer.from(token, 'base64').toString()) 



;

    const auth = Buffer.from(`${body.username}:${body.password}`).toString(
      'base64'
    );

    const response = await fetch(`${body.domain}${path}`, {
      headers: {
        Authorization: `Basic ${auth}`,
        'User-Agent': WORDPRESS_USER_AGENT,
      },
      // @ts-ignore - undici-only option; blocks SSRF to internal IPs
      dispatcher: getSsrfSafeDispatcher(),
    });

    return response.json();
  }

  @Tool({
    description: 'Get list of post types',
    dataSchema: [],
  })
  async postTypes(token) {
    const postTypes = await this.wpGet(token, '/wp-json/wp/v2/types');

    return Object.entries(
      isPlainObject(postTypes) ? postTypes : {}
    ).reduce((all, [key, value]) => {
      if (
        !isPlainObject(value) ||
        key.indexOf('wp_') > -1 ||
        key.indexOf('nav_') > -1 ||
        key === 'attachment'
      ) {
        return all;
      }

      all.push({
        id: value.rest_base,
        name: value.name,
      });

      return all;
    }, []);
  }

  @Tool({
    description: 'Get list of categories',
    dataSchema: [],
  })
  async categoriesList(token) {
    const categories = await this.wpGet(
      token,
      '/wp-json/wp/v2/categories?per_page=100'
    );

    return (Array.isArray(categories) ? categories : []).map(
      (category) => ({
        id: category.id,
        name: category.name,
      })
    );
  }

  @Tool({
    description: 'Get list of tags',
    dataSchema: [],
  })
  async tagsList(token) {
    const tags = await this.wpGet(token, '/wp-json/wp/v2/tags?per_page=100');

    return (Array.isArray(tags) ? tags : []).map((tag) => ({
      id: tag.id,
      name: tag.name,
    }));
  }

  async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const body = JSON.parse(Buffer.from(accessToken, 'base64').toString()) 



;

    const auth = Buffer.from(`${body.username}:${body.password}`).toString(
      'base64'
    );

    const type = _optionalChain([postDetails, 'optionalAccess', _4 => _4[0], 'optionalAccess', _5 => _5.settings, 'optionalAccess', _6 => _6.type]);
    const siteTypes = await this.postTypes(accessToken);
    if (
      !type ||
      !siteTypes.some((siteType) => siteType.id === type)
    ) {
      throw new BadBody(
        this.identifier,
        JSON.stringify({ type }),
        '{}',
        'The selected post type is not available on the connected WordPress site'
      );
    }

    let mediaId = '';
    if (_optionalChain([postDetails, 'optionalAccess', _7 => _7[0], 'optionalAccess', _8 => _8.settings, 'optionalAccess', _9 => _9.main_image, 'optionalAccess', _10 => _10.path])) {
      console.log(
        'Uploading image to WordPress',
        postDetails[0].settings.main_image.path
      );

      const blob = await this.fetch(
        postDetails[0].settings.main_image.path
      ).then((r) => r.blob());

      const mediaResponse = await (
        await this.fetch(`${body.domain}/wp-json/wp/v2/media`, {
          method: 'POST',
          headers: {
            Authorization: `Basic ${auth}`,
            'Content-Disposition': `attachment; filename="${postDetails[0].settings.main_image.path
              .split('/')
              .pop()}"`,
            'Content-Type': blob.type,
            'User-Agent': WORDPRESS_USER_AGENT,
          },
          body: blob,
        })
      ).json();

      mediaId = mediaResponse.id;
    }

    const categories = (_optionalChain([postDetails, 'optionalAccess', _11 => _11[0], 'optionalAccess', _12 => _12.settings, 'optionalAccess', _13 => _13.categories]) || [])
      .map((category) => Number(category))
      .filter((category) => !isNaN(category));
    const tags = (_optionalChain([postDetails, 'optionalAccess', _14 => _14[0], 'optionalAccess', _15 => _15.settings, 'optionalAccess', _16 => _16.tags]) || [])
      .map((tag) => Number(tag))
      .filter((tag) => !isNaN(tag));

    const submit = await (
      await this.fetch(`${body.domain}/wp-json/wp/v2/${type}`, {
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
          'User-Agent': WORDPRESS_USER_AGENT,
        },
        method: 'POST',
        body: JSON.stringify({
          title: _optionalChain([postDetails, 'optionalAccess', _17 => _17[0], 'optionalAccess', _18 => _18.settings, 'optionalAccess', _19 => _19.title]),
          content: _optionalChain([postDetails, 'optionalAccess', _20 => _20[0], 'optionalAccess', _21 => _21.message]),
          slug: slugify(_optionalChain([postDetails, 'optionalAccess', _22 => _22[0], 'optionalAccess', _23 => _23.settings, 'optionalAccess', _24 => _24.title]), {
            lower: true,
            strict: true,
            trim: true,
          }),
          status: _optionalChain([postDetails, 'optionalAccess', _25 => _25[0], 'optionalAccess', _26 => _26.settings, 'optionalAccess', _27 => _27.status]) || 'publish',
          ...(categories.length ? { categories } : {}),
          ...(tags.length ? { tags } : {}),
          ...(mediaId ? { featured_media: mediaId } : {}),
        }),
      })
    ).json();

    return [
      {
        id: _optionalChain([postDetails, 'optionalAccess', _28 => _28[0], 'access', _29 => _29.id]),
        status: 'completed',
        postId: String(submit.id),
        releaseURL: submit.link,
      },
    ];
  }
}
