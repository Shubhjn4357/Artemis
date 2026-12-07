

export class GmbSettingsDto {
  IsOptional()
  @IsIn(['STANDARD', 'EVENT', 'OFFER'])
  

  IsOptional()
  @IsIn([
    'NONE',
    'BOOK',
    'ORDER',
    'SHOP',
    'LEARN_MORE',
    'SIGN_UP',
    'GET_OFFER',
    'CALL',
  ])
  









  IsOptional()
  @ValidateIf((o) => o.callToActionType)
  @IsUrl()
  

  // Event-specific fields
  IsOptional()
  @ValidateIf((o) => o.topicType === 'EVENT')
  @IsString()
  

  IsOptional()
  @IsString()
  

  IsOptional()
  @IsString()
  

  IsOptional()
  @IsString()
  

  IsOptional()
  @IsString()
  

  // Offer-specific fields
  IsOptional()
  @IsString()
  

  IsOptional()
  @ValidateIf((o) => o.offerRedeemUrl)
  @IsUrl()
  

  IsOptional()
  @IsString()
  
}
