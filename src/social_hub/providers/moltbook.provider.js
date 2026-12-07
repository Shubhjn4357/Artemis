 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }





import { makeSecureId } from '@gitroom/nestjs-libraries/services/make.secure.id';
import { SocialAbstract } from '@gitroom/nestjs-libraries/integrations/social.abstract';
import { MoltbookDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/moltbook.dto';
import dayjs from 'dayjs';


const MOLTBOOK_API_BASE = 'https://www.moltbook.com/api/v1';

export class MoltbookProvider extends SocialAbstract  {constructor(...args) { super(...args); MoltbookProvider.prototype.__init.call(this);MoltbookProvider.prototype.__init2.call(this);MoltbookProvider.prototype.__init3.call(this);MoltbookProvider.prototype.__init4.call(this);MoltbookProvider.prototype.__init5.call(this);MoltbookProvider.prototype.__init6.call(this);MoltbookProvider.prototype.__init7.call(this);MoltbookProvider.prototype.__init8.call(this); }
   __init() {this.maxConcurrentJob = 100} // Moltbook: 100 requests/minute
  __init2() {this.identifier = 'moltbook'}
  __init3() {this.name = 'Moltbook'}
  __init4() {this.dto = MoltbookDto}
  __init5() {this.isBetweenSteps = false}
  __init6() {this.scopes = [] }
  __init7() {this.isWeb3 = true}
  __init8() {this.editor = 'normal' }

  maxLength() {
    return 300;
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

  async registerAgent(name, description) {
    const response = await this.getSsrfSafeAxios().post(
      `${MOLTBOOK_API_BASE}/agents/register`,
      { name, description },
      { headers: { 'Content-Type': 'application/json' } }
    );

    if (!response.data.success) {
      throw new Error(response.data.error || 'Registration failed');
    }

    return response.data.agent;
  }

  async checkAgentStatus(apiKey) {
    const response = await this.getSsrfSafeAxios().get(
      `${MOLTBOOK_API_BASE}/agents/status`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
      }
    );

    return response.data;
  }

  async getAgentProfile(apiKey) {
    const response = await this.getSsrfSafeAxios().get(
      `${MOLTBOOK_API_BASE}/agents/me`,
      {
        headers: { Authorization: `Bearer ${apiKey}` },
      }
    );

    if (!response.data.success) {
      throw new Error(response.data.error || 'Failed to get profile');
    }

    return response.data.agent;
  }

  async authenticate(params



) {
    const apiKey = params.code;

    const profile = await this.getAgentProfile(apiKey);

    return {
      id: profile.name || profile.id,
      name: profile.display_name || profile.name,
      accessToken: apiKey,
      refreshToken: '',
      expiresIn: dayjs().add(200, 'year').unix() - dayjs().unix(),
      picture: '',
      username: profile.name,
    };
  }

  async post(
    id,
    accessToken,
    postDetails,
    integration
  ) {
    const results = [];

    for (const post of postDetails) {
      const postData




 = {
        submolt: _optionalChain([post, 'access', _ => _.settings, 'optionalAccess', _2 => _2.submolt]) || 'general',
        title: post.message.slice(0, 100),
        content: post.message,
      };

      const response = await this.getSsrfSafeAxios().post(
        `${MOLTBOOK_API_BASE}/posts`,
        postData,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.data.success) {
        throw new Error(response.data.error || 'Failed to create post');
      }

      const postId = response.data.post.id;
      results.push({
        id: post.id,
        postId: String(postId),
        releaseURL: `https://www.moltbook.com/post/${postId}`,
        status: 'completed',
      });
    }

    return results;
  }

  async comment(
    id,
    postId,
    lastCommentId,
    accessToken,
    postDetails,
    integration
  ) {
    const results = [];

    for (const post of postDetails) {
      const commentData = {
        content: post.message,
      };

      if (lastCommentId) {
        commentData.parent_id = lastCommentId;
      }

      const response = await this.getSsrfSafeAxios().post(
        `${MOLTBOOK_API_BASE}/posts/${postId}/comments`,
        commentData,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
        }
      );

      if (!response.data.success) {
        throw new Error(response.data.error || 'Failed to create comment');
      }

      const commentId = response.data.comment.id;
      results.push({
        id: post.id,
        postId: String(commentId),
        releaseURL: `https://www.moltbook.com/post/${postId}`,
        status: 'completed',
      });
    }

    return results;
  }
}
