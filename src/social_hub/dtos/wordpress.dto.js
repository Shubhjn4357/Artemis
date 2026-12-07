










import { MediaDto } from '@gitroom/nestjs-libraries/dtos/media/media.dto';


export class WordpressDto {
  IsString()
  @MinLength(2)
  @IsDefined()
  

  IsOptional()
  @ValidateNested()
  @Type(() => MediaDto)
  

  IsString()
  @IsDefined()
  @Matches(/^[\w-]+$/, {
    message: 'Post type must be one of the post types of the connected site',
  })
  

  IsOptional()
  @IsArray()
  @IsNumber({}, { each: true })
  

  IsOptional()
  @IsArray()
  @IsNumber({}, { each: true })
  

  IsOptional()
  @IsString()
  @IsIn(['publish', 'draft', 'pending', 'private'])
  
}
