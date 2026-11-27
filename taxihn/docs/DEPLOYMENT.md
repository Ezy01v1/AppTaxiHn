# Instalación y despliegue sin Docker

## Local

Node.js 24 LTS, npm y conexión de red a Neon. Ejecutar `npm ci`, configurar `.env.local`, aplicar migraciones y datos de pruebas. `npm run dev` inicia la app. `npm run jobs:watch` mantiene ofertas y retención en otro proceso Node.js.

Para ejecución local compilada: `npm run build`, después `npm run start`. No iniciar build y dev simultáneamente sobre el mismo directorio de salida.

## Vercel

1. Guardar el código en un repositorio privado, excluyendo `.env.local`, `.test-users.json`, capturas y trazas. Si el repositorio contiene la carpeta padre, seleccionar `taxihn` como Root Directory.
2. Crear el proyecto Next.js en el equipo Vercel elegido por el propietario. Instalación `npm ci`, build `npm run build`. Crear primero un despliegue Preview.
3. Configurar variables privadas por entorno: DATABASE_URL agrupada, DIRECT_DATABASE_URL directa, NEON_AUTH_BASE_URL, NEON_AUTH_COOKIE_SECRET, APP_ORIGIN y proveedor de rutas. Configurar GEOCODING_BASE_URL solo tras elegir un proveedor adecuado.
4. Registrar el origen HTTPS exacto del Preview en Neon Auth; permitir localhost únicamente para desarrollo. Usar la rama Neon de pruebas para Preview. Producción necesita su propia rama/base y cuentas, sin seed ficticio.
5. Aplicar migraciones desde un entorno autorizado con conexión directa antes de enviar tráfico a esa versión. Las migraciones son versionadas y transaccionales; no se ejecutan automáticamente en cada build.
6. SSE usa Node.js, conexiones TCP y duración máxima declarada de 60 segundos; el navegador se reconecta cada 55 segundos. Comprobar en el entorno elegido streaming, límites y consumo de conexiones. El sondeo de recuperación sigue funcionando si el canal se interrumpe.
7. Ejecutar el mantenimiento con un proceso Node.js supervisado o un ejecutor de tareas de la infraestructura que invoque `npm run jobs:once` con frecuencia suficiente. No ejecutar `jobs:watch` dentro de una función HTTP. En un host Node persistente puede usarse un servicio del sistema, sin contenedores.
8. Configurar SMTP de producción en Neon Auth, correo de soporte, proveedores de mapas/rutas y marca. Verificar registro, inicio/cierre, sesión restaurada y recuperación real.
9. Probar en Android físico la instalación PWA, permisos de ubicación, suspensión/reanudación y pérdida de conexión. Revisar cuentas y permisos con datos ficticios antes de incorporar clientes reales.

Este repositorio no declara un despliegue remoto realizado. La creación del proyecto de pruebas Neon y las migraciones sí están ejecutadas; la aplicación se valida localmente.

Referencias oficiales: [Next.js](https://nextjs.org/docs/app/getting-started/deploying), [Vercel Deployments](https://vercel.com/docs/deployments), [variables de entorno](https://vercel.com/docs/environment-variables), [Neon Auth](https://neon.com/docs/auth/quick-start/nextjs-api-only).
