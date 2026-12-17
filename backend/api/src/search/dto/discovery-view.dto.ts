import { IsString, MaxLength, MinLength } from 'class-validator';

export class DiscoveryViewDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  entityId!: string;
}
