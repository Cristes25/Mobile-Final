// Configuración de Metro. Por defecto es la de Expo sin cambios.
// Con PREVIEW=1 (solo para la vista previa web de diseño, ver preview/README.md)
// los ViewModels se reemplazan por datos de ejemplo: el app real nunca usa esto.
const fs = require('fs');
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

if (process.env.PREVIEW === '1') {
  const viewmodels = path.join(__dirname, 'src', 'viewmodels') + path.sep;
  const mocks = path.join(__dirname, 'preview', 'mocks');
  const upstream = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    const resolved = (upstream ?? context.resolveRequest)(context, moduleName, platform);
    if (resolved.type === 'sourceFile' && resolved.filePath.startsWith(viewmodels)) {
      const base = path.basename(resolved.filePath).replace(/\.(tsx?|jsx?)$/, '');
      for (const ext of ['.tsx', '.ts']) {
        const mock = path.join(mocks, base + ext);
        if (fs.existsSync(mock)) return { type: 'sourceFile', filePath: mock };
      }
    }
    return resolved;
  };
}

module.exports = config;
