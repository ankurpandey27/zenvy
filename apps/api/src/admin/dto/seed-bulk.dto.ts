import { ApiProperty } from '@nestjs/swagger';
import { IsInt, Max, Min } from 'class-validator';

export class SeedBulkDto {
  @ApiProperty({ example: 500, minimum: 10, maximum: 5000 })
  @IsInt()
  @Min(10)
  @Max(5000)
  count!: number;
}
