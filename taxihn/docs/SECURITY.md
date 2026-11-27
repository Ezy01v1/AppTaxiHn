# Seguridad y privacidad

- Neon Auth gestiona credenciales, recuperación y sesiones mediante su SDK oficial. La aplicación vuelve a consultar el estado activo y el rol en PostgreSQL para cada operación.
- El registro público siempre crea un cliente. Solo administrador puede cambiar roles, y no puede quitarse su propio acceso desde la aplicación.
- Protección de páginas y autorización independiente de cada API. Cliente solo accede a sus servicios; conductor solo a los que tiene asignados. La ausencia de acceso se representa como registro no encontrado.
- Consultas SQL parametrizadas. Validaciones Zod. Origen de mutaciones limitado al mismo sitio. Rate limiting persistido en PostgreSQL.
- RLS en perfiles, conductores, vehículos, viajes, cotizaciones, pagos, direcciones, posiciones, historial, incidencias, auditoría, zonas, cargos y cierres. La transacción establece rol y contexto local, evitando reutilizar identidad entre conexiones agrupadas.
- Las credenciales de PostgreSQL son privadas y no usan prefijo NEXT_PUBLIC. Migraciones y tareas internas necesitan propietario; el navegador nunca consulta PostgreSQL directamente.
- Bloqueos de filas, índices únicos parciales, idempotencia y un pago único por viaje. Historial y auditoría se confirman con la operación.
- La clave de idempotencia no sustituye la autorización; solo se devuelve un viaje que el usuario ya puede consultar.
- Ubicación compartida con permiso explícito, disponibilidad operativa y página visible; pausa al ocultar. Ubicación visible por dos minutos, retención máxima operativa de 24 horas con mantenimiento activo. Al desconectar se elimina de inmediato.
- SSE emite señales sin datos personales después de comprobar acceso. Cada renovación comprueba sesión y cada heartbeat verifica cuenta activa y rol.
- CSV neutraliza fórmulas. Encabezados HTTP previenen sniffing y enmarcado, y limitan geolocalización al mismo origen.
- El service worker no cachea APIs, HTML autenticado ni comprobantes de pago. Una pantalla sin red nunca confirma solicitudes no enviadas.
- Fotos y logotipo aceptan URL HTTPS. No existe subida de archivos en esta versión; no se afirma validar archivos que la app no recibe.

## Operación

Ejecutar mantenimiento cada 30 segundos con `npm run jobs:watch`, o invocar `npm run jobs:once` desde el ejecutor de tareas de la infraestructura. Sin el proceso, las posiciones viejas dejan de mostrarse igualmente a los dos minutos, pero la eliminación física y devolución automática de ofertas esperan su próxima ejecución.

Las pruebas automatizadas usan datos ficticios y cuentas `.example`. No publicar sus credenciales ni habilitarlas en producción. Crear una rama/entorno distinto para datos reales, configurar SMTP y probar recuperación en un buzón controlado por la empresa.

La retención de viajes, pagos, auditoría y cuentas debe definirse con la empresa antes de recibir datos personales reales. No se borran documentos financieros automáticamente. Las direcciones de origen/destino se conservan como parte del servicio; las posiciones operativas no se acumulan en un historial de rastreo.
