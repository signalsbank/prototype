# Guía de diseño — BioSignal

Guía visual del prototipo académico. El objetivo es una interfaz **simple,
formal y legible**, con **modo claro como única variante**. No se define tema
oscuro ni se detecta la preferencia del sistema.

## Principios

1. **Claridad:** cada pantalla tiene un propósito y una acción principal.
2. **Sobriedad:** sin decoración innecesaria, animaciones llamativas ni
   elementos lúdicos.
3. **Consistencia:** los mismos colores, espaciados y componentes en todo el
   prototipo.
4. **Accesibilidad:** contraste suficiente, foco visible, etiquetas y navegación
   por teclado.
5. **Honestidad:** la interfaz indica que es un prototipo y que los datos son
   sintéticos.

## Color

Paleta institucional sobria, definida en `app/globals.css`.

| Token | Valor | Uso |
| :--- | :--- | :--- |
| `--brand` | `#1f4e79` | Acciones principales, enlaces y foco |
| `--brand-dark` | `#173a5a` | Texto de marca y estados hover |
| `--brand-soft` | `#e9eff6` | Fondos de avisos y etiquetas |
| `--surface` | `#ffffff` | Fondo general y tarjetas |
| `--surface-alt` | `#f6f7f9` | Secciones secundarias |
| `--ink` | `#1f2933` | Texto principal |
| `--muted` | `#5c6773` | Texto secundario |
| `--line` | `#d8dee6` | Bordes y separadores |

Reglas:

- Usar únicamente la paleta anterior; no introducir colores nuevos sin
  justificación.
- El azul se reserva para acciones y enlaces. Los estados de error usan rojo
  (`red-700` / `red-50`).
- Mantener fondo blanco y texto oscuro; no usar fondos oscuros ni degradados.

## Tipografía

- Familia del sistema (`ui-sans-serif`, `system-ui`, `Segoe UI`, `Roboto`).
- Jerarquía: título de página `text-3xl` o `text-4xl`, secciones `text-xl` o
  `text-lg`, cuerpo `text-base`, texto auxiliar `text-sm`.
- Títulos en `font-semibold`; no usar mayúsculas sostenidas salvo en etiquetas
  cortas.
- Interlineado amplio (`leading-7`) en párrafos.
- Tratamiento formal: usar tercera persona o usted («Ingrese», «Consulte»,
  «La sesión expiró»). Evitar el voseo y las exclamaciones.

## Espaciado y estructura

- Escala de 4 px: `gap-2`, `p-4`, `p-6`, `py-12`, `py-16`.
- Ancho de lectura: `max-w-3xl`; ancho de página: `max-w-6xl`.
- Separación entre secciones: `mt-12` o `mt-16`.
- Radios discretos: `rounded-md` para controles y `rounded-lg` para tarjetas.
- Bordes de 1 px con `border-line`. Sin sombras salvo elevación puntual.

## Componentes

### Encabezado

- Fondo blanco, borde inferior y navegación textual.
- La marca incluye un ícono de señal y el nombre «BioSignal».
- La consulta pública se muestra siempre; el acceso a gestión aparece como
  «Ingresar» o con el usuario y rol activos.

### Botones

- Principal: fondo `brand`, texto blanco, `rounded-md`, hover `brand-dark`.
- Secundario: borde `line`, fondo transparente, hover `surface-alt`.
- Siempre indicar el estado deshabilitado y el texto de la acción.

### Tarjetas

- Fondo blanco o `surface-alt`, borde `line`, `rounded-lg`, `p-5`/`p-6`.
- Título, descripción breve y, si corresponde, un enlace de acción.
- Sin efectos de elevación ni desplazamientos al pasar el cursor.

### Formularios

- Etiqueta visible asociada al campo; no usar el placeholder como etiqueta.
- Ayuda o error debajo del campo, con `aria-describedby` cuando aplique.
- Foco visible con el color de marca.
- Un único botón principal por formulario.

### Catálogo y fichas

- Estructura de tabla o tarjetas con los metadatos esenciales.
- La información secundaria va en `text-muted`; los datos clave en `text-ink`.
- Estados vacíos y de error explícitos, sin mensajes técnicos internos.

## Accesibilidad mínima

- Contraste AA para texto y controles.
- Foco visible en todos los elementos interactivos.
- Enlace «Saltar al contenido principal» al inicio del layout.
- Navegación completa por teclado.
- Textos alternativos y `aria-label` en controles gráficos.
- No transmitir información únicamente por color.

## Contenido

- Español rioplatense con tratamiento formal.
- Mensajes breves, concretos y sin humor.
- Aclarar siempre que se trata de un prototipo académico con datos sintéticos.
- No presentar la herramienta como producto clínico ni certificado.
