# Plan de TaxiHN

Neon PostgreSQL y Neon Auth sustituyen a Supabase por decisión del propietario. Desarrollo y ejecución con Node.js/npm, **sin Docker**. Idioma español, HNL y America/Tegucigalpa.

## Entrega local

- [x] Fase 1: estructura modular Next.js, esquema relacional, cinco migraciones aplicadas, restricciones, RLS, seed ficticio, arquitectura, ER y conexión Neon.
- [x] Fase 2, implementación: registro, acceso, recuperación/restablecimiento, cierre, perfil, roles, cuentas desactivables y sesiones. Acceso, registro, restauración, permisos y cierre comprobados; entrega de correo real pendiente.
- [x] Fase 3, implementación: conductores, vinculación de cuentas/unidades, vehículos y documentos, cuentas/clientes, tarifas, zonas, cargos, marca y auditoría. CRUD de vehículos y tarifas comprobado; ampliación de cobertura de regresión de gestión pendiente antes del piloto.
- [x] Fase 4: mapa móvil, permiso de ubicación, referencias, ruta real, cobertura, cotización guardada, tarifa visible, direcciones frecuentes y solicitudes idempotentes. Solicitud desde mapa y persistencia comprobadas. Geocodificador por nombre implementado y pendiente de configurar proveedor.
- [x] Fase 5: disponibilidad, ofertas, aceptación/rechazo, navegación externa, máquina de estados, ingresos y ubicación con permiso en primer plano. Flujo de estados, pago y vencimiento comprobados. Ubicación GPS en Android físico pendiente.
- [x] Fase 6: solicitudes de varios canales, clientes ocasionales, despacho, asignación manual, reasignación, proximidad elegible y actualizaciones SSE. Aislamiento por usuario, concurrencia y eventos comprobados.
- [x] Fase 7, implementación: efectivo, transferencias, verificación, comisión guardada, reportes, CSV, cierre, notificaciones y calificaciones. Servicio completado, comisión, transferencia, CSV y calificación comprobados. Conciliación con operación real pendiente.
- [ ] Fase 8 completa: controles locales disponibles; falta desplegar en un entorno piloto y completar las verificaciones externas descritas abajo.

## Criterios de aceptación críticos

- [x] Una solicitud confirmada persiste en PostgreSQL, se recupera desde otro rol y no se duplica al repetir la clave idempotente.
- [x] Dos asignaciones simultáneas producen un éxito y un conflicto; no generan dos conductores activos.
- [x] El conductor solo recibe sus servicios y no puede completar antes de iniciar ni aceptar una oferta vencida.
- [x] El mantenimiento devuelve ofertas vencidas a pendiente y libera al conductor.
- [x] Un cliente no consulta ni cancela viajes de otro, ni ve sus pagos o ubicaciones.
- [x] Tarifas y mutaciones de otros sitios se rechazan cuando no hay permiso.
- [x] El viaje completado guarda un único pago y el reparto suma exactamente su importe.
- [x] Sesión restaurada al recargar y API protegida después del cierre de sesión.
- [x] Pantallas de administración y cliente revisadas a 390 px; mapa carga teselas reales y ruta antes de confirmar.
- [x] Eventos de PostgreSQL llegan al navegador mediante SSE autenticado.

## Controles

- [x] Unitarias: 10 pruebas aprobadas.
- [x] TypeScript sin errores.
- [x] ESLint sin errores ni advertencias.
- [x] Compilación de producción aprobada.
- [x] Batería E2E final conjunta: 6 pruebas aprobadas en Chromium contra la compilación de producción y Neon (1,2 minutos).

## Antes de un piloto con datos reales

- [ ] Seleccionar y configurar geocodificador, rutas y teselas adecuados para operación comercial.
- [ ] Configurar correo de producción en Neon Auth y comprobar recuperación en un buzón real.
- [ ] Verificar instalación PWA, permisos GPS, pausa y reanudación en Android físico.
- [ ] Elegir destino de despliegue, rama de producción, dominios permitidos, cuentas reales y supervisión del mantenimiento.
- [ ] Ejecutar prueba de carga y ampliar regresión de cierres, administración y filtros con el volumen esperado.
- [ ] Confirmar tarifas, comisiones, cobertura, cancelaciones, horarios y retención con la empresa.

No se presenta esta entrega como sistema comercial desplegado. Los datos son ficticios y las pruebas se ejecutan sobre Neon real. Fotos y logotipo usan URL HTTPS; subida de archivos no incluida. No se promete rastreo continuo en segundo plano.

