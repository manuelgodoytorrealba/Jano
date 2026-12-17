import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const KINDS = ['PERSON', 'WORK', 'ABSTRACTION', 'EVENT', 'PLACE', 'ORGANIZATION'] as const;
export type KnowledgeEntityKind = (typeof KINDS)[number];

export class ListEntitiesQuery {
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.split(',').filter(Boolean) : value))
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  @Matches(/^[A-Z][A-Z0-9_]{0,63}$/, { each: true })
  types?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(8000)
  layers?: string;

  @IsOptional()
  @IsIn(['card', 'options'])
  view?: 'card' | 'options';

  @IsOptional()
  @IsString()
  @MaxLength(64)
  @Matches(/^[a-zA-Z0-9-]+$/)
  seed?: string;

  @IsOptional()
  @IsString()
  type?: string;

  @IsOptional()
  @IsIn(KINDS)
  kind?: KnowledgeEntityKind;

  @IsOptional()
  @IsString()
  q?: string;

  @IsOptional()
  @IsString()
  deck?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(60)
  limit: number = 24;

  @IsOptional()
  @IsIn(['recent', 'updated', 'title', 'relevance'])
  sort?: 'recent' | 'updated' | 'title' | 'relevance';

  @IsOptional()
  @IsString()
  status?: string;

  @IsOptional()
  @IsString()
  contentLevel?: string;

  @IsOptional()
  @IsString()
  movement?: string;

  @IsOptional()
  @IsString()
  period?: string;

  @IsOptional()
  @IsString()
  institution?: string;

  @IsOptional()
  @IsString()
  nationality?: string;

  @IsOptional()
  @IsString()
  taxonomy?: string;

  @IsOptional()
  @IsString()
  term?: string;

  @IsOptional()
  @IsString()
  tag?: string;

  @IsOptional()
  @IsString()
  locale?: string;
}
