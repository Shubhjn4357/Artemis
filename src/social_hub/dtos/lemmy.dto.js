











export class LemmySettingsDtoInner {
  IsString()
  @MinLength(2)
  @IsDefined()
  

  IsString()
  @IsDefined()
  

  IsString()
  @MinLength(2)
  @IsDefined()
  

  ValidateIf((o) => o.url)
  @IsOptional()
  @IsUrl()
  
}

export class LemmySettingsValueDto {
  Type(() => LemmySettingsDtoInner)
  @IsDefined()
  @ValidateNested()
  
}

export class LemmySettingsDto {
  Type(() => LemmySettingsValueDto)
  @ValidateNested({ each: true })
  @ArrayMinSize(1)
  
}
