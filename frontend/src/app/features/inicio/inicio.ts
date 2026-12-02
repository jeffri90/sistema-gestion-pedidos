import { CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { ErrorUi, describirError } from '../../core/http/http-error';
import { Cliente, Pedido, Producto } from '../../core/models/api.models';
import { ClienteService } from '../../core/services/cliente.service';
import { PedidoService } from '../../core/services/pedido.service';
import { ProductoService } from '../../core/services/producto.service';
import { ErrorApi } from '../../shared/error-api/error-api';
import { Icono } from '../../shared/icono/icono';
import { EstadoBadge } from '../pedidos/estado-badge';

const STOCK_BAJO = 20;

@Component({
  selector: 'app-inicio',
  imports: [RouterLink, CurrencyPipe, DatePipe, ErrorApi, Icono, EstadoBadge],
  template: `
    <section class="tarjeta saludo">
      <div>
        <h1>Hola, {{ auth.username() }} 👋</h1>
        <p>Este es el resumen del día, leído en vivo desde la API REST de Spring Boot.</p>
      </div>
      @if (auth.puedeGestionarPedidos()) {
        <a class="btn btn-primario" routerLink="/pedidos/nuevo"><app-icono nombre="mas" /> Nuevo pedido</a>
      }
    </section>

    <app-error-api [error]="error()" />

    @if (cargando()) {
      <p class="cargando">Cargando resumen…</p>
    } @else if (!error()) {
      <div class="metricas">
        <a class="tarjeta metrica" routerLink="/productos">
          <span class="metrica-icono tono-rojo"><app-icono nombre="producto" [tam]="22" /></span>
          <span class="metrica-datos"><span class="metrica-valor">{{ productos().length }}</span><span>Productos</span></span>
        </a>
        <a class="tarjeta metrica" routerLink="/clientes">
          <span class="metrica-icono tono-violeta"><app-icono nombre="cliente" [tam]="22" /></span>
          <span class="metrica-datos"><span class="metrica-valor">{{ clientes().length }}</span><span>Clientes</span></span>
        </a>
        <a class="tarjeta metrica" routerLink="/pedidos">
          <span class="metrica-icono tono-azul"><app-icono nombre="pedido" [tam]="22" /></span>
          <span class="metrica-datos"><span class="metrica-valor">{{ borradores() }}</span><span>Pedidos en borrador</span></span>
        </a>
        <div class="tarjeta metrica">
          <span class="metrica-icono tono-verde"><app-icono nombre="dinero" [tam]="22" /></span>
          <span class="metrica-datos"><span class="metrica-valor">{{ ventas() | currency: 'PEN' : 'S/' }}</span><span>Total confirmado</span></span>
        </div>
      </div>

      <div class="grilla-2">
        <section class="tarjeta">
          <div class="titulo-bloque">
            <h2><app-icono nombre="pedido" /> Últimos pedidos</h2>
            <a class="btn btn-sm btn-claro" routerLink="/pedidos">Ver todos</a>
          </div>
          @if (recientes().length) {
            <table class="tabla">
              <tbody>
                @for (p of recientes(); track p.id) {
                  <tr>
                    <td>
                      <a class="celda-principal" [routerLink]="['/pedidos', p.id]">#{{ p.id }} · {{ p.cliente }}</a>
                      <span class="celda-sub">{{ p.fecha | date: 'dd/MM/yyyy HH:mm' }}</span>
                    </td>
                    <td><app-estado-badge [estado]="p.estado" /></td>
                    <td class="num">{{ p.total | currency: 'PEN' : 'S/' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          } @else {
            <p class="texto-suave">Aún no hay pedidos registrados.</p>
          }
        </section>

        <section class="tarjeta">
          <div class="titulo-bloque">
            <h2><app-icono nombre="stock" /> Stock bajo (menos de {{ umbral }})</h2>
          </div>
          @if (stockBajo().length) {
            <div class="permisos">
              @for (p of stockBajo(); track p.id) {
                <div>
                  <div class="titulo-bloque" style="margin: 0">
                    <span><span class="sku">{{ p.sku }}</span> {{ p.nombre }}</span>
                    <span class="chip-stock" [class.agotado]="p.stock === 0" [class.bajo]="p.stock > 0">{{ p.stock }}</span>
                  </div>
                  <div class="barra-stock"><span [style.width.%]="(p.stock / umbral) * 100"></span></div>
                </div>
              }
            </div>
          } @else {
            <p class="texto-suave">Todos los productos tienen stock suficiente. ✅</p>
          }

          <div class="titulo-bloque" style="margin-top: 26px">
            <h2><app-icono nombre="candado" /> Permisos de su rol <span class="rol rol-{{ auth.rolPrincipal().toLowerCase() }}">{{ auth.rolPrincipal() }}</span></h2>
          </div>
          <ul class="permisos">
            <li class="si"><span class="marca-permiso"><app-icono nombre="check" [tam]="14" /></span> Consultar productos, clientes y pedidos</li>
            <li [class.si]="auth.puedeGestionarPedidos()"><span class="marca-permiso"><app-icono [nombre]="auth.puedeGestionarPedidos() ? 'check' : 'cerrar'" [tam]="14" /></span> Crear, editar, confirmar y cancelar pedidos</li>
            <li [class.si]="auth.puedeAdministrarCatalogo()"><span class="marca-permiso"><app-icono [nombre]="auth.puedeAdministrarCatalogo() ? 'check' : 'cerrar'" [tam]="14" /></span> Crear y editar productos y clientes</li>
            <li [class.si]="auth.puedeEliminar()"><span class="marca-permiso"><app-icono [nombre]="auth.puedeEliminar() ? 'check' : 'cerrar'" [tam]="14" /></span> Eliminar registros</li>
          </ul>
        </section>
      </div>
    }
  `,
})
export class Inicio implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly productoService = inject(ProductoService);
  private readonly clienteService = inject(ClienteService);
  private readonly pedidoService = inject(PedidoService);

  protected readonly umbral = STOCK_BAJO;
  protected readonly cargando = signal(true);
  protected readonly error = signal<ErrorUi | null>(null);
  protected readonly productos = signal<Producto[]>([]);
  protected readonly clientes = signal<Cliente[]>([]);
  protected readonly pedidos = signal<Pedido[]>([]);

  protected readonly borradores = computed(() => this.pedidos().filter((p) => p.estado === 'BORRADOR').length);
  protected readonly ventas = computed(() =>
    this.pedidos()
      .filter((p) => p.estado === 'CONFIRMADO')
      .reduce((s, p) => s + Number(p.total), 0),
  );
  protected readonly stockBajo = computed(() => this.productos().filter((p) => p.stock < STOCK_BAJO));
  protected readonly recientes = computed(() => [...this.pedidos()].sort((a, b) => b.id - a.id).slice(0, 5));

  ngOnInit(): void {
    forkJoin({
      productos: this.productoService.listar(),
      clientes: this.clienteService.listar(),
      pedidos: this.pedidoService.listar(),
    }).subscribe({
      next: (r) => {
        this.productos.set(r.productos);
        this.clientes.set(r.clientes);
        this.pedidos.set(r.pedidos);
        this.cargando.set(false);
      },
      error: (e) => {
        this.error.set(describirError(e));
        this.cargando.set(false);
      },
    });
  }
}
