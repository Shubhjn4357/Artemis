











import { MediaDto } from '@gitroom/nestjs-libraries/dtos/media/media.dto';

export class XDto {
  IsOptional()
  @Matches(/^(https:\/\/x\.com\/i\/communities\/\d+)?$/, {
    message:
      'Invalid X community URL. It should be in the format: https://x.com/i/communities/1493446837214187523',
  })
  

  ValidateIf((o) => o.post_type !== 'article')
  @IsIn(['everyone', 'following', 'mentionedUsers', 'subscribers', 'verified'])
  






  IsOptional()
  @IsIn(['post', 'article'])
  @JSONSchema({
    description:
      'post = a regular short post (plain text). article = a long-form X article: write the post content as HTML (p, h1, h2, h3, ul, ol, li, strong, u, a) - the formatting is kept in the article',
  })
  

  ValidateIf((o) => o.post_type === 'article')
  @IsString()
  @MinLength(1, { message: 'Article title is required' })
  @JSONSchema({
    description: 'The title of the article, required when post_type is article',
  })
  

  ValidateIf((o) => o.post_type === 'article')
  @IsIn(['draft', 'published'])
  @JSONSchema({
    description:
      'draft = save the article as a draft on X, published = publish it right away, required when post_type is article',
  })
  

  IsOptional()
  @ValidateNested()
  @Type(() => MediaDto)
  @JSONSchema({
    description:
      'Optional cover image for the article, only used when post_type is article',
  })
  

  IsOptional()
  @IsBoolean()
  

  IsOptional()
  @IsBoolean()
  
}
