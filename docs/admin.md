# Administración de La casita de Mathi

El panel se abre en `/admin/`. Usa una sesión de Supabase Auth por pestaña y requiere una cuenta incluida en `store_admins`. La autorización efectiva depende de las políticas de PostgreSQL. No hay registro de administradores desde la web.

## Activación en pruebas

1. Usa un proyecto de Supabase de pruebas. Para una instalación nueva ejecuta `supabase/schema.sql` y, si necesitas ejemplos, `supabase/seed.sql`. No vuelvas a ejecutar esos archivos sobre una instalación existente.
2. Verifica las políticas existentes, incluidas las de Storage. El script parte del esquema original del repositorio y presupone que el bucket `mathi-products` no existe. Aplica una sola vez `supabase/migrations/202612180001_admin.sql` desde el editor SQL. La migración usa una transacción.
3. Crea una cuenta con correo y contraseña en Authentication. Comprueba su identidad y ejecuta esta consulta desde el editor SQL con su UUID real.

```sql
insert into public.store_admins(user_id) values ('<UUID>'::uuid);
```

4. Configura `PUBLIC_SUPABASE_URL` y `PUBLIC_SUPABASE_ANON_KEY` para Preview. Usa la clave pública del mismo proyecto. Vuelve a compilar. No incluyas claves privilegiadas en la web.
5. Prueba el acceso con una cuenta sin permisos y luego con la autorizada. Registra las unidades disponibles y verifica una carga de imagen, una compra de prueba y una cancelación. Para probar el catálogo dinámico y el registro de pedidos, integra también el PR #1 en el entorno de pruebas.
6. Para revocar acceso, elimina la fila correspondiente de `public.store_admins`. Las nuevas operaciones dejarán de estar autorizadas. Cierra las sesiones activas del usuario en Auth.

## Reglas de operación

- La migración conserva la visibilidad previa. Una cantidad nula significa que falta contar el producto. El catálogo puede mostrarlo, pero el sistema bloquea la confirmación hasta que tenga unidades registradas. Cero lo retira de la venta. Ocultar un producto conserva su historial.
- Al confirmar se comprueban los artículos, cantidades, precios, mica y subtotal dentro de una transacción. El stock disponible se descuenta una vez. Completar conserva el descuento. Cancelar devuelve solo las reservas creadas por esta versión. Los pedidos históricos confirmados requieren conciliación manual.
- Para artículos sin precio, el personal coordina la cotización fuera del panel. El resumen excluye todos los pedidos con cotización. No acredita pagos bancarios.
- Las fotos del bucket son públicas. Usa solo fotos de productos. Una carga exitosa seguida de un fallo al guardar puede dejar una foto sin asociar.
- El panel carga los registros por lotes para calcular los totales en el navegador. Actualiza antes de operar. Un cambio de inventario concurrente obliga a recargar antes de guardar la edición.
- Los campos de inventario de productos visibles también están incluidos en la lectura pública del catálogo. Los pedidos y consultas requieren acceso administrativo para su lectura.

## Pruebas locales

Desde la raíz, con Node y pnpm instalados, ejecuta la prueba SQL aislada. PGlite simula los roles de Supabase, la identidad y las tablas de Storage.

```sh
tmp=$(mktemp -d)
npm install --prefix "$tmp" @electric-sql/pglite@0.6.3
cp tests/admin-db.mjs "$tmp/"
node "$tmp/admin-db.mjs"
```

Para probar el panel sin escribir en Supabase utiliza una compilación local con credenciales ficticias. La página de catálogo original puede tardar al intentar consultar el host de prueba durante la compilación.

```sh
pnpm install --frozen-lockfile
PUBLIC_SUPABASE_URL=https://mathi.invalid PUBLIC_SUPABASE_ANON_KEY=test-public-key-for-browser-only pnpm build
pnpm check
python -m http.server 4140 --bind 127.0.0.1 -d dist
```

En otra terminal ejecuta lo siguiente en un entorno virtual de Python.

```sh
python -m pip install playwright
python -m playwright install chromium
python tests/admin-ui.py
```
