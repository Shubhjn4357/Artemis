 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }







import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { timer } from '@gitroom/helpers/utils/timer';
import dayjs from 'dayjs';
import {
  BadBody,
  SocialAbstract,
} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { capitalize, } from 'lodash';


import { stripHtmlValidation } from '@gitroom/helpers/utils/strip.html.validation';
import { hasExtension } from '@gitroom/helpers/utils/has.extension';
import { ThreadsDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/threads.dto';


@Rules(
  'If the content of the post (text, pictures or video) was made with AI, ask the user if they want to mark it as AI, and set made_with_ai to true only when they say yes.'
)
export class ThreadsProvider extends SocialAbstract  {constructor(...args) { super(...args); ThreadsProvider.prototype.__init.call(this);ThreadsProvider.prototype.__init2.call(this);ThreadsProvider.prototype.__init3.call(this);ThreadsProvider.prototype.__init4.call(this);ThreadsProvider.prototype.__init5.call(this);ThreadsProvider.prototype.__init6.call(this);ThreadsProvider.prototype.__init7.call(this);ThreadsProvider.prototype.__init8.call(this);ThreadsProvider.prototype.__init9.call(this); }
  __init() {this.identifier = 'threads'}
  __init2() {this.name = 'Threads'}
  __init3() {this.isBetweenSteps = false}
  __init4() {this.scopes = [
    'threads_basic',
    'threads_content_publish',
    'threads_manage_replies',
    'threads_manage_insights',
    // 'threads_profile_discovery',
  ]}
   __init5() {this.maxConcurrentJob = 20} // Threads limits are per profile
  __init6() {this.refreshCron = true}
  // User insights accept since/until back to April 13, 2024
  __init7() {this.analyticsPreviousPeriod = true}

  __init8() {this.editor = 'normal' }
  __init9() {this.dto = ThreadsDto}
  maxLength() {
    return 500;
  }

   handleErrors(body)




 {
    console.log(body);
    if (body.includes('Error validating access token')) {
      return { type: 'refresh-token', value: 'Threads access token expired' };
    }

    if (body.includes('2207051')) {
      return {
        type: 'bad-body',
        value:
          'Error from Meta: We restrict certain activity to protect our community',
      };
    }

    if (body.includes('4279013')) {
      return {
        type: 'bad-body',
        value:
          'User restricted',
      };
    }
    if (body.includes('4279047')) {
      return {
        type: 'bad-body',
        value:
          'Threads rejected the link in this post as an invalid link attachment, please check the link and try again',
      };
    }
    if (body.includes('The media could not be fetched from this URI')) {
      return {
        type: 'bad-body',
        value:
          "One of the media URLs is invalid or inaccessible, make sure it's being uploaded to Postiz first",
      };
    }
    if (body.includes('4279009')) {
      return {
        type: 'retry',
        value:
          'Threads could not find the media container yet, please try again in a few seconds',
      };
    }
    if (body.includes('text must be at most 500 characters')) {
      return {
        type: 'bad-body',
        value: 'Post text exceeds 500 characters limit',
      };
    }

    return undefined;
  }

  async refreshToken(refresh_token) {
    const { access_token } = await (
      await this.fetch(
        `https://graph.threads.net/refresh_access_token?grant_type=th_refresh_token&access_token=${refresh_token}`
      )
    ).json();

    const { id, name, username, picture } = await this.fetchUserInfo(
      access_token
    );

    return {
      id,
      name,
      accessToken: access_token,
      refreshToken: access_token,
      expiresIn: dayjs().add(58, 'days').unix() - dayjs().unix(),
      picture: picture || '',
      username: '',
    };
  }

  async generateAuthUrl() {
    const state = makeSecureId(6);
    return {
      url:
        'https://www.threads.net/oauth/authorize' +
        `?client_id=${process.env.THREADS_APP_ID}` +
        `&redirect_uri=${encodeURIComponent(
          `${
            _optionalChain([process, 'optionalAccess', _ => _.env, 'access', _2 => _2.FRONTEND_URL, 'optionalAccess', _3 => _3.indexOf, 'call', _4 => _4('https')]) == -1
              ? `https://redirectmeto.com/${_optionalChain([process, 'optionalAccess', _5 => _5.env, 'access', _6 => _6.FRONTEND_URL])}`
              : `${_optionalChain([process, 'optionalAccess', _7 => _7.env, 'access', _8 => _8.FRONTEND_URL])}`
          }/integrations/social/threads`
        )}` +
        `&state=${state}` +
        `&scope=${encodeURIComponent(this.scopes.join(','))}`,
      codeVerifier: makeSecureId(10),
      state,
    };
  }

  async authenticate(params



) {
    const getAccessToken = await (
      await this.fetch(
        'https://graph.threads.net/oauth/access_token' +
          `?client_id=${process.env.THREADS_APP_ID}` +
          `&redirect_uri=${encodeURIComponent(
            `${
              _optionalChain([process, 'optionalAccess', _9 => _9.env, 'access', _10 => _10.FRONTEND_URL, 'optionalAccess', _11 => _11.indexOf, 'call', _12 => _12('https')]) == -1
                ? `https://redirectmeto.com/${_optionalChain([process, 'optionalAccess', _13 => _13.env, 'access', _14 => _14.FRONTEND_URL])}`
                : `${_optionalChain([process, 'optionalAccess', _15 => _15.env, 'access', _16 => _16.FRONTEND_URL])}`
            }/integrations/social/threads`
          )}` +
          `&grant_type=authorization_code` +
          `&client_secret=${process.env.THREADS_APP_SECRET}` +
          `&code=${params.code}`
      )
    ).json();

    const { access_token } = await (
      await this.fetch(
        'https://graph.threads.net/access_token' +
          '?grant_type=th_exchange_token' +
          `&client_secret=${process.env.THREADS_APP_SECRET}` +
          `&access_token=${getAccessToken.access_token}`
      )
    ).json();

    const { id, name, username, picture } = await this.fetchUserInfo(
      access_token
    );

    return {
      id,
      name,
      accessToken: access_token,
      refreshToken: access_token,
      expiresIn: dayjs().add(58, 'days').unix() - dayjs().unix(),
      picture: picture || '',
      username: username,
    };
  }

  // Single, read-only status check of a media container - no loops and no
  // timers, so the post workflow can poll it with durable timers.
   async checkContainerStatus(
    mediaContainerId,
    accessToken
  ) {
    const { status, error_message } = await (
      await this.fetch(
        `https://graph.threads.net/v1.0/${mediaContainerId}?fields=status,error_message&access_token=${accessToken}`
      )
    ).json();

    if (status === 'ERROR' || status === 'EXPIRED') {
      throw new BadBody(
        this.identifier,
        JSON.stringify({ status, error_message }),
        '{}',
        error_message && error_message !== 'UNKNOWN'
          ? error_message
          : 'Threads could not process the media, please check the media format and try again'
      );
    }

    if (status === 'FINISHED' || status === 'PUBLISHED') {
      return status;
    }

    return 'IN_PROGRESS';
  }

   async checkLoaded(
    mediaContainerId,
    accessToken
  ) {
    // Bounded (the old version recursed forever and could hang the activity
    // into a timeout): ~5.5 minutes at 2.2s intervals.
    for (let i = 0; i < 150; i++) {
      const status = await this.checkContainerStatus(
        mediaContainerId,
        accessToken
      );

      if (status === 'FINISHED' || status === 'PUBLISHED') {
        await timer(2000);
        return true;
      }

      await timer(2200);
    }

    throw new BadBody(
      this.identifier,
      '{}',
      '{}',
      'Threads took too long to process the media, please try again'
    );
  }

   async fetchUserInfo(accessToken) {
    const { id, username, threads_profile_picture_url } = await (
      await this.fetch(
        `https://graph.threads.net/v1.0/me?fields=id,username,threads_profile_picture_url&access_token=${accessToken}`
      )
    ).json();

    return {
      id,
      name: username,
      picture: threads_profile_picture_url || '',
      username,
    };
  }

   async createSingleMediaContent(
    userId,
    accessToken,
    media,
    message,
    isCarouselItem = false,
    replyToId,
    madeWithAi = false
  ) {
    const mediaType = hasExtension(media.path, 'mp4')
      ? 'video_url'
      : 'image_url';
    const mediaParams = new URLSearchParams({
      ...(mediaType === 'video_url' ? { video_url: media.path } : {}),
      ...(mediaType === 'image_url' ? { image_url: media.path } : {}),
      ...(isCarouselItem ? { is_carousel_item: 'true' } : {}),
      ...(replyToId ? { reply_to_id: replyToId } : {}),
      // is_made_with_ai is rejected on carousel items, it goes on the carousel
      // container instead
      ...(madeWithAi && !isCarouselItem ? { is_made_with_ai: 'true' } : {}),
      media_type: mediaType === 'video_url' ? 'VIDEO' : 'IMAGE',
      text: message,
      access_token: accessToken,
    });

    const { id: mediaId } = await (
      await this.fetch(
        `https://graph.threads.net/v1.0/${userId}/threads?${mediaParams.toString()}`,
        {
          method: 'POST',
        }
      )
    ).json();

    return mediaId;
  }

   async createCarouselContent(
    userId,
    accessToken,
    media,
    message,
    replyToId,
    madeWithAi = false
  ) {
    // Create each media item
    const mediaIds = [];
    for (const mediaItem of media) {
      const mediaId = await this.createSingleMediaContent(
        userId,
        accessToken,
        mediaItem,
        message,
        true
      );
      mediaIds.push(mediaId);
    }

    // Wait for all media to be loaded
    await Promise.all(
      mediaIds.map((id) => this.checkLoaded(id, accessToken))
    );

    // Create carousel container
    const params = new URLSearchParams({
      text: message,
      media_type: 'CAROUSEL',
      children: mediaIds.join(','),
      ...(replyToId ? { reply_to_id: replyToId } : {}),
      ...(madeWithAi ? { is_made_with_ai: 'true' } : {}),
      access_token: accessToken,
    });

    const { id: containerId } = await (
      await this.fetch(
        `https://graph.threads.net/v1.0/${userId}/threads?${params.toString()}`,
        {
          method: 'POST',
        }
      )
    ).json();

    return containerId;
  }

   async createTextContent(
    userId,
    accessToken,
    message,
    replyToId,
    quoteId,
    madeWithAi = false
  ) {
    const form = new FormData();
    form.append('media_type', 'TEXT');
    form.append('text', message);
    form.append('access_token', accessToken);

    if (madeWithAi) {
      form.append('is_made_with_ai', 'true');
    }

    if (replyToId) {
      form.append('reply_to_id', replyToId);
    }

    if (quoteId) {
      form.append('quote_post_id', quoteId);
    }

    const { id: contentId, ...all } = await (
      await this.fetch(`https://graph.threads.net/v1.0/${userId}/threads`, {
        method: 'POST',
        body: form,
      })
    ).json();

    return contentId;
  }

   async publishThread(
    userId,
    accessToken,
    creationId
  ) {
    await this.checkLoaded(creationId, accessToken);

    const { id: threadId } = await (
      await this.fetch(
        `https://graph.threads.net/v1.0/${userId}/threads_publish?creation_id=${creationId}&access_token=${accessToken}`,
        {
          method: 'POST',
        }
      )
    ).json();

    const { permalink } = await (
      await this.fetch(
        `https://graph.threads.net/v1.0/${threadId}?fields=id,permalink&access_token=${accessToken}`
      )
    ).json();

    return { threadId, permalink };
  }

   async createThreadContent(
    userId,
    accessToken,
    postDetails,
    replyToId,
    quoteId
  ) {
    const madeWithAi = this.assetBoolean(_optionalChain([postDetails, 'access', _17 => _17.settings, 'optionalAccess', _18 => _18.made_with_ai]));

    // Handle content creation based on media type
    if (!postDetails.media || postDetails.media.length === 0) {
      // Text-only content
      return await this.createTextContent(
        userId,
        accessToken,
        postDetails.message,
        replyToId,
        quoteId,
        madeWithAi
      );
    } else if (postDetails.media.length === 1) {
      // Single media content
      return await this.createSingleMediaContent(
        userId,
        accessToken,
        postDetails.media[0],
        postDetails.message,
        false,
        replyToId,
        madeWithAi
      );
    } else {
      // Carousel content
      return await this.createCarouselContent(
        userId,
        accessToken,
        postDetails.media,
        postDetails.message,
        replyToId,
        madeWithAi
      );
    }
  }

  // The thread is live, the permalink is only cosmetic: never fail (and risk
  // re-publishing) a live post over it.
   async threadPermalink(
    threadId,
    accessToken,
    integration
  ) {
    try {
      const { permalink } = await (
        await this.fetch(
          `https://graph.threads.net/v1.0/${threadId}?fields=id,permalink&access_token=${accessToken}`
        )
      ).json();
      return permalink;
    } catch (err) {
      return `https://www.threads.net/@${integration.profile}`;
    }
  }

  async postPending(
    userId,
    accessToken,
    postDetails



,
    integration
  ) {
    if (!postDetails.length) {
      return [];
    }

    const [firstPost] = postDetails;
    const madeWithAi = this.assetBoolean(_optionalChain([firstPost, 'access', _19 => _19.settings, 'optionalAccess', _20 => _20.made_with_ai]));

    // Carousels: only create the child containers here, the carousel container
    // itself is created by finalizePost once the children are processed.
    if ((_optionalChain([firstPost, 'access', _21 => _21.media, 'optionalAccess', _22 => _22.length]) || 0) > 1) {
      const childIds = [];
      for (const mediaItem of firstPost.media) {
        childIds.push(
          await this.createSingleMediaContent(
            userId,
            accessToken,
            mediaItem,
            firstPost.message,
            true
          )
        );
      }

      return [
        {
          id: firstPost.id,
          postId: '',
          releaseURL: '',
          status: 'pending',
          pendingData: {
            step: 'children',
            childIds,
            message: firstPost.message,
            ...(madeWithAi ? { madeWithAi } : {}),
          },
        },
      ];
    }

    // Text / single media: one container, nothing is visible until
    // threads_publish runs in finalizePost.
    const containerId =
      !firstPost.media || firstPost.media.length === 0
        ? await this.createTextContent(
            userId,
            accessToken,
            firstPost.message,
            undefined,
            undefined,
            madeWithAi
          )
        : await this.createSingleMediaContent(
            userId,
            accessToken,
            firstPost.media[0],
            firstPost.message,
            false,
            undefined,
            madeWithAi
          );

    return [
      {
        id: firstPost.id,
        postId: '',
        releaseURL: '',
        status: 'pending',
        pendingData: { step: 'container', containerId },
      },
    ];
  }

   async checkPostStatus(
    accessToken,
    pendingData





,
    integration
  ) {
    // waiting for the carousel children to be processed
    if (pendingData.step === 'children') {
      for (const childId of pendingData.childIds || []) {
        const status = await this.checkContainerStatus(childId, accessToken);
        if (status === 'IN_PROGRESS') {
          return { status: 'pending', pendingData };
        }
      }

      // all children processed, finalizePost creates the carousel container
      return { status: 'ready', pendingData };
    }

    const status = await this.checkContainerStatus(
      pendingData.containerId,
      accessToken
    );

    if (status === 'IN_PROGRESS') {
      return { status: 'pending', pendingData };
    }

    // a previous finalizePost published but died before reporting: the post is
    // live, never publish again
    if (status === 'PUBLISHED') {
      return {
        status: 'completed',
        postId: pendingData.containerId,
        releaseURL: `https://www.threads.net/@${integration.profile}`,
      };
    }

    return { status: 'ready', pendingData };
  }

   async finalizePost(
    accessToken,
    pendingData





,
    integration
  ) {
    // the carousel children are processed: create the carousel container and
    // hand back to the workflow to wait for it (an orphan container from a
    // crashed run is invisible, so re-running this is safe)
    if (pendingData.step === 'children') {
      const params = new URLSearchParams({
        text: pendingData.message || '',
        media_type: 'CAROUSEL',
        children: (pendingData.childIds || []).join(','),
        ...(pendingData.madeWithAi ? { is_made_with_ai: 'true' } : {}),
        access_token: accessToken,
      });

      const { id: containerId } = await (
        await this.fetch(
          `https://graph.threads.net/v1.0/${integration.internalId}/threads?${params.toString()}`,
          {
            method: 'POST',
          }
        )
      ).json();

      return {
        status: 'pending',
        pendingData: { step: 'container', containerId },
      };
    }

    const { id: threadId } = await (
      await this.fetch(
        `https://graph.threads.net/v1.0/${integration.internalId}/threads_publish?creation_id=${pendingData.containerId}&access_token=${accessToken}`,
        {
          method: 'POST',
        }
      )
    ).json();

    return {
      status: 'completed',
      postId: threadId,
      releaseURL: await this.threadPermalink(threadId, accessToken, integration),
    };
  }

  // Old blocking behavior, kept for workflow versions before v1.0.6 that don't
  // know how to resolve a `pending` response.
  async post(
    userId,
    accessToken,
    postDetails



,
    integration
  ) {
    if (!postDetails.length) {
      return [];
    }

    const [firstPost] = postDetails;
    const [response] = await this.postPending(
      userId,
      accessToken,
      postDetails,
      integration
    );

    let pendingData = response.pendingData;
    const started = Date.now();

    // eslint-disable-next-line no-constant-condition
    while (true) {
      // Cap below the 10-minute activity timeout of the old workflows using
      // this method: failing here (non-retryable) is safe, timing the
      // activity out is not - a retried activity would publish again.
      if (Date.now() - started > 8 * 60 * 1000) {
        throw new BadBody(
          this.identifier,
          '{}',
          '{}',
          'Threads took too long to process the media, please try again'
        );
      }

      const check = await this.checkPostStatus(
        accessToken,
        pendingData,
        integration
      );

      if (check.status === 'pending') {
        pendingData = check.pendingData;
        await timer(2200);
        continue;
      }

      const result =
        check.status === 'ready'
          ? await this.finalizePost(accessToken, check.pendingData, integration)
          : check;

      if (result.status === 'completed') {
        return [
          {
            id: firstPost.id,
            postId: result.postId,
            status: 'success',
            releaseURL: result.releaseURL,
          },
        ];
      }

      pendingData = result.pendingData;
      await timer(2200);
    }
  }

  async comment(
    userId,
    postId,
    lastCommentId,
    accessToken,
    postDetails



,
    integration
  ) {
    if (!postDetails.length) {
      return [];
    }

    const [commentPost] = postDetails;
    const replyToId = lastCommentId || postId;

    // Create reply content
    const replyContentId = await this.createThreadContent(
      userId,
      accessToken,
      commentPost,
      replyToId
    );

    // Publish the reply
    const { threadId: replyThreadId, permalink } = await this.publishThread(
      userId,
      accessToken,
      replyContentId
    );

    return [
      {
        id: commentPost.id,
        postId: replyThreadId,
        status: 'success',
        releaseURL: permalink,
      },
    ];
  }

  analyticsDays() {
    return [7, 30];
  }

  async analytics(
    id,
    accessToken,
    date,
    offset = 0
  ) {
    // offset moves the window back, its length stays `date` days
    // an earlier window ends the day before the current one starts
    const end = dayjs().subtract(offset ? offset + 1 : 0, 'day');
    const until = end.endOf('day').unix();
    const since = end.subtract(date, 'day').unix();

    const { data, ...all } = await (
      await fetch(
        `https://graph.threads.net/v1.0/${id}/threads_insights?metric=views,likes,replies,reposts,quotes&access_token=${accessToken}&period=day&since=${since}&until=${until}`
      )
    ).json();

    return (
      _optionalChain([data, 'optionalAccess', _23 => _23.map, 'call', _24 => _24((d) => ({
        label: capitalize(d.name),
        percentageChange: 5,
        // views comes per day, the others as one total of the period
        aggregation: 'sum',
        data: d.total_value
          ? [{ total: d.total_value.value, date: end.format('YYYY-MM-DD') }]
          : d.values.map((v) => ({
              total: v.value,
              date: dayjs(v.end_time).format('YYYY-MM-DD'),
            })),
      }))]) || []
    );
  }

  @Plug({
    identifier: 'threads-autoPlugPost',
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
    const { data } = await (
      await fetch(
        `https://graph.threads.net/v1.0/${id}/insights?metric=likes&access_token=${integration.token}`
      )
    ).json();

    const {
      values: [value],
    } = data.find((p) => p.name === 'likes');

    if (value.value >= fields.likesAmount) {
      await timer(2000);

      const form = new FormData();
      form.append('media_type', 'TEXT');
      form.append('text', stripHtmlValidation('normal', fields.post, true));
      form.append('reply_to_id', id);
      form.append('access_token', integration.token);

      const { id: replyId } = await (
        await this.fetch('https://graph.threads.net/v1.0/me/threads', {
          method: 'POST',
          body: form,
        })
      ).json();

      await (
        await this.fetch(
          `https://graph.threads.net/v1.0/${integration.internalId}/threads_publish?creation_id=${replyId}&access_token=${integration.token}`,
          {
            method: 'POST',
          }
        )
      ).json();
      return true;
    }

    return false;
  }

  async postAnalytics(
    integrationId,
    accessToken,
    postId,
    date
  ) {
    const today = dayjs().format('YYYY-MM-DD');

    try {
      // Fetch thread insights from Threads API
      const { data } = await (
        await fetch(
          `https://graph.threads.net/v1.0/${postId}/insights?metric=views,likes,replies,reposts,quotes&access_token=${accessToken}`
        )
      ).json();

      if (!data || data.length === 0) {
        return [];
      }

      const result = [];

      for (const metric of data) {
        const value = _nullishCoalesce(_optionalChain([metric, 'access', _25 => _25.values, 'optionalAccess', _26 => _26[0], 'optionalAccess', _27 => _27.value]), () => ( _optionalChain([metric, 'access', _28 => _28.total_value, 'optionalAccess', _29 => _29.value])));
        if (value === undefined) continue;

        let label = '';

        switch (metric.name) {
          case 'views':
            label = 'Views';
            break;
          case 'likes':
            label = 'Likes';
            break;
          case 'replies':
            label = 'Replies';
            break;
          case 'reposts':
            label = 'Reposts';
            break;
          case 'quotes':
            label = 'Quotes';
            break;
        }

        if (label) {
          result.push({
            label,
            percentageChange: 0,
            data: [{ total: String(value), date: today }],
          });
        }
      }

      return result;
    } catch (err) {
      console.error(
        'Error fetching Threads post analytics:',
        _optionalChain([err, 'optionalAccess', _30 => _30.cause, 'optionalAccess', _31 => _31.code]) || _optionalChain([err, 'optionalAccess', _32 => _32.message]) || err
      );
      return [];
    }
  }

  // override async mention(
  //   token: string,
  //   data: { query: string },
  //   id: string,
  //   integration: Integration
  // ) {
  //   const p = await (
  //     await fetch(
  //       `https://graph.threads.net/v1.0/profile_lookup?username=${data.query}&access_token=${integration.token}`
  //     )
  //   ).json();
  //
  //   return [
  //     {
  //       id: String(p.id),
  //       label: p.name,
  //       image: p.profile_picture_url,
  //     },
  //   ];
  // }
  //
  // mentionFormat(idOrHandle: string, name: string) {
  //   return `@${idOrHandle}`;
  // }
}
