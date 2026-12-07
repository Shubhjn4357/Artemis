 function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }






import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import dayjs from 'dayjs';
import {
  SocialAbstract,

} from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { NeynarAPIClient } from '@neynar/nodejs-sdk';

import { FarcasterDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/farcaster.dto';


import { mnemonicToAccount } from 'viem/accounts';
import { toDataURL } from 'qrcode';

const client = new NeynarAPIClient({
  apiKey: process.env.NEYNAR_SECRET_KEY || '00000000-000-0000-000-000000000000',
});

const SIGNED_KEY_REQUEST_VALIDATOR_EIP_712_DOMAIN = {
  name: 'Farcaster SignedKeyRequestValidator',
  version: '1',
  chainId: 10,
  verifyingContract: '0x00000000fc700472606ed4fa22623acf62c60553',
} ;

const SIGNED_KEY_REQUEST_TYPE = [
  { name: 'requestFid', type: 'uint256' },
  { name: 'key', type: 'bytes' },
  { name: 'deadline', type: 'uint256' },
] ;

@Rules(
  'Farcaster/Warpcast can only accept pictures'
)
export class FarcasterProvider
  extends SocialAbstract
  
{constructor(...args) { super(...args); FarcasterProvider.prototype.__init.call(this);FarcasterProvider.prototype.__init2.call(this);FarcasterProvider.prototype.__init3.call(this);FarcasterProvider.prototype.__init4.call(this);FarcasterProvider.prototype.__init5.call(this);FarcasterProvider.prototype.__init6.call(this);FarcasterProvider.prototype.__init7.call(this);FarcasterProvider.prototype.__init8.call(this); }
  __init() {this.identifier = 'wrapcast'}
  __init2() {this.name = 'Farcaster'}
  __init3() {this.isBetweenSteps = false}
  __init4() {this.isWeb3 = true}
  __init5() {this.scopes = [] }
   __init6() {this.maxConcurrentJob = 3} // Farcaster has moderate limits
  __init7() {this.editor = 'normal' }
  maxLength() {
    return 800;
  }
  __init8() {this.dto = FarcasterDto}

   async checkValidity(
    list
  ) {
    if (
      _optionalChain([list, 'optionalAccess', _ => _.some, 'call', _2 => _2((item) =>
        _optionalChain([item, 'optionalAccess', _3 => _3.some, 'call', _4 => _4((field) => (_nullishCoalesce(_optionalChain([field, 'optionalAccess', _5 => _5.path, 'optionalAccess', _6 => _6.indexOf, 'optionalCall', _7 => _7('mp4')]), () => ( -1))) > -1)])
      )])
    ) {
      return 'Can only accept images';
    }
    return true;
  }

  async refreshToken(refresh_token) {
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
    const state = makeSecureId(17);
    return {
      url: `${process.env.NEYNAR_CLIENT_ID}||${state}` || '',
      codeVerifier: makeSecureId(10),
      state,
    };
  }

  async createSigner()



 {
    if (!process.env.NEYNAR_APP_FID || !process.env.NEYNAR_APP_MNEMONIC) {
      throw new Error(
        'Farcaster is not configured: set NEYNAR_APP_FID and NEYNAR_APP_MNEMONIC'
      );
    }

    const appFid = Number(process.env.NEYNAR_APP_FID);
    const signer = await client.createSigner();
    const deadline = Math.floor(Date.now() / 1000) + 24 * 60 * 60;
    const signature = await mnemonicToAccount(
      process.env.NEYNAR_APP_MNEMONIC
    ).signTypedData({
      domain: SIGNED_KEY_REQUEST_VALIDATOR_EIP_712_DOMAIN,
      types: { SignedKeyRequest: SIGNED_KEY_REQUEST_TYPE },
      primaryType: 'SignedKeyRequest',
      message: {
        requestFid: BigInt(appFid),
        key: signer.public_key ,
        deadline: BigInt(deadline),
      },
    });

    const registered = await client.registerSignedKey({
      signerUuid: signer.signer_uuid,
      appFid,
      deadline,
      signature,
      ...(process.env.NEYNAR_SPONSOR_SIGNERS === 'true'
        ? { sponsor: { sponsored_by_neynar: true } }
        : {}),
    });

    return {
      signerUuid: registered.signer_uuid,
      approvalUrl: registered.signer_approval_url,
      qrCode: await toDataURL(registered.signer_approval_url),
    };
  }

  async signerStatus(
    signerUuid
  ) {
    const signer = await client.lookupSigner({ signerUuid });
    if (signer.status !== 'approved') {
      return { status: signer.status };
    }

    const {
      users: [user],
    } = await client.fetchBulkUsers({ fids: [signer.fid] });

    return {
      status: signer.status,
      code: Buffer.from(
        JSON.stringify({
          signer_uuid: signerUuid,
          fid: signer.fid,
          username: user.username,
          display_name: user.display_name,
          pfp_url: user.pfp_url,
        })
      ).toString('base64'),
    };
  }

  async authenticate(params



) {
    const data = JSON.parse(Buffer.from(params.code, 'base64').toString());
    return {
      id: String(data.fid),
      name: data.display_name,
      accessToken: data.signer_uuid,
      refreshToken: '',
      expiresIn: dayjs().add(200, 'year').unix() - dayjs().unix(),
      picture: _optionalChain([data, 'optionalAccess', _8 => _8.pfp_url]) || '',
      username: data.username,
    };
  }

  async post(
    id,
    accessToken,
    postDetails
  ) {
    const [firstPost] = postDetails;
    const ids = [];

    const channels =
      !_optionalChain([firstPost, 'optionalAccess', _9 => _9.settings, 'optionalAccess', _10 => _10.subreddit]) ||
      _optionalChain([firstPost, 'optionalAccess', _11 => _11.settings, 'optionalAccess', _12 => _12.subreddit, 'access', _13 => _13.length]) === 0
        ? [undefined]
        : _optionalChain([firstPost, 'optionalAccess', _14 => _14.settings, 'optionalAccess', _15 => _15.subreddit]);

    for (const channel of channels) {
      const data = await client.publishCast({
        embeds:
          _optionalChain([firstPost, 'optionalAccess', _16 => _16.media, 'optionalAccess', _17 => _17.map, 'call', _18 => _18((media) => ({
            url: media.path,
          }))]) || [],
        signerUuid: accessToken,
        text: firstPost.message,
        ...(_optionalChain([channel, 'optionalAccess', _19 => _19.value, 'optionalAccess', _20 => _20.id]) ? { channelId: _optionalChain([channel, 'optionalAccess', _21 => _21.value, 'optionalAccess', _22 => _22.id]) } : {}),
      });

      ids.push({
        // @ts-ignore
        releaseURL: `https://warpcast.com/${data.cast.author.username}/${data.cast.hash}`,
        postId: data.cast.hash,
      });
    }

    return [
      {
        id: firstPost.id,
        postId: ids.map((p) => p.postId).join(','),
        releaseURL: ids.map((p) => p.releaseURL).join(','),
        status: 'published',
      },
    ];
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
    const ids = [];

    // postId can be comma-separated if posted to multiple channels
    const parentIds = (lastCommentId || postId).split(',');

    for (const parentHash of parentIds) {
      const data = await client.publishCast({
        embeds:
          _optionalChain([commentPost, 'optionalAccess', _23 => _23.media, 'optionalAccess', _24 => _24.map, 'call', _25 => _25((media) => ({
            url: media.path,
          }))]) || [],
        signerUuid: accessToken,
        text: commentPost.message,
        parent: parentHash,
      });

      ids.push({
        // @ts-ignore
        releaseURL: `https://warpcast.com/${data.cast.author.username}/${data.cast.hash}`,
        postId: data.cast.hash,
      });
    }

    return [
      {
        id: commentPost.id,
        postId: ids.map((p) => p.postId).join(','),
        releaseURL: ids.map((p) => p.releaseURL).join(','),
        status: 'published',
      },
    ];
  }

  async postAnalytics(
    integrationId,
    accessToken,
    postId,
    date
  ) {
    const today = dayjs().format('YYYY-MM-DD');

    try {
      // postId can be comma-separated if posted to multiple channels
      const hashes = postId.split(',').filter((f) => f);
      if (!hashes.length) {
        return [];
      }

      // One lookup per hash: Neynar bills 2 credits for a single cast and 50
      // for the bulk endpoint, and a post rarely has more than a few hashes
      const casts = (
        await Promise.all(
          hashes.map(async (hash) => {
            try {
              const { cast } = await client.lookupCastByHashOrUrl({
                identifier: hash,
                type: 'hash',
              });
              return cast;
            } catch (err) {
              // A cast deleted from one channel must not hide the others
              console.error(
                'Error fetching Farcaster post analytics:',
                _optionalChain([err, 'optionalAccess', _26 => _26.cause, 'optionalAccess', _27 => _27.code]) || _optionalChain([err, 'optionalAccess', _28 => _28.message]) || err
              );
              return undefined;
            }
          })
        )
      ).filter((cast) => !!cast);

      if (casts.length === 0) {
        return [];
      }

      const totals = casts.reduce(
        (all, cast) => ({
          likes: all.likes + (_optionalChain([cast, 'access', _29 => _29.reactions, 'optionalAccess', _30 => _30.likes_count]) || 0),
          recasts: all.recasts + (_optionalChain([cast, 'access', _31 => _31.reactions, 'optionalAccess', _32 => _32.recasts_count]) || 0),
          replies: all.replies + (_optionalChain([cast, 'access', _33 => _33.replies, 'optionalAccess', _34 => _34.count]) || 0),
        }),
        { likes: 0, recasts: 0, replies: 0 }
      );

      return [
        {
          label: 'Likes',
          percentageChange: 0,
          data: [{ total: String(totals.likes), date: today }],
        },
        {
          label: 'Recasts',
          percentageChange: 0,
          data: [{ total: String(totals.recasts), date: today }],
        },
        {
          label: 'Replies',
          percentageChange: 0,
          data: [{ total: String(totals.replies), date: today }],
        },
      ];
    } catch (err) {
      console.error(
        'Error fetching Farcaster post analytics:',
        _optionalChain([err, 'optionalAccess', _35 => _35.cause, 'optionalAccess', _36 => _36.code]) || _optionalChain([err, 'optionalAccess', _37 => _37.message]) || err
      );
      return [];
    }
  }

  @Tool({
    description: 'Search channels',
    dataSchema: [{ key: 'word', type: 'string', description: 'Search word' }],
  })
  async subreddits(
    accessToken,
    data,
    id,
    integration
  ) {
    const search = await client.searchChannels({
      q: data.word,
      limit: 10,
    });

    return search.channels.map((p) => {
      return {
        title: p.name,
        name: p.name,
        id: p.id,
      };
    });
  }
}
