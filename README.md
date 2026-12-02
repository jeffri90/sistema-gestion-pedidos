# Sistema de Gestión de Pedidos

**Entrega final — Spring Boot + Angular + base de datos + seguridad JWT.**
Propuesta académica de un sistema de pedidos para distribuidores de Alicorp.

Los productos, precios, RUC y usuarios incluidos son datos ficticios para demostración. Este proyecto no se conecta con sistemas de Alicorp. Partió de `tiendaaaLibros`: se mantuvo el enfoque de controladores, servicios, DTO y pruebas, y se reemplazó el dominio de libros por productos, clientes y pedidos.

| | |
| --- | --- |
| Backend | Spring Boot 4.1.1 · Java 21+ · JPA/Hibernate · JDBC · Spring Security + JWT |
| Frontend | Angular 21 (componentes standalone, señales, formularios reactivos) |
| Base de datos | H2 relacional en disco (por defecto) · PostgreSQL opcional |
| Interfaces | Angular (`/app/`) · JSP/JSTL + JSF (`/`) · API REST (`/api`) |
| Pruebas | 80 pruebas backend (JUnit + MockMvc) · 25 pruebas frontend (Vitest) · Postman: 56 solicitudes / 139 comprobaciones |

## Contenido

1. [Problema y contexto](#1-problema-y-contexto)
2. [Inicio rápido y credenciales demo](#2-inicio-rápido-y-credenciales-demo)
3. [Arquitectura](#3-arquitectura)
4. [Alcance y casos de uso](#4-alcance-y-casos-de-uso)
5. [Reglas de negocio y transacciones](#5-reglas-de-negocio-y-transacciones)
6. [Seguridad](#6-seguridad)
7. [Endpoints de la API](#7-endpoints-de-la-api)
8. [Errores y validaciones](#8-errores-y-validaciones)
9. [Pruebas y Postman](#9-pruebas-y-postman)
10. [Despliegue](#10-despliegue)
11. [Decisiones técnicas](#11-decisiones-técnicas)
12. [Evidencias](#12-evidencias)
13. [Guion de la demo final](#13-guion-de-la-demo-final)
14. [Limitaciones y trabajo futuro](#14-limitaciones-y-trabajo-futuro)

## 1. Problema y contexto

El sistema está dirigido a un equipo comercial que recibe pedidos de distribuidores. Necesita registrar quién solicita productos, conservar las cantidades y los precios acordados, consultar los pedidos pendientes y actualizar las existencias al confirmar la operación.

Un **administrador** mantiene el catálogo y los clientes. El personal de **ventas** prepara, modifica, confirma y cancela pedidos. Un usuario de **consulta** revisa la información sin modificarla. El sistema impide confirmar pedidos sin stock y devuelve las unidades al cancelar un pedido confirmado. Así, los pedidos y el inventario permanecen consistentes aunque una operación falle o dos usuarios intenten comprar las últimas unidades a la vez.

## 2. Inicio rápido y credenciales demo

**Requisitos:** JDK 21 o superior (verificado con JDK 25) y Node.js 20.19+, 22.12+ o 24+ (verificado con 24.11). Maven no hace falta: el proyecto incluye Maven Wrapper (`mvnw.cmd`). La primera compilación descarga dependencias, así que necesita Internet.

### Opción A — Demo desplegada (un solo comando)

```powershell
.\desplegar.cmd
```

Compila Angular, lo empaqueta dentro del WAR de Spring Boot y levanta todo en el puerto 8080:

| Interfaz | Dirección |
| --- | --- |
| **Angular (interfaz principal)** | http://localhost:8080/app/ |
| Páginas JSP/JSF | http://localhost:8080/ |
| API REST | http://localhost:8080/api |

### Opción B — Desarrollo (dos terminales)

```powershell
# Terminal 1: backend
.\mvnw.cmd spring-boot:run
```

```powershell
# Terminal 2: frontend con recarga automática
cd frontend
npm install
npm start
```

Abrir http://localhost:4200. El proxy de desarrollo (`frontend/proxy.conf.json`) reenvía `/api/**` al puerto 8080. También se puede iniciar solo el backend con doble clic en `iniciar.cmd`.

### Credenciales de demostración

La pantalla de login de Angular las muestra y permite rellenarlas con un clic.

| Usuario | Contraseña | Rol | Puede |
| --- | --- | --- | --- |
| `admin` | `Admin123!` | ADMIN | Todo, incluido eliminar |
| `ventas` | `Ventas123!` | VENTAS | Consultar; crear, editar, confirmar y cancelar pedidos |
| `consulta` | `Consulta123!` | CONSULTA | Solo consultar |

Son claves locales de demostración. Se cambian con las variables `ADMIN_PASSWORD`, `VENTAS_PASSWORD` y `CONSULTA_PASSWORD` (ver [Despliegue](#10-despliegue)).

La primera ejecución carga tres productos y un distribuidor de ejemplo si las tablas están vacías. No crea pedidos.

### Base de datos

Por defecto se usa **H2 relacional en disco**, en `data/pedidos.mv.db`. Los datos se conservan al reiniciar; hay que ejecutar siempre desde la misma carpeta. Las pruebas automatizadas usan una H2 en memoria aparte y no tocan esa base. Para usar otra base, definir `DB_URL` (por ejemplo, `jdbc:h2:file:./data/otra`) o el perfil PostgreSQL de la [sección 10](#10-despliegue).

Si el puerto 8080 está ocupado:

```powershell
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.arguments=--server.port=8081"
```

## 3. Arquitectura

```text
┌──────────────────────────── Navegador ────────────────────────────┐
│  Angular 21 (/app)                    JSP + JSTL / JSF (/)         │
│  login · rutas con guardas ·          formularios con sesión       │
│  formularios reactivos · errores      y CSRF                       │
└───────────────┬───────────────────────────────┬───────────────────┘
                │ HTTP + JSON                   │ HTTP (formularios)
                │ Authorization: Bearer <JWT>   │ cookie de sesión
┌───────────────▼───────────────────────────────▼───────────────────┐
│ Spring Security: cadena /api (JWT, sin sesión) · cadena web       │
│ AuthController · Producto/Cliente/PedidoController   WebController│
│ ApiExceptionHandler (400/401/404/409/429)       ClienteBean (JSF) │
│              Servicios (@Transactional, validación)               │
│      Repositorios JPA (JPQL)          ClienteDao: JPA | JDBC      │
└──────────────────────────────┬────────────────────────────────────┘
                               │ JPA/Hibernate · JdbcTemplate
                       ┌───────▼────────┐
                       │ H2 en disco o  │
                       │ PostgreSQL     │
                       └────────────────┘
```

```mermaid
erDiagram
    CLIENTE ||--o{ PEDIDO : realiza
    PEDIDO ||--|{ DETALLE_PEDIDO : contiene
    PRODUCTO ||--o{ DETALLE_PEDIDO : corresponde
```

### Estructura del repositorio

```text
src/main/java/com/alicorp/pedidos/
├── config/        SecurityConfig (JWT, roles), LoginAttemptService (bloqueo), DemoData
├── controller/    API REST: Auth, Producto, Cliente, Pedido
├── service/       Reglas de negocio y transacciones
├── repository/    Repositorios JPA con consultas JPQL
├── dao/           ClienteDao con dos adaptadores: JPA y JDBC
├── dto/           Contratos de entrada/salida (con Bean Validation)
├── model/         Entidades JPA
├── exception/     ApiError, BusinessException, ApiExceptionHandler
└── web/           Controladores JSP, bean JSF y FrontendController (sirve Angular)
src/main/webapp/   Vistas JSP y formulario JSF
src/test/          ServiceTest y ApiIntegrationTest
frontend/src/app/
├── core/          auth (servicio, interceptor JWT, guardas), http (errores), models, services
├── shared/        menú, iconos, alertas de error, mensajes de campo, validadores
└── features/      login, inicio, productos, clientes, pedidos, diagnóstico, páginas 403/404
postman/           Colección y entorno local
docs/evidencias/   Reportes de pruebas, resumen de Newman y capturas
desplegar.cmd      Despliegue en un solo comando
```

### Capas

- Los controladores intercambian **DTO**, nunca entidades JPA.
- No hay SQL en controladores, JSP ni Managed Beans.
- `ClienteDao` tiene dos adaptadores, `JpaClienteDao` (API) y `JdbcClienteDao` (pantallas JSP/JSF). Ambos reutilizan la misma `ClienteService`, sus validaciones y la misma tabla. Se eligen por configuración e inyección por constructor.
- Las JSP usan JSTL y Expression Language, sin scriptlets. El formulario JSF usa un bean administrado por Spring (`@Component` + `@RequestScope`) mediante JoinFaces.
- Angular está organizado por responsabilidades: `core` (servicios únicos), `shared` (componentes reutilizables) y `features` (una carpeta por pantalla, cargadas bajo demanda).

## 4. Alcance y casos de uso

| Recurso | Datos | Funciones |
| --- | --- | --- |
| Producto | SKU, nombre, categoría, precio, stock | CRUD y búsqueda JPQL por nombre o SKU |
| Cliente distribuidor | RUC, razón social, correo, teléfono, dirección | CRUD |
| Pedido | Cliente, fecha, estado, líneas y total | Borrador, edición, confirmación, cancelación, eliminación y filtros |

**Casos de uso principales** (todos demostrables de inicio a fin desde Angular):

1. Iniciar sesión con un rol y ver solo las acciones permitidas.
2. Administrar el catálogo de productos (crear, editar, buscar, eliminar).
3. Administrar clientes distribuidores.
4. Registrar un pedido en borrador con varias líneas y ver el total.
5. Confirmar el pedido: descuenta stock de forma transaccional (o lo rechaza sin cambios si no alcanza).
6. Cancelar un pedido confirmado: devuelve el stock.
7. Consultar pedidos por cliente y estado.

**Fuera de alcance:** facturación electrónica/SUNAT, pagos, reparto, promociones, gestión de usuarios desde pantalla e integración con sistemas reales. El RUC se valida como 11 dígitos, sin consultar SUNAT. No hay cálculo tributario.

## 5. Reglas de negocio y transacciones

- SKU y RUC únicos; campos obligatorios; correo válido; precio positivo con hasta dos decimales; stock no negativo.
- Un pedido requiere un cliente existente y de 1 a 50 productos distintos, con cantidades de 1 a 10 000.
- Crear un pedido genera un **BORRADOR** sin descontar stock. Solo los borradores se pueden editar o confirmar.
- **Confirmar** bloquea el pedido y los productos en orden de ID (`PESSIMISTIC_WRITE`), verifica el stock y descuenta todas las líneas en una transacción. Si una línea no tiene stock, se revierte todo y el pedido sigue en borrador (**rollback**).
- Dos confirmaciones que compiten por el mismo stock no pueden vender las mismas unidades.
- **Cancelar** un pedido confirmado devuelve su stock una sola vez. Cancelar un borrador no toca el inventario.
- No se elimina un pedido confirmado (primero se cancela), ni un producto o cliente usado en un pedido.
- Cada línea guarda el precio del momento; cambiar después el catálogo no altera pedidos ya registrados. El total lo calcula el servidor con `BigDecimal`.

Consultas JPQL:

```sql
-- PedidoRepository.filtrar: GET /api/pedidos?clienteId=1&estado=CONFIRMADO
select p from Pedido p
where (:clienteId is null or p.cliente.id = :clienteId)
  and (:estado is null or p.estado = :estado)
order by p.id desc

-- ProductoRepository: GET /api/productos?texto=aceite
select p from Producto p
where lower(p.nombre) like lower(concat('%', :texto, '%'))
   or lower(p.sku)    like lower(concat('%', :texto, '%'))
```

## 6. Seguridad

| Operación | ADMIN | VENTAS | CONSULTA |
| --- | --- | --- | --- |
| Consultar productos, clientes y pedidos | Sí | Sí | Sí |
| Crear y editar productos y clientes | Sí | No | No |
| Crear, editar, confirmar y cancelar pedidos | Sí | Sí | No |
| Eliminar registros | Sí | No | No |

- **JWT:** el login emite un token HS256 con emisor `sistema-gestion-pedidos`, roles y vencimiento de 30 minutos. La API es **sin sesión** y exige `Authorization: Bearer <token>`. Se rechazan tokens alterados o vencidos.
- **Contraseñas** comparadas con BCrypt. `JWT_SECRET` exige al menos 32 bytes.
- **Bloqueo por fuerza bruta** (`LoginAttemptService`): tras **3 contraseñas incorrectas** el usuario queda bloqueado **30 segundos** y el login responde **429**, aunque la clave sea correcta. Los avisos previos indican cuántos intentos quedan. Un ingreso correcto reinicia el contador. El bloqueo es por usuario.
- **Inyección SQL:** todas las consultas son parametrizadas (`?` en `JdbcTemplate`/`PreparedStatement`, `:parametro` en JPQL). Buscar `' OR '1'='1` devuelve una lista vacía y no altera la base.
- **Angular:** guarda el JWT en `sessionStorage` (se borra al cerrar la pestaña), lo envía con un interceptor y protege las rutas con guardas por sesión y rol. Ante un 401 cierra la sesión y vuelve al login. Las guardas solo mejoran la experiencia: la autorización real la aplica siempre el backend.
- **JSP/JSF:** usan login por sesión con protección CSRF. Una sesión web no autentica la API.

## 7. Endpoints de la API

Base: `http://localhost:8080`. Todos los endpoints salvo el login requieren JWT.

| Método | URI | Entrada | Respuesta | HTTP | Roles |
| --- | --- | --- | --- | --- | --- |
| POST | `/api/auth/login` | `username`, `password` | Token, roles, duración | 200 | Público |
| GET | `/api/productos` | `texto` opcional | Lista | 200 | Todos |
| GET | `/api/productos/{id}` | ID | Producto | 200 | Todos |
| POST | `/api/productos` | ProductoRequest | Producto + Location | 201 | ADMIN |
| PUT | `/api/productos/{id}` | ProductoRequest | Producto | 200 | ADMIN |
| DELETE | `/api/productos/{id}` | ID | — | 204 | ADMIN |
| GET | `/api/clientes` | — | Lista | 200 | Todos |
| GET | `/api/clientes/{id}` | ID | Cliente | 200 | Todos |
| POST | `/api/clientes` | ClienteRequest | Cliente + Location | 201 | ADMIN |
| PUT | `/api/clientes/{id}` | ClienteRequest | Cliente | 200 | ADMIN |
| DELETE | `/api/clientes/{id}` | ID | — | 204 | ADMIN |
| GET | `/api/pedidos` | `clienteId`, `estado` opcionales | Lista | 200 | Todos |
| GET | `/api/pedidos/{id}` | ID | Pedido con líneas | 200 | Todos |
| POST | `/api/pedidos` | PedidoRequest | Borrador + Location | 201 | ADMIN, VENTAS |
| PUT | `/api/pedidos/{id}` | PedidoRequest | Borrador | 200 | ADMIN, VENTAS |
| POST | `/api/pedidos/{id}/confirmar` | ID | Pedido confirmado | 200 | ADMIN, VENTAS |
| POST | `/api/pedidos/{id}/cancelar` | ID | Pedido cancelado | 200 | ADMIN, VENTAS |
| DELETE | `/api/pedidos/{id}` | ID | — | 204 | ADMIN |

Ejemplos de cuerpo:

```json
{"username":"admin","password":"Admin123!"}
{"sku":"ALI-004","nombre":"Harina 1 kg","categoria":"Alimentos","precio":5.90,"stock":100}
{"ruc":"20999999995","razonSocial":"Distribuidora Ejemplo","email":"ventas@example.com","telefono":"999888777","direccion":"Av. Ejemplo 123, Lima"}
{"clienteId":1,"items":[{"productoId":1,"cantidad":3},{"productoId":2,"cantidad":5}]}
```

Todas las respuestas de error usan el mismo formato:

```json
{"timestamp":"2026-12-02T13:00:00Z","status":400,"message":"Datos inválidos","errors":["sku: SKU: 2 a 30 letras, números o guiones"]}
```

## 8. Errores y validaciones

| HTTP | Cuándo ocurre | Cómo se muestra en Angular |
| --- | --- | --- |
| **400** | Bean Validation en DTO, JSON mal formado, tipo de dato incorrecto | Mensaje general y cada error debajo de su campo |
| **401** | Login incorrecto (indica intentos restantes); token ausente, inválido o vencido | En el login, el mensaje; en otras pantallas, cierra la sesión y vuelve al login |
| **403** | El rol no tiene permiso | Alerta «Acceso denegado»; las rutas sin permiso muestran la página 403 |
| **404** | Registro inexistente | Alerta «No encontrado» |
| **409** | SKU/RUC duplicado, stock insuficiente, pedido no editable, registro referenciado, conflicto de concurrencia | Alerta con la regla de negocio que se incumplió |
| **429** | Usuario bloqueado tras 3 intentos fallidos | Aviso con cuenta regresiva y botón desactivado para ese usuario |
| 0 | El backend no responde | «Sin conexión con el servidor» |

Las validaciones existen en las dos capas con las mismas reglas: Angular avisa antes de enviar (campo por campo) y el backend vuelve a validar siempre con Bean Validation. La página **«Errores HTTP»** de Angular (`/app/diagnostico`) provoca a propósito un 400, 401, 403, 404 y 409 reales, sin modificar datos, para demostrarlos.

## 9. Pruebas y Postman

### Backend — 80 pruebas

```powershell
.\mvnw.cmd test
```

`ServiceTest` (6) y `ApiIntegrationTest` (74 casos, incluidos parametrizados). Cubren persistencia JPA/JDBC, CRUD, JWT (firma, roles, vencimiento), permisos por rol, validación anidada, claves únicas, filtros JPQL, rollback, concurrencia, CSRF, **bloqueo de login** y las rutas de Angular del despliegue único.

### Frontend — 25 pruebas

```powershell
cd frontend
npm test
```

Vitest con el constructor oficial de Angular. Prueban la traducción de errores HTTP (400–429 y sin conexión), el envío del JWT y el cierre de sesión ante 401, los permisos por rol, las validaciones (RUC, SKU, teléfono, decimales) y la cuenta regresiva del bloqueo en el login.

### Postman — 56 solicitudes, 139 comprobaciones

1. Importar `postman/SistemaGestionPedidos.postman_collection.json` y `postman/Local.postman_environment.json`.
2. Seleccionar el entorno «Local» con la aplicación iniciada.
3. Ejecutar **toda la colección en orden** con Collection Runner.

O desde la terminal, con Newman:

```powershell
npx newman run postman/SistemaGestionPedidos.postman_collection.json -e postman/Local.postman_environment.json
```

La colección inicia sesión con los tres roles, prueba el bloqueo de login, crea sus propios datos, recorre CRUD, errores y transacciones, y al final elimina solo sus registros. No necesita IDs fijos ni una base vacía.

### Prueba de las páginas JSP/JSF

```powershell
python scripts/smoke_web.py http://localhost:8080
```

Comprueba el login por sesión, el renderizado JSP, el CRUD JDBC, el formulario JSF con ViewState y el flujo de pedidos. Requiere Python 3, sin bibliotecas externas.

## 10. Despliegue

### Despliegue único (recomendado para la demo)

`desplegar.cmd` ejecuta tres pasos que también pueden hacerse a mano:

```powershell
cd frontend; npm ci; npm run build:app; cd ..   # 1. Angular con base /app/
.\mvnw.cmd clean package -DskipTests             # 2. WAR con Angular dentro
java -jar target\sistema-gestion-pedidos.war     # 3. Arranque en :8080
```

- Maven copia `frontend/dist/frontend/browser` a `static/app` dentro del WAR (`maven-resources-plugin`).
- `FrontendController` reenvía las rutas de Angular (`/app/pedidos/5`, `/app/login`…) a `index.html`, así recargar cualquier pantalla funciona.
- Angular llama a `/api` en el mismo origen: no hace falta CORS ni proxy.

El resultado es un único archivo (`target/sistema-gestion-pedidos.war`) que se ejecuta en cualquier equipo con Java 21+.

### Perfil de producción

```powershell
$env:DB_URL="jdbc:postgresql://servidor:5432/pedidos"
$env:DB_USER="pedidos"; $env:DB_PASSWORD="..."
$env:JWT_SECRET="una-clave-larga-de-al-menos-32-bytes"
$env:ADMIN_PASSWORD="..."; $env:VENTAS_PASSWORD="..."; $env:CONSULTA_PASSWORD="..."
java -jar target\sistema-gestion-pedidos.war --spring.profiles.active=prod,postgres
```

El perfil `prod` exige estas variables, desactiva los datos de ejemplo y marca la cookie de sesión como segura (requiere HTTPS).

### PostgreSQL opcional

Se incluyen el driver, el perfil `postgres`, el esquema de referencia `database/postgresql.sql` y `compose.yaml`. Con Docker:

```powershell
docker compose up -d
.\mvnw.cmd spring-boot:run "-Dspring-boot.run.profiles=postgres"
```

Las verificaciones de esta entrega se hicieron con H2 en disco. El perfil PostgreSQL queda preparado, pero no se ejecutó contra un servidor PostgreSQL.

## 11. Decisiones técnicas

| Decisión | Motivo |
| --- | --- |
| JWT sin sesión para la API, sesión + CSRF para JSP/JSF | La API la consumen Angular y Postman sin cookies; los formularios clásicos necesitan sesión y CSRF. Dos cadenas de Spring Security separan ambos mundos |
| Bloqueos pesimistas ordenados por ID al confirmar | Evitan vender dos veces el mismo stock y reducen interbloqueos entre pedidos simultáneos |
| Total calculado en el servidor con `BigDecimal` | Evita errores de redondeo y que el cliente envíe un total manipulado |
| DTO en lugar de entidades en la API | Desacopla el contrato JSON del modelo JPA y evita exponer relaciones o campos internos |
| `ClienteDao` con adaptadores JPA y JDBC | Cumplir ambos requisitos de la rúbrica sin duplicar reglas de negocio |
| Formato de error único (`ApiError`) | Angular muestra cualquier error con un solo componente y asocia los 400 a sus campos |
| Validación en Angular y en el backend | Angular da respuesta inmediata; el backend es la fuente de verdad y protege la API ante cualquier cliente |
| Bloqueo de login en memoria (3 intentos / 30 s) | Simple y suficiente para una instancia; respuesta estándar 429 «Too Many Requests» |
| JWT en `sessionStorage` | Se borra al cerrar la pestaña y no se envía automáticamente como una cookie |
| Angular standalone con señales y carga diferida | Menos código repetido, cambios de pantalla eficientes y paquetes pequeños por pantalla |
| Despliegue en un solo WAR | Docker no estaba disponible; un único `java -jar` es reproducible en cualquier equipo con Java |
| H2 en disco por defecto, PostgreSQL por perfil | Ejecutar sin instalar nada y poder pasar a una base de servidor sin tocar el código |

## 12. Evidencias

| Archivo | Contenido |
| --- | --- |
| `docs/evidencias/VERIFICACION.md` | Verificación del backend, JSP/JSF y Postman (avance 2) |
| `docs/evidencias/VERIFICACION-ANGULAR.md` | Flujo end-to-end desde Angular hasta la base de datos, con consultas H2 |
| `docs/evidencias/VERIFICACION-FINAL.md` | Verificación de la entrega final: despliegue, pruebas, Postman y demo |
| `docs/evidencias/angular/` | Capturas del flujo completo y de cada error HTTP |
| `docs/evidencias/Postman-resumen.json` | Resumen de la última ejecución con Newman |
| `docs/evidencias/ServiceTest.txt`, `ApiIntegrationTest.txt` | Reportes JUnit |

## 13. Guion de la demo final

1. **Despliegue:** ejecutar `desplegar.cmd` y abrir http://localhost:8080/app/.
2. **Seguridad:** fallar 3 veces con `admin` → aviso de intentos restantes → bloqueo 429 con cuenta regresiva. Entrar con `ventas` para mostrar que el bloqueo es por usuario.
3. **Roles:** como `ventas`, ver que no hay botones de eliminar; abrir `/app/productos/nuevo` → página 403.
4. **Catálogo:** como `admin`, crear un producto con datos inválidos (errores por campo) y luego válido; repetir el SKU → 409.
5. **Pedido:** crear un borrador con dos productos, uno con más cantidad que el stock → confirmar → 409 y el pedido sigue en borrador (rollback).
6. **Confirmación:** editar la cantidad, confirmar y ver el stock descontado; cancelar y ver el stock devuelto.
7. **Errores:** página «Errores HTTP» con los cinco casos. Buscar `' OR '1'='1` en productos → lista vacía (inyección SQL bloqueada).
8. **Pruebas:** `.\mvnw.cmd test` (80), `npm test` (25) y Newman (56 solicitudes / 139 comprobaciones).
9. **Código:** `SecurityConfig`, `LoginAttemptService`, `PedidoService.confirmar` (`@Transactional`), `ApiExceptionHandler`, `auth.interceptor.ts`.

## 14. Limitaciones y trabajo futuro

- Los usuarios están definidos en memoria y no se administran desde pantalla; el siguiente paso sería una tabla de usuarios con contraseñas BCrypt.
- El contador del bloqueo de login vive en memoria: se reinicia al reiniciar el servidor y no se comparte entre varias instancias (se resolvería con la base de datos o Redis).
- No hay token de renovación: tras 30 minutos hay que volver a iniciar sesión.
- PostgreSQL y Docker quedaron preparados pero no verificados en esta entrega.
- No se integró facturación electrónica ni consulta de RUC en SUNAT.

Referencias: [Spring Boot y JSP](https://docs.spring.io/spring-boot/3.5/reference/web/servlet.html#web.servlet.embedded-container.jsp-limitations) · [JoinFaces](https://docs.joinfaces.org/current/reference/) · [Spring Security JWT](https://docs.spring.io/spring-security/reference/servlet/oauth2/resource-server/jwt.html) · [Angular](https://angular.dev).
