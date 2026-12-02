import { FormControl } from '@angular/forms';
import { PATRONES, entero, limpiar, maxDecimales } from './validadores';

describe('Validadores (equivalentes a los DTO del backend)', () => {
  it('RUC: exactamente 11 dígitos', () => {
    expect(PATRONES.ruc.test('20123456789')).toBe(true);
    expect(PATRONES.ruc.test('2012345678')).toBe(false);
    expect(PATRONES.ruc.test('2012345678A')).toBe(false);
  });

  it('SKU: 2 a 30 letras, números o guiones', () => {
    expect(PATRONES.sku.test('ALI-001')).toBe(true);
    expect(PATRONES.sku.test('a')).toBe(false);
    expect(PATRONES.sku.test('con espacio')).toBe(false);
  });

  it('teléfono: 7 a 20 caracteres entre dígitos, espacios, +, ( ) y -', () => {
    expect(PATRONES.telefono.test('+51 (01) 999-111')).toBe(true);
    expect(PATRONES.telefono.test('12345')).toBe(false);
  });

  it('precio: como máximo 2 decimales', () => {
    const v = maxDecimales(2);
    expect(v(new FormControl(8.5))).toBeNull();
    expect(v(new FormControl(1.234))).toEqual({ decimales: true });
    expect(v(new FormControl(''))).toBeNull();
  });

  it('stock y cantidad: números enteros', () => {
    expect(entero(new FormControl(3))).toBeNull();
    expect(entero(new FormControl(2.5))).toEqual({ entero: true });
  });

  it('limpiar quita espacios al inicio y al final de los textos', () => {
    expect(limpiar({ nombre: '  Aceite  ', stock: 4 })).toEqual({ nombre: 'Aceite', stock: 4 });
  });
});
