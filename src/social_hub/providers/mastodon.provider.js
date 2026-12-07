 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }







import { makeId } from '@gitroom/nestjs-libraries/services/make.is';
import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import {
  BadBody,
  RefreshToken,
  SocialAbstract,
} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { getSsrfSafeDispatcher } from '@gitroom/nestjs-libraries/dtos/webhooks/ssrf.safe.dispatcher';
import { timer } from '@gitroom/helpers/utils/timer';
import dayjs from 'dayjs';


import FormDataUpload from 'form-data';
import { PassThrough, Readable } from 'stream';

// Travels through the workflow history between postPending, checkPostStatus
// and finalizePost - keep it small JSON (the instance url, media ids and the
// status content). The url makes checkPostStatus / finalizePost work the same
// for the default instance and custom instances.







export class MastodonProvider extends SocialAbstract  {constructor(...args) { super(...args); MastodonProvider.prototype.__init.call(this);MastodonProvider.prototype.__init2.call(this);MastodonProvider.prototype.__init3.call(this);MastodonProvider.prototype.__init4.call(this);MastodonProvider.prototype.__init5.call(this);MastodonProvider.prototype.__init6.call(this); }
   __init() {this.maxConcurrentJob = 10} // Mastodon limits are per user, not per app
  __init2() {this.identifier = 'mastodon'}
  __init3() {this.name = 'Mastodon'}
  __init4() {this.isBetweenSteps = false}
  __init5() {this.scopes = ['write:statuses', 'profile', 'write:media']}
  __init6() {this.editor = 'normal' }
  maxLength() {
    return 500;
  }

   handleErrors(
    body,
    status
  )

 {
    if (body.includes('Your login is currently disabled')) {
      return {
        type: 'refresh-token',
        value: 'Your login is currently disabled',
      };
    }

    if (body.includes('not finished processing')) {
      return {
        type: 'bad-body',
        value:
          'The media was still processing when the post was published, please try again',
      };
    }

    if (body.includes('could not be found')) {
      return {
        type: 'bad-body',
        value:
          'The uploaded media expired before the post was published, please post again',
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
   generateUrlDynamic(
    customUrl,
    state,
    clientId,
    url
  ) {
    return `${customUrl}/oauth/authorize?client_id=${clientId}&response_type=code&redirect_uri=${encodeURIComponent(
      `${url}/integrations/social/mastodon`
    )}&scope=${this.scopes.join('+')}&state=${state}`;
  }

  async generateAuthUrl() {
    const state = makeSecureId(6);
    const url = this.generateUrlDynamic(
      process.env.MASTODON_URL || 'https://mastodon.social',
      state,
      process.env.MASTODON_CLIENT_ID,
      process.env.FRONTEND_URL
    );
    return {
      url,
      codeVerifier: makeSecureId(10),
      state,
    };
  }

   async dynamicAuthenticate(
    clientId,
    clientSecret,
    url,
    code
  ) {
    const form = new FormData();
    form.append('client_id', clientId);
    form.append('client_secret', clientSecret);
    form.append('code', code);
    form.append('grant_type', 'authorization_code');
    form.append(
      'redirect_uri',
      `${process.env.FRONTEND_URL}/integrations/social/mastodon`
    );
    form.append('scope', this.scopes.join(' '));

    const tokenInformation = await (
      await this.fetch(`${url}/oauth/token`, {
        method: 'POST',
        body: form,
      })
    ).json();

    const personalInformation = await (
      await this.fetch(`${url}/api/v1/accounts/verify_credentials`, {
        headers: {
          Authorization: `Bearer ${tokenInformation.access_token}`,
        },
      })
    ).json();

    return {
      id: personalInformation.id,
      name: personalInformation.display_name || personalInformation.acct,
      accessToken: tokenInformation.access_token,
      refreshToken: 'null',
      expiresIn: dayjs().add(100, 'years').unix() - dayjs().unix(),
      picture: _optionalChain([personalInformation, 'optionalAccess', _ => _.avatar]) || '',
      username: personalInformation.username,
    };
  }

  async authenticate(params



) {
    return this.dynamicAuthenticate(
      process.env.MASTODON_CLIENT_ID,
      process.env.MASTODON_CLIENT_SECRET,
      process.env.MASTODON_URL || 'https://mastodon.social',
      params.code
    );
  }

  async uploadFile(
    instanceUrl,
    fileUrl,
    accessToken,
    alt
  ) {
    // The file is streamed straight from storage into the Mastodon upload
    // request instead of being buffered in memory. Both requests keep the
    // SSRF-safe dispatcher because the URLs are not fully under our control,
    // and the whole request is rebuilt per attempt by runStreamedUpload since
    // a consumed stream can't be replayed.
    const upload = async (version) => {
      const fileResponse = await fetch(fileUrl, {
        // identity encoding so content-length matches the streamed bytes
        headers: { 'accept-encoding': 'identity' },
        // @ts-ignore - undici-only option; blocks SSRF to internal IPs
        dispatcher: getSsrfSafeDispatcher(),
      });
      if (!fileResponse.ok || !fileResponse.body) {
        throw new Error(`Failed to fetch media: ${fileResponse.statusText}`);
      }
      const contentLength = Number(
        fileResponse.headers.get('content-length') || 0
      );

      const form = new FormDataUpload();
      form.append('file', Readable.fromWeb(fileResponse.body ), {
        filename: _optionalChain([fileUrl, 'access', _2 => _2.split, 'call', _3 => _3('/'), 'access', _4 => _4.pop, 'call', _5 => _5(), 'optionalAccess', _6 => _6.split, 'call', _7 => _7('?'), 'access', _8 => _8[0]]) || 'file',
        ...(contentLength ? { knownLength: contentLength } : {}),
      });
      if (alt) {
        form.append('description', alt);
      }

      const mediaResponse = await fetch(`${instanceUrl}/api/${version}/media`, {
        method: 'POST',
        headers: {
          ...form.getHeaders(),
          // Some Mastodon front-ends reject chunked multipart, so send an
          // exact Content-Length whenever the source size is known.
          ...(contentLength
            ? { 'Content-Length': String(form.getLengthSync()) }
            : {}),
          Authorization: `Bearer ${accessToken}`,
        },
        // form-data is an old-style stream undici can't consume directly;
        // piping through a PassThrough turns it into a proper Readable.
        body: form.pipe(new PassThrough()),
        // Required by undici when streaming a request body.
        duplex: 'half',
        // @ts-ignore - undici-only option; blocks SSRF to internal IPs
        dispatcher: getSsrfSafeDispatcher(),
      } );

      if (
        mediaResponse.status !== 200 &&
        mediaResponse.status !== 201 &&
        mediaResponse.status !== 202
      ) {
        throw {
          response: {
            status: mediaResponse.status,
            data: await mediaResponse.text().catch(() => '{}'),
          },
        };
      }

      return (await mediaResponse.json()) ;
    };

    // v1 is deprecated; it stays as a fallback when the v2 upload fails,
    // except on a rate limit, which runStreamedUpload retries after a wait.
    const media = await this.runStreamedUpload(async () => {
      try {
        return await upload('v2');
      } catch (err) {
        if (!_optionalChain([err, 'optionalAccess', _9 => _9.response]) || err.response.status === 429) {
          throw err;
        }
        return upload('v1');
      }
    }, this.identifier);

    return media.id;
  }

   async dynamicPostPending(
    id,
    accessToken,
    url,
    postDetails
  ) {
    const [firstPost] = postDetails;

    // Upload the media now; a 202 means the instance is still processing it
    // (videos, large GIFs) and attaching it to a status too early fails with
    // 422 - the wait moves to checkPostStatus. The status itself is only
    // created by finalizePost, so nothing here is irreversible.
    const uploadFiles = await Promise.all(
      _optionalChain([firstPost, 'optionalAccess', _10 => _10.media, 'optionalAccess', _11 => _11.map, 'call', _12 => _12((media) =>
        this.uploadFile(url, media.path, accessToken, media.alt)
      )]) || []
    );

    return [
      {
        id: firstPost.id,
        releaseURL: '',
        postId: '',
        status: 'pending',
        pendingData: {
          url,
          message: firstPost.message,
          mediaIds: uploadFiles.filter(Boolean),
          // Statuses POSTs are deduplicated by Mastodon via Idempotency-Key.
          // Generated once per publish run: it rides pendingData through the
          // workflow history, so finalize retries within this run dedupe -
          // but an edited post re-published in a fresh run gets a new key
          // (the db post id alone would silently return the old status).
          idempotencyKey: `${firstPost.id}-${makeId(5)}`,
        } ,
      },
    ];
  }

   async checkPostStatus(
    accessToken,
    pendingData,
    integration
  ) {
    // Text-only statuses have no asynchronous processing step.
    if (!_optionalChain([pendingData, 'access', _13 => _13.mediaIds, 'optionalAccess', _14 => _14.length])) {
      return { status: 'ready', pendingData };
    }

    // GET /api/v1/media/:id answers 206 while the media is still processing
    // and 200 once it is ready - exactly the pending/ready split. this.fetch
    // treats 206 as an error, so use the raw fetch with the SSRF-safe
    // dispatcher (the instance URL is user-influenced for custom instances).
    for (const mediaId of pendingData.mediaIds) {
      let response;
      try {
        response = await fetch(`${pendingData.url}/api/v1/media/${mediaId}`, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
          // @ts-ignore - undici-only option; blocks SSRF to internal IPs
          dispatcher: getSsrfSafeDispatcher(),
        } );
      } catch (err) {
        // Transient status-check error: the media may finish processing just
        // fine, keep polling - if the instance stays broken the workflow
        // exhausts its checks and warns the user properly.
        return { status: 'pending', pendingData };
      }

      if (response.status === 206) {
        // consume the body so the undici socket is released between polls
        await response.text().catch(() => '');
        return { status: 'pending', pendingData };
      }

      if (response.status === 401) {
        throw new RefreshToken(
          this.identifier,
          await response.text().catch(() => '{}'),
          '{}'
        );
      }

      if (response.status === 404 || response.status === 410) {
        // The media GET only sees UNATTACHED media: after a finalize whose
        // outcome was lost, an already-published status makes its media 404
        // here. Never conclude "expired, post again" (that instruction is the
        // duplicate path) - keep checking the remaining media (a later 206
        // still wins) and let the idempotent finalize either dedupe into the
        // existing status or get Mastodon's verdict.
        await response.text().catch(() => '');
        continue;
      }

      if (response.status === 422) {
        throw new BadBody(
          this.identifier,
          await response.text().catch(() => '{}'),
          '{}',
          'The uploaded media expired before the post was published, please post again'
        );
      }

      await response.text().catch(() => '');

      if (response.status !== 200) {
        // Unknown answer on a read-only check: treat as transient.
        return { status: 'pending', pendingData };
      }
    }

    return { status: 'ready', pendingData };
  }

   async finalizePost(
    accessToken,
    pendingData,
    integration
  ) {
    const form = new FormData();
    form.append('status', pendingData.message);
    form.append('visibility', 'public');
    for (const file of pendingData.mediaIds || []) {
      form.append('media_ids[]', file);
    }

    const post = await (
      await this.fetch(`${pendingData.url}/api/v1/statuses`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          // Mastodon deduplicates statuses POSTs on this key (kept for about
          // an hour): a finalize retry after an unknown outcome returns the
          // already-created status instead of publishing twice. Guarded so a
          // missing key never serializes as the literal "undefined" header,
          // which would dedupe against an unrelated post.
          ...(pendingData.idempotencyKey
            ? { 'Idempotency-Key': pendingData.idempotencyKey }
            : {}),
        },
        body: form,
      })
    ).json();

    return {
      status: 'completed',
      postId: post.id,
      releaseURL: `${pendingData.url}/statuses/${post.id}`,
    };
  }

  // Old blocking behavior, kept for workflow versions before v1.0.6 that still
  // run and don't know how to resolve a `pending` response - they wait for the
  // media processing and create the status inside the activity like before.
  async dynamicPost(
    id,
    accessToken,
    url,
    postDetails
  ) {
    const [response] = await this.dynamicPostPending(
      id,
      accessToken,
      url,
      postDetails
    );

    let pendingData = response.pendingData;
    const started = Date.now();

    // eslint-disable-next-line no-constant-condition
    while (true) {
      // {} as Integration is safe here: checkPostStatus and finalizePost read
      // everything from pendingData (including the instance url) - keep it
      // that way if either method ever grows an integration dependency.
      const check = await this.checkPostStatus(
        accessToken,
        pendingData,
        {} 
      );

      if (check.status === 'ready') {
        const finalize = await this.finalizePost(
          accessToken,
          check.pendingData,
          {} 
        );

        if (finalize.status === 'completed') {
          return [
            {
              id: response.id,
              postId: finalize.postId,
              releaseURL: finalize.releaseURL,
              status: 'completed',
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
            status: 'completed',
          },
        ];
      } else {
        pendingData = check.pendingData;
      }

      // Cap below the 10-minute activity timeout of the old workflows using
      // this method: failing here is safe (the status is only created once the
      // media is ready), timing the activity out is not - a retried activity
      // would upload and publish again.
      if (Date.now() - started > 8 * 60 * 1000) {
        throw new BadBody(
          this.identifier,
          '{}',
          '{}',
          'The media took too long to process, please try again'
        );
      }

      await timer(20000);
    }
  }

  async dynamicComment(
    id,
    postId,
    lastCommentId,
    accessToken,
    url,
    postDetails
  ) {
    const [commentPost] = postDetails;
    const replyToId = lastCommentId || postId;

    const uploadFiles = await Promise.all(
      _optionalChain([commentPost, 'optionalAccess', _15 => _15.media, 'optionalAccess', _16 => _16.map, 'call', _17 => _17((media) =>
        this.uploadFile(url, media.path, accessToken, media.alt)
      )]) || []
    );

    // v2 uploads of videos / GIFs / audio are processed asynchronously and
    // can't be attached to a status until they are ready.
    const started = Date.now();
    while (
      (
        await this.checkPostStatus(
          accessToken,
          {
            url,
            message: commentPost.message,
            mediaIds: uploadFiles,
            idempotencyKey: '',
          },
          {} 
        )
      ).status !== 'ready'
    ) {
      if (Date.now() - started > 8 * 60 * 1000) {
        throw new BadBody(
          this.identifier,
          '{}',
          '{}',
          'The media took too long to process, please try again'
        );
      }

      await timer(20000);
    }

    const form = new FormData();
    form.append('status', commentPost.message);
    form.append('visibility', 'public');
    form.append('in_reply_to_id', replyToId);
    if (uploadFiles.length) {
      for (const file of uploadFiles) {
        form.append('media_ids[]', file);
      }
    }

    const post = await (
      await this.fetch(`${url}/api/v1/statuses`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        body: form,
      })
    ).json();

    return [
      {
        id: commentPost.id,
        postId: post.id,
        releaseURL: `${url}/statuses/${post.id}`,
        status: 'completed',
      },
    ];
  }

  async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    return this.dynamicPost(
      id,
      accessToken,
      process.env.MASTODON_URL || 'https://mastodon.social',
      postDetails
    );
  }

  async postPending(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    return this.dynamicPostPending(
      id,
      accessToken,
      process.env.MASTODON_URL || 'https://mastodon.social',
      postDetails
    );
  }

  async comment(
    id,
    postId,
    lastCommentId,
    accessToken,
    postDetails,
    integration
  ) {
    return this.dynamicComment(
      id,
      postId,
      lastCommentId,
      accessToken,
      process.env.MASTODON_URL || 'https://mastodon.social',
      postDetails
    );
  }

  async postAnalytics(
    integrationId,
    accessToken,
    postId,
    date
  ) {
    return this.dynamicPostAnalytics(
      process.env.MASTODON_URL || 'https://mastodon.social',
      postId
    );
  }

   async dynamicPostAnalytics(
    url,
    postId
  ) {
    const today = dayjs().format('YYYY-MM-DD');

    try {
      // Sent without the token on purpose: public statuses need none, and
      // ours only has write scopes - Mastodon answers 403 to a token missing
      // read:statuses on this endpoint.
      const status = await (
        await this.fetch(`${url}/api/v1/statuses/${postId}`)
      ).json();

      if (!_optionalChain([status, 'optionalAccess', _18 => _18.id])) {
        return [];
      }

      const result = [];

      if (status.favourites_count !== undefined) {
        result.push({
          label: 'Favorites',
          percentageChange: 0,
          data: [{ total: String(status.favourites_count), date: today }],
        });
      }

      if (status.reblogs_count !== undefined) {
        result.push({
          label: 'Boosts',
          percentageChange: 0,
          data: [{ total: String(status.reblogs_count), date: today }],
        });
      }

      if (status.replies_count !== undefined) {
        result.push({
          label: 'Replies',
          percentageChange: 0,
          data: [{ total: String(status.replies_count), date: today }],
        });
      }

      if (status.quotes_count !== undefined) {
        result.push({
          label: 'Quotes',
          percentageChange: 0,
          data: [{ total: String(status.quotes_count), date: today }],
        });
      }

      return result;
    } catch (err) {
      console.error(
        'Error fetching Mastodon post analytics:',
        _optionalChain([err, 'optionalAccess', _19 => _19.cause, 'optionalAccess', _20 => _20.code]) || _optionalChain([err, 'optionalAccess', _21 => _21.message]) || err
      );
      return [];
    }
  }
}
