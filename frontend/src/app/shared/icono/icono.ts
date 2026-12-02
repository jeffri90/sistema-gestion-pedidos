import { Component, computed, input } from '@angular/core';

/** Trazos SVG (24×24, estilo lineal) dibujados para este proyecto. */
const ICONOS = {
  inicio: 'M3 10.5 12 3l9 7.5M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5',
  producto: 'M12 2.5 3.5 7v10L12 21.5l8.5-4.5V7L12 2.5ZM3.5 7 12 11.5 20.5 7M12 11.5v10',
  cliente: 'M16 20v-1.5a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4V20M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM22 20v-1.5a4 4 0 0 0-3-3.9M16 4.1a3.5 3.5 0 0 1 0 6.8',
  pedido: 'M9 4h6M9 4a1 1 0 0 0-1 1v1h8V5a1 1 0 0 0-1-1M9 4H6a1 1 0 0 0-1 1v15a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V5a1 1 0 0 0-1-1h-3M8.5 12l2 2 4-4.5M8.5 17h7',
  alerta: 'M12 3 2 20.5h20L12 3ZM12 10v4.5M12 17.5v.01',
  salir: 'M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3',
  mas: 'M12 5v14M5 12h14',
  editar: 'M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4ZM13.5 6.5l4 4',
  eliminar: 'M4 7h16M10 11v6M14 11v6M5.5 7l1 13a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1l1-13M9 7V4h6v3',
  buscar: 'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15ZM21 21l-5.2-5.2',
  check: 'M4.5 12.5 9.5 17.5 19.5 6.5',
  cerrar: 'M6 6l12 12M18 6 6 18',
  volver: 'M19 12H5M11 18l-6-6 6-6',
  ver: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  dinero: 'M12 2v20M17 6.5c-1-1.3-2.8-2-5-2-2.8 0-4.5 1.4-4.5 3.4 0 4.6 10 2.4 10 7.3 0 2-1.9 3.6-5 3.6-2.4 0-4.4-.9-5.5-2.4',
  candado: 'M6 10.5h12a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-8.5a1 1 0 0 1 1-1ZM8 10.5V7a4 4 0 1 1 8 0v3.5',
  usuario: 'M20 21v-1.5a4.5 4.5 0 0 0-4.5-4.5h-7A4.5 4.5 0 0 0 4 19.5V21M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5.5M12 7.5v.01',
  error: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9 9l6 6M15 9l-6 6',
  exito: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8 12.5l2.7 2.7L16 9.5',
  camion: 'M2 6h11v10H2zM13 9.5h4.5L21 13v3h-8M6 19.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM17 19.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  stock: 'M3 21h18M6 21V11M11 21V6M16 21v-7M21 21V3',
  menu: 'M4 6h16M4 12h16M4 18h16',
  cancelar: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM5.6 5.6l12.8 12.8',
} as const;

export type NombreIcono = keyof typeof ICONOS;

@Component({
  selector: 'app-icono',
  template: `
    <svg [attr.width]="tam()" [attr.height]="tam()" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path [attr.d]="trazo()" />
    </svg>
  `,
  host: { class: 'icono' },
})
export class Icono {
  readonly nombre = input.required<NombreIcono>();
  readonly tam = input(18);
  protected readonly trazo = computed(() => ICONOS[this.nombre()]);
}
