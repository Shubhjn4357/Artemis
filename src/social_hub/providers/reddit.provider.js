 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }







import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { RedditSettingsDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/reddit.dto';
import { timer } from '@gitroom/helpers/utils/timer';
import {
  BadBody,
  Disconnect,
  RefreshToken,
  SocialAbstract,

} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { lookup } from 'mime-types';
import FormDataUpload from 'form-data';


import { hasExtension } from '@gitroom/helpers/utils/has.extension';
import dayjs from 'dayjs';

// Travels through the workflow history between postPending, checkPostStatus
// and finalizePost. The cursor makes every subreddit submit its own
// finalizePost call, and `armed` is the submit-in-flight handshake: set by
// checkPostStatus BEFORE finalizePost runs (the workflow commits it first), so
// an interrupted submit is detected by the next check instead of re-run.



























export class RedditProvider extends SocialAbstract  {constructor(...args2) { super(...args2); RedditProvider.prototype.__init.call(this);RedditProvider.prototype.__init2.call(this);RedditProvider.prototype.__init3.call(this);RedditProvider.prototype.__init4.call(this);RedditProvider.prototype.__init5.call(this);RedditProvider.prototype.__init6.call(this);RedditProvider.prototype.__init7.call(this); }
   __init() {this.maxConcurrentJob = 1} // Reddit has strict rate limits (1 request per second)
  __init2() {this.identifier = 'reddit'}
  __init3() {this.name = 'Reddit'}
  __init4() {this.isBetweenSteps = false}
  __init5() {this.scopes = ['read', 'identity', 'submit', 'flair']}
  __init6() {this.editor = 'normal' }
  __init7() {this.dto = RedditSettingsDto}

  maxLength() {
    return 10000;
  }

   async checkValidity(
    posts,
    settings
  ) {
    if (
      _optionalChain([settings, 'optionalAccess', _ => _.subreddit, 'optionalAccess', _2 => _2.some, 'call', _3 => _3(
        (p) => _optionalChain([p, 'optionalAccess', _4 => _4.value, 'optionalAccess', _5 => _5.type]) === 'media' && _optionalChain([posts, 'optionalAccess', _6 => _6[0], 'optionalAccess', _7 => _7.length]) !== 1
      )])
    ) {
      return 'When posting a media post, you must attached exactly one media file.';
    }

    if (
      _optionalChain([posts, 'optionalAccess', _8 => _8.some, 'call', _9 => _9((p) =>
        _optionalChain([p, 'optionalAccess', _10 => _10.some, 'call', _11 => _11((a) => !_optionalChain([a, 'optionalAccess', _12 => _12.thumbnail]) && (_nullishCoalesce(_optionalChain([a, 'optionalAccess', _13 => _13.path, 'optionalAccess', _14 => _14.indexOf, 'optionalCall', _15 => _15('mp4')]), () => ( -1))) > -1)])
      )])
    ) {
      return 'You must attach a thumbnail to your video post.';
    }

    return true;
  }

  async refreshToken(refreshToken) {
    const { access_token: accessToken, expires_in: expiresIn } = await (
      await this.fetch('https://www.reddit.com/api/v1/access_token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${Buffer.from(
            `${process.env.REDDIT_CLIENT_ID}:${process.env.REDDIT_CLIENT_SECRET}`
          ).toString('base64')}`,
        },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: refreshToken,
        }),
      })
    ).json();

    const { name, id, icon_img } = await (
      await this.fetch('https://oauth.reddit.com/api/v1/me', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })
    ).json();

    return {
      id,
      name,
      accessToken,
      refreshToken: refreshToken,
      expiresIn,
      picture: _optionalChain([icon_img, 'optionalAccess', _16 => _16.split, 'optionalCall', _17 => _17('?'), 'optionalAccess', _18 => _18[0]]) || '',
      username: name,
    };
  }

  async generateAuthUrl() {
    const state = makeSecureId(6);
    const codeVerifier = makeSecureId(30);
    const url = `https://www.reddit.com/api/v1/authorize?client_id=${
      process.env.REDDIT_CLIENT_ID
    }&response_type=code&state=${state}&redirect_uri=${encodeURIComponent(
      `${process.env.FRONTEND_URL}/integrations/social/reddit`
    )}&duration=permanent&scope=${encodeURIComponent(this.scopes.join(' '))}`;
    return {
      url,
      codeVerifier,
      state,
    };
  }

  async authenticate(params) {
    const {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in: expiresIn,
      scope,
    } = await (
      await this.fetch('https://www.reddit.com/api/v1/access_token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: `Basic ${Buffer.from(
            `${process.env.REDDIT_CLIENT_ID}:${process.env.REDDIT_CLIENT_SECRET}`
          ).toString('base64')}`,
        },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code: params.code,
          redirect_uri: `${process.env.FRONTEND_URL}/integrations/social/reddit`,
        }),
      })
    ).json();

    this.checkScopes(this.scopes, scope);

    const { name, id, icon_img } = await (
      await this.fetch('https://oauth.reddit.com/api/v1/me', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })
    ).json();

    return {
      id,
      name,
      accessToken,
      refreshToken,
      expiresIn,
      picture: _optionalChain([icon_img, 'optionalAccess', _19 => _19.split, 'optionalCall', _20 => _20('?'), 'optionalAccess', _21 => _21[0]]) || '',
      username: name,
    };
  }

   async uploadFileToReddit(accessToken, path) {
    const mimeType = lookup(path);
    const formData = new FormData();
    formData.append('filepath', path.split('/').pop());
    formData.append('mimetype', mimeType || 'application/octet-stream');

    const {
      args: { action, fields },
    } = await (
      await this.fetch(
        'https://oauth.reddit.com/api/media/asset',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          body: formData,
        },
        'reddit',
        0,
        true
      )
    ).json();

    // Stream the file into Reddit's S3 form instead of buffering it in memory.
    // S3 requires the exact part length, which comes from a HEAD request.
    const fileSize = await this.mediaSize(path, this.identifier);
    const stream = await this.mediaStream(path, this.identifier);

    const upload = (fields ).reduce(
      (acc, value) => {
        acc.append(value.name, value.value);
        return acc;
      },
      new FormDataUpload()
    );

    upload.append('file', stream, {
      filename: path.split('/').pop(),
      contentType: (mimeType ) || 'application/octet-stream',
      knownLength: fileSize,
    });

    const d = await this.getSsrfSafeAxios().post('https:' + action, upload, {
      headers: upload.getHeaders(),
    });

    // S3 only echoes a <Location> body when the POST succeeds with 201; guard
    // the parse so an empty/unexpected body fails with a clear error instead
    // of a TypeError.
    const location = _optionalChain([[
      ...String(d.data || '').matchAll(/<Location>(.*?)<\/Location>/g),
    ], 'access', _22 => _22[0], 'optionalAccess', _23 => _23[1]]);
    if (!location) {
      throw new BadBody(
        this.identifier,
        String(d.data || '{}'),
        Buffer.from('{}'),
        'Reddit media upload did not return a location'
      );
    }

    return location;
  }

  // Read-only recovery of a submission: the submit endpoint answers media
  // posts with only a websocket url, and an interrupted activity may have
  // submitted without us seeing the response - the user's newest submissions
  // answer both cases without ever re-submitting.
   async findSubmittedPost(
    accessToken,
    username,
    sr,
    title,
    armedAt
  ) {
    const { data } = await (
      await this.fetch(
        `https://oauth.reddit.com/user/${username}/submitted?limit=25&sort=new`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
        'reddit',
        0,
        true
      )
    ).json();

    // Only submissions created after this attempt was armed (with a minute of
    // clock slack): an older post with the same title in the same subreddit -
    // an earlier schedule, a template repost - must never be mistaken for
    // this one. Fall back to a one-hour window for pendingData that predates
    // the armedAt field.
    const cutoff = armedAt ? armedAt - 60 * 1000 : Date.now() - 60 * 60 * 1000;

    const found = (_optionalChain([data, 'optionalAccess', _24 => _24.children]) || []).find(
      (c) =>
        (_optionalChain([c, 'optionalAccess', _25 => _25.data, 'optionalAccess', _26 => _26.subreddit]) || '').toLowerCase() === sr &&
        (!title || (_optionalChain([c, 'optionalAccess', _27 => _27.data, 'optionalAccess', _28 => _28.title]) || '') === title) &&
        (_optionalChain([c, 'optionalAccess', _29 => _29.data, 'optionalAccess', _30 => _30.created_utc]) || 0) * 1000 > cutoff
    );

    if (!_optionalChain([found, 'optionalAccess', _31 => _31.data, 'optionalAccess', _32 => _32.id])) {
      return undefined;
    }

    return {
      id: found.data.id,
      url: found.data.permalink
        ? `https://www.reddit.com${found.data.permalink}`
        : `https://www.reddit.com/r/${sr}`,
    };
  }

   completedResponse(
    results
  ) {
    return {
      status: 'completed',
      postId: results
        .map((p) => p.postId)
        .filter(Boolean)
        .join(','),
      releaseURL: results
        .map((p) => p.releaseURL)
        .filter(Boolean)
        .join(','),
    };
  }

  async postPending(
    id,
    accessToken,
    postDetails
  ) {
    const [post] = postDetails;

    // Nothing is submitted here: finalizePost publishes ONE subreddit per call
    // (advancing the cursor between calls), so a crashed activity can never
    // replay the whole loop - the old code restarted from the first subreddit
    // and duplicated every already-published one.
    return [
      {
        id: post.id,
        releaseURL: '',
        postId: '',
        status: 'pending',
        pendingData: {
          subreddits: post.settings.subreddit,
          message: post.message,
          mediaPath: _optionalChain([post, 'access', _33 => _33.media, 'optionalAccess', _34 => _34[0], 'optionalAccess', _35 => _35.path]),
          mediaThumbnail: _optionalChain([post, 'access', _36 => _36.media, 'optionalAccess', _37 => _37[0], 'optionalAccess', _38 => _38.thumbnail]),
          cursor: 0,
          results: [],
        } ,
      },
    ];
  }

   async checkPostStatus(
    accessToken,
    pendingData,
    integration
  ) {
    const data = { ...pendingData };

    // A previous finalizePost may have died mid-submit (or submitted a media
    // post that only answers over a websocket): ask Reddit what actually
    // happened before authorizing anything else.
    if (data.armed) {
      let found;

      // Legacy rows may have no username stored: the listing can never be
      // read, so fall straight through to the grace budget below.
      if (integration.profile) {
        try {
          found = await this.findSubmittedPost(
            accessToken,
            integration.profile,
            data.armed.sr,
            data.armed.title,
            data.armed.armedAt
          );
        } catch (err) {
          if (err instanceof RefreshToken) {
            throw err;
          }

          // A failed lookup still consumes the grace budget below: a
          // permanently broken listing must never wedge the post into
          // pending until the whole check budget burns down.
        }
      }

      if (found) {
        data.results = [
          ...data.results,
          { postId: found.id, releaseURL: found.url },
        ];
        data.cursor += 1;
        data.armed = undefined;
      } else if (data.armed.submitted) {
        // Reddit accepted this submit; media posts are created asynchronously
        // and can lag in the listing for minutes. Keep looking for the real
        // id (comments and webhooks need it), then accept without one rather
        // than ever re-submitting (which would duplicate the post).
        if (data.armed.lookups < 9) {
          data.armed = { ...data.armed, lookups: data.armed.lookups + 1 };
          return { status: 'pending', pendingData: data };
        }

        data.results = [
          ...data.results,
          {
            postId: '',
            releaseURL: `https://www.reddit.com/r/${data.armed.sr}`,
          },
        ];
        data.cursor += 1;
        data.armed = undefined;
      } else if (
        data.armed.media &&
        (Date.now() - data.armed.armedAt < 10 * 60 * 1000 ||
          data.armed.lookups < 9)
      ) {
        // A media finalize that timed out may STILL be running on a worker
        // (activities are not cancelled) for up to its 10-minute
        // startToCloseTimeout, and its accepted submit can appear in the
        // listing minutes later - never authorize a resubmit inside that
        // window. The wall-clock window alone is not enough: a real timeout
        // consumes it entirely before control returns, so the lookups floor
        // guarantees several minutes of listing checks AFTER the failure
        // regardless of how long the dead activity ran.
        data.armed = { ...data.armed, lookups: data.armed.lookups + 1 };
        return { status: 'pending', pendingData: data };
      } else if (!data.armed.media && data.armed.lookups < 1) {
        // Self/link posts appear in the listing instantly: one grace miss
        // covers listing lag.
        data.armed = { ...data.armed, lookups: data.armed.lookups + 1 };
        return { status: 'pending', pendingData: data };
      } else {
        // Armed but no accepted response was ever seen and the in-flight
        // window has passed: conclude the submit never landed and let
        // finalizePost run it again.
        data.armed = undefined;
      }
    }

    if (data.cursor >= (_optionalChain([data, 'access', _39 => _39.subreddits, 'optionalAccess', _40 => _40.length]) || 0)) {
      return this.completedResponse(data.results);
    }

    // Arm the next subreddit BEFORE finalizePost submits it: the workflow
    // commits this state first, so if finalize dies mid-submit the next check
    // finds the armed marker and asks Reddit instead of resubmitting blindly.
    const value = data.subreddits[data.cursor].value;
    data.armed = {
      sr: value.subreddit.replace(/^\/?r\//, '').replace(/^\/+|\/+$/g, '').toLowerCase(),
      title: value.title || '',
      armedAt: Date.now(),
      media: value.type === 'media',
      submitted: false,
      lookups: 0,
    };

    return { status: 'ready', pendingData: data };
  }

   async finalizePost(
    accessToken,
    pendingData,
    integration
  ) {
    const data = { ...pendingData };
    const entry = _optionalChain([data, 'access', _41 => _41.subreddits, 'optionalAccess', _42 => _42[data.cursor]]);

    if (!entry || !data.armed) {
      // Nothing armed for this cursor: let the check re-derive the state.
      return { status: 'pending', pendingData: data };
    }

    const value = entry.value;
    const kind =
      value.type === 'media'
        ? hasExtension(data.mediaPath || '', 'mp4')
          ? 'video'
          : 'image'
        : value.type;

    const postData = {
      api_type: 'json',
      title: value.title || '',
      kind:
        ['link', 'self', 'image', 'video', 'videogif'].indexOf(kind) > -1
          ? kind
          : 'self',
      ...(value.flair ? { flair_id: value.flair.id } : {}),
      ...(value.type === 'link'
        ? {
            url: value.url,
          }
        : {}),
      ...(value.type === 'media'
        ? {
            url: await this.uploadFileToReddit(accessToken, data.mediaPath),
            ...(hasExtension(data.mediaPath || '', 'mp4')
              ? {
                  video_poster_url: await this.uploadFileToReddit(
                    accessToken,
                    data.mediaThumbnail
                  ),
                }
              : {}),
          }
        : {}),
      text: data.message,
      sr: value.subreddit.replace(/^\/?r\//, '').replace(/^\/+|\/+$/g, '').toLowerCase(),
    };

    const all = await (
      await this.fetch('https://oauth.reddit.com/api/submit', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams(postData),
      })
    ).json();

    // Reddit rejects submissions with a 200 and an errors array: surface the
    // real reason instead of failing later with an unknown outcome.
    if (_optionalChain([all, 'optionalAccess', _43 => _43.json, 'optionalAccess', _44 => _44.errors, 'optionalAccess', _45 => _45.length])) {
      // A rate limit is a refusal, nothing was submitted: disarm the marker so
      // the next check re-arms this subreddit and submits it again once the
      // window has passed, instead of failing the whole post.
      if (all.json.errors.every((e) => _optionalChain([e, 'optionalAccess', _46 => _46[0]]) === 'RATELIMIT')) {
        data.armed = undefined;
        return { status: 'pending', pendingData: data };
      }

      throw new BadBody(
        this.identifier,
        JSON.stringify(all),
        Buffer.from('{}'),
        `Reddit rejected the post to r/${postData.sr}: ${all.json.errors
          .map((e) => _optionalChain([e, 'optionalAccess', _47 => _47[1]]) || _optionalChain([e, 'optionalAccess', _48 => _48[0]]) || '')
          .join(', ')}`
      );
    }

    // Self/link posts answer with the created post directly.
    if (_optionalChain([all, 'optionalAccess', _49 => _49.json, 'optionalAccess', _50 => _50.data, 'optionalAccess', _51 => _51.id])) {
      data.results = [
        ...data.results,
        {
          postId: all.json.data.id,
          releaseURL:
            all.json.data.url || `https://www.reddit.com/r/${postData.sr}`,
        },
      ];
      data.cursor += 1;
      data.armed = undefined;

      if (data.cursor >= data.subreddits.length) {
        return this.completedResponse(data.results);
      }

      return { status: 'pending', pendingData: data };
    }

    // Media posts only answer with a websocket url: mark the submit as
    // accepted, the next check recovers the post id from the submitted
    // listing - a held-open websocket has no place inside an activity.
    data.armed = { ...data.armed, submitted: true };
    return { status: 'pending', pendingData: data };
  }

  // Old blocking behavior, kept for workflow versions before v1.0.6 that still
  // run and don't know how to resolve a `pending` response - they submit every
  // subreddit inside the activity like before.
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
      const check = await this.checkPostStatus(
        accessToken,
        pendingData,
        integration
      );

      if (check.status === 'ready') {
        const finalize = await this.finalizePost(
          accessToken,
          check.pendingData,
          integration
        );

        if (finalize.status === 'completed') {
          return [
            {
              id: response.id,
              postId: finalize.postId,
              releaseURL: finalize.releaseURL,
              status: 'published',
            },
          ];
        }

        pendingData = finalize.pendingData;
      } else if (check.status === 'completed') {
        return [
          {
            id: response.id,
            postId: check.postId,
            releaseURL: check.releaseURL,
            status: 'published',
          },
        ];
      } else {
        pendingData = check.pendingData;
      }

      // Cap below the 10-minute activity timeout of the old workflows using
      // this method: some subreddits may already be live at this point, so
      // timing the activity out (which retries and re-submits) is far worse
      // than failing here - the old websocket wait could hang forever.
      if (Date.now() - started > 8 * 60 * 1000) {
        throw new BadBody(
          this.identifier,
          '{}',
          Buffer.from('{}'),
          'Reddit took too long to answer, please check your account before posting again'
        );
      }

      // Keeps the old 5-second spacing between subreddit submissions.
      await timer(5000);
    }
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

    // Reddit uses thing_id format like t3_xxx for posts
    const thingId = postId.startsWith('t3_') ? postId : `t3_${postId}`;

    const {
      json: {
        data: {
          things: [
            {
              data: { id: commentId, permalink },
            },
          ],
        },
      },
    } = await (
      await this.fetch('https://oauth.reddit.com/api/comment', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          text: commentPost.message,
          thing_id: thingId,
          api_type: 'json',
        }),
      })
    ).json();

    return [
      {
        postId: commentId,
        releaseURL: 'https://www.reddit.com' + permalink,
        id: commentPost.id,
        status: 'published',
      },
    ];
  }

  async postAnalytics(
    integrationId,
    accessToken,
    postId,
    fromDate
  ) {
    const today = dayjs().format('YYYY-MM-DD');

    // postId is comma-separated if posted to multiple subreddits, stored
    // without the t3_ prefix the info endpoint expects
    const fullnames = postId
      .split(',')
      .map((p) => p.trim())
      .filter((p) => /^(t3_)?[a-z0-9]+$/i.test(p))
      .map((p) => (p.startsWith('t3_') ? p : `t3_${p}`));

    if (!fullnames.length) {
      return [];
    }

    try {
      const { data } = await (
        await this.fetch(
          `https://oauth.reddit.com/api/info?id=${fullnames.join(',')}`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
          'reddit',
          0,
          true
        )
      ).json();

      const posts = (_optionalChain([data, 'optionalAccess', _52 => _52.children]) || [])
        .map((c) => _optionalChain([c, 'optionalAccess', _53 => _53.data]))
        .filter((p) => _optionalChain([p, 'optionalAccess', _54 => _54.id]));

      if (!posts.length) {
        return [];
      }

      const sum = (key) =>
        posts.reduce((acc, p) => acc + (Number(p[key]) || 0), 0);

      const ratios = posts
        .map((p) => p.upvote_ratio)
        .filter((p) => typeof p === 'number');

      const result = [
        {
          label: 'Score',
          percentageChange: 0,
          data: [{ total: String(sum('score')), date: today }],
        },
        {
          label: 'Comments',
          percentageChange: 0,
          data: [{ total: String(sum('num_comments')), date: today }],
        },
      ];

      // A ratio is never summed: the mean across the subreddits, as a percentage
      if (ratios.length) {
        const ratio =
          ratios.reduce((acc, p) => acc + p, 0) / ratios.length;

        result.push({
          label: 'Upvote Ratio',
          percentageChange: 0,
          average: true,
          data: [
            { total: String(Math.round(ratio * 10000) / 100), date: today },
          ],
        });
      }

      return result;
    } catch (err) {
      // Expired or revoked token, checkPostAnalytics refreshes it and retries once
      if (err instanceof RefreshToken || err instanceof Disconnect) {
        throw err;
      }
      console.error(
        'Error fetching Reddit post analytics:',
        _optionalChain([err, 'optionalAccess', _55 => _55.cause, 'optionalAccess', _56 => _56.code]) || _optionalChain([err, 'optionalAccess', _57 => _57.message]) || err
      );
      return [];
    }
  }

  @Tool({
    description: 'Get list of subreddits with information',
    dataSchema: [
      {
        key: 'word',
        type: 'string',
        description: 'Search subreddit by string',
      },
    ],
  })
  async subreddits(accessToken, data) {
    // A pasted "r/name" or reddit.com/r/name URL: search by the name alone (the
    // full URL matches nothing) and put that exact subreddit first if it exists.
    const named = String(data.word || '').match(/(?:^|\/)r\/([A-Za-z0-9_]+)/);
    const word = named ? named[1] : data.word;
    const exact = named
      ? await this.subredditByName(accessToken, named[1])
      : [];

    const {
      data: { children },
    } = await (
      await this.fetch(
        `https://oauth.reddit.com/subreddits/search?show=public&q=${word}&sort=activity&show_users=false&limit=10`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        },
        'reddit',
        0,
        false
      )
    ).json();

    return [
      ...exact,
      ...children
        .filter(
          ({ data }) =>
            data.subreddit_type === 'public' &&
            data.submission_type !== 'image' &&
            !exact.some((e) => e.id === data.id)
        )
        .map(({ data: { title, url, id } }) => ({
          title,
          name: url,
          id,
        })),
    ];
  }

   async subredditByName(accessToken, name) {
    let about;
    try {
      about = await (
        await this.fetch(
          `https://oauth.reddit.com/r/${name}/about`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/x-www-form-urlencoded',
            },
          },
          'reddit',
          0,
          false
        )
      ).json();
    } catch (err) {
      if (err instanceof RefreshToken || err instanceof Disconnect) {
        throw err;
      }
      return [];
    }

    if (
      _optionalChain([about, 'optionalAccess', _58 => _58.kind]) !== 't5' ||
      about.data.subreddit_type !== 'public' ||
      about.data.submission_type === 'image'
    ) {
      return [];
    }

    return [
      { title: about.data.title, name: about.data.url, id: about.data.id },
    ];
  }

   getPermissions(submissionType, allow_images) {
    const permissions = [];
    if (['any', 'self'].indexOf(submissionType) > -1) {
      permissions.push('self');
    }

    if (['any', 'link'].indexOf(submissionType) > -1) {
      permissions.push('link');
    }

    if (allow_images) {
      permissions.push('media');
    }

    return permissions;
  }

  @Tool({
    description: 'Get list of flairs and restrictions for a subreddit',
    dataSchema: [
      {
        key: 'subreddit',
        type: 'string',
        description:
          'Search flairs and restrictions by subreddit key should be "/r/[name]"',
      },
    ],
  })
  async restrictions(accessToken, data) {
    const {
      data: { submission_type, allow_images, ...all2 },
    } = await (
      await this.fetch(
        `https://oauth.reddit.com/${data.subreddit}/about`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        },
        'reddit',
        0,
        false
      )
    ).json();

    const { is_flair_required, ...all } = await (
      await this.fetch(
        `https://oauth.reddit.com/api/v1/${
          data.subreddit.split('/r/')[1]
        }/post_requirements`,
        {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
        },
        'reddit',
        0,
        false
      )
    ).json();

    // eslint-disable-next-line no-async-promise-executor
    const newData = await new Promise(
      async (res) => {
        try {
          const flair = await (
            await this.fetch(
              `https://oauth.reddit.com/${data.subreddit}/api/link_flair_v2`,
              {
                method: 'GET',
                headers: {
                  Authorization: `Bearer ${accessToken}`,
                  'Content-Type': 'application/x-www-form-urlencoded',
                },
              },
              'reddit',
              0,
              false
            )
          ).json();

          res(flair);
        } catch (err) {
          return res([]);
        }
      }
    );

    return {
      subreddit: data.subreddit,
      allow: this.getPermissions(submission_type, allow_images),
      is_flair_required: is_flair_required && newData.length > 0,
      flairs:
        _optionalChain([newData, 'optionalAccess', _59 => _59.map, 'optionalCall', _60 => _60((p) => ({
          id: p.id,
          name: p.text,
        }))]) || [],
    };
  }
}
