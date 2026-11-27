<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Desarrollo TaxiHN

- No usar Docker ni contenedores: Node.js/npm y PostgreSQL remoto en Neon.
- Mantener PLAN.md actualizado con resultados comprobados y pendientes.
- Nunca añadir secretos a Git ni exponerlos al navegador.
- Autorizar cada lectura y mutación en el servidor; verificar la cuenta activa.
- Los usuarios nuevos siempre son clientes. Solo administrador cambia roles.
- Validar con Zod; usar centavos enteros en cálculos y numeric en PostgreSQL.
- Cambiar viajes con bloqueo transaccional, historial y restricciones únicas.
- No simular persistencia, pagos, ubicación ni envío de notificaciones.
- Identificar flota y tarifas ficticias. Ubicación solo con permiso operativo.
- Ejecutar npm test, npm run test:e2e, npm run lint, npm run typecheck y npm run build al cerrar una fase.
- Backend en src/lib, migraciones versionadas en db/migrations, UI en src/components.
