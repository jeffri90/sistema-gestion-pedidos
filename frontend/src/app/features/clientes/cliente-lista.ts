import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ErrorUi, describirError } from '../../core/http/http-error';
import { Cliente } from '../../core/models/api.models';
import { NotificacionService } from '../../core/notificacion.service';
import { ClienteService } from '../../core/services/cliente.service';
import { ErrorApi } from '../../shared/error-api/error-api';
import { Icono } from '../../shared/icono/icono';

@Component({
  selector: 'app-cliente-lista',
  imports: [RouterLink, ReactiveFormsModule, ErrorApi, Icono],
  template: `
    <div class="encabezado">
      <div>
        <h1>Clientes</h1>
        <p class="texto-suave">Distribuidores que realizan pedidos.</p>
      </div>
      @if (auth.puedeAdministrarCatalogo()) {
        <a class="btn btn-primario" routerLink="/clientes/nuevo"><app-icono nombre="mas" /> Nuevo cliente</a>
      }
    </div>

    <div class="filtros">
      <div class="campo-busqueda">
        <app-icono nombre="buscar" />
        <input [formControl]="filtro" placeholder="Filtrar por RUC o razón social" aria-label="Filtrar clientes" />
      </div>
    </div>

    <app-error-api [error]="error()" />

    @if (cargando()) {
      <p class="cargando">Cargando…</p>
    } @else {
      <div class="tarjeta sin-relleno tarjeta-scroll">
        <table class="tabla">
          <thead>
            <tr>
              <th>Cliente</th><th>RUC</th><th>Contacto</th><th>Dirección</th>
              <th class="acciones">Acciones</th>
            </tr>
          </thead>
          <tbody>
            @for (c of visibles(); track c.id) {
              <tr>
                <td class="celda-principal">{{ c.razonSocial }}</td>
                <td><span class="sku">{{ c.ruc }}</span></td>
                <td>{{ c.email }}<span class="celda-sub">{{ c.telefono }}</span></td>
                <td>{{ c.direccion }}</td>
                <td class="acciones">
                  <a class="btn btn-sm btn-claro" [routerLink]="['/pedidos']" [queryParams]="{ clienteId: c.id }"><app-icono nombre="pedido" [tam]="15" /> Pedidos</a>
                  @if (auth.puedeAdministrarCatalogo()) {
                    <a class="btn btn-sm" [routerLink]="['/clientes', c.id, 'editar']"><app-icono nombre="editar" [tam]="15" /> Editar</a>
                  }
                  @if (auth.puedeEliminar()) {
                    <button class="btn btn-sm btn-peligro" type="button" (click)="eliminar(c)"><app-icono nombre="eliminar" [tam]="15" /> Eliminar</button>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="vacio"><app-icono nombre="cliente" [tam]="36" /><br />No hay clientes que coincidan.</td></tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class ClienteLista implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly service = inject(ClienteService);
  private readonly avisos = inject(NotificacionService);

  protected readonly filtro = new FormControl('', { nonNullable: true });
  private readonly textoFiltro = toSignal(this.filtro.valueChanges, { initialValue: '' });
  protected readonly clientes = signal<Cliente[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<ErrorUi | null>(null);

  protected readonly visibles = computed(() => {
    const t = this.textoFiltro().trim().toLowerCase();
    return t
      ? this.clientes().filter((c) => c.ruc.includes(t) || c.razonSocial.toLowerCase().includes(t))
      : this.clientes();
  });

  ngOnInit(): void {
    this.service.listar().subscribe({
      next: (l) => {
        this.clientes.set(l);
        this.cargando.set(false);
      },
      error: (e) => {
        this.error.set(describirError(e));
        this.cargando.set(false);
      },
    });
  }

  eliminar(c: Cliente): void {
    if (!confirm(`¿Eliminar al cliente ${c.razonSocial}?`)) return;
    this.error.set(null);
    this.service.eliminar(c.id).subscribe({
      next: () => {
        this.avisos.exito(`Cliente ${c.razonSocial} eliminado`);
        this.clientes.update((l) => l.filter((x) => x.id !== c.id));
      },
      error: (e) => this.error.set(describirError(e)),
    });
  }
}
