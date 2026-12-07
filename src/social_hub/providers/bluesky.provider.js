 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }







import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { setHeartbeatDetails } from '@gitroom/nestjs-libraries/temporal/temporal.heartbeat';
import {
  BadBody,
  RefreshToken,
  SocialAbstract,

} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import {
  BskyAgent,
  RichText,


  AtpAgent,

} from '@atproto/api';
import dayjs from 'dayjs';

import { AuthService } from '@gitroom/helpers/auth/auth.service';
import { isSafePublicHttpsUrl } from '@gitroom/nestjs-libraries/dtos/webhooks/webhook.url.validator';
import {
  getSsrfSafeAxios,
  getSsrfSafeDispatcher,
  getSsrfSafeFetch,
} from '@gitroom/nestjs-libraries/dtos/webhooks/ssrf.safe.dispatcher';
import sharp from 'sharp';

import { timer } from '@gitroom/helpers/utils/timer';
import { stripHtmlValidation } from '@gitroom/helpers/utils/strip.html.validation';

import { hasExtension } from '@gitroom/helpers/utils/has.extension';

async function reduceImageBySize(url, maxSizeKB = 976) {
  try {
    // Fetch the image from the URL
    const response = await getSsrfSafeAxios().get(url, {
      responseType: 'arraybuffer',
    });
    let imageBuffer = Buffer.from(response.data);

    // Use sharp to get the metadata of the image
    const metadata = await sharp(imageBuffer).metadata();
    let width = metadata.width;
    let height = metadata.height;

    // Resize iteratively until the size is below the threshold
    while (imageBuffer.length / 1024 > maxSizeKB) {
      width = Math.floor(width * 0.9); // Reduce dimensions by 10%
      height = Math.floor(height * 0.9);

      // Resize the image
      const resizedBuffer = await sharp(imageBuffer)
        .resize({ width, height })
        .toBuffer();

      imageBuffer = resizedBuffer;

      if (width < 10 || height < 10) break; // Prevent overly small dimensions
    }

    return { width, height, buffer: imageBuffer };
  } catch (error) {
    console.error('Error processing image:', error);
    throw error;
  }
}

// Streams the video bytes to the Bluesky video service and returns the job
// status - it does NOT wait for the processing. The blob only exists once the
// job completes; a BlobRef can't survive JSON serialization through the
// workflow history, so callers re-read it from getVideoJobStatus when needed.
async function startVideoUpload(
  agent,
  videoPath
) {
  const { data: serviceAuth } = await agent.com.atproto.server.getServiceAuth({
    aud: `did:web:${agent.dispatchUrl.host}`,
    lxm: 'com.atproto.repo.uploadBlob',
    exp: Date.now() / 1000 + 60 * 30, // 30 minutes
  });

  // The video is never buffered in memory: the size comes from a HEAD request
  // and the bytes are streamed straight from the source into the upload.
  setHeartbeatDetails('bluesky: video size');
  const headResponse = await fetch(videoPath, {
    method: 'HEAD',
    // identity encoding so content-length matches the bytes the GET streams
    headers: { 'accept-encoding': 'identity' },
    // @ts-ignore - undici-only option; blocks SSRF to internal IPs
    dispatcher: getSsrfSafeDispatcher(),
  });
  const videoSize = Number(headResponse.headers.get('content-length') || 0);
  if (!headResponse.ok || !videoSize) {
    throw new BadBody(
      'bluesky',
      '{}',
      {} ,
      'Could not determine the video size for Bluesky upload'
    );
  }

  setHeartbeatDetails('bluesky: read video');
  const videoResponse = await fetch(videoPath, {
    headers: { 'accept-encoding': 'identity' },
    // @ts-ignore - undici-only option; blocks SSRF to internal IPs
    dispatcher: getSsrfSafeDispatcher(),
  });
  if (!videoResponse.ok || !videoResponse.body) {
    throw new Error(`Failed to fetch video: ${videoResponse.statusText}`);
  }

  console.log('Uploading video', videoPath, videoSize);

  const uploadUrl = new URL(
    'https://video.bsky.app/xrpc/app.bsky.video.uploadVideo'
  );
  uploadUrl.searchParams.append('did', agent.session.did);
  uploadUrl.searchParams.append('name', videoPath.split('/').pop());

  setHeartbeatDetails('bluesky: upload video');
  const uploadResponse = await fetch(uploadUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${serviceAuth.token}`,
      'Content-Type': 'video/mp4',
      'Content-Length': videoSize.toString(),
    },
    body: videoResponse.body,
    // Required by undici when streaming a request body.
    duplex: 'half',
  } );

  const jobStatus = (await uploadResponse.json()) ;
  console.log('JobId:', jobStatus.jobId);

  if (jobStatus.state === 'JOB_STATE_FAILED') {
    throw new BadBody(
      'bluesky',
      JSON.stringify({}),
      {} ,
      'Could not upload video, job failed'
    );
  }

  return jobStatus;
}

// Single read of the processing job - the endpoint is public (no login), so
// status checks never spend Bluesky's strict createSession rate limits.
async function getVideoJobStatus(
  jobId
) {
  const videoAgent = new AtpAgent({ service: 'https://video.bsky.app' });
  const { data: status } = await videoAgent.app.bsky.video.getJobStatus({
    jobId,
  });
  return status.jobStatus;
}

// Blocking upload+wait, used by the paths that still resolve everything inside
// one activity (comments, and post() for pre-v1.0.6 workflows).
async function uploadVideo(
  agent,
  videoPath
) {
  const jobStatus = await startVideoUpload(agent, videoPath);
  let blob = jobStatus.blob;

  let attempts = 0;
  const maxAttempts = 18; // ~9 minutes at 30s interval
  while (!blob) {
    if (attempts++ >= maxAttempts) {
      throw new BadBody(
        'bluesky',
        JSON.stringify({}),
        {} ,
        'Video upload timed out, job did not complete'
      );
    }

    const status = await getVideoJobStatus(jobStatus.jobId);
    console.log('Status:', status.state, status.progress || '');
    if (status.blob) {
      blob = status.blob;
    }

    if (status.state === 'JOB_STATE_FAILED') {
      throw new BadBody(
        'bluesky',
        JSON.stringify({}),
        {} ,
        'Could not upload video, job failed'
      );
    }

    await timer(30000);
  }

  console.log('posting video...');

  return {
    $type: 'app.bsky.embed.video',
    video: blob,
  } ;
}

// Travels through the workflow history between postPending, checkPostStatus
// and finalizePost - keep it small JSON: the video job id and the post
// content, never a BlobRef (it does not survive JSON serialization).
















@Rules(
  'Bluesky can have maximum 1 video or 4 pictures in one post, it can also be without attachments'
)
export class BlueskyProvider extends SocialAbstract  {constructor(...args) { super(...args); BlueskyProvider.prototype.__init.call(this);BlueskyProvider.prototype.__init2.call(this);BlueskyProvider.prototype.__init3.call(this);BlueskyProvider.prototype.__init4.call(this);BlueskyProvider.prototype.__init5.call(this);BlueskyProvider.prototype.__init6.call(this);BlueskyProvider.prototype.__init7.call(this); }
   __init() {this.maxConcurrentJob = 6} // Bluesky limits are per account and per IP
  __init2() {this.identifier = 'bluesky'}
  __init3() {this.name = 'Bluesky'}
  __init4() {this.toolTip =
    'We don’t currently support two-factor authentication. If it’s enabled on Bluesky, you’ll need to disable it.'}
  __init5() {this.isBetweenSteps = false}
  __init6() {this.scopes = ['write:statuses', 'profile', 'write:media']}
  __init7() {this.editor = 'normal' }
  maxLength() {
    return 300;
  }

   async checkValidity(
    posts
  ) {
    if (
      _optionalChain([posts, 'optionalAccess', _ => _.some, 'call', _2 => _2(
        (p) =>
          _optionalChain([p, 'optionalAccess', _3 => _3.some, 'call', _4 => _4((a) => (_nullishCoalesce(_optionalChain([a, 'optionalAccess', _5 => _5.path, 'optionalAccess', _6 => _6.indexOf, 'optionalCall', _7 => _7('mp4')]), () => ( -1))) > -1)]) &&
          (_nullishCoalesce(_optionalChain([p, 'optionalAccess', _8 => _8.length]), () => ( 0))) > 1
      )])
    ) {
      return 'You can only upload one video per post.';
    }

    if (_optionalChain([posts, 'optionalAccess', _9 => _9.some, 'call', _10 => _10((p) => (_nullishCoalesce(_optionalChain([p, 'optionalAccess', _11 => _11.length]), () => ( 0))) > 4)])) {
      return 'There can be maximum 4 pictures in a post.';
    }
    return true;
  }

  async customFields() {
    return [
      {
        key: 'service',
        label: 'Service',
        defaultValue: 'https://bsky.social',
        validation: `/^(https?:\\/\\/)?((([a-zA-Z0-9\\-_]{1,256}\\.[a-zA-Z]{2,6})|(([0-9]{1,3}\\.){3}[0-9]{1,3}))(:[0-9]{1,5})?)(\\/[^\\s]*)?$/`,
        type: 'text' ,
      },
      {
        key: 'identifier',
        label: 'Identifier',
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
    const body = JSON.parse(Buffer.from(params.code, 'base64').toString());

    // Bluesky talks to a user-supplied service URL via BskyAgent (not our
    // `this.fetch`). Every agent gets `getSsrfSafeFetch()` so its requests,
    // redirects and the PDS from the DID document included, are checked at
    // connect time; this check also stops an internal address from being saved
    // as an integration. Opt-out matches the dispatcher env.
    if (
      process.env.DISABLE_SSRF_PROTECTION !== 'true' &&
      !(await isSafePublicHttpsUrl(body.service))
    ) {
      return 'Invalid service URL: must be a public HTTPS address';
    }

    try {
      const agent = new BskyAgent({
        service: body.service,
        fetch: getSsrfSafeFetch(),
      });

      const {
        data: { accessJwt, refreshJwt, handle, did },
      } = await agent.login({
        identifier: this.loginIdentifier(body),
        password: body.password,
      });

      const profile = await agent.getProfile({
        actor: did,
      });

      return {
        refreshToken: refreshJwt,
        expiresIn: dayjs().add(100, 'years').unix() - dayjs().unix(),
        accessToken: accessJwt,
        id: did,
        name: profile.data.displayName,
        picture: _optionalChain([profile, 'optionalAccess', _12 => _12.data, 'optionalAccess', _13 => _13.avatar]) || '',
        username: profile.data.handle,
      };
    } catch (e) {
      console.log(e);
      switch (_optionalChain([e, 'optionalAccess', _14 => _14.error])) {
        case 'RateLimitExceeded':
          return 'Bluesky is temporarily refusing logins for this account, please try again later';
        case 'XRPCNotSupported':
          return 'Could not reach a Bluesky server at the Service URL';
        default:
          return 'Invalid credentials';
      }
    }
  }

  // The stored connect body keeps whatever the user typed; Bluesky reads a
  // leading "@" as an email address and rejects it, so strip it on every login.
   loginIdentifier(body) {
    return String(body.identifier || '').trim().replace(/^@/, '');
  }

   async getAgent(integration) {
    const body = JSON.parse(
      AuthService.fixedDecryption(integration.customInstanceDetails)
    );
    const agent = new BskyAgent({
      service: body.service,
      fetch: getSsrfSafeFetch(),
    });

    try {
      await agent.login({
        identifier: this.loginIdentifier(body),
        password: body.password,
      });
    } catch (err) {
      // Only a definite 4xx (bad password, account taken down) means the
      // credentials are broken. A 5xx or network error is Bluesky being
      // unavailable: let it propagate as a transient failure instead of
      // marking the channel as disconnected.
      const status = _optionalChain([err, 'optionalAccess', _15 => _15.status]);
      if (
        typeof status === 'number' &&
        status >= 400 &&
        status < 500 &&
        status !== 429
      ) {
        throw new RefreshToken('bluesky', JSON.stringify(err), {} );
      }

      throw err;
    }

    return agent;
  }

   async uploadMediaForPost(
    agent,
    post
  ) {
    // Separate images and videos
    const imageMedia =
      _optionalChain([post, 'access', _16 => _16.media, 'optionalAccess', _17 => _17.filter, 'call', _18 => _18((p) => !hasExtension(p.path, 'mp4'))]) || [];
    const videoMedia =
      _optionalChain([post, 'access', _19 => _19.media, 'optionalAccess', _20 => _20.filter, 'call', _21 => _21((p) => hasExtension(p.path, 'mp4'))]) || [];

    // Upload images
    const images = await Promise.all(
      imageMedia.map(async (p) => {
        const { buffer, width, height } = await reduceImageBySize(p.path);
        return {
          width,
          height,
          buffer: await (async () => {
            setHeartbeatDetails('bluesky: upload blob');
            return agent.uploadBlob(new Blob([buffer]));
          })(),
        };
      })
    );

    // Upload videos (only one video per post is supported by Bluesky)
    let videoEmbed = null;
    if (videoMedia.length > 0) {
      videoEmbed = await uploadVideo(agent, videoMedia[0].path);
    }

    // Determine embed based on media types
    let embed = {};
    if (videoEmbed) {
      embed = videoEmbed;
    } else if (images.length > 0) {
      embed = {
        $type: 'app.bsky.embed.images',
        images: images.map((p, index) => ({
          alt: _optionalChain([imageMedia, 'optionalAccess', _22 => _22[index], 'optionalAccess', _23 => _23.alt]) || '',
          image: p.buffer.data.blob,
          aspectRatio: {
            width: p.width,
            height: p.height,
          },
        })),
      };
    }

    return { embed, images };
  }

  async postPending(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const [firstPost] = postDetails;
    const videoMedia =
      _optionalChain([firstPost, 'access', _24 => _24.media, 'optionalAccess', _25 => _25.filter, 'call', _26 => _26((p) => hasExtension(p.path, 'mp4'))]) || [];

    // Only the video has an asynchronous processing step: start its upload job
    // now, the wait moves to checkPostStatus. Images are uploaded by
    // finalizePost (their BlobRefs can't survive JSON serialization through
    // the workflow history). Nothing here is irreversible - an unused video
    // job leaves no post behind.
    let jobId = '';
    if (videoMedia.length > 0) {
      const agent = await this.getAgent(integration);
      const jobStatus = await startVideoUpload(agent, videoMedia[0].path);
      jobId = jobStatus.jobId;
    }

    return [
      {
        id: firstPost.id,
        releaseURL: '',
        postId: '',
        status: 'pending',
        pendingData: {
          jobId,
          message: firstPost.message,
          media: (firstPost.media || []).map((m) => ({
            path: m.path,
            alt: m.alt || '',
          })),
        } ,
      },
    ];
  }

   async checkPostStatus(
    accessToken,
    pendingData,
    integration
  ) {
    // A confirmed create attempt died without reporting its result: never run
    // the create again - stop with an explicit warning instead.
    if (pendingData.attempting && pendingData.confirmed) {
      throw new BadBody(
        'bluesky',
        JSON.stringify({}),
        {} ,
        'Bluesky may have already published this post, please check your account before posting again to avoid duplicates'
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

    // Image-only posts have no asynchronous processing step.
    if (!pendingData.jobId) {
      return witness();
    }

    let status;
    try {
      status = await getVideoJobStatus(pendingData.jobId);
    } catch (err) {
      if (err instanceof RefreshToken) {
        throw err;
      }

      // Transient status-check error: the job may finish processing just
      // fine, keep polling - if the video service stays broken the workflow
      // exhausts its checks and warns the user properly.
      return { status: 'pending', pendingData };
    }

    if (status.state === 'JOB_STATE_FAILED') {
      throw new BadBody(
        'bluesky',
        JSON.stringify(status),
        {} ,
        'Could not upload video, job failed'
      );
    }

    if (status.blob) {
      return witness();
    }

    return { status: 'pending', pendingData };
  }

   async finalizePost(
    accessToken,
    pendingData,
    integration
  ) {
    // Create with an arm -> confirm -> publish handshake: the create only runs
    // after checkPostStatus witnessed the intent, so a run that dies
    // mid-create is detectable and the post is never published twice.
    if (!pendingData.attempting || !pendingData.confirmed) {
      return {
        status: 'pending',
        pendingData: { ...pendingData, attempting: true, confirmed: false },
      };
    }

    // Everything up to the create itself is preparation: none of it mutates
    // the account, so a failure here must NOT leave the confirmed handshake
    // armed - the next check would report a false "may already be published"
    // warning. Disarm and hand back to the workflow to try again instead; the
    // only unknown-outcome window left is agent.post below.
    let agent;
    let embed = {};
    let rt;
    try {
      agent = await this.getAgent(integration);

      if (pendingData.jobId) {
        // Re-read the blob from the job (a BlobRef never travels through the
        // workflow history).
        const status = await getVideoJobStatus(pendingData.jobId);

        if (status.state === 'JOB_STATE_FAILED') {
          throw new BadBody(
            'bluesky',
            JSON.stringify(status),
            {} ,
            'Could not upload video, job failed'
          );
        }

        if (!status.blob) {
          // The blob disappeared between the check and now (or the check was
          // skipped): hand back to the workflow to keep polling.
          return {
            status: 'pending',
            pendingData: {
              ...pendingData,
              attempting: false,
              confirmed: false,
            },
          };
        }

        embed = {
          $type: 'app.bsky.embed.video',
          video: status.blob,
        } ;
      } else {
        const built = await this.uploadMediaForPost(agent, {
          media: pendingData.media,
        } );
        embed = built.embed;
      }

      rt = new RichText({
        text: pendingData.message,
      });

      await rt.detectFacets(agent);
    } catch (err) {
      // Explicit verdicts keep their meaning: a failed video job fails the
      // post, an invalid login goes through the refresh-token flow.
      if (err instanceof BadBody || err instanceof RefreshToken) {
        throw err;
      }

      // Repeated preparation failures mean the integration is broken, not
      // flaky: fail with an accurate message - nothing was ever created, so
      // this is safe and beats exhausting the check budget into a misleading
      // "check your account" warning.
      if ((pendingData.prepFailures || 0) >= 4) {
        const reason = _optionalChain([(err ), 'optionalAccess', _27 => _27.message]) || String(err);
        throw new BadBody(
          'bluesky',
          JSON.stringify({ message: reason }),
          {} ,
          `Could not prepare the post for Bluesky, nothing was published: ${reason}`
        );
      }

      // Transient preparation error, nothing was created: disarm so the
      // workflow keeps polling and a later cycle re-arms.
      return {
        status: 'pending',
        pendingData: {
          ...pendingData,
          attempting: false,
          confirmed: false,
          prepFailures: (pendingData.prepFailures || 0) + 1,
        },
      };
    }

    let uri;
    try {
      setHeartbeatDetails('bluesky: create post');
      // @ts-ignore
      const created = await agent.post({
        text: rt.text,
        facets: rt.facets,
        createdAt: new Date().toISOString(),
        ...(Object.keys(embed).length > 0 ? { embed } : {}),
      });
      uri = created.uri;
    } catch (err) {
      // A definite 4xx rejection (invalid record, payload too large) means
      // the post was NOT created: fail it properly instead of leaving the
      // armed handshake to report a false "may already be published" warning.
      // Ambiguous answers (network errors, 5xx, 429) stay on the conservative
      // unknown-outcome path. No 408 exclusion: the xrpc client maps every
      // status it does not know - including 408 - to 400 before we see it.
      const status = _optionalChain([err, 'optionalAccess', _28 => _28.status]);
      if (
        typeof status === 'number' &&
        status >= 400 &&
        status < 500 &&
        status !== 429
      ) {
        throw new BadBody(
          'bluesky',
          JSON.stringify(_optionalChain([err, 'optionalAccess', _29 => _29.error]) || _optionalChain([err, 'optionalAccess', _30 => _30.message]) || {}),
          {} ,
          'Bluesky rejected the post, nothing was published, please check the content and try again'
        );
      }

      throw err;
    }

    return {
      status: 'completed',
      postId: uri,
      releaseURL: `https://bsky.app/profile/${integration.internalId}/post/${uri
        .split('/')
        .pop()}`,
    };
  }

  // Old blocking behavior, kept for workflow versions before v1.0.6 that still
  // run and don't know how to resolve a `pending` response - they wait for the
  // processing and create the post inside the activity like before.
  async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const [response] = await this.postPending(
      id,
      accessToken,
      postDetails,
      integration
    );

    let pendingData = response.pendingData;
    const started = Date.now();

    // eslint-disable-next-line no-constant-condition
    while (true) {
      // Cap below the 10-minute activity timeout of the old workflows using
      // this method: failing here is safe (the post is only created once the
      // video is processed), timing the activity out is not - a retried
      // activity would upload and publish again.
      if (Date.now() - started > 8 * 60 * 1000) {
        throw new BadBody(
          'bluesky',
          JSON.stringify({}),
          {} ,
          'Video upload timed out, job did not complete'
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
            status: 'completed',
            releaseURL: result.releaseURL,
          },
        ];
      }

      pendingData = result.pendingData;

      // An armed pending just loops into the witnessing check; a de-armed one
      // is a transient preparation failure (login, image upload) - back off
      // before retrying instead of hammering the login endpoint.
      if (!_optionalChain([(result.pendingData ), 'optionalAccess', _31 => _31.attempting])) {
        await timer(20000);
      }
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
    const agent = await this.getAgent(integration);
    const [commentPost] = postDetails;

    const { embed } = await this.uploadMediaForPost(agent, commentPost);

    const rt = new RichText({
      text: commentPost.message,
    });

    await rt.detectFacets(agent);

    // Get the parent post info to get its CID
    const parentUri = lastCommentId || postId;

    // Fetch the parent post to get its CID
    const parentThread = await agent.getPostThread({
      uri: parentUri,
      depth: 0,
    });

    // @ts-ignore
    const parentCid = _optionalChain([parentThread, 'access', _32 => _32.data, 'access', _33 => _33.thread, 'access', _34 => _34.post, 'optionalAccess', _35 => _35.cid]);
    // @ts-ignore
    const rootUri = _optionalChain([parentThread, 'access', _36 => _36.data, 'access', _37 => _37.thread, 'access', _38 => _38.post, 'optionalAccess', _39 => _39.record, 'optionalAccess', _40 => _40.reply, 'optionalAccess', _41 => _41.root, 'optionalAccess', _42 => _42.uri]) || postId;
    // @ts-ignore
    const rootCid = _optionalChain([parentThread, 'access', _43 => _43.data, 'access', _44 => _44.thread, 'access', _45 => _45.post, 'optionalAccess', _46 => _46.record, 'optionalAccess', _47 => _47.reply, 'optionalAccess', _48 => _48.root, 'optionalAccess', _49 => _49.cid]) || parentCid;

    setHeartbeatDetails('bluesky: create post');
    // @ts-ignore
    const { cid, uri, commit } = await agent.post({
      text: rt.text,
      facets: rt.facets,
      createdAt: new Date().toISOString(),
      ...(Object.keys(embed).length > 0 ? { embed } : {}),
      reply: {
        root: {
          uri: rootUri,
          cid: rootCid,
        },
        parent: {
          uri: parentUri,
          cid: parentCid,
        },
      },
    });

    return [
      {
        id: commentPost.id,
        postId: uri,
        status: 'completed',
        releaseURL: `https://bsky.app/profile/${id}/post/${uri
          .split('/')
          .pop()}`,
      },
    ];
  }

  // postId is the at:// post URI. Read from the public AppView: it needs no
  // login (the stored accessJwt is short-lived and createSession is strictly
  // rate limited) and indexes posts from every PDS, self-hosted ones included.
  async postAnalytics(
    integrationId,
    accessToken,
    postId,
    date
  ) {
    const today = dayjs().format('YYYY-MM-DD');

    try {
      const data = await (
        await fetch(
          `https://public.api.bsky.app/xrpc/app.bsky.feed.getPosts?uris=${encodeURIComponent(
            postId
          )}`
        )
      ).json();

      const post = _optionalChain([data, 'optionalAccess', _50 => _50.posts, 'optionalAccess', _51 => _51[0]]);

      if (!post) {
        return [];
      }

      const result = [];

      if (post.likeCount !== undefined) {
        result.push({
          label: 'Likes',
          percentageChange: 0,
          data: [{ total: String(post.likeCount), date: today }],
        });
      }

      if (post.repostCount !== undefined) {
        result.push({
          label: 'Reposts',
          percentageChange: 0,
          data: [{ total: String(post.repostCount), date: today }],
        });
      }

      if (post.replyCount !== undefined) {
        result.push({
          label: 'Replies',
          percentageChange: 0,
          data: [{ total: String(post.replyCount), date: today }],
        });
      }

      if (post.quoteCount !== undefined) {
        result.push({
          label: 'Quotes',
          percentageChange: 0,
          data: [{ total: String(post.quoteCount), date: today }],
        });
      }

      if (post.bookmarkCount !== undefined) {
        result.push({
          label: 'Bookmarks',
          percentageChange: 0,
          data: [{ total: String(post.bookmarkCount), date: today }],
        });
      }

      return result;
    } catch (err) {
      console.error(
        'Error fetching Bluesky post analytics:',
        _optionalChain([err, 'optionalAccess', _52 => _52.cause, 'optionalAccess', _53 => _53.code]) || _optionalChain([err, 'optionalAccess', _54 => _54.message]) || err
      );
      return [];
    }
  }

  @Plug({
    identifier: 'bluesky-autoRepostPost',
    title: 'Auto Repost Posts',
    description:
      'When a post reached a certain number of likes, repost it to increase engagement (1 week old posts)',
    runEveryMilliseconds: 21600000,
    totalRuns: 3,
    fields: [
      {
        name: 'likesAmount',
        type: 'number',
        placeholder: 'Amount of likes',
        description: 'The amount of likes to trigger the repost',
        validation: /^\d+$/,
      },
    ],
  })
  async autoRepostPost(
    integration,
    id,
    fields
  ) {
    const body = JSON.parse(
      AuthService.fixedDecryption(integration.customInstanceDetails)
    );
    const agent = new BskyAgent({
      service: body.service,
      fetch: getSsrfSafeFetch(),
    });

    await agent.login({
      identifier: this.loginIdentifier(body),
      password: body.password,
    });

    const getThread = await agent.getPostThread({
      uri: id,
      depth: 0,
    });

    // @ts-ignore
    if (_optionalChain([getThread, 'access', _55 => _55.data, 'access', _56 => _56.thread, 'access', _57 => _57.post, 'optionalAccess', _58 => _58.likeCount]) >= +fields.likesAmount) {
      await timer(2000);
      await agent.repost(
        // @ts-ignore
        _optionalChain([getThread, 'access', _59 => _59.data, 'access', _60 => _60.thread, 'access', _61 => _61.post, 'optionalAccess', _62 => _62.uri]),
        // @ts-ignore
        _optionalChain([getThread, 'access', _63 => _63.data, 'access', _64 => _64.thread, 'access', _65 => _65.post, 'optionalAccess', _66 => _66.cid])
      );
      return true;
    }

    return true;
  }

  @Plug({
    identifier: 'bluesky-autoPlugPost',
    title: 'Auto plug post',
    description:
      'When a post reached a certain number of likes, add another post to it so you followers get a notification about your promotion',
    runEveryMilliseconds: 21600000,
    totalRuns: 3,
    fields: [
      {
        name: 'likesAmount',
        type: 'number',
        placeholder: 'Amount of likes',
        description: 'The amount of likes to trigger the repost',
        validation: /^\d+$/,
      },
      {
        name: 'post',
        type: 'richtext',
        placeholder: 'Post to plug',
        description: 'Message content to plug',
        validation: /^[\s\S]{3,}$/g,
      },
    ],
  })
  async autoPlugPost(
    integration,
    id,
    fields
  ) {
    const body = JSON.parse(
      AuthService.fixedDecryption(integration.customInstanceDetails)
    );
    const agent = new BskyAgent({
      service: body.service,
      fetch: getSsrfSafeFetch(),
    });

    await agent.login({
      identifier: this.loginIdentifier(body),
      password: body.password,
    });

    const getThread = await agent.getPostThread({
      uri: id,
      depth: 0,
    });

    // @ts-ignore
    if (_optionalChain([getThread, 'access', _67 => _67.data, 'access', _68 => _68.thread, 'access', _69 => _69.post, 'optionalAccess', _70 => _70.likeCount]) >= +fields.likesAmount) {
      await timer(2000);
      const rt = new RichText({
        text: stripHtmlValidation('normal', fields.post, true),
      });

      await agent.post({
        text: rt.text,
        facets: rt.facets,
        createdAt: new Date().toISOString(),
        reply: {
          root: {
            // @ts-ignore
            uri: _optionalChain([getThread, 'access', _71 => _71.data, 'access', _72 => _72.thread, 'access', _73 => _73.post, 'optionalAccess', _74 => _74.uri]),
            // @ts-ignore
            cid: _optionalChain([getThread, 'access', _75 => _75.data, 'access', _76 => _76.thread, 'access', _77 => _77.post, 'optionalAccess', _78 => _78.cid]),
          },
          parent: {
            // @ts-ignore
            uri: _optionalChain([getThread, 'access', _79 => _79.data, 'access', _80 => _80.thread, 'access', _81 => _81.post, 'optionalAccess', _82 => _82.uri]),
            // @ts-ignore
            cid: _optionalChain([getThread, 'access', _83 => _83.data, 'access', _84 => _84.thread, 'access', _85 => _85.post, 'optionalAccess', _86 => _86.cid]),
          },
        },
      });
      return true;
    }

    return true;
  }

   async mention(
    token,
    d,
    id,
    integration
  ) {
    const body = JSON.parse(
      AuthService.fixedDecryption(integration.customInstanceDetails)
    );

    const agent = new BskyAgent({
      service: body.service,
      fetch: getSsrfSafeFetch(),
    });

    await agent.login({
      identifier: this.loginIdentifier(body),
      password: body.password,
    });

    const list = await agent.searchActors({
      q: d.query,
    });

    return list.data.actors.map((p) => ({
      label: p.displayName,
      id: p.handle,
      image: p.avatar,
    }));
  }

  mentionFormat(idOrHandle, name) {
    return `@${idOrHandle}`;
  }
}
