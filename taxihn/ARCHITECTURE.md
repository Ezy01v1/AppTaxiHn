# Arquitectura TaxiHN

## Decisiones

Una aplicación Next.js App Router, separando UI, dominio, acceso a datos y servicios externos. Cliente y conductor priorizan móvil; operador y administrador tienen barra lateral. Cada API comprueba sesión, cuenta activa, rol y propiedad del registro independientemente de la protección de páginas.

Neon sustituye a Supabase por instrucción del propietario. PostgreSQL aporta transacciones; Neon Auth administra contraseñas y sesiones. No se usa Docker.

Las operaciones usan `SET LOCAL ROLE taxihn_app` y contexto de usuario dentro de una transacción. El propietario de PostgreSQL se reserva para migraciones, creación inicial de perfiles, límites y mantenimiento. Su URL nunca llega al navegador. El rol de aplicación no inicia sesión ni actualiza roles de perfiles directamente.

```mermaid
flowchart LR
  Cliente[Cliente PWA] --> Next[Next.js: UI y API]
  Conductor[Conductor PWA] --> Next
  Operador[Operador] --> Next
  Admin[Administrador] --> Next
  Next --> Auth[Neon Auth]
  Next --> Validacion[Zod y autorización]
  Validacion --> Dominio[Tarifas y estados]
  Dominio --> Tx[Transacciones y RLS]
  Tx --> PG[(PostgreSQL en Neon)]
  PG --> Eventos[LISTEN / NOTIFY]
  Eventos --> SSE[SSE con autorización]
  SSE --> Cliente
  SSE --> Conductor
  SSE --> Operador
  Next --> Rutas[Proveedor OSRM]
  Next --> Geo[Geocodificador configurable]
  Jobs[Mantenimiento Node.js] --> PG
```

## Integridad

Transiciones: pendiente, asignado, aceptado, en camino, en origen, en curso y completado. Alternativos: cancelado, rechazado y expirado. Rechazo o vencimiento de oferta libera al conductor y devuelve el servicio a pendiente. Ofertas: dos minutos; su liberación automática requiere mantenimiento. Incluso sin ese proceso no se permite aceptar una oferta vencida.

Las transiciones bloquean el viaje con `FOR UPDATE`, verifican autorización y guardan historial con responsable, fecha y motivo. Índices únicos parciales impiden dos viajes activos para un mismo conductor o cliente. Completar crea un único pago en la misma transacción.

Dinero en `numeric(12,2)` y cálculos con redondeo a centavos enteros. Las cotizaciones conservan reglas, cargos, tarifa fija y comisión en una instantánea. Confirmación con cotización vigente del usuario y clave idempotente UUID. No se acepta el importe calculado por el navegador como autoridad.

## Modelo entidad-relación

```mermaid
erDiagram
  roles ||--o{ profiles : define
  profiles ||--o| drivers : vincula
  profiles ||--o{ saved_addresses : guarda
  profiles ||--o{ quotes : cotiza
  profiles ||--o{ trips : solicita
  profiles ||--o{ notifications : recibe
  profiles ||--o{ audit_logs : realiza
  profiles ||--o{ daily_closings : cierra
  vehicles ||--o| drivers : unidad_actual
  vehicles ||--o{ vehicle_assignments : historial
  drivers ||--o{ vehicle_assignments : utiliza
  drivers ||--o| driver_locations : posicion
  drivers ||--o{ trips : atiende
  quotes ||--o| trips : confirma
  trips ||--o{ trip_assignments : ofertas
  drivers ||--o{ trip_assignments : recibe
  trips ||--o{ trip_status_history : registra
  trips ||--o| payments : pago
  trips ||--o| ratings : calificacion
  profiles ||--o{ ratings : califica
  trips ||--o{ incidents : incidencias
  service_zones ||--o{ zone_fares : origen_destino
  pricing_rules ||--o{ quotes : instantanea
  additional_charges ||--o{ quotes : instantanea
  company_settings ||--o{ trips : operacion
```

Reglas, cargos y configuración se conservan por instantánea JSON; las últimas tres relaciones del diagrama son conceptuales. Un viaje telefónico puede no tener cuenta: guarda nombre y teléfono. El MVP tiene un rol principal por cuenta: `profiles.role` con FK a `roles` sustituye a `user_roles`. `profiles` representa también clientes y evita duplicar `customers`. Las comisiones se guardan en el pago y evitan duplicar `commissions`. Estas decisiones simplifican el modelo sin perder la información del MVP.

`vehicle_assignments` conserva cambios de unidad. Cuentas, conductores y vehículos se desactivan; no hay eliminación de viajes o pagos desde la interfaz.

## Actualizaciones y ubicación

Un listener PostgreSQL directo por proceso recibe cambios confirmados. El canal SSE comprueba con RLS si el usuario puede ver cada viaje o ubicación antes de emitir una señal sin datos privados. La UI vuelve a consultar su API. Las conexiones se renuevan cada 55 segundos; hay recuperación por sondeo cada 15 segundos.

Esto usa LISTEN/NOTIFY y SSE, no el producto Neon Realtime. Se conserva RLS. Requiere runtime Node.js con streaming y salida TCP.

Ubicación con permiso explícito y disponibilidad operativa. El navegador pausa `watchPosition` al ocultar la página; envíos como máximo cada 15 segundos. Cliente: solo conductor de su viaje activo. Staff: posiciones operativas recientes. API: omite posiciones de más de dos minutos. Mantenimiento: elimina posiciones de más de 24 horas o de conductores desconectados.

## Verificaciones externas

Pendientes antes de operación comercial: entrega de correo a buzones reales, instalación en Android físico, geocodificador y proveedores de rutas/teselas comerciales. Fotos y logotipo admiten URL HTTPS; no hay endpoint de subida de archivos. Sin tarjetas, chat avanzado, automatización WhatsApp, IA ni rastreo garantizado en segundo plano.
