import { describe, it, expect } from 'vitest';
import { EXERCISES, mediaFor } from '../src/logic/exercises';

describe('vídeos e imágenes de ejercicios', () => {
  it('todo ejercicio de fuerza, core, movilidad o estiramiento tiene vídeo e imágenes', () => {
    for (const ex of EXERCISES.filter(x => ['fuerza_sup', 'fuerza_inf', 'core', 'movilidad', 'estiramiento'].includes(x.kind))) {
      const m = mediaFor(ex.id);
      expect(m, ex.id).not.toBeNull();
      expect(m!.video).toMatch(/^https:\/\/www\.youtube\.com\/results\?search_query=/);
      expect(m!.images).toMatch(/^https:\/\/www\.google\.com\/search\?tbm=isch&q=/);
    }
  });
  it('la búsqueda del remo con goma es clara', () => {
    expect(decodeURIComponent(mediaFor('remo_goma')!.video)).toContain('banda elástica');
  });
  it('caminar no necesita vídeo', () => {
    expect(mediaFor('caminata')).toBeNull();
  });
});
