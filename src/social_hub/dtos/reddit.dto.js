 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }














export class RedditFlairDto {
  IsString()
  @IsDefined()
  

  IsString()
  @IsDefined()
  
}

export class RedditSettingsDtoInner {
  IsString()
  @MinLength(2)
  @IsDefined()
  @JSONSchema({
    description: 'Subreddit must start with /r',
  })
  

  IsString()
  @MinLength(2)
  @IsDefined()
  

  IsString()
  @IsIn(['self', 'link', 'media'])
  @IsDefined()
  @JSONSchema({
    description:
      "Must be one of self (text post), link (requires url), media (uploads the post's first attached image or mp4 video)",
  })
  

  IsUrl()
  @IsDefined()
  @ValidateIf((o) => o.type === 'link' && _optionalChain([o, 'optionalAccess', _ => _.url, 'optionalAccess', _2 => _2.indexOf, 'call', _3 => _3('(post:')]) === -1)
  @Matches(
    /^(|https?:\/\/(?:www\.|(?!www))[a-zA-Z0-9][a-zA-Z0-9-]+[a-zA-Z0-9]\.[^\s]{2,}|www\.[a-zA-Z0-9][a-zA-Z0-9-]+[a-zA-Z0-9]\.[^\s]{2,}|https?:\/\/(?:www\.|(?!www))[a-zA-Z0-9]+\.[^\s]{2,}|www\.[a-zA-Z0-9]+\.[^\s]{2,})$/,
    {
      message: 'Invalid URL',
    }
  )
  

  IsBoolean()
  @IsDefined()
  

  ValidateIf((e) => e.is_flair_required)
  @IsDefined()
  @ValidateNested()
  @Type(() => RedditFlairDto)
  
}

export class RedditSettingsValueDto {
  Type(() => RedditSettingsDtoInner)
  @IsDefined()
  @ValidateNested()
  
}

export class RedditSettingsDto {
  Type(() => RedditSettingsValueDto)
  @ValidateNested({ each: true })
  @ArrayMinSize(1)
  
}
