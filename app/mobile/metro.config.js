// https://docs.expo.dev/guides/customizing-metro/
const { getDefaultConfig } = require('expo/metro-config');
const path = require('path');

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Añadir 'web' a las plataformas
config.resolver.platforms = [...(config.resolver.platforms ?? []), 'web'];

const rnWebEntry = path.resolve(__dirname, 'node_modules/react-native-web/dist/cjs/index.js');

// Shims para paquetes sin soporte web
const WEB_SHIMS = {
  'react-native-maps': path.resolve(__dirname, 'shims/react-native-maps.web.js'),
};

// resolveRequest intercepta TODOS los imports, incluyendo deep paths
// como react-native/Libraries/Renderer/... que extraNodeModules no captura
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web') {
    // Shims de paquetes sin soporte web
    if (WEB_SHIMS[moduleName]) {
      return { filePath: WEB_SHIMS[moduleName], type: 'sourceFile' };
    }
    if (moduleName === 'react-native') {
      return { filePath: rnWebEntry, type: 'sourceFile' };
    }
    // Deep imports de react-native (ej: react-native/Libraries/Renderer/...)
    // también se redirigen a react-native-web para evitar imports de módulos nativos
    if (moduleName.startsWith('react-native/')) {
      return { filePath: rnWebEntry, type: 'sourceFile' };
    }
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
