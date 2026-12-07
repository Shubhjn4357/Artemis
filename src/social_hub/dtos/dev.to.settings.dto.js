










import { MediaDto } from '@gitroom/nestjs-libraries/dtos/media/media.dto';

import { DevToTagsSettingsDto } from '@gitroom/nestjs-libraries/dtos/posts/providers-settings/dev.to.tags.settings.dto';

export class DevToSettingsDto {constructor() { DevToSettingsDto.prototype.__init.call(this); }
  IsString()
  @MinLength(2)
  @IsDefined()
  

  IsOptional()
  @ValidateNested()
  @Type(() => MediaDto)
  

  IsOptional()
  @IsString()
  @ValidateIf((o) => o.canonical && o.canonical.indexOf('(post:') === -1)
  @Matches(
    /^(|https?:\/\/(?:www\.|(?!www))[a-zA-Z0-9][a-zA-Z0-9-]+[a-zA-Z0-9]\.[^\s]{2,}|www\.[a-zA-Z0-9][a-zA-Z0-9-]+[a-zA-Z0-9]\.[^\s]{2,}|https?:\/\/(?:www\.|(?!www))[a-zA-Z0-9]+\.[^\s]{2,}|www\.[a-zA-Z0-9]+\.[^\s]{2,})$/,
    {
      message: 'Invalid URL',
    }
  )
  

  IsString()
  @IsOptional()
  

  IsArray()
  @ArrayMaxSize(4)
  @Type(() => DevToTagsSettingsDto)
  @ValidateNested({ each: true })
  __init() {this.tags = []}
}
