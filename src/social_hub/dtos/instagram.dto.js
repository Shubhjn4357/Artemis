














export class Collaborators {
  IsDefined()
  @IsString()
  
}

export class InstagramAudio {
  IsDefined()
  @IsString()
  

  IsOptional()
  @IsString()
  

  IsOptional()
  @IsString()
  

  IsOptional()
  @IsString()
  

  IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  

  IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  
}
export class InstagramDto {
  IsIn(['post', 'story'])
  @IsDefined()
  

  IsOptional()
  

  IsIn(['MANUAL', 'SS_PERFORMANCE'])
  @IsOptional()
  

  Type(() => Collaborators)
  @ValidateNested({ each: true })
  @IsArray()
  @IsOptional()
  

  Type(() => InstagramAudio)
  @ValidateNested()
  @IsOptional()
  

  IsOptional()
  @IsBoolean()
  @JSONSchema({
    description:
      'Labels the post as AI generated (Instagram shows the "AI info" label). Works for posts, reels, carousels and stories.',
  })
  
}
