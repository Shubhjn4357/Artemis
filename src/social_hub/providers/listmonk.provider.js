 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { SocialAbstract } from '../social.abstract';







import dayjs from 'dayjs';

import { ListmonkDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/listmonk.dto';
import { AuthService } from '@gitroom/helpers/auth/auth.service';
import slugify from 'slugify';



@Rules(
  'ListMonk sends the content as an email: pictures go inside the content as <img src="..."> where they should appear, the src must be a picture from the media library (upload it with uploadFromUrlTool first), attachments are not sent'
)
export class ListmonkProvider extends SocialAbstract  {constructor(...args) { super(...args); ListmonkProvider.prototype.__init.call(this);ListmonkProvider.prototype.__init2.call(this);ListmonkProvider.prototype.__init3.call(this);ListmonkProvider.prototype.__init4.call(this);ListmonkProvider.prototype.__init5.call(this);ListmonkProvider.prototype.__init6.call(this);ListmonkProvider.prototype.__init7.call(this); }
   __init() {this.maxConcurrentJob = 100} // Bluesky has moderate rate limits
  __init2() {this.identifier = 'listmonk'}
  __init3() {this.name = 'ListMonk'}
  __init4() {this.isBetweenSteps = false}
  __init5() {this.scopes = [] }
  __init6() {this.editor = 'html' }
  __init7() {this.dto = ListmonkDto}

  maxLength() {
    return 100000000;
  }

  inlineImages() {
    return true;
  }

  async customFields() {
    return [
      {
        key: 'url',
        label: 'URL',
        defaultValue: '',
        validation: `/^(https?:\\/\\/)(?:\\S+(?::\\S*)?@)?(?:(?:localhost)|(?:\\d{1,3}(?:\\.\\d{1,3}){3})|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\\.)+[a-z]{2,63})(?::\\d{2,5})?(?:\\/[^\\s?#]*)?(?:\\?[^\\s#]*)?(?:#[^\\s]*)?$/`,
        type: 'text' ,
      },
      {
        key: 'username',
        label: 'Username',
        validation: `/^.+$/`,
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
    const body =
      JSON.parse(Buffer.from(params.code, 'base64').toString());

    try {
      const basic = Buffer.from(body.username + ':' + body.password).toString(
        'base64'
      );

      const { data } = await (
        await this.fetch(body.url + '/api/settings', {
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
            Authorization: 'Basic ' + basic,
          },
        })
      ).json();

      return {
        refreshToken: basic,
        expiresIn: dayjs().add(100, 'years').unix() - dayjs().unix(),
        accessToken: basic,
        id: Buffer.from(body.url).toString('base64'),
        name: data['app.site_name'],
        picture: data['app.logo_url'] || '',
        username: data['app.site_name'],
      };
    } catch (e) {
      console.log(e);
      return 'Invalid credentials';
    }
  }

  @Tool({ description: 'List of available lists', dataSchema: [] })
  async list(
    token,
    data,
    internalId,
    integration
  ) {
    const body =
      JSON.parse(
        AuthService.fixedDecryption(integration.customInstanceDetails)
      );

    const auth = Buffer.from(`${body.username}:${body.password}`).toString(
      'base64'
    );

    const postTypes = await (
      await this.fetch(`${body.url}/api/lists`, {
        headers: {
          Authorization: `Basic ${auth}`,
        },
      })
    ).json();

    return postTypes.data.results.map((p) => ({ id: p.id, name: p.name }));
  }

  @Tool({ description: 'List of available templates', dataSchema: [] })
  async templates(
    token,
    data,
    internalId,
    integration
  ) {
    const body =
      JSON.parse(
        AuthService.fixedDecryption(integration.customInstanceDetails)
      );

    const auth = Buffer.from(`${body.username}:${body.password}`).toString(
      'base64'
    );

    const postTypes = await (
      await this.fetch(`${body.url}/api/templates`, {
        headers: {
          Authorization: `Basic ${auth}`,
        },
      })
    ).json();

    return [
      { id: 0, name: 'Default' },
      ...postTypes.data.map((p) => ({ id: p.id, name: p.name })),
    ];
  }

  async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const body =
      JSON.parse(
        AuthService.fixedDecryption(integration.customInstanceDetails)
      );

    const auth = Buffer.from(`${body.username}:${body.password}`).toString(
      'base64'
    );

    const sendBody = `
<style>
.content {
  padding: 20px;
  font-size: 15px;
  line-height: 1.6;
}
.content img {
  max-width: 100%;
  height: auto;
}
</style>
<div class="hidden-preheader"
       style="display:none !important; visibility:hidden; opacity:0; overflow:hidden;
              max-height:0; max-width:0; line-height:1px; font-size:1px; color:transparent;
              mso-hide:all;">
    <!-- A short visible decoy (optional): shows as "." or short text in preview -->
    ${_optionalChain([postDetails, 'optionalAccess', _ => _[0], 'optionalAccess', _2 => _2.settings, 'optionalAccess', _3 => _3.preview]) || ''}
    <!-- Then invisible padding to eat up preview characters -->
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    <!-- Repeat the trio (zero-width space, zero-width non-joiner, nbsp, BOM) a bunch of times -->
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
    &#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;&#8203;&zwnj;&nbsp;&#65279;
  </div>
  
  <div class="content">
    ${postDetails[0].message}
  </div>
`;

    const {
      data: { uuid: postId, id: campaignId },
    } = await (
      await this.fetch(body.url + '/api/campaigns', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          Authorization: `Basic ${auth}`,
        },
        body: JSON.stringify({
          name: slugify(postDetails[0].settings.subject, {
            lower: true,
            strict: true,
            trim: true,
          }),
          type: 'regular',
          content_type: 'html',
          subject: postDetails[0].settings.subject,
          lists: [+postDetails[0].settings.list],
          body: sendBody,
          ...(+_optionalChain([postDetails, 'optionalAccess', _4 => _4[0], 'optionalAccess', _5 => _5.settings, 'optionalAccess', _6 => _6.template])
            ? { template_id: +postDetails[0].settings.template }
            : {}),
        }),
      })
    ).json();

    await this.fetch(body.url + `/api/campaigns/${campaignId}/status`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify({
        status: 'running',
      }),
    });

    return [
      {
        id: postDetails[0].id,
        status: 'completed',
        releaseURL: `${body.url}/api/campaigns/${campaignId}/preview`,
        postId,
      },
    ];
  }

  async postAnalytics(
    integrationId,
    accessToken,
    postId,
    date,
    integration
  ) {
    const today = dayjs().format('YYYY-MM-DD');
    const perPage = 50;
    const maxPages = 10;

    if (!_optionalChain([integration, 'optionalAccess', _7 => _7.customInstanceDetails])) {
      return [];
    }

    try {
      const body =
        JSON.parse(
          AuthService.fixedDecryption(integration.customInstanceDetails)
        );

      const auth = Buffer.from(`${body.username}:${body.password}`).toString(
        'base64'
      );

      // The campaign is stored by its uuid and /api/campaigns/:id only takes the
      // numeric id, so look for it in the newest campaigns
      let campaign;
      for (let page = 1; page <= maxPages && !campaign; page++) {
        const { data } = await (
          await this.fetch(
            `${body.url}/api/campaigns?order_by=created_at&order=desc&no_body=true&per_page=${perPage}&page=${page}`,
            {
              headers: {
                Authorization: `Basic ${auth}`,
              },
            }
          )
        ).json();

        const results = _optionalChain([data, 'optionalAccess', _8 => _8.results]) || [];
        campaign = results.find((p) => p.uuid === postId);

        if (results.length < perPage) {
          break;
        }
      }

      if (!campaign) {
        return [];
      }

      const result = [];

      if (campaign.sent !== undefined) {
        result.push({
          label: 'Sent',
          percentageChange: 0,
          data: [{ total: String(campaign.sent), date: today }],
        });
      }

      if (campaign.views !== undefined) {
        result.push({
          label: 'Views',
          percentageChange: 0,
          data: [{ total: String(campaign.views), date: today }],
        });
      }

      if (campaign.clicks !== undefined) {
        result.push({
          label: 'Clicks',
          percentageChange: 0,
          data: [{ total: String(campaign.clicks), date: today }],
        });
      }

      if (campaign.bounces !== undefined) {
        result.push({
          label: 'Bounces',
          percentageChange: 0,
          data: [{ total: String(campaign.bounces), date: today }],
        });
      }

      return result;
    } catch (err) {
      // The credentials are static, a refresh cannot fix a rejected login
      console.error(
        'Error fetching ListMonk post analytics:',
        _optionalChain([err, 'optionalAccess', _9 => _9.cause, 'optionalAccess', _10 => _10.code]) || _optionalChain([err, 'optionalAccess', _11 => _11.message]) || err
      );
      return [];
    }
  }
}
