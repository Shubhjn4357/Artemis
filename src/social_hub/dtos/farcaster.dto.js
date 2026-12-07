


export class FarcasterId {
  IsString()
  
}
export class FarcasterValue {
  ValidateNested()
  @Type(() => FarcasterId)
  
}
export class FarcasterDto {
  ValidateNested({ each: true })
  @Type(() => FarcasterValue)
  
}
