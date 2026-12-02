import { HttpErrorResponse } from '@angular/common/http';
import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { aplicarErroresServidor, describirError } from './http-error';

const errorHttp = (status: number, error: unknown = null) => new HttpErrorResponse({ status, error });

describe('describirError', () => {
  it('usa el mensaje y la lista de campos que envía el backend en un 400', () => {
    const e = describirError(errorHttp(400, { status: 400, message: 'Datos inválidos', errors: ['sku: obligatorio'] }));
    expect(e.status).toBe(400);
    expect(e.titulo).toBe('Datos inválidos (400)');
    expect(e.mensaje).toBe('Datos inválidos');
    expect(e.detalles).toEqual(['sku: obligatorio']);
  });

  it.each([
    [401, 'No autenticado (401)'],
    [403, 'Acceso denegado (403)'],
    [404, 'No encontrado (404)'],
    [409, 'Conflicto (409)'],
    [429, 'Usuario bloqueado (429)'],
  ])('da un título claro al error %i', (status, titulo) => {
    expect(describirError(errorHttp(status)).titulo).toBe(titulo);
  });

  it('usa un mensaje propio cuando el backend no envía cuerpo', () => {
    expect(describirError(errorHttp(403)).mensaje).toContain('no tiene permiso');
  });

  it('explica que el backend no responde (status 0)', () => {
    const e = describirError(errorHttp(0));
    expect(e.titulo).toBe('Sin conexión con el servidor');
    expect(e.mensaje).toContain('8080');
  });
});

describe('aplicarErroresServidor', () => {
  it('pone cada error 400 debajo de su campo, incluidos los de listas', () => {
    const form = new FormGroup({
      ruc: new FormControl(''),
      items: new FormArray([new FormGroup({ cantidad: new FormControl(0) })]),
    });
    const error = describirError(
      errorHttp(400, {
        message: 'Datos inválidos',
        errors: ['ruc: El RUC debe tener 11 dígitos', 'items[0].cantidad: debe ser mayor que 0', 'general: otro'],
      }),
    );

    const sinCampo = aplicarErroresServidor(form, error);

    expect(form.get('ruc')?.errors?.['servidor']).toBe('El RUC debe tener 11 dígitos');
    expect(form.get('items.0.cantidad')?.errors?.['servidor']).toBe('debe ser mayor que 0');
    expect(sinCampo).toEqual(['general: otro']);
  });

  it('no toca el formulario si el error no es 400', () => {
    const form = new FormGroup({ ruc: new FormControl('') });
    aplicarErroresServidor(form, describirError(errorHttp(409, { message: 'RUC duplicado', errors: [] })));
    expect(form.get('ruc')?.errors).toBeNull();
  });
});
