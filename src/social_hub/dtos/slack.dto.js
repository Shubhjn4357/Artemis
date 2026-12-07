


export class SlackDto {
  MinLength(1)
  @IsDefined()
  @IsString()
  @JSONSchema({
    description: 'Channel must be an id',
  })
  
}
