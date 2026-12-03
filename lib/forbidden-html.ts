/**
 * Respuesta 403 que se devuelve desde el proxy.
 * Se mantiene como HTML estático porque el proxy no puede renderizar componentes React.
 */
export const FORBIDDEN_HTML = `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Acceso denegado | BioSignal</title>
    <style>
      :root { color-scheme: light; }
      body { margin: 0; font-family: ui-sans-serif, system-ui, sans-serif; color: #14201f; background: #fff; }
      main { max-width: 42rem; margin: 0 auto; padding: 4rem 1.25rem; }
      p.eyebrow { color: #0b5c56; font-size: .875rem; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; }
      h1 { font-size: 2rem; margin: .75rem 0; }
      p { color: #4b5f5b; line-height: 1.6; }
      nav { display: flex; flex-wrap: wrap; gap: .75rem; margin-top: 2rem; }
      a { border-radius: .5rem; padding: .5rem 1rem; font-weight: 600; text-decoration: none; }
      a.primary { background: #0f766e; color: #fff; }
      a.secondary { border: 1px solid #d4e0dd; color: #0b5c56; }
    </style>
  </head>
  <body>
    <main>
      <p class="eyebrow">Error 403</p>
      <h1>Acceso denegado</h1>
      <p>Tu perfil no tiene permisos para ver esta sección. Cerrá sesión e ingresá con el usuario Administrador de demostración para realizar tareas de gestión.</p>
      <nav aria-label="Accesos">
        <a class="primary" href="/catalog">Ir al catálogo</a>
        <a class="secondary" href="/">Volver al inicio</a>
      </nav>
    </main>
  </body>
</html>
`;
