import path from 'node:path';
import { Config } from '@remotion/cli/config';

Config.setVideoImageFormat('jpeg');
Config.setOverwriteOutput(true);
Config.setChromiumDisableWebSecurity(true);

Config.overrideWebpackConfig((currentConfiguration) => {
  const rootDir = process.cwd();
  const shimCanvas = path.resolve(rootDir, 'src/shim/napi-canvas.ts');
  const shimNode = path.resolve(rootDir, 'src/shim/node-stubs.ts');
  const engineCanvas = path.resolve(rootDir, '../skill/film-studio/engine/lib/canvas.mjs');

  return {
    ...currentConfiguration,
    resolve: {
      ...currentConfiguration.resolve,
      extensions: [
        '.ts',
        '.tsx',
        '.mjs',
        '.js',
        '.jsx',
        '.json',
        ...(currentConfiguration.resolve?.extensions ?? []),
      ],
      alias: {
        ...currentConfiguration.resolve?.alias,
        '@napi-rs/canvas': shimCanvas,
        [engineCanvas]: shimCanvas,
        'node:fs': shimNode,
        fs: shimNode,
        'node:path': shimNode,
        path: shimNode,
        'node:url': shimNode,
        url: shimNode,
        'node:os': shimNode,
        os: shimNode,
        'node:module': shimNode,
        module: shimNode,
      },
    },
    plugins: [
      ...(currentConfiguration.plugins ?? []),
      {
        apply(compiler) {
          compiler.hooks.normalModuleFactory.tap('RemotionFilmStudioShim', (nmf) => {
            nmf.hooks.beforeResolve.tap('RemotionFilmStudioShim', (resolveData) => {
              if (!resolveData || !resolveData.request) return;
              if (resolveData.request.startsWith('node:')) {
                resolveData.request = resolveData.request.slice(5);
              }
              if (resolveData.request.endsWith('engine/lib/canvas.mjs')) {
                resolveData.request = shimCanvas;
              }
            });
          });
        },
      },
    ],
    module: {
      ...currentConfiguration.module,
      rules: [
        ...(currentConfiguration.module?.rules ?? []),
        {
          test: /\.m?js$/,
          resolve: {
            fullySpecified: false,
          },
        },
      ],
    },
  };
});
