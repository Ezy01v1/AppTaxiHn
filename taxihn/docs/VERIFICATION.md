# Verificación

Entorno de pruebas: proyecto Neon taxihn-pruebas, rama desarrollo, base taxihn; Node.js 24.15, Next.js 16.4.6, PostgreSQL 18.

## Pruebas automatizadas

- Unitarias: tarifa mínima, distancia, redondeo monetario, horarios nocturnos, transiciones válidas e inválidas, coordenadas y solicitudes incompletas.
- Chromium escritorio/móvil: acceso real, restauración de sesión, dashboard de datos reales, pantalla de conductores a 390 px sin desbordamiento de página y cierre de sesión.
- Flujo API/Neon: cliente cotiza, crea, reintenta idempotentemente, operador asigna, conductor acepta y avanza, pago y comisión se guardan, administrador verifica transferencia, cliente califica y operador exporta CSV.
- Seguridad: cliente sin permisos de tarifas, petición de origen ajeno rechazada, dos clientes aislados mediante RLS, intento de cancelar viaje ajeno rechazado y dos asignaciones simultáneas producen exactamente un éxito.
- Tiempo real: conexión SSE autenticada recibe señal después de insertar un viaje confirmado en PostgreSQL.

Resultados de los últimos controles y tareas pendientes se mantienen en PLAN.md. Las pruebas escriben servicios ficticios que permanecen identificados en el historial de pruebas.

## Límites de la evidencia

No se ha validado entrega a un buzón real, instalación física en Android, carga concurrente de flota comercial ni despliegue remoto. La búsqueda geocodificada depende de un proveedor sin configurar; selección por mapa y cálculo de ruta sí funcionan. El worker de mantenimiento debe estar ejecutándose para comprobar expiración automática y retención de 24 horas en operación continua.

Última batería conjunta: 10 pruebas unitarias y 6 E2E aprobadas. ESLint y TypeScript sin errores; build de producción completado. Las seis E2E incluyen solicitud móvil desde mapa, vencimiento con mantenimiento, administración, sesión móvil/escritorio, flujo de viaje y seguridad/concurrencia/SSE.
