 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }






import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { LinkedinProvider } from '@gitroom/nestjs-libraries/integrations/social/linkedin.provider';
import dayjs from 'dayjs';


import { timer } from '@gitroom/helpers/utils/timer';


import { BadBody } from '@gitroom/nestjs-libraries/integrations/social.abstract';

@Rules(
  'LinkedIn can have maximum one attachment when selecting video, when choosing a carousel on LinkedIn minimum amount of attachment must be two, and only pictures, if uploading a video, LinkedIn can have only one attachment'
)
export class LinkedinPageProvider
  extends LinkedinProvider
  
{constructor(...args) { super(...args); LinkedinPageProvider.prototype.__init.call(this);LinkedinPageProvider.prototype.__init2.call(this);LinkedinPageProvider.prototype.__init3.call(this);LinkedinPageProvider.prototype.__init4.call(this);LinkedinPageProvider.prototype.__init5.call(this);LinkedinPageProvider.prototype.__init6.call(this);LinkedinPageProvider.prototype.__init7.call(this);LinkedinPageProvider.prototype.__init8.call(this);LinkedinPageProvider.prototype.__init9.call(this); }
   __init() {this.identifier = 'linkedin-page'}
   __init2() {this.name = 'LinkedIn Page'}
   __init3() {this.isBetweenSteps = true}
  __init4() {this.pageRequiredToPost = true}
   __init5() {this.refreshWait = true}
  // LinkedIn keeps 12 months of statistics, so the previous period loads too
  __init6() {this.analyticsPreviousPeriod = true}
   __init7() {this.maxConcurrentJob = 2} // LinkedIn Page has professional posting limits
   __init8() {this.scopes = [
    'openid',
    'profile',
    'w_member_social',
    'r_basicprofile',
    'rw_organization_admin',
    'w_organization_social',
    'r_organization_social',
  ]}

   __init9() {this.editor = 'normal' }

   async refreshToken(
    refresh_token
  ) {
    const {
      access_token: accessToken,
      expires_in,
      refresh_token: refreshToken,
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
      picture,
      username: vanityName,
    };
  }

   async addComment(
    integration,
    originalIntegration,
    postId,
    information,
  ) {
    return super.addComment(
      integration,
      originalIntegration,
      postId,
      information,
      false
    );
  }

   async repostPostUsers(
    integration,
    originalIntegration,
    postId,
    information
  ) {
    return super.repostPostUsers(
      integration,
      originalIntegration,
      postId,
      information,
      false
    );
  }

   async generateAuthUrl() {
    const state = makeSecureId(6);
    const codeVerifier = makeSecureId(30);
    const url = `https://www.linkedin.com/oauth/v2/authorization?response_type=code&prompt=none&client_id=${
      process.env.LINKEDIN_CLIENT_ID
    }&redirect_uri=${encodeURIComponent(
      `${process.env.FRONTEND_URL}/integrations/social/linkedin-page`
    )}&state=${state}&scope=${encodeURIComponent(this.scopes.join(' '))}`;
    return {
      url,
      codeVerifier,
      state,
    };
  }

  @DashboardFunction()
  async companies(accessToken) {
    const { elements, ...all } = await (
      await fetch(
        'https://api.linkedin.com/v2/organizationalEntityAcls?q=roleAssignee&state=APPROVED&projection=(elements*(role,organizationalTarget~(localizedName,vanityName,logoV2(original~:playableStreams))))',
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'X-Restli-Protocol-Version': '2.0.0',
            'LinkedIn-Version': '202601',
          },
        }
      )
    ).json();

    return (elements || [])
      .filter(
        (e) =>
          e['organizationalTarget~'] &&
          ['ADMINISTRATOR', 'CONTENT_ADMINISTRATOR'].includes(e.role)
      )
      .map((e) => ({
        id: e.organizationalTarget.split(':').pop(),
        page: e.organizationalTarget.split(':').pop(),
        username: e['organizationalTarget~'].vanityName,
        name: e['organizationalTarget~'].localizedName,
        picture:
          _optionalChain([e, 'access', _2 => _2['organizationalTarget~'], 'access', _3 => _3.logoV2, 'optionalAccess', _4 => _4['original~'], 'optionalAccess', _5 => _5.elements, 'optionalAccess', _6 => _6[0]
, 'optionalAccess', _7 => _7.identifiers, 'optionalAccess', _8 => _8[0], 'optionalAccess', _9 => _9.identifier]),
      }));
  }

  async reConnect(
    id,
    requiredId,
    accessToken
  ) {
    const information = await this.fetchPageInformation(accessToken, {
      page: requiredId,
    });

    return {
      id: information.id,
      name: information.name,
      accessToken: information.access_token,
      picture: information.picture,
      username: information.username,
    };
  }

  async fetchPageInformation(accessToken, params) {
    const pageId = params.page;
    // it goes into the url path: anything but an organization id (e.g.
    // "../me") makes LinkedIn answer with another kind of id
    if (!this.isPageId(String(pageId))) {
      throw new Error('Invalid LinkedIn page');
    }
    const data = await (
      await fetch(
        `https://api.linkedin.com/v2/organizations/${pageId}?projection=(id,localizedName,vanityName,logoV2(original~:playableStreams))`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      )
    ).json();

    return {
      id: data.id,
      name: data.localizedName,
      access_token: accessToken,
      picture:
        _optionalChain([data, 'optionalAccess', _10 => _10.logoV2, 'optionalAccess', _11 => _11['original~'], 'optionalAccess', _12 => _12.elements, 'optionalAccess', _13 => _13[0], 'optionalAccess', _14 => _14.identifiers, 'optionalAccess', _15 => _15[0], 'access', _16 => _16.identifier]),
      username: data.vanityName,
    };
  }

   async authenticate(params



) {
    const body = new URLSearchParams();
    body.append('grant_type', 'authorization_code');
    body.append('code', params.code);
    body.append(
      'redirect_uri',
      `${process.env.FRONTEND_URL}/integrations/social/linkedin-page`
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

    // without the member id every failed lookup would share one placeholder,
    // and with it the tokens of every channel connected that way
    if (!id) {
      throw new Error('Could not load the LinkedIn profile');
    }

    return {
      // namespaced placeholder so the in-between row never collides with the
      // personal LinkedIn channel row (same org + same member sub)
      id: `${this.identifier}_${id}`,
      accessToken,
      refreshToken,
      expiresIn,
      name,
      picture,
      username: vanityName,
    };
  }

  // Organization ids are numeric, the member id and its placeholder are not.
  isPageId(internalId) {
    return /^\d+$/.test(internalId);
  }

  // A channel that never finished the page step still carries the member id
  // (or its placeholder) from authenticate(), not an organization id.
   checkPageId(id, integration) {
    if (_optionalChain([integration, 'optionalAccess', _17 => _17.inBetweenSteps]) || id.startsWith(`${this.identifier}_`)) {
      throw new BadBody(
        this.identifier,
        '{}',
        JSON.stringify({ id }),
        'This channel is not linked to a LinkedIn page. Please finish connecting it and select a page.'
      );
    }
  }

   async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    this.checkPageId(id, integration);
    return super.post(id, accessToken, postDetails, integration, 'company');
  }

  // checkPostStatus / finalizePost are inherited as-is: the company context
  // travels inside pendingData (postType), set here once.
   async postPending(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    this.checkPageId(id, integration);
    return super.postPending(
      id,
      accessToken,
      postDetails,
      integration,
      'company'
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
    return super.comment(
      id,
      postId,
      lastCommentId,
      accessToken,
      postDetails,
      integration,
      'company'
    );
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
    // offset moves the window back, its length stays `date` days
    const end = dayjs().subtract(offset, 'days');
    const endDate = end.unix() * 1000;
    const startDate = end.subtract(date, 'days').unix() * 1000;

    const { elements } = await (
      await fetch(
        `https://api.linkedin.com/v2/organizationPageStatistics?q=organization&organization=${encodeURIComponent(
          `urn:li:organization:${id}`
        )}&timeIntervals=(timeRange:(start:${startDate},end:${endDate}),timeGranularityType:DAY)`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Linkedin-Version': '202601',
            'X-Restli-Protocol-Version': '2.0.0',
          },
        }
      )
    ).json();

    const { elements: elements2 } = await (
      await fetch(
        `https://api.linkedin.com/v2/organizationalEntityFollowerStatistics?q=organizationalEntity&organizationalEntity=${encodeURIComponent(
          `urn:li:organization:${id}`
        )}&timeIntervals=(timeRange:(start:${startDate},end:${endDate}),timeGranularityType:DAY)`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Linkedin-Version': '202601',
            'X-Restli-Protocol-Version': '2.0.0',
          },
        }
      )
    ).json();

    const { elements: elements3 } = await (
      await fetch(
        `https://api.linkedin.com/v2/organizationalEntityShareStatistics?q=organizationalEntity&organizationalEntity=${encodeURIComponent(
          `urn:li:organization:${id}`
        )}&timeIntervals=(timeRange:(start:${startDate},end:${endDate}),timeGranularityType:DAY)`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Linkedin-Version': '202601',
            'X-Restli-Protocol-Version': '2.0.0',
          },
        }
      )
    ).json();

    const analytics = [...elements2, ...elements, ...elements3].reduce(
      (all, current) => {
        if (
          typeof _optionalChain([current, 'optionalAccess', _18 => _18.totalPageStatistics, 'optionalAccess', _19 => _19.views, 'optionalAccess', _20 => _20.allPageViews
, 'optionalAccess', _21 => _21.pageViews]) !== 'undefined'
        ) {
          all['Page Views'].push({
            total: current.totalPageStatistics.views.allPageViews.pageViews,
            date: dayjs(current.timeRange.start).format('YYYY-MM-DD'),
          });
        }

        if (
          typeof _optionalChain([current, 'optionalAccess', _22 => _22.followerGains, 'optionalAccess', _23 => _23.organicFollowerGain]) !== 'undefined'
        ) {
          all['Organic Followers'].push({
            total: _optionalChain([current, 'optionalAccess', _24 => _24.followerGains, 'optionalAccess', _25 => _25.organicFollowerGain]),
            date: dayjs(current.timeRange.start).format('YYYY-MM-DD'),
          });
        }

        if (typeof _optionalChain([current, 'optionalAccess', _26 => _26.followerGains, 'optionalAccess', _27 => _27.paidFollowerGain]) !== 'undefined') {
          all['Paid Followers'].push({
            total: _optionalChain([current, 'optionalAccess', _28 => _28.followerGains, 'optionalAccess', _29 => _29.paidFollowerGain]),
            date: dayjs(current.timeRange.start).format('YYYY-MM-DD'),
          });
        }

        if (typeof _optionalChain([current, 'optionalAccess', _30 => _30.totalShareStatistics]) !== 'undefined') {
          all['Clicks'].push({
            total: _optionalChain([current, 'optionalAccess', _31 => _31.totalShareStatistics, 'access', _32 => _32.clickCount]),
            date: dayjs(current.timeRange.start).format('YYYY-MM-DD'),
          });

          all['Shares'].push({
            total: _optionalChain([current, 'optionalAccess', _33 => _33.totalShareStatistics, 'access', _34 => _34.shareCount]),
            date: dayjs(current.timeRange.start).format('YYYY-MM-DD'),
          });

          all['Engagement'].push({
            total: _optionalChain([current, 'optionalAccess', _35 => _35.totalShareStatistics, 'access', _36 => _36.engagement]),
            date: dayjs(current.timeRange.start).format('YYYY-MM-DD'),
          });

          all['Comments'].push({
            total: _optionalChain([current, 'optionalAccess', _37 => _37.totalShareStatistics, 'access', _38 => _38.commentCount]),
            date: dayjs(current.timeRange.start).format('YYYY-MM-DD'),
          });
        }

        return all;
      },
      {
        'Page Views': [] ,
        Clicks: [] ,
        Shares: [] ,
        Engagement: [] ,
        Comments: [] ,
        'Organic Followers': [] ,
        'Paid Followers': [] ,
      }
    );

    return Object.keys(analytics).map((key) => ({
      label: key,
      data: analytics[
        key 
      ],
      percentageChange: 5,
      // every count is per day (followers are the day's gains), engagement
      // is the day's (clicks + likes + comments + shares) / impressions
      ...(key === 'Engagement'
        ? { average: true, ratio: true }
        : { aggregation: 'sum'  }),
    }));
  }

  async postAnalytics(
    integrationId,
    accessToken,
    postId,
    date
  ) {
    // Fetch lifetime share statistics for the specific post.
    // LinkedIn does not support time-bound statistics for specific share queries,
    // so no timeIntervals is sent and elements come back without a timeRange.
    const shareStatsUrl = `https://api.linkedin.com/v2/organizationalEntityShareStatistics?q=organizationalEntity&organizationalEntity=${encodeURIComponent(
      `urn:li:organization:${integrationId}`
    )}&shares=List(${encodeURIComponent(postId)})`;

    const { elements: shareElements } =
      await (
        await fetch(shareStatsUrl, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'LinkedIn-Version': '202601',
            'X-Restli-Protocol-Version': '2.0.0',
          },
        })
      ).json();

    // Also fetch social actions (likes, comments, shares) for the specific post
    let socialActions = null;
    try {
      const socialActionsUrl = `https://api.linkedin.com/v2/socialActions/${encodeURIComponent(
        postId
      )}`;
      socialActions = await (
        await fetch(socialActionsUrl, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'LinkedIn-Version': '202601',
            'X-Restli-Protocol-Version': '2.0.0',
          },
        })
      ).json();
    } catch (e) {
      // Social actions may not be available for all posts
    }

    // Process share statistics into time series data
    const analytics = (shareElements || []).reduce(
      (all, current) => {
        if (typeof _optionalChain([current, 'optionalAccess', _39 => _39.totalShareStatistics]) !== 'undefined') {
          const dateStr = dayjs(_optionalChain([current, 'access', _40 => _40.timeRange, 'optionalAccess', _41 => _41.start])).format('YYYY-MM-DD');

          all['Impressions'].push({
            total: current.totalShareStatistics.impressionCount || 0,
            date: dateStr,
          });

          all['Unique Impressions'].push({
            total: current.totalShareStatistics.uniqueImpressionsCount || 0,
            date: dateStr,
          });

          all['Clicks'].push({
            total: current.totalShareStatistics.clickCount || 0,
            date: dateStr,
          });

          all['Likes'].push({
            total: current.totalShareStatistics.likeCount || 0,
            date: dateStr,
          });

          all['Comments'].push({
            total: current.totalShareStatistics.commentCount || 0,
            date: dateStr,
          });

          all['Shares'].push({
            total: current.totalShareStatistics.shareCount || 0,
            date: dateStr,
          });

          all['Engagement'].push({
            total: current.totalShareStatistics.engagement || 0,
            date: dateStr,
          });
        }
        return all;
      },
      {
        Impressions: [] ,
        'Unique Impressions': [] ,
        Clicks: [] ,
        Likes: [] ,
        Comments: [] ,
        Shares: [] ,
        Engagement: [] ,
      }
    );

    // If no time series data but we have social actions, create a single data point
    if (
      Object.values(analytics).every((arr) => arr.length === 0) &&
      socialActions
    ) {
      const today = dayjs().format('YYYY-MM-DD');
      analytics['Likes'].push({
        total: _optionalChain([socialActions, 'access', _42 => _42.likesSummary, 'optionalAccess', _43 => _43.totalLikes]) || 0,
        date: today,
      });
      analytics['Comments'].push({
        total: _optionalChain([socialActions, 'access', _44 => _44.commentsSummary, 'optionalAccess', _45 => _45.totalFirstLevelComments]) || 0,
        date: today,
      });
    }

    // Filter out empty analytics
    const result = Object.entries(analytics)
      .filter(([_, data]) => data.length > 0)
      .map(([label, data]) => ({
        label,
        data,
        percentageChange: 0,
        // engagement is a 0-1 ratio
        ...(label === 'Engagement' ? { average: true, ratio: true } : {}),
      }));

    return result ;
  }

  @Plug({
    identifier: 'linkedin-page-autoRepostPost',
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
    const {
      likesSummary: { totalLikes },
    } = await (
      await this.fetch(
        `https://api.linkedin.com/v2/socialActions/${encodeURIComponent(id)}`,
        {
          method: 'GET',
          headers: {
            'X-Restli-Protocol-Version': '2.0.0',
            'Content-Type': 'application/json',
            'LinkedIn-Version': '202601',
            Authorization: `Bearer ${integration.token}`,
          },
        }
      )
    ).json();

    if (totalLikes >= +fields.likesAmount) {
      await timer(2000);
      await this.fetch(`https://api.linkedin.com/rest/posts`, {
        body: JSON.stringify({
          author: `urn:li:organization:${integration.internalId}`,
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
            parent: id,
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
      return true;
    }

    return false;
  }

  @Plug({
    identifier: 'linkedin-page-autoPlugPost',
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
    const {
      likesSummary: { totalLikes },
    } = await (
      await this.fetch(
        `https://api.linkedin.com/v2/socialActions/${encodeURIComponent(id)}`,
        {
          method: 'GET',
          headers: {
            'X-Restli-Protocol-Version': '2.0.0',
            'Content-Type': 'application/json',
            'LinkedIn-Version': '202601',
            Authorization: `Bearer ${integration.token}`,
          },
        }
      )
    ).json();

    if (totalLikes >= fields.likesAmount) {
      await timer(2000);
      await this.fetch(
        `https://api.linkedin.com/v2/socialActions/${decodeURIComponent(
          id
        )}/comments`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${integration.token}`,
          },
          body: JSON.stringify({
            actor: `urn:li:organization:${integration.internalId}`,
            object: id,
            message: {
              text: this.fixText(fields.post),
            },
          }),
        }
      );
      return true;
    }

    return false;
  }
}






































































































































































































































