import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { describe, expect, it } from 'vitest';
import { UpdateAvaliacaoDto } from '../avaliacoes/dto/avaliacao.dto.js';
import { definedFields } from './defined-fields.js';

describe('definedFields', () => {
  it('drops absent fields while preserving values that were sent', () => {
    expect(definedFields({ score: 0, text: '', absent: undefined })).toEqual({
      score: 0,
      text: '',
    });
  });

  it('handles empty transformed DTO instances', () => {
    const emptyDto = plainToInstance(UpdateAvaliacaoDto, {});
    expect(definedFields(emptyDto)).toEqual({});
  });
});
