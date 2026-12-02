import { CurrencyPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/auth/auth.service';
import { ErrorUi, describirError } from '../../core/http/http-error';
import { Producto } from '../../core/models/api.models';
import { NotificacionService } from '../../core/notificacion.service';
import { ProductoService } from '../../core/services/producto.service';
import { ErrorApi } from '../../shared/error-api/error-api';
import { Icono } from '../../shared/icono/icono';

@Component({
  selector: 'app-producto-lista',
  imports: [RouterLink, ReactiveFormsModule, CurrencyPipe, ErrorApi, Icono],
  template: `
    <div class="encabezado">
      <div>
        <h1>Productos</h1>
        <p class="texto-suave">Catálogo con precio y stock disponible.</p>
      </div>
      @if (auth.puedeAdministrarCatalogo()) {
        <a class="btn btn-primario" routerLink="/productos/nuevo"><app-icono nombre="mas" /> Nuevo producto</a>
      }
    </div>

    <form class="filtros" (ngSubmit)="buscar()">
      <div class="campo-busqueda">
        <app-icono nombre="buscar" />
        <input [formControl]="texto" placeholder="Buscar por nombre o SKU (consulta JPQL)" aria-label="Buscar productos" />
      </div>
      <button class="btn" type="submit"><app-icono nombre="buscar" /> Buscar</button>
      @if (texto.value) {
        <button class="btn btn-claro" type="button" (click)="texto.setValue(''); buscar()">Limpiar</button>
      }
    </form>

    <app-error-api [error]="error()" />

    @if (cargando()) {
      <p class="cargando">Cargando…</p>
    } @else {
      <div class="tarjeta sin-relleno tarjeta-scroll">
        <table class="tabla">
          <thead>
            <tr>
              <th>SKU</th><th>Nombre</th><th>Categoría</th><th class="num">Precio</th><th class="num">Stock</th>
              @if (auth.puedeAdministrarCatalogo()) { <th class="acciones">Acciones</th> }
            </tr>
          </thead>
          <tbody>
            @for (p of productos(); track p.id) {
              <tr>
                <td><span class="sku">{{ p.sku }}</span></td>
                <td class="celda-principal">{{ p.nombre }}</td>
                <td>{{ p.categoria }}</td>
                <td class="num">{{ p.precio | currency: 'PEN' : 'S/' }}</td>
                <td class="num"><span class="chip-stock" [class.bajo]="p.stock > 0 && p.stock < 20" [class.agotado]="p.stock === 0">{{ p.stock }}</span></td>
                @if (auth.puedeAdministrarCatalogo()) {
                  <td class="acciones">
                    <a class="btn btn-sm" [routerLink]="['/productos', p.id, 'editar']"><app-icono nombre="editar" [tam]="15" /> Editar</a>
                    <button class="btn btn-sm btn-peligro" type="button" (click)="eliminar(p)"><app-icono nombre="eliminar" [tam]="15" /> Eliminar</button>
                  </td>
                }
              </tr>
            } @empty {
              <tr><td colspan="6" class="vacio"><app-icono nombre="producto" [tam]="36" /><br />No hay productos que coincidan.</td></tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
})
export class ProductoLista implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly service = inject(ProductoService);
  private readonly avisos = inject(NotificacionService);

  protected readonly texto = new FormControl('', { nonNullable: true });
  protected readonly productos = signal<Producto[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal<ErrorUi | null>(null);

  ngOnInit(): void {
    this.buscar();
  }

  buscar(): void {
    this.cargando.set(true);
    this.error.set(null);
    this.service.listar(this.texto.value.trim()).subscribe({
      next: (l) => {
        this.productos.set(l);
        this.cargando.set(false);
      },
      error: (e) => {
        this.error.set(describirError(e));
        this.cargando.set(false);
      },
    });
  }

  eliminar(p: Producto): void {
    if (!confirm(`¿Eliminar el producto ${p.sku} - ${p.nombre}?`)) return;
    this.error.set(null);
    this.service.eliminar(p.id).subscribe({
      next: () => {
        this.avisos.exito(`Producto ${p.sku} eliminado`);
        this.productos.update((l) => l.filter((x) => x.id !== p.id));
      },
      error: (e) => this.error.set(describirError(e)),
    });
  }
}
