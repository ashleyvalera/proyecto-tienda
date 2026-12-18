# Lanzamiento de La casita de Mathi

## Validación en dev

1. Integrar los PR #1 a #4 en dev. Revisar que el despliegue de prueba corresponde al último commit y que main sigue apuntando a la versión publicada.
2. Valery debe confirmar el proyecto Supabase de pruebas y el de producción. Verificar el esquema real con la guía de administración, respaldar la base antes de aplicar cambios y autorizar al responsable por UUID. Nunca ejecutar los datos de ejemplo sobre un catálogo real.
3. Configurar PUBLIC_SUPABASE_URL y PUBLIC_SUPABASE_ANON_KEY con la URL y la clave pública del entorno respectivo. Mantener las claves privilegiadas fuera del navegador y del repositorio.
4. Configurar PUBLIC_SITE_URL con el origen HTTPS definitivo, sin rutas. Vercel debe exponer VERCEL_ENV. Los cambios de variables requieren recompilar. Preview conserva noindex aunque se indique el dominio público.
5. Verificar dirección, horarios, precios, moneda, teléfono y las fotos de la lista de la fase 3. Registrar existencias antes de confirmar pedidos.
6. Probar desde un celular el catálogo, el carrito con mica y una consulta de prueba. Con el encargado, verificar el registro único en Supabase, el texto y destino de WhatsApp, el descuento de stock al confirmar y la devolución al cancelar. Comprobar que una cuenta sin permisos no pueda consultar los pedidos.
7. Revisar la pantalla de error de catálogo y la conservación del carrito sin red. Comprobar que el panel y la página 404 tengan noindex.

## Comprobaciones reproducibles

- Usar Node 24 y pnpm 10. Ejecutar `pnpm install --frozen-lockfile` y `pnpm test`. Se revisan los tipos, la compilación, el HTML, los metadatos, el mapa del sitio y las imágenes locales.
- Para probar el diseño con las cuatro fases y datos de ejemplo, iniciar `pnpm dev --host 127.0.0.1 --port 4151` sin variables de Supabase. Ejecutar `python tests/mobile.py` con Playwright y Chromium. El modo de demostración de la fase 1 solo está disponible en desarrollo.
- Para probar pedidos y administración sin enviar mensajes, usar las variables ficticias indicadas en la guía del panel. Servir la compilación en los puertos 4139 y 4140 y ejecutar `python tests/storefront.py` y `python tests/admin-ui.py`.
- Ejecutar `pnpm check:release` sobre la compilación candidata con configuración de producción. Este control comprueba los archivos generados, no la conectividad ni los permisos de Supabase. Debe fallar sobre una vista previa.

## Producción

Tras validar dev, revisar el PR de dev a main y publicar con autorización. Confirmar la URL final y el contenido de /robots.txt y /sitemap.xml. Solo se incluyen inicio y catálogo. La indexación se habilita al compilar con VERCEL_ENV=production, dominio configurado y variables públicas de Supabase válidas en formato. No se generan enlaces individuales de productos.

Comprobar en el dominio publicado la tarjeta al compartir, la respuesta 404 para una ruta inexistente y el catálogo real. Enviar el mapa del sitio desde la cuenta propietaria de Search Console. Medir el rendimiento en un móvil real. La reducción de imágenes locales no incluye las fotos remotas de Storage.

## Si hay un problema

Si falla la compra, se muestran datos de ejemplo o se detecta un problema de acceso, detener la promoción. Si ya se publicó, restaurar el despliegue anterior compatible desde Vercel. Revisar por separado las migraciones con la responsable de Supabase y conciliar pedidos y reservas antes de reabrir. El cambio de despliegue web no revierte la base de datos.
