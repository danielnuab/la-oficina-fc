# La Oficina Fútbol Club

Web oficial y panel de asociados de **La Oficina Fútbol Club** (Yurimaguas, Loreto). ¡Somos la oficina del fútbol!

**Sitio:** https://laoficinafc.org.pe

## Qué incluye

- **Sitio público:** historia, hoja de ruta (3 pilares × 3 horizontes), proyecto Campus La Oficina con **maqueta 3D del estadio** (three.js, se descarga solo al llegar a esa sección), Junta Directiva 2025-2026 y enlaces a las normas internas.
- **Agenda:** el próximo evento con cuenta regresiva (botón para el calendario y para compartir por WhatsApp) y los **cumpleañeros del mes** entre los asociados activos.
- **Panel de asociados** (`#/ingresar`), con dos roles: administrador y asociado. No hay registro abierto: la cuenta del administrador viene en el código (solo la huella PBKDF2 de la clave) y las de los asociados las crea un administrador.
  - **Asistencia:** calendario de jornadas (lunes y viernes, retos, 11 vs 11 mensual y reuniones), pase de lista por orden de llegada con armado automático de equipos de 6 (normas 5, 6 y 18), foto oficial (norma 16) y alertas del reglamento: 3 ausencias en el mes, "APTO" sin asistir (norma 15), tardanzas, requisito de cumpleaños.
  - **Rifas:** talonarios por asociado, registro de ventas (vendido, cobrado, rendido al tesorero), ranking, avance hacia la meta del Campus, sorteo en vivo animado y acta del sorteo para imprimir.
  - **Reglamento** completo con buscador, **asociados** con accesos y **ajustes** con copia de seguridad.

## Dónde se guardan los datos

Por ahora el panel funciona en **modo local**: los datos se guardan en el navegador del dispositivo donde se registran (no en este repositorio). Descarga una copia de seguridad desde **Ajustes**. El siguiente paso es activar la sincronización en la nube para que todos entren desde su celular con los mismos datos.

## Editar textos

Los textos del club (historia, junta, normas), la lista de asociados (`LO.ASOCIADOS`: nombre, día y mes de cumpleaños, dorsal; nunca celulares, correos ni año de nacimiento) y los eventos (`LO.EVENTOS`) están en `js/contenido.js`.
