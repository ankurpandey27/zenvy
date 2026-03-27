import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: 'user@zenvy.app' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: 'Str0ngPass!23' })
  @IsString()
  @MinLength(8)
  password!: string;
}
