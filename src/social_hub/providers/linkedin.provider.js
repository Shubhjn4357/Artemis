 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }






import { makeId } from '@gitroom/nestjs-libraries/services/make.is';
import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import sharp from 'sharp';
import { lookup } from 'mime-types';
import { hasExtension } from '@gitroom/helpers/utils/has.extension';
import { timer } from '@gitroom/helpers/utils/timer';
import {
  BadBody,
  RefreshToken,
  SocialAbstract,

} from '@gitroom/nestjs-libraries/integrations/social.abstract';


import { LinkedinDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/linkedin.dto';
import imageToPDF from 'image-to-pdf';





// Travels through the workflow history between postPending, checkPostStatus
// and finalizePost - keep it small JSON (media urns and the post content, never
// buffers).

























@Rules(
  'LinkedIn can have maximum one attachment when selecting video, when choosing a carousel on LinkedIn minimum amount of attachment must be two, and only pictures, if uploading a video, LinkedIn can have only one attachment'
)
export class LinkedinProvider extends SocialAbstract  {constructor(...args) { super(...args); LinkedinProvider.prototype.__init.call(this);LinkedinProvider.prototype.__init2.call(this);LinkedinProvider.prototype.__init3.call(this);LinkedinProvider.prototype.__init4.call(this);LinkedinProvider.prototype.__init5.call(this);LinkedinProvider.prototype.__init6.call(this);LinkedinProvider.prototype.__init7.call(this);LinkedinProvider.prototype.__init8.call(this);LinkedinProvider.prototype.__init9.call(this);LinkedinProvider.prototype.__init10.call(this); }
  __init() {this.identifier = 'linkedin'}
  __init2() {this.name = 'LinkedIn'}
  __init3() {this.oneTimeToken = true}

  __init4() {this.isBetweenSteps = false}
  __init5() {this.scopes = [
    'openid',
    'profile',
    'w_member_social',
    'r_basicprofile',
    'rw_organization_admin',
    'w_organization_social',
    'r_organization_social',
  ]}
   __init6() {this.maxConcurrentJob = 8} // LinkedIn limits are daily budgets
  __init7() {this.refreshWait = true}
  __init8() {this.refreshRepeat = true}
  __init9() {this.editor = 'normal' }
  __init10() {this.dto = LinkedinDto}
  maxLength() {
    return 3000;
  }

   async checkValidity(
    posts,
    vals
  ) {
    const [firstPost, ...restPosts] = _nullishCoalesce(posts, () => ( []));

    if (
      this.assetBoolean(_optionalChain([vals, 'optionalAccess', _ => _.post_as_images_carousel])) &&
      ((_nullishCoalesce(_optionalChain([firstPost, 'optionalAccess', _2 => _2.length]), () => ( 0))) < 2 ||
        _optionalChain([firstPost, 'optionalAccess', _3 => _3.some, 'call', _4 => _4((p) => (_nullishCoalesce(_optionalChain([p, 'optionalAccess', _5 => _5.path, 'optionalAccess', _6 => _6.indexOf, 'optionalCall', _7 => _7('mp4')]), () => ( -1))) > -1)]))
    ) {
      return 'Carousel can only be created with 2 or more images and no videos.';
    }

    if (
      (_nullishCoalesce(_optionalChain([firstPost, 'optionalAccess', _8 => _8.length]), () => ( 0))) > 1 &&
      _optionalChain([firstPost, 'optionalAccess', _9 => _9.some, 'call', _10 => _10((p) => (_nullishCoalesce(_optionalChain([p, 'optionalAccess', _11 => _11.path, 'optionalAccess', _12 => _12.indexOf, 'optionalCall', _13 => _13('mp4')]), () => ( -1))) > -1)])
    ) {
      return 'Can have maximum 1 media when selecting a video.';
    }
    if (_optionalChain([restPosts, 'optionalAccess', _14 => _14.some, 'call', _15 => _15((p) => (_nullishCoalesce(_optionalChain([p, 'optionalAccess', _16 => _16.length]), () => ( 0))) > 0)])) {
      return 'Comments can only contain text.';
    }
    return true;
  }

   handleErrors(
    body
  )

 {
    if (body.indexOf('Unable to obtain activity') > -1) {
      return {
        type: 'retry',
        value: 'Unable to obtain activity',
      };
    }

    if (body.indexOf('resource is forbidden') > -1 || body.indexOf('Service Unavailable') > -1) {
      return {
        type: 'retry',
        value: 'Resource is forbidden',
      };
    }

    return undefined;
  }

  async refreshToken(refresh_token) {
    const {
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_in,
    } = await (
      await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token,
          client_id: process.env.LINKEDIN_CLIENT_ID,
          client_secret: process.env.LINKEDIN_CLIENT_SECRET,
        }),
      })
    ).json();

    const { vanityName } = await (
      await fetch('https://api.linkedin.com/v2/me', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })
    ).json();

    const {
      name,
      sub: id,
      picture,
    } = await (
      await fetch('https://api.linkedin.com/v2/userinfo', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })
    ).json();

    return {
      id,
      accessToken,
      refreshToken,
      expiresIn: expires_in,
      name,
      picture: picture || '',
      username: vanityName,
    };
  }

  async generateAuthUrl() {
    const state = makeSecureId(6);
    const codeVerifier = makeSecureId(30);
    const url = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&client_id=${
      process.env.LINKEDIN_CLIENT_ID
    }&prompt=none&redirect_uri=${encodeURIComponent(
      `${process.env.FRONTEND_URL}/integrations/social/linkedin`
    )}&state=${state}&scope=${encodeURIComponent(this.scopes.join(' '))}`;
    return {
      url,
      codeVerifier,
      state,
    };
  }

  async authenticate(params



) {
    const body = new URLSearchParams();
    body.append('grant_type', 'authorization_code');
    body.append('code', params.code);
    body.append(
      'redirect_uri',
      `${process.env.FRONTEND_URL}/integrations/social/linkedin${
        params.refresh ? `?refresh=${params.refresh}` : ''
      }`
    );
    body.append('client_id', process.env.LINKEDIN_CLIENT_ID);
    body.append('client_secret', process.env.LINKEDIN_CLIENT_SECRET);

    const {
      access_token: accessToken,
      expires_in: expiresIn,
      refresh_token: refreshToken,
      scope,
    } = await (
      await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
      })
    ).json();

    this.checkScopes(this.scopes, scope);

    const {
      name,
      sub: id,
      picture,
    } = await (
      await fetch('https://api.linkedin.com/v2/userinfo', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })
    ).json();

    const { vanityName } = await (
      await fetch('https://api.linkedin.com/v2/me', {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      })
    ).json();

    return {
      id,
      accessToken,
      refreshToken,
      expiresIn,
      name,
      picture,
      username: vanityName,
    };
  }

  @DashboardFunction()
  async company(token, data) {
    const { url } = data;
    const getCompanyVanity = url.match(
      /^https?:\/\/(?:www\.)?linkedin\.com\/company\/([^/]+)\/?$/
    );
    if (!getCompanyVanity || !_optionalChain([getCompanyVanity, 'optionalAccess', _17 => _17.length])) {
      throw new Error('Invalid LinkedIn company URL');
    }

    const { elements } = await (
      await fetch(
        `https://api.linkedin.com/v2/organizations?q=vanityName&vanityName=${getCompanyVanity[1]}`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            'X-Restli-Protocol-Version': '2.0.0',
            'LinkedIn-Version': '202601',
            Authorization: `Bearer ${token}`,
          },
        }
      )
    ).json();

    return {
      options: _optionalChain([elements, 'access', _18 => _18.map, 'call', _19 => _19((e) => ({
        label: e.localizedName,
        value: `@[${e.localizedName}](urn:li:organization:${e.id})`,
      })), 'optionalAccess', _20 => _20[0]]),
    };
  }

   async uploadPicture(
    fileName,
    accessToken,
    personId,
    // Either the media bytes (images / converted PDFs) or a `{ path }`
    // descriptor for videos, which are streamed chunk-by-chunk from the source
    // instead of being held in memory.
    picture,
    type = 'personal' 
  )



 {
    // Determine the appropriate endpoint based on file type
    const isVideo = hasExtension(fileName, 'mp4');
    const isPdf = hasExtension(fileName, 'pdf');

    const fileSizeBytes = Buffer.isBuffer(picture)
      ? picture.length
      : await this.mediaSize(picture.path, this.identifier);

    let endpoint;
    if (isVideo) {
      endpoint = 'videos';
    } else if (isPdf) {
      endpoint = 'documents';
    } else {
      endpoint = 'images';
    }

    const {
      value: { uploadUrl, image, video, document, uploadInstructions, ...all },
    } = await (
      await this.fetch(
        `https://api.linkedin.com/rest/${endpoint}?action=initializeUpload`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Restli-Protocol-Version': '2.0.0',
            'LinkedIn-Version': '202601',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            initializeUploadRequest: {
              owner:
                type === 'personal'
                  ? `urn:li:person:${personId}`
                  : `urn:li:organization:${personId}`,
              ...(isVideo
                ? {
                    fileSizeBytes,
                    uploadCaptions: false,
                    uploadThumbnail: false,
                  }
                : {}),
            },
          }),
        }
      )
    ).json();

    const sendUrlRequest = _optionalChain([uploadInstructions, 'optionalAccess', _21 => _21[0], 'optionalAccess', _22 => _22.uploadUrl]) || uploadUrl;
    const finalOutput = video || image || document;

    const etags = [];
    if (isVideo) {
      // Only the Videos API uses multipart chunked uploads. Each 2MB part is
      // PUT separately and the returned etags are passed to finalizeUpload.
      // Each part is read on demand (mediaChunk) so only one 2MB chunk is ever
      // resident in memory instead of the whole video.
      const chunkSize = 1024 * 1024 * 2;
      for (let i = 0; i < fileSizeBytes; i += chunkSize) {
        const body = Buffer.isBuffer(picture)
          ? picture.slice(i, i + chunkSize)
          : await this.mediaChunk(
              picture.path,
              i,
              Math.min(i + chunkSize, fileSizeBytes) - 1,
              this.identifier
            );

        const upload = await this.fetch(
          sendUrlRequest,
          {
            method: 'PUT',
            headers: {
              'X-Restli-Protocol-Version': '2.0.0',
              'LinkedIn-Version': '202601',
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/octet-stream',
            },
            body,
          },
          'linkedin',
          0,
          true
        );

        etags.push(upload.headers.get('etag'));
      }
    } else {
      // Images and documents (PDF carousels) use a single-shot upload URL and
      // must be sent as one PUT of the whole file. Chunking here would send
      // multiple overwriting PUTs to the same URL, leaving LinkedIn with only
      // the final chunk and corrupting anything larger than 2MB.
      await this.fetch(
        sendUrlRequest,
        {
          method: 'PUT',
          headers: {
            'X-Restli-Protocol-Version': '2.0.0',
            'LinkedIn-Version': '202601',
            Authorization: `Bearer ${accessToken}`,
            ...(isPdf ? { 'Content-Type': 'application/pdf' } : {}),
          },
          // Only videos arrive as a { path } descriptor; images and documents
          // are always a Buffer.
          body: picture ,
        },
        'linkedin',
        0,
        true
      );
    }

    if (isVideo) {
      await this.fetch(
        'https://api.linkedin.com/rest/videos?action=finalizeUpload',
        {
          method: 'POST',
          body: JSON.stringify({
            finalizeUploadRequest: {
              video,
              uploadToken: '',
              uploadedPartIds: etags,
            },
          }),
          headers: {
            'X-Restli-Protocol-Version': '2.0.0',
            'LinkedIn-Version': '202601',
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
    }

    // Every media type is processed asynchronously after the upload and must
    // reach AVAILABLE before it is attached to a post, otherwise LinkedIn
    // rejects the post with a processing error. The waiting itself happens in
    // checkPostStatus, this method only describes what to wait for: videos can
    // be polled by any token, images and documents only by organization
    // tokens - a w_member_social (personal) token is write-only for those
    // endpoints, so the caller waits a grace period instead of polling.
    if (isVideo) {
      return {
        id: finalOutput,
        poll: { urn: finalOutput, endpoint: 'videos'  },
      };
    }

    if (type === 'company') {
      return {
        id: finalOutput,
        poll: {
          urn: finalOutput,
          endpoint: (isPdf ? 'documents' : 'images') ,
        },
      };
    }

    return { id: finalOutput, grace: true };
  }

  // Single read of the media processing status, no loops and no timers - the
  // polling loop lives in the post workflow (checkPostStatus).
  // videos: https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/videos-api#get-a-video
  // images: https://learn.microsoft.com/en-us/linkedin/marketing/community-management/shares/images-api#get-a-single-image
   async mediaProcessingStatus(
    accessToken,
    urn,
    endpoint
  ) {
    // The full response body is returned (not just the two fields) so a
    // processing failure can attach LinkedIn's complete answer to the error.
    return await (
      await this.fetch(
        `https://api.linkedin.com/rest/${endpoint}/${encodeURIComponent(urn)}`,
        {
          method: 'GET',
          headers: {
            'X-Restli-Protocol-Version': '2.0.0',
            'LinkedIn-Version': '202601',
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
        }
      )
    ).json();
  }

   fixText(text) {
    const pattern = /@\[.+?]\(urn:li:organization.+?\)/g;
    const matches = text.match(pattern) || [];
    const splitAll = text.split(pattern);
    const splitTextReformat = splitAll.map((p) => {
      return p
        .replace(/\\/g, '\\\\')
        .replace(/</g, '\\<')
        .replace(/>/g, '\\>')
        .replace(/#/g, '\\#')
        .replace(/~/g, '\\~')
        .replace(/_/g, '\\_')
        .replace(/\|/g, '\\|')
        .replace(/\[/g, '\\[')
        .replace(/]/g, '\\]')
        .replace(/\*/g, '\\*')
        .replace(/\(/g, '\\(')
        .replace(/\)/g, '\\)')
        .replace(/\{/g, '\\{')
        .replace(/}/g, '\\}')
        .replace(/@/g, '\\@');
    });

    const connectAll = splitTextReformat.reduce((all, current) => {
      const match = matches.shift();
      all.push(current);
      if (match) {
        all.push(match);
      }
      return all;
    }, [] );

    return connectAll.join('');
  }

   async convertImagesToPdfCarousel(
    postDetails,
    firstPost
  ) {
    if (!_optionalChain([firstPost, 'access', _23 => _23.media, 'optionalAccess', _24 => _24.length])) {
      return postDetails;
    }

    // Fetch all images and get their dimensions
    const images = await Promise.all(
      firstPost.media.map(async (media) => {
        const raw = await this.readOrFetch(media.path);
        const image = sharp(raw, { animated: false }).toFormat('jpeg');
        const { width, height } = await image.metadata();
        const buffer = await image.toBuffer();
        return { buffer, width: width || 0, height: height || 0 };
      })
    );

    // Find the largest image by area to use as the PDF page size
    const largest = images.reduce((max, img) =>
      img.width * img.height > max.width * max.height ? img : max
    );

    const imageBuffers = images.map((img) => img.buffer);

    // Create a PDF sized to the largest image; it fills the page,
    // smaller images are fitted and centered within the same dimensions
    const pdfStream = imageToPDF(
      imageBuffers,
      [largest.width, largest.height]
    ) ;
    const pdfBuffer = await this.streamToBuffer(pdfStream);

    // Replace the first post's media with the single PDF
    const [first, ...rest] = postDetails;
    return [
      {
        ...first,
        media: [
          {
            type: 'image' ,
            path: 'carousel.pdf',
            buffer: pdfBuffer,
          } ,
        ],
      },
      ...rest,
    ];
  }

   async streamToBuffer(stream) {
    return new Promise((resolve, reject) => {
      const chunks = [];
      stream.on('data', (chunk) => chunks.push(chunk));
      stream.on('end', () => resolve(Buffer.concat(chunks)));
      stream.on('error', reject);
    });
  }

   async processMediaForPosts(
    postDetails,
    accessToken,
    personId,
    type
  )



 {
    // Media is uploaded sequentially on purpose: uploading everything with
    // Promise.all holds every file in memory at the same time.
    const mediaUploads = {};
    const poll =
      [];
    let graceChecks = 0;
    for (const post of postDetails) {
      for (const media of post.media || []) {
        let mediaBuffer;

        // Check if media has a buffer (from PDF conversion)
        if (
          media &&
          typeof media === 'object' &&
          'buffer' in media &&
          Buffer.isBuffer(media.buffer)
        ) {
          mediaBuffer = (media ).buffer;
        } else if (hasExtension(media.path, 'mp4')) {
          // Videos are never buffered: uploadPicture streams them from the
          // source chunk-by-chunk.
          mediaBuffer = { path: media.path };
        } else {
          mediaBuffer = await this.prepareMediaBuffer(media.path);
        }

        const uploaded = await this.uploadPicture(
          media.path,
          accessToken,
          personId,
          mediaBuffer,
          type
        );

        if (!_optionalChain([uploaded, 'optionalAccess', _25 => _25.id])) {
          continue;
        }

        mediaUploads[post.id] = mediaUploads[post.id] || [];
        mediaUploads[post.id].push(uploaded.id);

        if (uploaded.poll) {
          poll.push(uploaded.poll);
        }

        // Unpollable media (personal images/documents): wait one durable check
        // cycle before attaching it, replacing the old inline timer.
        if (uploaded.grace) {
          graceChecks = 1;
        }
      }
    }

    return { mediaUploads, poll, graceChecks };
  }

   async prepareMediaBuffer(mediaUrl) {
    const isGif = lookup(mediaUrl) === 'image/gif';

    // GIFs pass through untouched (sharp would break animation). Videos never
    // reach this function - they are streamed by uploadPicture instead.
    if (isGif) {
      // Buffer.from keeps the return type a real Buffer regardless of what
      // readOrFetch yields - uploadPicture branches on Buffer.isBuffer.
      return Buffer.from(await this.readOrFetch(mediaUrl));
    }

    const mime = lookup(mediaUrl);
    // PNG and JPEG (covers both .jpg and .jpeg) keep their original format;
    // anything else (webp, tiff, ...) is converted to jpeg for compatibility.
    const keepFormat = mime === 'image/png' || mime === 'image/jpeg';

    // Always downscale to stay under LinkedIn's 36,152,320-pixel cap: fit within
    // a 6000x6000 box (max 36,000,000 px for any aspect ratio) while preserving
    // the aspect ratio and never enlarging smaller images (downscale-only).
    // NOTE: this guard is required for self-hosted instances running with
    // DISABLE_IMAGE_COMPRESSION=true, where the frontend no longer shrinks
    // uploads and full-size images reach LinkedIn directly. Do not remove it on
    // the assumption that the frontend compression already caps dimensions.
    const pipeline = sharp(await this.readOrFetch(mediaUrl), { animated: false }).resize({
      width: 6000,
      height: 6000,
      fit: 'inside',
      withoutEnlargement: true,
    });

    return await (keepFormat ? pipeline : pipeline.toFormat('jpeg')).toBuffer();
  }

   buildPostContent(isPdf, mediaIds, pdfTitle) {
    if (mediaIds.length === 0) {
      return {};
    }

    if (mediaIds.length === 1) {
      return {
        content: {
          media: {
            ...(isPdf ? { title: pdfTitle || 'slides' } : {}),
            id: mediaIds[0],
          },
        },
      };
    }

    return {
      content: {
        multiImage: {
          images: mediaIds.map((id) => ({ id })),
        },
      },
    };
  }

   createLinkedInPostPayload(
    id,
    type,
    message,
    mediaIds,
    isPdf,
    pdfTitle
  ) {
    const author =
      type === 'personal' ? `urn:li:person:${id}` : `urn:li:organization:${id}`;

    return {
      author,
      commentary: this.fixText(message),
      visibility: 'PUBLIC',
      distribution: {
        feedDistribution: 'MAIN_FEED',
        targetEntities: [] ,
        thirdPartyDistributionChannels: [] ,
      },
      ...this.buildPostContent(isPdf, mediaIds, pdfTitle),
      lifecycleState: 'PUBLISHED',
      isReshareDisabledByAuthor: false,
    };
  }

   async createMainPost(
    authorId,
    accessToken,
    message,
    mediaIds,
    type,
    isPdf,
    pdfTitle
  ) {
    const postPayload = this.createLinkedInPostPayload(
      authorId,
      type,
      message,
      mediaIds,
      isPdf,
      pdfTitle
    );

    const response = await this.fetch(`https://api.linkedin.com/rest/posts`, {
      method: 'POST',
      headers: {
        'LinkedIn-Version': '202601',
        'X-Restli-Protocol-Version': '2.0.0',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(postPayload),
    });

    if (response.status !== 201 && response.status !== 200) {
      throw new BadBody(
        this.identifier,
        '{}',
        JSON.stringify(postPayload),
        'Error posting to LinkedIn'
      );
    }

    return response.headers.get('x-restli-id');
  }

   async createCommentPost(
    id,
    accessToken,
    post,
    parentPostId,
    type
  ) {
    const actor =
      type === 'personal' ? `urn:li:person:${id}` : `urn:li:organization:${id}`;

    const response = await this.fetch(
      `https://api.linkedin.com/rest/socialActions/${encodeURIComponent(
        parentPostId
      )}/comments`,
      {
        method: 'POST',
        headers: {
        'LinkedIn-Version': '202306',
        'X-Restli-Protocol-Version': '2.0.0',
        'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          actor,
          object: parentPostId,
          message: {
            text: this.fixText(post.message),
          },
        }),
      }
    );

    const { object } = await response.json();
    return object;
  }

   createPostResponse(
    postId,
    originalPostId,
    isMainPost = false
  ) {
    const baseUrl = isMainPost
      ? 'https://www.linkedin.com/feed/update/'
      : 'https://www.linkedin.com/embed/feed/update/';

    return {
      status: 'posted',
      postId,
      id: originalPostId,
      releaseURL: `${baseUrl}${postId}`,
    };
  }

  async postPending(
    id,
    accessToken,
    postDetails,
    integration,
    type = 'personal' 
  ) {
    let processedPostDetails = postDetails;
    const [firstPost] = postDetails;
    const isPdf = this.assetBoolean(_optionalChain([firstPost, 'access', _26 => _26.settings, 'optionalAccess', _27 => _27.post_as_images_carousel]));

    // Check if we should convert images to PDF carousel
    if (isPdf) {
      processedPostDetails = await this.convertImagesToPdfCarousel(
        postDetails,
        firstPost
      );
    }

    const [processedFirstPost] = processedPostDetails;

    // Upload the media now; the asynchronous processing wait moves to
    // checkPostStatus and the post itself is only created by finalizePost, so
    // nothing here is irreversible - a failure leaves only orphaned media.
    const { mediaUploads, poll, graceChecks } = await this.processMediaForPosts(
      [processedFirstPost],
      accessToken,
      id,
      type
    );

    return [
      {
        id: processedFirstPost.id,
        releaseURL: '',
        postId: '',
        status: 'pending',
        pendingData: {
          authorId: id,
          postType: type,
          message: processedFirstPost.message,
          isPdf,
          ...(isPdf
            ? { pdfTitle: _optionalChain([firstPost, 'access', _28 => _28.settings, 'optionalAccess', _29 => _29.carousel_name]) || 'slides' }
            : {}),
          mediaIds: (mediaUploads[processedFirstPost.id] || []).filter(Boolean),
          poll,
          graceChecks,
        } ,
      },
    ];
  }

   async checkPostStatus(
    accessToken,
    pendingData,
    integration
  ) {
    // A confirmed create attempt died without reporting its result: LinkedIn
    // gives no way to ask whether that post was created, so never run the
    // create again - stop with an explicit warning instead.
    if (pendingData.attempting && pendingData.confirmed) {
      throw new BadBody(
        this.identifier,
        '{}',
        '{}',
        'LinkedIn may have already published this post, please check your account before posting again to avoid duplicates'
      );
    }

    // Check every media that is still processing; keep the ones that have not
    // reached AVAILABLE yet for the next cycle.
    const stillProcessing = [];
    for (const media of pendingData.poll || []) {
      let status;
      try {
        status = await this.mediaProcessingStatus(
          accessToken,
          media.urn,
          media.endpoint
        );

        // A 200 without a status field can never reach AVAILABLE: count it
        // like a failed read instead of polling it forever.
        if (!status.status) {
          throw new Error('LinkedIn answered without a media status');
        }
      } catch (err) {
        if (err instanceof RefreshToken) {
          throw err;
        }

        // Persistent failures mean the media will never be confirmed ready:
        // fail with an accurate message - the post is only created after the
        // media is ready, so nothing was published.
        if ((pendingData.statusStalls || 0) >= 10) {
          throw new BadBody(
            this.identifier,
            '{}',
            '{}',
            'LinkedIn kept failing the media status check, nothing was published, please try again'
          );
        }

        // Transient status-check error: the media may finish processing just
        // fine, keep polling.
        return {
          status: 'pending',
          pendingData: {
            ...pendingData,
            statusStalls: (pendingData.statusStalls || 0) + 1,
          },
        };
      }

      if (status.status === 'PROCESSING_FAILED') {
        const label =
          media.endpoint === 'videos'
            ? 'video'
            : media.endpoint === 'documents'
            ? 'document'
            : 'image';
        throw new BadBody(
          this.identifier,
          JSON.stringify(status),
          '{}',
          `LinkedIn ${label} processing failed${
            status.processingFailureReason
              ? `: ${status.processingFailureReason}`
              : ''
          }`
        );
      }

      if (status.status !== 'AVAILABLE') {
        stillProcessing.push(media);
      }
    }

    if (stillProcessing.length) {
      // every media answered with a real status: the endpoint works, reset
      // the stall counter
      return {
        status: 'pending',
        pendingData: { ...pendingData, poll: stillProcessing, statusStalls: 0 },
      };
    }

    // Unpollable media (personal images/documents are write-only endpoints):
    // wait the remaining grace cycles before attaching them to the post.
    if (pendingData.graceChecks > 0) {
      return {
        status: 'pending',
        pendingData: {
          ...pendingData,
          poll: [],
          graceChecks: pendingData.graceChecks - 1,
        },
      };
    }

    // witness the armed create so finalizePost knows the attempt is uniquely
    // accounted for before it mutates anything
    if (pendingData.attempting && !pendingData.confirmed) {
      return {
        status: 'ready',
        pendingData: { ...pendingData, poll: [], confirmed: true },
      };
    }

    return { status: 'ready', pendingData: { ...pendingData, poll: [] } };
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

    const mainPostId = await this.createMainPost(
      pendingData.authorId,
      accessToken,
      pendingData.message,
      (pendingData.mediaIds || []).filter(Boolean),
      pendingData.postType,
      pendingData.isPdf,
      pendingData.pdfTitle
    );

    return {
      status: 'completed',
      postId: mainPostId,
      releaseURL: `https://www.linkedin.com/feed/update/${mainPostId}`,
    };
  }

  // Old blocking behavior, kept for workflow versions before v1.0.6 that still
  // run and don't know how to resolve a `pending` response - they wait for the
  // media processing and create the post inside the activity like before.
  async post(
    id,
    accessToken,
    postDetails,
    integration,
    type = 'personal' 
  ) {
    const [response] = await this.postPending(
      id,
      accessToken,
      postDetails,
      integration,
      type
    );

    let pendingData = response.pendingData;
    const started = Date.now();

    // eslint-disable-next-line no-constant-condition
    while (true) {
      // Cap below the 10-minute activity timeout of the old workflows using
      // this method: failing here is safe (the post is only created once all
      // the media is ready), timing the activity out is not - a retried
      // activity would upload and publish again.
      if (Date.now() - started > 8 * 60 * 1000) {
        throw new BadBody(
          this.identifier,
          '{}',
          '{}',
          'LinkedIn took too long to process the media, please try again'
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
        return [this.createPostResponse(result.postId, response.id, true)];
      }

      // finalize only armed the handshake (nothing to wait for), loop straight
      // into the witnessing check
      pendingData = result.pendingData;
    }
  }

  async comment(
    id,
    postId,
    lastCommentId,
    accessToken,
    postDetails,
    integration,
    type = 'personal' 
  ) {
    const [commentPost] = postDetails;

    const commentPostId = await this.createCommentPost(
      id,
      accessToken,
      commentPost,
      postId,
      type
    );

    return [this.createPostResponse(commentPostId, commentPost.id, false)];
  }

  @PostPlug({
    identifier: 'linkedin-add-comment',
    title: 'Add comments by a different account',
    description: 'Add accounts to comment on your post',
    pickIntegration: ['linkedin', 'linkedin-page'],
    fields: [
      {
        name: 'comment',
        description: 'The comment to add to the post',
        type: 'textarea',
        placeholder: 'Enter your comment here',
      },
    ],
  })
  async addComment(
    integration,
    originalIntegration,
    postId,
    information,
    isPersonal = true
  ) {
    return this.comment(
      integration.internalId,
      postId,
      undefined,
      integration.token,
      [
        {
          id: makeId(10),
          message: information.comment,
          media: [],
          settings: {
            post_as_images_carousel: false,
          },
        },
      ],
      integration,
      isPersonal ? 'personal' : 'company'
    );
  }

  @PostPlug({
    identifier: 'linkedin-repost-post-users',
    title: 'Add Re-posters',
    description: 'Add accounts to repost your post',
    pickIntegration: ['linkedin', 'linkedin-page'],
    fields: [],
  })
  async repostPostUsers(
    integration,
    originalIntegration,
    postId,
    information,
    isPersonal = true
  ) {
    await this.fetch(`https://api.linkedin.com/rest/posts`, {
      body: JSON.stringify({
        author:
          (isPersonal ? 'urn:li:person:' : `urn:li:organization:`) +
          `${integration.internalId}`,
        commentary: '',
        visibility: 'PUBLIC',
        distribution: {
          feedDistribution: 'MAIN_FEED',
          targetEntities: [],
          thirdPartyDistributionChannels: [],
        },
        lifecycleState: 'PUBLISHED',
        isReshareDisabledByAuthor: false,
        reshareContext: {
          parent: postId,
        },
      }),
      method: 'POST',
      headers: {
        'X-Restli-Protocol-Version': '2.0.0',
        'Content-Type': 'application/json',
        'LinkedIn-Version': '202601',
        Authorization: `Bearer ${integration.token}`,
      },
    });
  }

  @Tool({
    description:
      'Find a company page to tag by its exact vanity name (the part after linkedin.com/company/). Tag it in the post content with <span data-mention-id="{id}" data-mention-label="{label}">@{label}</span>',
    dataSchema: [
      { key: 'query', type: 'string', description: 'Company page vanity name' },
    ],
  })
   async mention(token, data) {
    const { elements } = await (
      await this.fetch(
        `https://api.linkedin.com/v2/organizations?q=vanityName&vanityName=${encodeURIComponent(
          data.query
        )}&projection=(elements*(id,localizedName,logoV2(original~:playableStreams)))`,
        {
          headers: {
            'X-Restli-Protocol-Version': '2.0.0',
            'Content-Type': 'application/json',
            'LinkedIn-Version': '202601',
            Authorization: `Bearer ${token}`,
          },
        }
      )
    ).json();

    return elements.map((p) => ({
      id: String(p.id),
      label: p.localizedName,
      image:
        _optionalChain([p, 'access', _30 => _30.logoV2, 'optionalAccess', _31 => _31['original~'], 'optionalAccess', _32 => _32.elements, 'optionalAccess', _33 => _33[0], 'optionalAccess', _34 => _34.identifiers, 'optionalAccess', _35 => _35[0], 'optionalAccess', _36 => _36.identifier]) ||
        '',
    }));
  }

  mentionFormat(idOrHandle, name) {
    return `@[${name.replace('@', '')}](urn:li:organization:${idOrHandle})`;
  }
}
