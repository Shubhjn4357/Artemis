











import { MediaDto } from '@gitroom/nestjs-libraries/dtos/media/media.dto';

export class HashnodeTagsSettings {
  IsString()
  

  IsString()
  
}

export class HashnodeSettingsDto {
  IsString()
  @MinLength(6)
  @IsDefined()
  

  IsString()
  @MinLength(2)
  @IsOptional()
  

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
  @IsDefined()
  

  IsArray()
  @ArrayMinSize(1)
  @Type(() => HashnodeTagsSettings)
  @ValidateNested({ each: true })
  
}
