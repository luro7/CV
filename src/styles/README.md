# Estilos del portfolio

Copiá los archivos del paquete en la raíz del repositorio respetando sus rutas. Usá Node 20 o superior. Ejecutá npm run check y npm test antes de publicar. El comando npm run build genera dist para Cloudflare Pages.

## Dónde editar

- base.css define colores, ancho, espaciado y encabezados en ambos temas.
- navigation.css controla la barra superior y los botones.
- home.css controla la portada. La ilustración está en public/assets/flow.svg.
- experience.css controla la trayectoria y las empresas.
- expertise.css controla el contenedor de aptitudes.
- projects.css controla el fondo y las tarjetas de proyectos.
- education.css controla formación, idiomas y certificaciones.

Los cambios de contenido siguen en content/site.json y content/locales/es.json. Para cambiar el HTML, buscá la plantilla correspondiente en src/templates/sections.

## Cómo extender

Registrá cada módulo nuevo en screen dentro de scripts/styles.mjs. Limitá sus selectores a la sección que corresponde. Para estilos compartidos usá base.css. El compilador genera dist/css/site.css sin dependencias adicionales. No edites dist.

Los estilos previos de public/css se conservan en la capa foundation para impresión, componentes interactivos y reglas que todavía no migraron. Si un componente requiere una modificación interna, revisá su hoja original. Evitá usar !important. Las reglas nuevas solo se aplican en pantalla.

Después de compilar, revisá ambas rutas / y /es/ en modo claro y oscuro, el menú a 800 y 801 px, la navegación con teclado y la impresión en A4.
