











export class PinterestSettingsDto {
  IsString()
  @ValidateIf((o) => !!o.title)
  @MaxLength(100)
  

  IsString()
  @ValidateIf((o) => !!o.link)
  @IsUrl()
  

  IsString()
  @ValidateIf((o) => !!o.dominant_color)
  

  IsDefined({
    message: 'Board is required',
  })
  @IsString({
    message: 'Board is required',
  })
  @MinLength(1, {
    message: 'Board is required',
  })
  @Matches(/^\d+$/, {
    message:
      'Board must be the numeric board id (use the boards list of the channel to find it), not the board name',
  })
  @JSONSchema({
    description:
      'The numeric id of the board (from the boards list of the channel), not the board name',
  })
  
}
