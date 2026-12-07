 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }






import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { google } from 'googleapis';

import {
  BadBody,
  SocialAbstract,

} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import * as process from 'node:process';
import dayjs from 'dayjs';


import { GmbSettingsDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/gmb.settings.dto';

const clientAndGmb = () => {
  const client = new google.auth.OAuth2({
    clientId: process.env.GOOGLE_GMB_CLIENT_ID || process.env.YOUTUBE_CLIENT_ID,
    clientSecret:
      process.env.GOOGLE_GMB_CLIENT_SECRET || process.env.YOUTUBE_CLIENT_SECRET,
    redirectUri: `${process.env.FRONTEND_URL}/integrations/social/gmb`,
  });

  const oauth2 = (newClient) =>
    google.oauth2({
      version: 'v2',
      auth: newClient,
    });

  return { client, oauth2 };
};

@Rules(
  'Google My Business posts can have text content and optionally one image. Posts can be updates, events, or offers.'
)
export class GmbProvider extends SocialAbstract  {constructor(...args) { super(...args); GmbProvider.prototype.__init.call(this);GmbProvider.prototype.__init2.call(this);GmbProvider.prototype.__init3.call(this);GmbProvider.prototype.__init4.call(this);GmbProvider.prototype.__init5.call(this);GmbProvider.prototype.__init6.call(this);GmbProvider.prototype.__init7.call(this);GmbProvider.prototype.__init8.call(this); }
   __init() {this.maxConcurrentJob = 3}
  __init2() {this.identifier = 'gmb'}
  __init3() {this.name = 'Google My Business'}
  __init4() {this.isBetweenSteps = true}
  __init5() {this.pageRequiredToPost = true}
  // No previous period yet: Google reports the latest days late and returns
  // them as days without a value, which would read as a drop against a
  // complete previous period. Turn on once a live response confirms how
  // many trailing days come back empty.
  __init6() {this.scopes = [
    'https://www.googleapis.com/auth/userinfo.profile',
    'https://www.googleapis.com/auth/userinfo.email',
    'https://www.googleapis.com/auth/business.manage',
  ]}
  __init7() {this.editor = 'normal' }
  __init8() {this.dto = GmbSettingsDto}

  maxLength() {
    return 1500;
  }

   async checkValidity(
    items,
    settings
  ) {
    // GMB posts can have text only, or text with one image
    if ((_nullishCoalesce(_optionalChain([items, 'optionalAccess', _ => _.length]), () => ( 0))) > 0 && (_nullishCoalesce(_optionalChain([items, 'optionalAccess', _2 => _2[0], 'optionalAccess', _3 => _3.length]), () => ( 0))) > 1) {
      return 'Google My Business posts can only have one image';
    }

    // Check for video - GMB doesn't support video in local posts
    if ((_nullishCoalesce(_optionalChain([items, 'optionalAccess', _4 => _4.length]), () => ( 0))) > 0 && (_nullishCoalesce(_optionalChain([items, 'optionalAccess', _5 => _5[0], 'optionalAccess', _6 => _6.length]), () => ( 0))) > 0) {
      const media = _optionalChain([items, 'optionalAccess', _7 => _7[0], 'optionalAccess', _8 => _8[0]]);
      if ((_nullishCoalesce(_optionalChain([media, 'optionalAccess', _9 => _9.path, 'optionalAccess', _10 => _10.indexOf, 'optionalCall', _11 => _11('mp4')]), () => ( -1))) > -1) {
        return 'Google My Business posts do not support video attachments';
      }
    }

    // Event posts require a title
    if (_optionalChain([settings, 'optionalAccess', _12 => _12.topicType]) === 'EVENT' && !_optionalChain([settings, 'optionalAccess', _13 => _13.eventTitle])) {
      return 'Event posts require an event title';
    }

    return true;
  }

   handleErrors(body)




 {
    if (body.includes('UNAUTHENTICATED') || body.includes('invalid_grant')) {
      return {
        type: 'refresh-token',
        value: 'Please re-authenticate your Google My Business account',
      };
    }

    if (body.includes('Unauthorized')) {
      return {
        type: 'refresh-token',
        value:
          'Token expired or invalid, please reconnect your YouTube account.',
      };
    }

    if (body.includes('PERMISSION_DENIED')) {
      return {
        type: 'refresh-token',
        value:
          'Permission denied. Please ensure you have access to this business location.',
      };
    }

    if (body.includes('NOT_FOUND')) {
      return {
        type: 'bad-body',
        value: 'Business location not found. It may have been deleted.',
      };
    }

    if (body.includes('INVALID_ARGUMENT')) {
      return {
        type: 'bad-body',
        value: 'Invalid post content. Please check your post details.',
      };
    }

    if (body.includes('RESOURCE_EXHAUSTED')) {
      return {
        type: 'bad-body',
        value: 'Rate limit exceeded. Please try again later.',
      };
    }

    return undefined;
  }

  async refreshToken(refresh_token) {
    const { client, oauth2 } = clientAndGmb();
    client.setCredentials({ refresh_token });
    const { credentials } = await client.refreshAccessToken();
    const user = oauth2(client);
    const expiryDate = new Date(credentials.expiry_date);
    const unixTimestamp =
      Math.floor(expiryDate.getTime() / 1000) -
      Math.floor(new Date().getTime() / 1000);

    const { data } = await user.userinfo.get();

    return {
      accessToken: credentials.access_token,
      expiresIn: unixTimestamp,
      refreshToken: credentials.refresh_token || refresh_token,
      id: data.id,
      name: data.name,
      picture: _optionalChain([data, 'optionalAccess', _14 => _14.picture]) || '',
      username: '',
    };
  }

  async generateAuthUrl() {
    const state = makeSecureId(7);
    const { client } = clientAndGmb();
    return {
      url: client.generateAuthUrl({
        access_type: 'offline',
        prompt: 'consent',
        state,
        redirect_uri: `${process.env.FRONTEND_URL}/integrations/social/gmb`,
        scope: this.scopes.slice(0),
      }),
      codeVerifier: makeSecureId(11),
      state,
    };
  }

  async authenticate(params



) {
    const { client, oauth2 } = clientAndGmb();
    const { tokens } = await client.getToken(params.code);
    client.setCredentials(tokens);
    const { scopes } = await client.getTokenInfo(tokens.access_token);
    this.checkScopes(this.scopes, scopes);

    const user = oauth2(client);
    const { data } = await user.userinfo.get();

    const expiryDate = new Date(tokens.expiry_date);
    const unixTimestamp =
      Math.floor(expiryDate.getTime() / 1000) -
      Math.floor(new Date().getTime() / 1000);

    return {
      accessToken: tokens.access_token,
      expiresIn: unixTimestamp,
      refreshToken: tokens.refresh_token,
      id: data.id,
      name: data.name,
      picture: _optionalChain([data, 'optionalAccess', _15 => _15.picture]) || '',
      username: '',
    };
  }

  @DashboardFunction()
  async pages(accessToken) {
    // Get all accounts with pagination
    const allAccounts = [];
    let accountsPageToken;

    do {
      const params = new URLSearchParams();
      if (accountsPageToken) {
        params.set('pageToken', accountsPageToken);
      }
      const url = `https://mybusinessaccountmanagement.googleapis.com/v1/accounts${params.toString() ? `?${params}` : ''}`;

      const accountsResponse = await fetch(url, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      const accountsData = await accountsResponse.json();

      if (accountsData.accounts) {
        allAccounts.push(...accountsData.accounts);
      }
      accountsPageToken = accountsData.nextPageToken;
    } while (accountsPageToken);

    if (allAccounts.length === 0) {
      return [];
    }

    // Get locations for each account
    const allLocations






 = [];

    for (const account of allAccounts) {
      const accountName = account.name; // format: accounts/{accountId}

      try {
        // Get all locations with pagination
        let locationsPageToken;

        do {
          const params = new URLSearchParams({
            readMask: 'name,title,storefrontAddress,metadata',
          });
          if (locationsPageToken) {
            params.set('pageToken', locationsPageToken);
          }

          const locationsResponse = await fetch(
            `https://mybusinessbusinessinformation.googleapis.com/v1/${accountName}/locations?${params}`,
            {
              headers: {
                Authorization: `Bearer ${accessToken}`,
              },
            }
          );
          const locationsData = await locationsResponse.json();

          if (locationsData.locations) {
            for (const location of locationsData.locations) {
              // location.name is in format: locations/{locationId}
              // We need the full path: accounts/{accountId}/locations/{locationId}
              const locationId = location.name.replace('locations/', '');
              const fullResourceName = `${accountName}/locations/${locationId}`;

              // Get profile photo if available
              let photoUrl = '';
              try {
                const mediaResponse = await fetch(
                  `https://mybusinessbusinessinformation.googleapis.com/v1/${location.name}/media`,
                  {
                    headers: {
                      Authorization: `Bearer ${accessToken}`,
                    },
                  }
                );
                const mediaData = await mediaResponse.json();
                if (mediaData.mediaItems && mediaData.mediaItems.length > 0) {
                  const profilePhoto = mediaData.mediaItems.find(
                    (m) =>
                      m.mediaFormat === 'PHOTO' &&
                      _optionalChain([m, 'access', _16 => _16.locationAssociation, 'optionalAccess', _17 => _17.category]) === 'PROFILE'
                  );
                  if (_optionalChain([profilePhoto, 'optionalAccess', _18 => _18.googleUrl])) {
                    photoUrl = profilePhoto.googleUrl;
                  } else if (_optionalChain([mediaData, 'access', _19 => _19.mediaItems, 'access', _20 => _20[0], 'optionalAccess', _21 => _21.googleUrl])) {
                    photoUrl = mediaData.mediaItems[0].googleUrl;
                  }
                }
              } catch (e) {
                // Ignore media fetch errors
              }

              allLocations.push({
                // id is the full resource path for the v4 API: accounts/{accountId}/locations/{locationId}
                id: fullResourceName,
                name: location.title || 'Unnamed Location',
                address: [
                  ...(_optionalChain([location, 'access', _22 => _22.storefrontAddress, 'optionalAccess', _23 => _23.addressLines]) || []),
                  _optionalChain([location, 'access', _24 => _24.storefrontAddress, 'optionalAccess', _25 => _25.locality]),
                  _optionalChain([location, 'access', _26 => _26.storefrontAddress, 'optionalAccess', _27 => _27.administrativeArea]),
                  _optionalChain([location, 'access', _28 => _28.storefrontAddress, 'optionalAccess', _29 => _29.postalCode]),
                ]
                  .filter((f) => f)
                  .join(', '),
                picture: { data: { url: photoUrl } },
                accountName: accountName,
                locationName: location.name,
              });
            }
          }
          locationsPageToken = locationsData.nextPageToken;
        } while (locationsPageToken);
      } catch (error) {
        // Continue with other accounts if one fails
        console.error(
          `Failed to fetch locations for account ${accountName}:`,
          error
        );
      }
    }

    return allLocations;
  }

  async fetchPageInformation(
    accessToken,
    data
  ) {
    // data.id is the full resource path: accounts/{accountId}/locations/{locationId}
    // data.locationName is the v1 API format: locations/{locationId}
    // Fetch location details using the v1 API format
    const locationResponse = await fetch(
      `https://mybusinessbusinessinformation.googleapis.com/v1/${data.locationName}?readMask=name,title,storefrontAddress,metadata`,
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );
    const locationData = await locationResponse.json();

    // Try to get profile photo
    let photoUrl = '';
    try {
      const mediaResponse = await fetch(
        `https://mybusinessbusinessinformation.googleapis.com/v1/${data.locationName}/media`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );
      const mediaData = await mediaResponse.json();
      if (mediaData.mediaItems && mediaData.mediaItems.length > 0) {
        const profilePhoto = mediaData.mediaItems.find(
          (m) =>
            m.mediaFormat === 'PHOTO' &&
            _optionalChain([m, 'access', _30 => _30.locationAssociation, 'optionalAccess', _31 => _31.category]) === 'PROFILE'
        );
        if (_optionalChain([profilePhoto, 'optionalAccess', _32 => _32.googleUrl])) {
          photoUrl = profilePhoto.googleUrl;
        } else if (_optionalChain([mediaData, 'access', _33 => _33.mediaItems, 'access', _34 => _34[0], 'optionalAccess', _35 => _35.googleUrl])) {
          photoUrl = mediaData.mediaItems[0].googleUrl;
        }
      }
    } catch (e2) {
      // Ignore media fetch errors
    }

    return {
      // Return the full resource path as id (for v4 Local Posts API)
      id: data.id,
      name: locationData.title || 'Unnamed Location',
      access_token: accessToken,
      picture: photoUrl,
      username: '',
    };
  }

  async reConnect(
    id,
    requiredId,
    accessToken
  ) {
    const pages = await this.pages(accessToken);
    const findPage = pages.find((p) => p.id === requiredId);

    if (!findPage) {
      throw new Error('Location not found');
    }

    const information = await this.fetchPageInformation(accessToken, {
      id: requiredId,
      accountName: findPage.accountName,
      locationName: findPage.locationName,
    });

    return {
      id: information.id,
      name: information.name,
      accessToken: information.access_token,
      picture: information.picture,
      username: information.username,
    };
  }

  async post(
    id,
    accessToken,
    postDetails
  ) {
    const [firstPost] = postDetails;
    const { settings } = firstPost;

    // Build the local post request body
    const postBody = {
      languageCode: 'en',
      summary: firstPost.message,
      topicType: _optionalChain([settings, 'optionalAccess', _36 => _36.topicType]) || 'STANDARD',
    };

    // Add call to action if provided (and not NONE)
    if (
      _optionalChain([settings, 'optionalAccess', _37 => _37.callToActionType]) &&
      settings.callToActionType !== 'NONE' &&
      _optionalChain([settings, 'optionalAccess', _38 => _38.callToActionUrl])
    ) {
      postBody.callToAction = {
        actionType: settings.callToActionType,
        url: settings.callToActionUrl,
      };
    }

    // Add media if provided
    if (firstPost.media && firstPost.media.length > 0) {
      const mediaItem = firstPost.media[0];
      postBody.media = [
        {
          mediaFormat: mediaItem.type === 'video' ? 'VIDEO' : 'PHOTO',
          sourceUrl: mediaItem.path,
        },
      ];
    }

    // Add event details if it's an event post
    if (_optionalChain([settings, 'optionalAccess', _39 => _39.topicType]) === 'EVENT' && _optionalChain([settings, 'optionalAccess', _40 => _40.eventTitle])) {
      postBody.event = {
        title: settings.eventTitle,
        schedule: {
          startDate: this.formatDate(settings.eventStartDate),
          endDate: this.formatDate(settings.eventEndDate),
          ...(settings.eventStartTime && {
            startTime: this.formatTime(settings.eventStartTime),
          }),
          ...(settings.eventEndTime && {
            endTime: this.formatTime(settings.eventEndTime),
          }),
        },
      };
    }

    // Add offer details if it's an offer post
    if (_optionalChain([settings, 'optionalAccess', _41 => _41.topicType]) === 'OFFER') {
      postBody.offer = {
        couponCode: _optionalChain([settings, 'optionalAccess', _42 => _42.offerCouponCode]) || undefined,
        redeemOnlineUrl: _optionalChain([settings, 'optionalAccess', _43 => _43.offerRedeemUrl]) || undefined,
        termsConditions: _optionalChain([settings, 'optionalAccess', _44 => _44.offerTerms]) || undefined,
      };
    }

    // Create the local post
    const response = await this.fetch(
      `https://mybusiness.googleapis.com/v4/${id}/localPosts`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(postBody),
      },
      'create local post'
    );

    const postData = await response.json().catch(() => ({}));

    if (_optionalChain([postData, 'optionalAccess', _45 => _45.state]) === 'REJECTED') {
      throw new BadBody(
        this.identifier,
        JSON.stringify(postData),
        JSON.stringify(postBody),
        'Google rejected this post for a content policy violation. Please review the post content and try again.'
      );
    }

    if (!_optionalChain([postData, 'optionalAccess', _46 => _46.name])) {
      throw new BadBody(
        this.identifier,
        JSON.stringify(postData),
        JSON.stringify(postBody),
        'Google did not confirm the post creation. Please try again.'
      );
    }

    // Extract the post ID and construct the URL
    const postId = postData.name;
    const locationId = id.split('/').pop();

    const releaseURL =
      postData.searchUrl ||
      `https://business.google.com/locations/${locationId}`;

    return [
      {
        id: firstPost.id,
        postId: postId,
        releaseURL: releaseURL,
        status: 'success',
      },
    ];
  }

   formatDate(dateString) {
    if (!dateString) {
      return {
        year: dayjs().year(),
        month: dayjs().month() + 1,
        day: dayjs().date(),
      };
    }
    const date = dayjs(dateString);
    return {
      year: date.year(),
      month: date.month() + 1,
      day: date.date(),
    };
  }

   formatTime(timeString) {
    if (!timeString) {
      return undefined;
    }
    const [hours, minutes] = timeString.split(':').map(Number);
    return {
      hours: hours || 0,
      minutes: minutes || 0,
      seconds: 0,
      nanos: 0,
    };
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
    try {
      // offset moves the window back, its length stays `date` days. Both
      // dates are inclusive, so an earlier window ends the day before.
      const end = dayjs().subtract(offset ? offset + 1 : 0, 'day');
      const endDate = end.format('YYYY-MM-DD');
      const startDate = end.subtract(date, 'day').format('YYYY-MM-DD');

      // id is in format: accounts/{accountId}/locations/{locationId}
      // Business Profile Performance API expects: locations/{locationId}
      const locationId = id.split('/locations/')[1];
      const locationPath = `locations/${locationId}`;

      // Use the Business Profile Performance API
      const response = await fetch(
        `https://businessprofileperformance.googleapis.com/v1/${locationPath}:fetchMultiDailyMetricsTimeSeries?dailyMetrics=WEBSITE_CLICKS&dailyMetrics=CALL_CLICKS&dailyMetrics=BUSINESS_DIRECTION_REQUESTS&dailyMetrics=BUSINESS_IMPRESSIONS_DESKTOP_MAPS&dailyMetrics=BUSINESS_IMPRESSIONS_MOBILE_MAPS&dailyRange.startDate.year=${dayjs(
          startDate
        ).year()}&dailyRange.startDate.month=${
          dayjs(startDate).month() + 1
        }&dailyRange.startDate.day=${dayjs(
          startDate
        ).date()}&dailyRange.endDate.year=${dayjs(
          endDate
        ).year()}&dailyRange.endDate.month=${
          dayjs(endDate).month() + 1
        }&dailyRange.endDate.day=${dayjs(endDate).date()}`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      const data = await response.json();

      // Response structure: { multiDailyMetricTimeSeries: [{ dailyMetricTimeSeries: [...] }] }
      const dailyMetricTimeSeries =
        _optionalChain([data, 'access', _47 => _47.multiDailyMetricTimeSeries, 'optionalAccess', _48 => _48[0], 'optionalAccess', _49 => _49.dailyMetricTimeSeries]);

      if (!dailyMetricTimeSeries || dailyMetricTimeSeries.length === 0) {
        return [];
      }

      const metricLabels = {
        WEBSITE_CLICKS: 'Website Clicks',
        CALL_CLICKS: 'Phone Calls',
        BUSINESS_DIRECTION_REQUESTS: 'Direction Requests',
        BUSINESS_IMPRESSIONS_DESKTOP_MAPS: 'Desktop Map Views',
        BUSINESS_IMPRESSIONS_MOBILE_MAPS: 'Mobile Map Views',
      };

      const analytics = [];

      for (const series of dailyMetricTimeSeries) {
        const metricName = series.dailyMetric;
        const label = metricLabels[metricName] || metricName;

        const datedValues = _optionalChain([series, 'access', _50 => _50.timeSeries, 'optionalAccess', _51 => _51.datedValues]) || [];

        const dataPoints = datedValues.map((dv) => ({
          total: parseInt(dv.value || '0', 10),
          date: `${dv.date.year}-${String(dv.date.month).padStart(
            2,
            '0'
          )}-${String(dv.date.day).padStart(2, '0')}`,
        }));

        if (dataPoints.length > 0) {
          analytics.push({
            label,
            percentageChange: 0,
            aggregation: 'sum',
            data: dataPoints,
          });
        }
      }

      return analytics;
    } catch (error) {
      console.error('Error fetching GMB analytics:', error);
      return [];
    }
  }

  async postAnalytics(
    integrationId,
    accessToken,
    postId,
    date
  ) {
    // Google My Business local posts don't have detailed individual post analytics
    // The API focuses on location-level metrics rather than post-level metrics
    return [];
  }
}
