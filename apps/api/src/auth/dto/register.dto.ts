import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, Matches, MinLength } from 'class-validator';

export class RegisterDto {
  @ApiProperty({ example: 'user@zenvy.app' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: '+919999999999' })
  @IsString()
  @Matches(/^\+?[1-9]\d{9,14}$/, {
    message: 'phone must be in international format',
  })
  phone!: string;

  @ApiProperty({ example: 'Str0ngPass!23' })
  @IsString()
  @MinLength(8)
  password!: string;
}
