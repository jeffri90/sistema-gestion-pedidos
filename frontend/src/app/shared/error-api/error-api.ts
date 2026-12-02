import { Component, input } from '@angular/core';
import { ErrorUi } from '../../core/http/http-error';
import { Icono } from '../icono/icono';

/** Muestra la respuesta de error del backend (400, 401, 403, 404, 409…). */
@Component({
  selector: 'app-error-api',
  imports: [Icono],
  template: `
    @if (error(); as e) {
      <div class="alerta alerta-error" role="alert" [attr.data-status]="e.status">
        <app-icono nombre="error" [tam]="20" />
        <div>
          <strong>{{ e.titulo }}</strong>
          <p>{{ e.mensaje }}</p>
          @if (e.detalles.length) {
            <ul>
              @for (d of e.detalles; track d) {
                <li>{{ d }}</li>
              }
            </ul>
          }
        </div>
      </div>
    }
  `,
})
export class ErrorApi {
  readonly error = input<ErrorUi | null>(null);
}
