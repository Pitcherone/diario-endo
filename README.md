# Diario Endo

App sencilla para el móvil que ayuda a llevar el día a día con endometriosis en el camino hacia una FIV:

- **Hoy:** día de ciclo, suplementos con un toque, agua, el entreno del día y las comidas.
- **Registro:** dolor y zonas, regla, digestión, energía, ánimo, sueño y tomas de analgésico.
- **Comida:** foto del plato analizada con la IA gratuita de Google (Gemini), comprobación del plato completo (hidrato, proteína, grasa y verdura) y favoritos.
- **Entreno:** una hora diaria en casa, piscina o caminando, sin impacto, que sube de nivel poco a poco y pasa a sesión suave si hay mucho dolor, regla abundante o "me dolió".
- **Más:** analíticas, ajustes, copia de seguridad y recordatorios para Google Calendar.

**Privacidad:** todos los datos se guardan solo en el móvil (en el navegador). No hay servidor ni cuentas. Las fotos de comida solo se envían a Google si pones tu clave de Gemini.

> Esta app no da consejo médico. Las dudas sobre medicación, suplementos y ejercicio durante la FIV, con la clínica.

## Instalar en Android

1. Abre la dirección de la app en **Chrome**.
2. Menú ⋮ → **Añadir a pantalla de inicio** → **Instalar**.
3. Ábrela desde el icono. Funciona también sin conexión (salvo el análisis de fotos).
4. La primera vez, pulsa **Cargar datos iniciales** y elige el archivo `datos-iniciales.json` que te hayan pasado, o **Empezar sin datos**.

## Clave gratuita de Gemini (para las fotos)

1. Entra en <https://aistudio.google.com/apikey> con tu cuenta de Google.
2. Pulsa **Create API key** y cópiala.
3. En la app: **Más → Ajustes → IA para las fotos** y pégala.

El plan gratuito tiene un límite diario. Si se acaba, apunta la comida a mano o usa un favorito.

## Copias de seguridad

Como los datos solo están en el móvil, si se borra Chrome o cambias de teléfono se pierden. Una vez por semana:

- **Más → Hacer copia ahora** → elige Google Drive (o envíatela por correo).
- Para recuperarla: **Más → Restaurar una copia**.

## Recordatorios

**Más → Descargar calendario** y ábrelo con Google Calendar. Crea avisos para los suplementos, el entreno (17:15), el registro (21:30) y la copia del domingo. Si cambias horarios, vuelve a descargarlo.

## Para desarrollo

```bash
npm install
npm run dev     # servidor local
npm test        # tests
npm run build   # versión de producción en dist/
```

Se publica sola en GitHub Pages con cada cambio en `main` (Settings → Pages → Source: GitHub Actions).
