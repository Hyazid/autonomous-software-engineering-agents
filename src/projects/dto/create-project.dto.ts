import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsUrl,
} from 'class-validator';

export class CreateProjectDto {
   @IsString()
  @IsNotEmpty()
  name!: string;

  @IsOptional()
  @IsString()
  description!: string;

  @IsOptional()
  @IsUrl({ require_tld: false })
  repositoryUrl!: string;

  @IsString()
  @IsNotEmpty()
  repositoryPath!: string;
}