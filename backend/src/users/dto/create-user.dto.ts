import { IsEmail, IsNotEmpty, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateUserDto {
  @ApiProperty({ example: 'Ana Silva', maxLength: 100 })
  @IsNotEmpty()
  @IsString()
  nome: string;

  @ApiProperty({ example: 'ana@example.com' })
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @ApiProperty({ example: 'Senha123!', minLength: 6, writeOnly: true })
  @IsString()
  @MinLength(6)
  senha: string;
}
