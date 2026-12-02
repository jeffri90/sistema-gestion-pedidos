# Verificación de la entrega final — 2 de diciembre de 2026

Entorno: Windows 11, JDK 25.0.1, Node 24.11.1, Maven Wrapper, Spring Boot 4.1.1, Angular 21.2.
Docker no estaba instalado, así que el despliegue se hizo como **WAR único** (`desplegar.cmd`).

## Resumen

| Requisito de la entrega final | Resultado | Evidencia |
| --- | --- | --- |
| Backend completo | `mvnw clean verify`: BUILD SUCCESS. Spring Boot + H2 en disco + JWT, roles y bloqueo de login funcionando | Reportes JUnit en esta carpeta |
| Frontend integrado | Angular servido por el mismo WAR en `/app/`, llamando a `/api` en el mismo origen | Capturas 02–06 |
| Casos de uso completos | Login por rol, catálogo, clientes, pedido en borrador, confirmación con descuento de stock, cancelación, filtros | `VERIFICACION-ANGULAR.md` y capturas 02–03 |
| Pruebas automatizadas | **80 backend** (JUnit/MockMvc) y **25 frontend** (Vitest): todas correctas | Abajo |
| Postman vigente | Newman: **56 solicitudes, 139 comprobaciones, 0 fallos** (incluye el bloqueo 429) | `Postman-resumen.json` |
| Errores y validaciones | 400/401/403/404/409/429 con mensaje en pantalla; validaciones iguales en Angular y backend | Capturas 01, 04 y `angular/` |
| Despliegue reproducible | `desplegar.cmd` compila Angular, lo empaqueta en el WAR y lo arranca en el puerto 8080 | Abajo |
| README final | Arquitectura, endpoints, ejecución, credenciales demo, decisiones técnicas, guion de demo | `README.md` |

## Pruebas ejecutadas

```text
.\mvnw.cmd clean verify
  ApiIntegrationTest  Tests run: 74, Failures: 0, Errors: 0, Skipped: 0
  ServiceTest         Tests run: 6,  Failures: 0, Errors: 0, Skipped: 0
  Tests run: 80, Failures: 0, Errors: 0, Skipped: 0 — BUILD SUCCESS

cd frontend; npm test
  Test Files 4 passed (4) · Tests 25 passed (25)
```

Pruebas nuevas en esta entrega:

- Backend: `tresIntentosFallidosBloqueanElUsuario`, `ingresoCorrectoReiniciaLosIntentos`, `rutasDeAngularSeSirvenSinSesionYApuntanAIndex`.
- Frontend: traducción de errores HTTP (400–429 y sin conexión), errores 400 asociados a campos (incluidas listas `items[0].cantidad`), envío del JWT solo a `/api`, cierre de sesión ante 401, permisos por rol, sesión vencida, validadores (RUC, SKU, teléfono, decimales, enteros) y cuenta regresiva del bloqueo en el login.

## Despliegue reproducible

Se ejecutaron los mismos pasos que `desplegar.cmd`, con una base H2 nueva:

1. `npm run build:app`: Angular compilado con base `/app/`.
2. `mvnw clean verify`: WAR de 76 MB con Angular en `WEB-INF/classes/static/app/`.
3. `java -jar target/sistema-gestion-pedidos.war`.

Comprobaciones sobre el WAR en ejecución:

| Petición | Resultado |
| --- | --- |
| `GET /app/`, `/app/login`, `/app/productos`, `/app/pedidos/5/editar` | 200, `index.html` de Angular (recargar cualquier pantalla funciona) |
| `GET /app/main-*.js`, `/app/favicon.ico` | 200, archivos estáticos |
| `GET /app/no-existe.js` | 404 |
| `GET /api/productos` sin token | 401 JSON |
| `GET /api/productos` con JWT | 200 con los productos |
| `GET /login` | 200, página JSP |
| `python scripts/smoke_web.py http://localhost:8080` | 61 comprobaciones HTTP web correctas (JSP, JDBC, JSF, pedidos) |
| Newman con la colección completa | 56 solicitudes, 139 comprobaciones, 0 fallos |

## Demo en el navegador (sobre el WAR desplegado)

| Captura | Qué muestra |
| --- | --- |
| `final/01-login-bloqueado-429.jpg` | 3 contraseñas incorrectas de `admin`: «Le quedan 2», «Le queda 1» y luego bloqueo 429 con cuenta regresiva y botón desactivado |
| `final/02-inicio-ventas-despliegue.jpg` | `ventas` entra mientras `admin` sigue bloqueado; resumen con pedidos y permisos del rol |
| `final/03-pedido-confirmado.jpg` | Pedido confirmado: 12 × S/ 8.50 + 24 × S/ 3.20 = S/ 178.80; stock descontado (120→108 y 200→176) |
| `final/04-ventas-sin-permiso-403.jpg` | `ventas` abre `/app/productos/nuevo` y la guarda de rol muestra la página 403 |
| `final/05-inicio-movil.jpg` | Vista a 375 px: menú superior desplazable, sin desbordamiento horizontal |
| `final/06-recarga-ruta-angular-despliegue.jpg` | Recarga directa de `/app/productos` en el WAR: mantiene la sesión y carga los datos |

## Limitaciones

- Docker no estaba disponible: no se probaron `compose.yaml` ni el perfil PostgreSQL.
- El contador del bloqueo de login vive en memoria: se reinicia con el servidor.
- Las ventanas nativas de confirmación (`confirm()`) se aceptaron automáticamente durante las pruebas en el navegador.
