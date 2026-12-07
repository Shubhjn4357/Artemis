 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }





import { MastodonProvider } from '@gitroom/nestjs-libraries/integrations/social/mastodon.provider';
import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { AuthService } from '@gitroom/helpers/auth/auth.service';
import { getSsrfSafeDispatcher } from '@gitroom/nestjs-libraries/dtos/webhooks/ssrf.safe.dispatcher';


export class MastodonCustomProvider extends MastodonProvider {constructor(...args) { super(...args); MastodonCustomProvider.prototype.__init.call(this);MastodonCustomProvider.prototype.__init2.call(this);MastodonCustomProvider.prototype.__init3.call(this);MastodonCustomProvider.prototype.__init4.call(this); }
   __init() {this.identifier = 'mastodon-custom'}
   __init2() {this.name = 'M. Instance'}
   __init3() {this.maxConcurrentJob = 5} // Custom Mastodon instances typically have generous limits
  __init4() {this.editor = 'normal' }

  async externalUrl(url) {
    const form = new FormData();
    form.append('client_name', 'Postiz');
    form.append(
      'redirect_uris',
      `${process.env.FRONTEND_URL}/integrations/social/mastodon`
    );
    form.append('scopes', this.scopes.join(' '));
    form.append('website', process.env.FRONTEND_URL);
    const { client_id, client_secret, ...all } = await (
      await fetch(url + '/api/v1/apps', {
        method: 'POST',
        body: form,
        // @ts-ignore - undici-only option; blocks SSRF to internal IPs
        dispatcher: getSsrfSafeDispatcher(),
      })
    ).json();

    return {
      client_id,
      client_secret,
    };
  }
   async generateAuthUrl(
    refresh,
    external
  ) {
    const state = makeSecureId(6);
    const url = this.generateUrlDynamic(
      _optionalChain([external, 'optionalAccess', _ => _.instanceUrl]),
      state,
      _optionalChain([external, 'optionalAccess', _2 => _2.client_id]),
      process.env.FRONTEND_URL,
      refresh
    );

    return {
      url,
      codeVerifier: makeSecureId(10),
      state,
    };
  }

   async authenticate(
    params



,
    clientInformation
  ) {
    return this.dynamicAuthenticate(
      _optionalChain([clientInformation, 'optionalAccess', _3 => _3.client_id]),
      _optionalChain([clientInformation, 'optionalAccess', _4 => _4.client_secret]),
      _optionalChain([clientInformation, 'optionalAccess', _5 => _5.instanceUrl]),
      params.code
    );
  }

  // The user's instance URL, saved encrypted at connection time. Falls back to
  // the default instance for legacy integrations that predate storing it.
   instanceUrl(integration) {
    try {
      const { instanceUrl } = JSON.parse(
        AuthService.fixedDecryption(_optionalChain([integration, 'optionalAccess', _6 => _6.customInstanceDetails]) || '')
      );
      return instanceUrl || process.env.MASTODON_URL || 'https://mastodon.social';
    } catch (err) {
      return process.env.MASTODON_URL || 'https://mastodon.social';
    }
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
      this.instanceUrl(integration),
      postDetails
    );
  }

  // checkPostStatus / finalizePost are inherited as-is: the instance url
  // travels inside pendingData, set here once.
   async postPending(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    return this.dynamicPostPending(
      id,
      accessToken,
      this.instanceUrl(integration),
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
      this.instanceUrl(integration),
      postDetails
    );
  }

   async postAnalytics(
    integrationId,
    accessToken,
    postId,
    date,
    integration
  ) {
    return this.dynamicPostAnalytics(this.instanceUrl(integration), postId);
  }
}
