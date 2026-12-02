import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { Icono, NombreIcono } from '../icono/icono';

interface Enlace {
  ruta: string;
  texto: string;
  icono: NombreIcono;
  exacto?: boolean;
}

/** Menú lateral (en pantallas pequeñas se convierte en barra superior). */
@Component({
  selector: 'app-navbar',
  imports: [RouterLink, RouterLinkActive, Icono],
  template: `
    <aside class="lateral">
      <a routerLink="/" class="marca">
        <span class="marca-logo"><app-icono nombre="camion" [tam]="20" /></span>
        <span class="marca-texto">
          <strong>Gestión de Pedidos</strong>
          <small>Distribuidores</small>
        </span>
      </a>

      <nav class="menu">
        @for (e of enlaces; track e.ruta) {
          <a [routerLink]="e.ruta" routerLinkActive="activo" [routerLinkActiveOptions]="{ exact: !!e.exacto }">
            <app-icono [nombre]="e.icono" />
            <span>{{ e.texto }}</span>
          </a>
        }
      </nav>

      <div class="perfil">
        <span class="avatar">{{ auth.username().charAt(0).toUpperCase() }}</span>
        <span class="perfil-datos">
          <strong>{{ auth.username() }}</strong>
          <span class="rol rol-{{ auth.rolPrincipal().toLowerCase() }}">{{ auth.rolPrincipal() }}</span>
        </span>
        <button type="button" class="btn-icono" (click)="auth.logout()" title="Cerrar sesión" aria-label="Cerrar sesión">
          <app-icono nombre="salir" />
        </button>
      </div>
    </aside>
  `,
})
export class Navbar {
  protected readonly auth = inject(AuthService);
  protected readonly enlaces: Enlace[] = [
    { ruta: '/', texto: 'Inicio', icono: 'inicio', exacto: true },
    { ruta: '/productos', texto: 'Productos', icono: 'producto' },
    { ruta: '/clientes', texto: 'Clientes', icono: 'cliente' },
    { ruta: '/pedidos', texto: 'Pedidos', icono: 'pedido' },
    { ruta: '/diagnostico', texto: 'Errores HTTP', icono: 'alerta' },
  ];
}
