import { HttpClient, HttpContext, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { errorInterceptor } from '../http/error.interceptor';
import { LoginResponse } from '../models/api.models';
import { SKIP_AUTH, authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

const respuestaLogin = (roles: LoginResponse['roles']): LoginResponse => ({
  token: 'jwt-de-prueba',
  tokenType: 'Bearer',
  expiresIn: 1800,
  roles,
});

describe('Autenticación (AuthService + interceptores)', () => {
  let http: HttpClient;
  let backend: HttpTestingController;
  let auth: AuthService;
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
    auth = TestBed.inject(AuthService);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => backend.verify());

  function iniciarSesion(usuario: string, roles: LoginResponse['roles']): void {
    auth.login({ username: usuario, password: 'x' }).subscribe();
    backend.expectOne('/api/auth/login').flush(respuestaLogin(roles));
  }

  it('el login no lleva token y guarda la sesión con sus roles', () => {
    auth.login({ username: 'ventas', password: 'x' }).subscribe();
    const req = backend.expectOne('/api/auth/login');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush(respuestaLogin(['VENTAS']));

    expect(auth.autenticado()).toBe(true);
    expect(auth.username()).toBe('ventas');
    expect(auth.puedeGestionarPedidos()).toBe(true);
    expect(auth.puedeAdministrarCatalogo()).toBe(false);
    expect(auth.puedeEliminar()).toBe(false);
  });

  it('envía "Authorization: Bearer <JWT>" en las peticiones protegidas', () => {
    iniciarSesion('admin', ['ADMIN']);
    http.get('/api/productos').subscribe();
    const req = backend.expectOne('/api/productos');
    expect(req.request.headers.get('Authorization')).toBe('Bearer jwt-de-prueba');
    req.flush([]);
  });

  it('no envía el token fuera de /api', () => {
    iniciarSesion('admin', ['ADMIN']);
    http.get('/favicon.ico').subscribe();
    const req = backend.expectOne('/favicon.ico');
    expect(req.request.headers.has('Authorization')).toBe(false);
    req.flush('');
  });

  it('un 401 en una petición protegida cierra la sesión y vuelve al login', () => {
    iniciarSesion('admin', ['ADMIN']);
    http.get('/api/pedidos').subscribe({ error: () => undefined });
    backend.expectOne('/api/pedidos').flush({ message: 'Token vencido' }, { status: 401, statusText: 'Unauthorized' });

    expect(auth.autenticado()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/login'], { queryParams: { sesion: 'expirada' } });
  });

  it('un 401 marcado con SKIP_AUTH (prueba de diagnóstico) no cierra la sesión real', () => {
    iniciarSesion('admin', ['ADMIN']);
    http
      .get('/api/productos', { context: new HttpContext().set(SKIP_AUTH, true) })
      .subscribe({ error: () => undefined });
    backend.expectOne('/api/productos').flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(auth.autenticado()).toBe(true);
  });

  it('una sesión vencida ya no entrega token', () => {
    sessionStorage.setItem(
      'pedidos.sesion',
      JSON.stringify({ username: 'admin', token: 't', roles: ['ADMIN'], expiresAt: Date.now() - 1000 }),
    );
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    expect(TestBed.inject(AuthService).token()).toBeNull();
  });
});
