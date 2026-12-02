import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Login } from './login';

describe('Login: bloqueo tras 3 intentos fallidos', () => {
  let fixture: ComponentFixture<Login>;
  let backend: HttpTestingController;
  let html: HTMLElement;

  const boton = () => html.querySelector<HTMLButtonElement>('form button[type=submit]')!;
  const escribir = (selector: string, valor: string) => {
    const input = html.querySelector<HTMLInputElement>(selector)!;
    input.value = valor;
    input.dispatchEvent(new Event('input'));
  };
  const enviar = async (usuario: string, clave: string) => {
    escribir('#username', usuario);
    escribir('#password', clave);
    boton().click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    // Solo se simula el reloj de la cuenta regresiva; Angular sigue usando el real para pintar.
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
    sessionStorage.clear();
    TestBed.configureTestingModule({
      imports: [Login],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    backend = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Login);
    html = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    backend.verify();
    vi.useRealTimers();
  });

  it('muestra el mensaje del backend en un 401 y deja seguir intentando', async () => {
    await enviar('admin', 'mala');
    backend
      .expectOne('/api/auth/login')
      .flush({ status: 401, message: 'Credenciales incorrectas. Le quedan 2 intentos antes del bloqueo.', errors: [] }, { status: 401, statusText: 'Unauthorized' });
    await fixture.whenStable();

    expect(html.textContent).toContain('Le quedan 2 intentos');
    expect(boton().disabled).toBe(false);
  });

  it('un 429 bloquea el botón con cuenta regresiva solo para ese usuario', async () => {
    await enviar('admin', 'mala');
    backend
      .expectOne('/api/auth/login')
      .flush(
        { status: 429, message: 'Usuario bloqueado por 3 intentos fallidos. Espere 30 segundos para volver a intentar.', errors: [] },
        { status: 429, statusText: 'Too Many Requests' },
      );
    await fixture.whenStable();

    expect(html.querySelector('.alerta-bloqueo')?.textContent).toContain('30 s');
    expect(boton().disabled).toBe(true);
    expect(boton().textContent).toContain('espere 30 s');

    vi.advanceTimersByTime(10_000);
    await fixture.whenStable();
    expect(boton().textContent).toContain('espere 20 s');

    // Otro usuario no está bloqueado.
    escribir('#username', 'ventas');
    await fixture.whenStable();
    expect(boton().disabled).toBe(false);

    // Al terminar los 30 s el bloqueo desaparece.
    escribir('#username', 'admin');
    vi.advanceTimersByTime(20_000);
    await fixture.whenStable();
    expect(html.querySelector('.alerta-bloqueo')).toBeNull();
    expect(boton().disabled).toBe(false);
  });

  it('con un usuario de demostración se rellena el formulario', async () => {
    html.querySelector<HTMLButtonElement>('.demo-fila')!.click();
    await fixture.whenStable();
    expect(html.querySelector<HTMLInputElement>('#username')!.value).toBe('admin');
  });
});
