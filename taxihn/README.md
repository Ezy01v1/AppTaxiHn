# TaxiHN

Plataforma funcional de pruebas para una empresa de taxis en Honduras. Next.js 16, React, TypeScript, Tailwind, componentes con el patrón shadcn/ui, Lucide, PostgreSQL en Neon y Neon Auth. **Sin Docker ni contenedores.**

## Ejecutar

Requiere Node.js 24 LTS y npm. En este equipo `.env.local` ya contiene la configuración de Neon y `.test-users.json` las credenciales aleatorias de prueba. Ambos están excluidos de Git.

```powershell
cd E:\ProyectosProgramDisc4\AppTaxisUber\taxihn
npm ci
npm run dev
```

Abrir [TaxiHN local](http://localhost:3000). En otra terminal ejecutar `npm run jobs:watch`: revisa las ofertas vencidas y limpia ubicaciones cada 30 segundos. `npm run jobs:once` ejecuta una sola revisión.

Para una instalación nueva, copiar `.env.example` a `.env.local`, configurar Neon Auth y PostgreSQL y ejecutar:

```powershell
npm run db:migrate
npm run db:seed
npm run db:users
```

No sobrescribir el archivo de entorno ya configurado. El proyecto de pruebas se llama `taxihn-pruebas`, rama `desarrollo`, base `taxihn`.

## Cuentas de prueba

Abrir `.test-users.json` localmente para consultar las contraseñas. No se publican en el código ni en este documento.

| Correo                       | Rol                           |
| ---------------------------- | ----------------------------- |
| administrador@taxihn.example | Administrador                 |
| operador@taxihn.example      | Operador                      |
| conductor@taxihn.example     | Conductor, vinculado a HN-001 |
| cliente@taxihn.example       | Cliente                       |

`npm run db:users` crea cuentas faltantes y no cambia contraseñas existentes. Nombres, teléfonos, placas, tarifas y servicios generados por pruebas son ficticios. Los correos `.example` no reciben mensajes.

## Funciones

- Registro, acceso, recuperación y restablecimiento, perfil y cierre de sesión con Neon Auth.
- Cuatro roles, permisos en API y RLS para registros privados.
- Cliente: mapa Leaflet/OSM, ubicación autorizada, puntos y referencias, rutas OSRM, cotizaciones guardadas, direcciones frecuentes, solicitudes idempotentes, historial y calificaciones.
- Conductor: disponibilidad, ofertas, aceptar/rechazar, navegación externa, estados, importe final, ganancias e historial. Comparte ubicación con permiso, únicamente con disponibilidad operativa y pantalla visible.
- Operador: solicitudes por app, llamada, WhatsApp o presencial, clientes ocasionales, asignación, reasignación y conductor elegible más cercano con ubicación reciente.
- Administrador: conductores, cuentas, vehículos, tarifas, zonas circulares, precios fijos entre zonas, cargos autorizados, marca, teléfono, horarios informativos, comisiones y cancelaciones.
- Pagos en efectivo y transferencias verificadas manualmente, reparto de ingresos, cierres diarios, reportes, CSV, auditoría e incidencias.
- Eventos PostgreSQL por SSE con control de acceso y recuperación por sondeo cada 15 segundos. Este canal no se presenta como Neon Realtime.
- Manifest PWA y pantalla sin conexión. No se almacenan solicitudes privadas en caché ni se simula un envío sin red.

## Variables

| Variable                | Uso                                                                       |
| ----------------------- | ------------------------------------------------------------------------- |
| DATABASE_URL            | Neon agrupada para consultas y transacciones, solo servidor               |
| DIRECT_DATABASE_URL     | Conexión directa para migraciones y LISTEN                                |
| NEON_AUTH_BASE_URL      | URL del proveedor Better Auth en Neon                                     |
| NEON_AUTH_COOKIE_SECRET | Secreto aleatorio de al menos 32 caracteres por entorno                   |
| APP_ORIGIN              | Origen, por ejemplo http://localhost:3000                                 |
| ROUTING_BASE_URL        | Proveedor OSRM; por defecto servidor público de demostración              |
| GEOCODING_BASE_URL      | Proveedor de búsqueda compatible con Nominatim elegido por el propietario |

La búsqueda por nombre está implementada pero no tiene proveedor configurado. El mapa y las referencias manuales permiten continuar sin él. El formulario informa esta situación. No existe autocompletado automático. Para Nominatim se limita a una búsqueda global por segundo y se cachean resultados. Antes de elegir el servidor público, revisar su [política de uso](https://operations.osmfoundation.org/policies/nominatim/), que exige identificación, atribución y límites y restringe ciertos usos. No enviar datos personales en búsquedas.

OSRM público se utiliza para pruebas. Antes de operar comercialmente, elegir proveedores de rutas y teselas con capacidad y condiciones adecuadas. Si falla una ruta, la app muestra el error; no inventa una distancia.

## Recorrido de prueba

1. Cliente: completar el teléfono en Mi perfil; seleccionar origen y destino en Tegucigalpa, editar referencias, calcular tarifa y confirmar.
2. Operador: abrir Despacho y asignar el viaje a Carlos Mejía / HN-001.
3. Conductor: aceptar, confirmar en camino, llegada, inicio y finalización; confirmar importe.
4. Administrador: verificar la transferencia, si corresponde; consultar ingresos y reportes.
5. Cliente: consultar el historial y calificar el servicio.

Usar perfiles de navegador o ventanas privadas independientes para mantener varias cuentas abiertas a la vez.

## Calidad

```powershell
npm test
npm run lint
npm run typecheck
npm run build
npm run start
# En otra terminal:
npx playwright install chromium
npm run test:e2e
```

E2E escribe servicios ficticios reales en Neon y conserva su historial. Ejecutar únicamente en pruebas. Las capturas y trazas se guardan en `test-results/`, excluido de Git.

Consultar [arquitectura y modelo](ARCHITECTURE.md), [API](docs/API.md), [despliegue](docs/DEPLOYMENT.md), [seguridad](docs/SECURITY.md) y [plan](PLAN.md).
