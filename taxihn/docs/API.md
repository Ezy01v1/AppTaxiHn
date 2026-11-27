# API TaxiHN

Rutas operativas: sesión válida Neon Auth, cuenta activa y autorización por registro. El navegador no decide su identidad ni rol. Respuestas privadas: `Cache-Control: no-store`.

| Método y ruta                           | Función                                               |
| --------------------------------------- | ----------------------------------------------------- |
| GET/POST/PUT/PATCH/DELETE `/api/auth/*` | Proxy oficial SDK Neon Auth                           |
| GET `/api/data?page=0`                  | Hasta 50 viajes, pagos, datos autorizados y agregados |
| POST `/api/quote`                       | Ruta, cobertura, tarifa y cotización de 10 minutos    |
| POST `/api/command`                     | Mutación validada y transaccional                     |
| GET `/api/trip/:uuid`                   | Historial e incidencias autorizadas                   |
| GET `/api/live`                         | SSE de señales autorizadas                            |
| GET `/api/geocode?q=...`                | Búsqueda explícita en proveedor configurado           |
| GET `/api/export`                       | CSV, hasta 10.000 viajes; solo staff                  |

Cotización:

```json
{
  "origin": {
    "lat": 14.103,
    "lng": -87.203,
    "label": "Barrio Centro, frente al parque"
  },
  "destination": {
    "lat": 14.099,
    "lng": -87.184,
    "label": "Boulevard Morazán, entrada principal"
  },
  "additionalCharges": []
}
```

Devuelve `id`, `amount`, `distance_km`, `duration_min`, `geometry` GeoJSON y `expires_at`. PostgreSQL `numeric` se serializa como cadena. No se confía en importes del cliente.

Comando con `Content-Type: application/json` y `Origin` del mismo sitio:

```json
{
  "action": "trip.create",
  "data": {
    "quoteId": "UUID",
    "idempotencyKey": "UUID",
    "customerName": "Nombre",
    "phone": "+50499990000",
    "paymentMethod": "efectivo",
    "channel": "aplicacion",
    "notes": "Portón azul"
  }
}
```

| Acción              | Autorización        | Campos de data                                                                |
| ------------------- | ------------------- | ----------------------------------------------------------------------------- |
| trip.create         | Cliente o staff     | Cotización, clave idempotente, nombre, teléfono, método, canal, notas         |
| trip.assign         | Staff               | id, driverId                                                                  |
| trip.autoassign     | Staff               | id                                                                            |
| trip.status         | Rol y propiedad     | id, status, reason, amount al completar                                       |
| driver.save         | Administrador       | Nombre, teléfono, licencia/vencimiento, vehículo, cuenta, foto HTTPS opcional |
| driver.toggle       | Administrador       | id, active                                                                    |
| driver.availability | Conductor           | availability: conectado/desconectado                                          |
| driver.location     | Conductor operativo | lat, lng                                                                      |
| vehicle.save        | Administrador       | Unidad, placa, marca, modelo, año, color, capacidad, vencimientos             |
| vehicle.status      | Administrador       | id, status                                                                    |
| vehicle.documents   | Administrador       | id, documents_expire, insurance_expire                                        |
| profile.save        | Usuario autenticado | name, phone                                                                   |
| customer.update     | Administrador       | id, active, role; no permite cambiarse a sí mismo                             |
| pricing.save        | Administrador       | base, per_km, minimum, night_surcharge, night_start, night_end                |
| settings.save       | Administrador       | name, phone, color, commission_percent, cancellation_minutes                  |
| settings.brand      | Administrador       | logo_url, operating_hours                                                     |
| zone.save           | Administrador       | id opcional, name, lat, lng, radius_km, active                                |
| zonefare.save       | Administrador       | origin_zone, destination_zone, amount                                         |
| zonefare.delete     | Administrador       | id                                                                            |
| charge.save         | Administrador       | label, amount                                                                 |
| charge.toggle       | Administrador       | id, active                                                                    |
| payment.verify      | Administrador       | id                                                                            |
| closing.create      | Administrador       | day YYYY-MM-DD; día anterior sin pendientes ni transferencias por verificar   |
| rating.save         | Cliente propietario | id de viaje, score 1–5, comment opcional                                      |
| incident.create     | Usuario con acceso  | id del viaje, description                                                     |
| address.save        | Usuario autenticado | label, address, lat, lng                                                      |
| address.delete      | Propietario         | id                                                                            |
| notifications.read  | Usuario autenticado | Objeto vacío                                                                  |

Esquemas exactos: `src/lib/domain.ts` y validadores de comandos. Respuestas: 400 validación; 401 sin sesión; 403 rol/origen no permitido; 404 registro inaccesible/inexistente; 409 estado, duplicación, conductor ocupado o cotización vencida; 429 límite. Errores internos no revelan consultas ni credenciales.

Cotizaciones y mutaciones: máximo 60 solicitudes por usuario por minuto, persistido en PostgreSQL. La autenticación conserva los límites del proveedor. CSV escapa comillas y neutraliza prefijos de fórmulas.
