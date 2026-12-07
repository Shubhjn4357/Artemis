 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }








import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { PinterestSettingsDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/pinterest.dto';
import FormData from 'form-data';
import { timer } from '@gitroom/helpers/utils/timer';
import {
  BadBody,
  RefreshToken,
  SocialAbstract,

} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import dayjs from 'dayjs';


import { hasExtension } from '@gitroom/helpers/utils/has.extension';

// Travels through the workflow history between postPending, checkPostStatus
// and finalizePost - keep it small JSON (the media id and the pin content).





















@Rules(
  'Pinterest requires at least one media, if posting a video, you must have two attachment, one for video, one for the cover picture, When posting a video, there can be only one, if posting images, there can be maximum 5'
)
export class PinterestProvider
  extends SocialAbstract
  
{constructor(...args) { super(...args); PinterestProvider.prototype.__init.call(this);PinterestProvider.prototype.__init2.call(this);PinterestProvider.prototype.__init3.call(this);PinterestProvider.prototype.__init4.call(this);PinterestProvider.prototype.__init5.call(this);PinterestProvider.prototype.__init6.call(this);PinterestProvider.prototype.__init7.call(this); }
  __init() {this.identifier = 'pinterest'}
  __init2() {this.name = 'Pinterest'}
  __init3() {this.isBetweenSteps = false}
  __init4() {this.scopes = [
    'boards:read',
    'boards:write',
    'pins:read',
    'pins:write',
    'user_accounts:read',
  ]}
   __init5() {this.maxConcurrentJob = 10} // Pinterest limits are per user
  maxLength() {
    return 500;
  }

  __init6() {this.dto = PinterestSettingsDto}

   async checkValidity([firstItem])

 {
    const isMp4 = _optionalChain([firstItem, 'optionalAccess', _ => _.find, 'call', _2 => _2(
      (item) => (_nullishCoalesce(_optionalChain([item, 'optionalAccess', _3 => _3.path, 'optionalAccess', _4 => _4.indexOf, 'optionalCall', _5 => _5('mp4')]), () => ( -1))) > -1
    )]);
    const isPicture = _optionalChain([firstItem, 'optionalAccess', _6 => _6.find, 'call', _7 => _7(
      (item) => (_nullishCoalesce(_optionalChain([item, 'optionalAccess', _8 => _8.path, 'optionalAccess', _9 => _9.indexOf, 'optionalCall', _10 => _10('mp4')]), () => ( -1))) === -1
    )]);
    if ((_nullishCoalesce(_optionalChain([firstItem, 'optionalAccess', _11 => _11.length]), () => ( 0))) === 0) {
      return 'Requires at least one media';
    }
    if ((_nullishCoalesce(_optionalChain([firstItem, 'optionalAccess', _12 => _12.length]), () => ( 0))) > 5) {
      return 'You can only have up to 5 media items';
    }
    if (isMp4 && _optionalChain([firstItem, 'optionalAccess', _13 => _13.length]) !== 2 && !isPicture) {
      return 'If posting a video you have to also include a cover image as second media';
    }
    if (isMp4 && (_nullishCoalesce(_optionalChain([firstItem, 'optionalAccess', _14 => _14.length]), () => ( 0))) > 2) {
      return 'If posting a video you can only have two media items';
    }

    if (
      (_nullishCoalesce(_optionalChain([firstItem, 'optionalAccess', _15 => _15.length]), () => ( 0))) > 1 &&
      _optionalChain([firstItem, 'optionalAccess', _16 => _16.every, 'call', _17 => _17((p) => (_nullishCoalesce(_optionalChain([p, 'optionalAccess', _18 => _18.path, 'optionalAccess', _19 => _19.indexOf, 'optionalCall', _20 => _20('mp4')]), () => ( -1))) === -1)])
    ) {
      const loadAll = await Promise.all(
        _nullishCoalesce(_optionalChain([firstItem, 'optionalAccess', _21 => _21.map, 'call', _22 => _22((p) => this.getImageDimensions(_optionalChain([p, 'optionalAccess', _23 => _23.path])))]), () => ( []))
      );
      const checkAllTheSameWidthHeight = _optionalChain([loadAll, 'optionalAccess', _24 => _24.every, 'call', _25 => _25((p, i, arr) => {
        return _optionalChain([p, 'optionalAccess', _26 => _26.width]) === _optionalChain([arr, 'optionalAccess', _27 => _27[0], 'optionalAccess', _28 => _28.width]) && _optionalChain([p, 'optionalAccess', _29 => _29.height]) === _optionalChain([arr, 'optionalAccess', _30 => _30[0], 'optionalAccess', _31 => _31.height]);
      })]);
      if (!checkAllTheSameWidthHeight) {
        return 'Requires all images to have the same width and height';
      }
    }
    return true;
  }

  __init7() {this.editor = 'normal' }

    handleErrors(body)




 {
    if (body.indexOf('constraint: maxItems=5') > -1) {
      return {
        type: 'bad-body' ,
        value: 'You can upload a maximum of 5 images per post on Pinterest.',
      };
    }
    if (body.indexOf('Something went wrong on our end') > -1) {
      return {
        type: 'retry' ,
        value:
          'Pinterest reported a temporary error on their side. Please try posting again.',
      };
    }
    if (body.indexOf('Unable to reach the URL') > -1) {
      return {
        type: 'retry' ,
        value:
          'Pinterest was unable to reach the URL provided. Please check the link and try again.',
      };
    }
    if (
      body.indexOf("does not match '^") > -1 &&
      body.indexOf("d+$'") > -1
    ) {
      return {
        type: 'bad-body' ,
        value:
          'The board ID must be a numeric string. Please check the board ID format.',
      };
    }
    if (body.indexOf('Board not found') > -1) {
      return {
        type: 'bad-body' ,
        value: 'The specified board was not found. Please check the board ID.',
      };
    }
    if (body.indexOf('You are not permitted to access that resource') > -1) {
      return {
        type: 'bad-body' ,
        value:
          'The connected Pinterest account is not permitted to post to this board. Please check the board ID and that the account owns or can write to the board.',
      };
    }
    if (body.indexOf('We blocked this link because it may lead to spam') > -1) {
      return {
        type: 'bad-body' ,
        value:
          'Pinterest blocked the link of this pin because it may lead to spam. Please check the link, or contact Pinterest about your website.',
      };
    }
    if (body.indexOf('cover_image_url or cover_image_content_type') > -1) {
      return {
        type: 'bad-body' ,
        value:
          'When uploading a video, you must add also an image to be used as a cover image.',
      };
    }

    return undefined;
  }

  async refreshToken(refreshToken) {
    const { access_token, expires_in } = await (
      await fetch('https://api.pinterest.com/v5/oauth/token', {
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
          scope: this.scopes.join(','),
          redirect_uri: `${process.env.FRONTEND_URL}/integrations/social/pinterest`,
        }),
      })
    ).json();

    const { id, profile_image, username } = await (
      await fetch('https://api.pinterest.com/v5/user_account', {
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

  async generateAuthUrl() {
    const state = makeSecureId(6);
    return {
      url: `https://www.pinterest.com/oauth/?client_id=${
        process.env.PINTEREST_CLIENT_ID
      }&redirect_uri=${encodeURIComponent(
        `${process.env.FRONTEND_URL}/integrations/social/pinterest`
      )}&response_type=code&scope=${encodeURIComponent(
        'boards:read,boards:write,pins:read,pins:write,user_accounts:read'
      )}&state=${state}`,
      codeVerifier: makeSecureId(10),
      state,
    };
  }

  async authenticate(params



) {
    const { access_token, refresh_token, expires_in, scope } = await (
      await fetch('https://api.pinterest.com/v5/oauth/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${Buffer.from(
            `${process.env.PINTEREST_CLIENT_ID}:${process.env.PINTEREST_CLIENT_SECRET}`
          ).toString('base64')}`,
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code: params.code,
          redirect_uri: `${process.env.FRONTEND_URL}/integrations/social/pinterest`,
        }),
      })
    ).json();

    this.checkScopes(this.scopes, scope);

    const { id, profile_image, username } = await (
      await fetch('https://api.pinterest.com/v5/user_account', {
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
      refreshToken: refresh_token,
      expiresIn: expires_in,
      picture: profile_image,
      username,
    };
  }

  @Tool({ description: 'List of boards', dataSchema: [] })
  async boards(accessToken) {
    const { items } = await (
      await fetch('https://api.pinterest.com/v5/boards?page_size=250', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })
    ).json();

    return (
      _optionalChain([items, 'optionalAccess', _32 => _32.map, 'call', _33 => _33((item) => ({
        name: item.name,
        id: item.id,
      }))]) || []
    );
  }

  async postPending(
    id,
    accessToken,
    postDetails
  ) {
    let mediaId = '';
    const findMp4 = _optionalChain([postDetails, 'optionalAccess', _34 => _34[0], 'optionalAccess', _35 => _35.media, 'optionalAccess', _36 => _36.find, 'call', _37 => _37((p) =>
      hasExtension(p.path, 'mp4')
    )]);
    const picture = _optionalChain([postDetails, 'optionalAccess', _38 => _38[0], 'optionalAccess', _39 => _39.media, 'optionalAccess', _40 => _40.find, 'call', _41 => _41(
      (p) => !hasExtension(p.path, 'mp4')
    )]);

    // Upload the video now; the processing wait moves to checkPostStatus and
    // the pin itself is only created by finalizePost, so nothing here is
    // irreversible - a failure leaves only an orphaned media upload.
    if (findMp4) {
      const { upload_url, media_id, upload_parameters } = await (
        await this.fetch('https://api.pinterest.com/v5/media', {
          method: 'POST',
          body: JSON.stringify({
            media_type: 'video',
          }),
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
        })
      ).json();

      const { data } = await this.getSsrfSafeAxios().get(findMp4.path, {
        responseType: 'stream',
      });

      const formData = Object.keys(upload_parameters)
        .filter((f) => f)
        .reduce((acc, key) => {
          acc.append(key, upload_parameters[key]);
          return acc;
        }, new FormData());

      formData.append('file', data);
      await this.getSsrfSafeAxios().post(upload_url, formData);

      mediaId = media_id;
    }

    return [
      {
        id: _optionalChain([postDetails, 'optionalAccess', _42 => _42[0], 'optionalAccess', _43 => _43.id]),
        releaseURL: '',
        postId: '',
        status: 'pending',
        pendingData: {
          mediaId,
          message: _optionalChain([postDetails, 'optionalAccess', _44 => _44[0], 'optionalAccess', _45 => _45.message]),
          settings: {
            link: _optionalChain([postDetails, 'optionalAccess', _46 => _46[0], 'optionalAccess', _47 => _47.settings, 'access', _48 => _48.link]),
            title: _optionalChain([postDetails, 'optionalAccess', _49 => _49[0], 'optionalAccess', _50 => _50.settings, 'access', _51 => _51.title]),
            dominant_color: _optionalChain([postDetails, 'optionalAccess', _52 => _52[0], 'optionalAccess', _53 => _53.settings, 'access', _54 => _54.dominant_color]),
            board: _optionalChain([postDetails, 'optionalAccess', _55 => _55[0], 'optionalAccess', _56 => _56.settings, 'access', _57 => _57.board]),
          },
          imagePaths: (_optionalChain([postDetails, 'optionalAccess', _58 => _58[0], 'optionalAccess', _59 => _59.media]) || []).map((m) => m.path),
          coverPath: _optionalChain([picture, 'optionalAccess', _60 => _60.path]),
          altText: _optionalChain([(findMp4 || picture), 'optionalAccess', _61 => _61.alt, 'optionalAccess', _62 => _62.slice, 'call', _63 => _63(0, 500)]) || undefined,
        } ,
      },
    ];
  }

   async checkPostStatus(
    accessToken,
    pendingData,
    integration
  ) {
    // A confirmed create attempt died without reporting its result: Pinterest
    // gives no way to ask whether that pin was created, so never run the
    // create again - stop with an explicit warning instead.
    if (pendingData.attempting && pendingData.confirmed) {
      throw new BadBody(
        'pinterest',
        JSON.stringify({}),
        {} ,
        'Pinterest may have already published this pin, please check your account before posting again to avoid duplicates'
      );
    }

    // witness the armed create so finalizePost knows the attempt is uniquely
    // accounted for before it mutates anything
    const witness = () =>
      pendingData.attempting && !pendingData.confirmed
        ? {
            status: 'ready',
            pendingData: { ...pendingData, confirmed: true },
          }
        : { status: 'ready', pendingData };

    // Image-only pins have no asynchronous processing step.
    if (!pendingData.mediaId) {
      return witness();
    }

    let mediafile;
    try {
      mediafile = await (
        await this.fetch(
          'https://api.pinterest.com/v5/media/' + pendingData.mediaId,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
          '',
          0,
          true
        )
      ).json();
    } catch (err) {
      if (err instanceof RefreshToken) {
        throw err;
      }

      // Transient status-check error: the media may finish processing just
      // fine, keep polling - if Pinterest stays broken the workflow exhausts
      // its checks and warns the user properly.
      return { status: 'pending', pendingData };
    }

    if (mediafile.status === 'failed') {
      throw new BadBody(
        'pinterest',
        JSON.stringify({}),
        {} ,
        'The file is corrupted and cannot be uploaded'
      );
    }

    if (mediafile.status !== 'succeeded') {
      return { status: 'pending', pendingData };
    }

    return witness();
  }

   async finalizePost(
    accessToken,
    pendingData,
    integration
  ) {
    // Create with an arm -> confirm -> publish handshake: the create only runs
    // after checkPostStatus witnessed the intent, so a run that dies
    // mid-create is detectable and the pin is never published twice.
    if (!pendingData.attempting || !pendingData.confirmed) {
      // Image pins make no API call before the create, so an expired token
      // would 401 there and the refresh retry would hit the armed state as a
      // false duplicate: probe the token read-only before arming instead.
      await this.fetch('https://api.pinterest.com/v5/user_account', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      return {
        status: 'pending',
        pendingData: { ...pendingData, attempting: true, confirmed: false },
      };
    }

    const mapImages = (pendingData.imagePaths || []).map((path) => ({ path }));

    const { id: pId } = await (
      await this.fetch('https://api.pinterest.com/v5/pins', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...(pendingData.settings.link
            ? { link: pendingData.settings.link }
            : {}),
          ...(pendingData.settings.title
            ? { title: pendingData.settings.title }
            : {}),
          description: pendingData.message,
          ...(pendingData.settings.dominant_color
            ? { dominant_color: pendingData.settings.dominant_color }
            : {}),
          ...(pendingData.altText ? { alt_text: pendingData.altText } : {}),
          board_id: pendingData.settings.board,
          media_source: pendingData.mediaId
            ? {
                source_type: 'video_id',
                media_id: pendingData.mediaId,
                cover_image_url: pendingData.coverPath,
              }
            : _optionalChain([mapImages, 'optionalAccess', _64 => _64.length]) === 1
            ? {
                source_type: 'image_url',
                url: _optionalChain([mapImages, 'optionalAccess', _65 => _65[0], 'optionalAccess', _66 => _66.path]),
              }
            : {
                source_type: 'multiple_image_urls',
                items: mapImages.map((m) => ({
                  url: m.path,
                })),
              },
        }),
      })
    ).json();

    return {
      status: 'completed',
      postId: pId,
      releaseURL: `https://www.pinterest.com/pin/${pId}`,
    };
  }

  // Old blocking behavior, kept for workflow versions before v1.0.6 that still
  // run and don't know how to resolve a `pending` response - they wait for the
  // processing and create the pin inside the activity like before.
  async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const [response] = await this.postPending(id, accessToken, postDetails);

    let pendingData = response.pendingData;
    const started = Date.now();

    // eslint-disable-next-line no-constant-condition
    while (true) {
      // Cap below the 10-minute activity timeout of the old workflows using
      // this method: failing here is safe (the pin is only created once the
      // media is ready), timing the activity out is not - a retried activity
      // would upload and publish again.
      if (Date.now() - started > 8 * 60 * 1000) {
        throw new BadBody(
          'pinterest',
          JSON.stringify({}),
          {} ,
          'The file took too long to process, please try again'
        );
      }

      const check = await this.checkPostStatus(
        accessToken,
        pendingData,
        integration
      );

      if (check.status === 'pending') {
        pendingData = check.pendingData;
        await timer(20000);
        continue;
      }

      const result =
        check.status === 'ready'
          ? await this.finalizePost(accessToken, check.pendingData, integration)
          : check;

      if (result.status === 'completed') {
        return [
          {
            id: response.id,
            postId: result.postId,
            releaseURL: result.releaseURL,
            status: 'success',
          },
        ];
      }

      // finalize only armed the handshake (nothing to wait for), loop straight
      // into the witnessing check
      pendingData = result.pendingData;
    }
  }

  analyticsDays() {
    return [7, 30, 90];
  }

  async analytics(
    id,
    accessToken,
    date,
    offset = 0
  ) {
    // offset moves the window back. analyticsPreviousPeriod stays off:
    // Pinterest analytics only cover the last 90 days (89 for a UTC safety
    // margin), the previous 90 days would start 180 days back, so a window
    // reaching past the limit is cut there
    const end = dayjs().subtract(offset, 'day');
    const limit = dayjs().subtract(89, 'day');
    const start = end.subtract(date, 'day');
    if (end.isBefore(limit)) {
      return [];
    }
    const until = end.format('YYYY-MM-DD');
    const since = (start.isBefore(limit) ? limit : start).format('YYYY-MM-DD');

    const {
      all: { daily_metrics },
    } = await (
      await fetch(
        `https://api.pinterest.com/v5/user_account/analytics?start_date=${since}&end_date=${until}`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      )
    ).json();

    return daily_metrics.reduce(
      (acc, item) => {
        if (typeof item.metrics.PIN_CLICK_RATE !== 'undefined') {
          acc[0].data.push({
            date: item.date,
            total: item.metrics.PIN_CLICK_RATE,
          });

          acc[1].data.push({
            date: item.date,
            total: item.metrics.IMPRESSION,
          });

          acc[2].data.push({
            date: item.date,
            total: item.metrics.PIN_CLICK,
          });

          acc[3].data.push({
            date: item.date,
            total: item.metrics.ENGAGEMENT,
          });

          acc[4].data.push({
            date: item.date,
            total: item.metrics.SAVE,
          });
        }

        return acc;
      },
      [
        // a 0-1 ratio per day, averaged over the period
        { label: 'Pin click rate', average: true, ratio: true, data: []  },
        { label: 'Impressions', aggregation: 'sum', data: []  },
        { label: 'Pin Clicks', aggregation: 'sum', data: []  },
        { label: 'Engagement', aggregation: 'sum', data: []  },
        { label: 'Saves', aggregation: 'sum', data: []  },
      ]
    );
  }

  async postAnalytics(
    integrationId,
    accessToken,
    postId,
    date
  ) {
    const today = dayjs().format('YYYY-MM-DD');
    // Pinterest only serves pin analytics for the last 90 days (89 for a UTC safety margin)
    const since = dayjs().subtract(89, 'day').format('YYYY-MM-DD');

    try {
      // Fetch pin analytics from Pinterest API
      const response = await fetch(
        `https://api.pinterest.com/v5/pins/${postId}/analytics?start_date=${since}&end_date=${today}&metric_types=IMPRESSION,PIN_CLICK,OUTBOUND_CLICK,SAVE`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const data = await response.json();

      if (!data || !data.all) {
        return [];
      }

      const result = [];
      const metrics = data.all;

      // The requested metric types are period metrics: Pinterest returns them
      // in summary_metrics, never in lifetime_metrics (that only ever carries
      // TOTAL_COMMENTS / TOTAL_REACTIONS).
      if (metrics.summary_metrics) {
        const summaryMetrics = metrics.summary_metrics;

        if (summaryMetrics.IMPRESSION !== undefined) {
          result.push({
            label: 'Impressions',
            percentageChange: 0,
            data: [{ total: String(summaryMetrics.IMPRESSION), date: today }],
          });
        }

        if (summaryMetrics.PIN_CLICK !== undefined) {
          result.push({
            label: 'Pin Clicks',
            percentageChange: 0,
            data: [{ total: String(summaryMetrics.PIN_CLICK), date: today }],
          });
        }

        if (summaryMetrics.OUTBOUND_CLICK !== undefined) {
          result.push({
            label: 'Outbound Clicks',
            percentageChange: 0,
            data: [
              { total: String(summaryMetrics.OUTBOUND_CLICK), date: today },
            ],
          });
        }

        if (summaryMetrics.SAVE !== undefined) {
          result.push({
            label: 'Saves',
            percentageChange: 0,
            data: [{ total: String(summaryMetrics.SAVE), date: today }],
          });
        }
      }

      return result;
    } catch (err) {
      console.error('Error fetching Pinterest post analytics:', err);
      return [];
    }
  }
}
