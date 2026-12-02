import { Component, inject } from '@angular/core';
import { NotificacionService } from '../../core/notificacion.service';
import { Icono } from '../icono/icono';

@Component({
  selector: 'app-notificaciones',
  imports: [Icono],
  template: `
    <div class="toasts" aria-live="polite">
      @for (n of avisos.lista(); track n.id) {
        <div class="toast toast-{{ n.tipo }}" role="status">
          <app-icono [nombre]="n.tipo === 'exito' ? 'exito' : n.tipo === 'error' ? 'error' : 'info'" [tam]="20" />
          <span class="toast-texto">{{ n.texto }}</span>
          <button type="button" class="toast-cerrar" (click)="avisos.cerrar(n.id)" aria-label="Cerrar">
            <app-icono nombre="cerrar" [tam]="16" />
          </button>
        </div>
      }
    </div>
  `,
})
export class Notificaciones {
  protected readonly avisos = inject(NotificacionService);
}
