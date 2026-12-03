# Vista previa de diseño (navegador)

Renderiza las **pantallas y la navegación reales** en el navegador con datos de ejemplo, para
revisar el diseño sin teléfono. Solo para desarrollo: no forma parte de la app.

- `metro.config.js`: con `PREVIEW=1`, cada módulo de `src/viewmodels/` que tenga un archivo con el
  mismo nombre en `preview/mocks/` se reemplaza por ese archivo.
- Los mocks están tipados con el tipo de retorno de los ViewModels reales
  (`typeof Real.useXxxViewModel`): si un ViewModel cambia, la vista previa deja de compilar.
- `preview/mocks/fixtures.ts`: una carnicería de ejemplo; las cifras pasan por los cálculos reales.

## Usar
```bash
PREVIEW=1 npx expo start --web
```
Parámetros en la URL: `?role=dueno|bodega|caja`, `?login=1`, `?locked=1`, `?offline=1`, `?empty=1`.

Comprobar tipos de los mocks:
```bash
npx tsc --noEmit -p preview/tsconfig.json
```

Nota: en web los degradados (`experimental_backgroundImage`) se ven como color sólido y los
títulos grandes de iOS como títulos normales; en el teléfono se ven completos.
