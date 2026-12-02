import { Component, OnDestroy, computed, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ErrorUi, describirError } from '../../core/http/http-error';
import { NotificacionService } from '../../core/notificacion.service';
import { CampoError } from '../../shared/campo-error/campo-error';
import { ErrorApi } from '../../shared/error-api/error-api';
import { Icono } from '../../shared/icono/icono';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, CampoError, ErrorApi, Icono],
  template: `
    <section class="login">
      <div class="login-portada">
        <div class="marca">
          <span class="marca-logo"><app-icono nombre="camion" [tam]="20" /></span>
          <span class="marca-texto"><strong>Gestión de Pedidos</strong><small>Distribuidores</small></span>
        </div>
        <div>
          <h2>Pedidos, stock y clientes en un solo lugar.</h2>
          <p>Registre pedidos de distribuidores, confirme con control de stock y consulte todo en tiempo real.</p>
          <ul class="login-ventajas">
            <li><app-icono nombre="pedido" /> Borradores, confirmación y cancelación de pedidos</li>
            <li><app-icono nombre="stock" /> Descuento y devolución automática de stock</li>
            <li><app-icono nombre="candado" /> Acceso con JWT y permisos por rol</li>
          </ul>
        </div>
        <span class="login-pie">Proyecto académico · Angular + Spring Boot</span>
      </div>

      <div class="login-panel">
        <div class="tarjeta login-tarjeta">
          <h1>Iniciar sesión</h1>
          <p class="texto-suave">Ingrese con su usuario para usar el sistema.</p>

          @if (sesion() === 'expirada') {
            <div class="alerta alerta-info"><app-icono nombre="info" [tam]="20" /> <span>Su sesión terminó. Vuelva a iniciar sesión.</span></div>
          }
          @if (bloqueo(); as b) {
            <div class="alerta alerta-bloqueo" role="alert">
              <app-icono nombre="candado" [tam]="20" />
              <div class="bloqueo-cuerpo">
                <strong>Usuario bloqueado (429)</strong>
                <p>
                  <b>{{ b.usuario }}</b> tuvo {{ maxIntentos }} intentos fallidos.
                  Podrá intentar de nuevo en <b>{{ b.segundos }} s</b>.
                </p>
                <div class="barra-bloqueo"><span [style.width.%]="(b.segundos / b.total) * 100"></span></div>
              </div>
            </div>
          }
          <app-error-api [error]="error()" />

          <form [formGroup]="form" (ngSubmit)="ingresar()" novalidate>
            <label for="username">Usuario</label>
            <input id="username" formControlName="username" autocomplete="username" placeholder="Ej. admin" />
            <app-campo-error [control]="form.controls.username" />

            <label for="password">Contraseña</label>
            <input id="password" type="password" formControlName="password" autocomplete="current-password" placeholder="••••••••" />
            <app-campo-error [control]="form.controls.password" />

            <button class="btn btn-primario btn-bloque" type="submit" [disabled]="enviando() || bloqueadoAhora()">
              @if (bloqueadoAhora()) {
                <app-icono nombre="candado" [tam]="16" /> Bloqueado · espere {{ bloqueo()?.segundos }} s
              } @else {
                {{ enviando() ? 'Ingresando…' : 'Ingresar' }}
              }
            </button>
          </form>

          <div class="demo">
            <p class="demo-titulo"><app-icono nombre="usuario" [tam]="16" /> Usuarios de demostración <span class="texto-suave">· clic para rellenar</span></p>
            <div class="demo-lista">
              @for (u of demos; track u.usuario) {
                <button type="button" class="demo-fila" (click)="usar(u)" [title]="'Usar ' + u.usuario">
                  <span class="avatar">{{ u.usuario.charAt(0).toUpperCase() }}</span>
                  <span class="demo-credenciales">
                    <strong>{{ u.usuario }}</strong>
                    <code>{{ u.clave }}</code>
                  </span>
                  <span class="rol rol-{{ u.rol.toLowerCase() }}">{{ u.rol }}</span>
                </button>
              }
            </div>
          </div>
        </div>
      </div>
    </section>
  `,
})
export class Login implements OnDestroy {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly avisos = inject(NotificacionService);

  /** Parámetros de la URL: ?volver=/ruta y ?sesion=expirada */
  readonly volver = input<string>();
  readonly sesion = input<string>();

  protected readonly enviando = signal(false);
  protected readonly error = signal<ErrorUi | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group({
    username: ['', [Validators.required, Validators.maxLength(50)]],
    password: ['', [Validators.required, Validators.maxLength(100)]],
  });

  /** Bloqueo informado por el backend (429) tras 3 intentos fallidos del mismo usuario. */
  protected readonly maxIntentos = 3;
  protected readonly bloqueo = signal<{ usuario: string; segundos: number; total: number } | null>(null);
  private readonly usuarioEscrito = toSignal(this.form.controls.username.valueChanges, { initialValue: '' });
  /** El bloqueo es por usuario: con otro usuario se puede seguir intentando. */
  protected readonly bloqueadoAhora = computed(() => {
    const b = this.bloqueo();
    return !!b && b.usuario === this.usuarioEscrito().trim().toLowerCase();
  });
  private reloj?: ReturnType<typeof setInterval>;

  /** Cuentas locales de demostración (valores por defecto de application.properties). */
  protected readonly demos = [
    { usuario: 'admin', clave: 'Admin123!', rol: 'ADMIN' },
    { usuario: 'ventas', clave: 'Ventas123!', rol: 'VENTAS' },
    { usuario: 'consulta', clave: 'Consulta123!', rol: 'CONSULTA' },
  ];

  usar(u: { usuario: string; clave: string }): void {
    this.form.setValue({ username: u.usuario, password: u.clave });
    this.error.set(null);
  }

  ingresar(): void {
    if (this.bloqueadoAhora()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.error.set(null);
    const datos = this.form.getRawValue();
    this.auth.login({ username: datos.username.trim(), password: datos.password }).subscribe({
      next: () => {
        this.avisos.exito(`Bienvenido, ${this.auth.username()}`);
        const destino = this.volver();
        this.router.navigateByUrl(destino && destino.startsWith('/') ? destino : '/');
      },
      error: (e) => {
        this.enviando.set(false);
        this.form.controls.password.reset();
        const err = describirError(e);
        if (err.status === 429) {
          const seg = Number(/(\d+)\s*segundos/.exec(err.mensaje)?.[1] ?? 30);
          this.error.set(null);
          this.iniciarBloqueo(datos.username.trim().toLowerCase(), seg);
        } else {
          this.error.set(err);
        }
      },
    });
  }

  ngOnDestroy(): void {
    clearInterval(this.reloj);
  }

  private iniciarBloqueo(usuario: string, segundos: number): void {
    clearInterval(this.reloj);
    this.bloqueo.set({ usuario, segundos, total: Math.max(segundos, 30) });
    this.reloj = setInterval(() => {
      const b = this.bloqueo();
      if (!b || b.segundos <= 1) {
        clearInterval(this.reloj);
        this.bloqueo.set(null);
        this.avisos.info(`Ya puede volver a intentar con ${usuario}.`);
        return;
      }
      this.bloqueo.set({ ...b, segundos: b.segundos - 1 });
    }, 1000);
  }
}
