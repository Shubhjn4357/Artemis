


export class SkoolDto {
  MinLength(1)
  @IsDefined()
  @IsString()
  @JSONSchema({
    description: 'Group must be an id',
  })
  

  MinLength(1)
  @IsDefined()
  @IsString()
  @JSONSchema({
    description: 'Label must be an id',
  })
  

  MinLength(1)
  @IsDefined()
  @IsString()
  @JSONSchema({
    description: 'Title of the post',
  })
  
}
