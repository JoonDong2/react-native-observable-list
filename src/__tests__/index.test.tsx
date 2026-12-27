// 패키지가 내보내는 API와, TypeScript가 이 패키지의 타입 선언을 찾는지 검증하는 테스트
import ts from 'typescript';
import * as api from '../index';

test('the default export contains everything that is exported by name', () => {
  const { default: defaultExport, ...namedExports } = api;
  expect(defaultExport).toEqual(namedExports);
});

describe('type declarations', () => {
  const root = '/app/node_modules/react-native-observable-list';
  const packageJson = JSON.stringify(require('../../package.json'));
  // What an app sees after the build, reduced to the files that matter here.
  const installedFiles = [
    `${root}/package.json`,
    `${root}/lib/commonjs/index.js`,
    `${root}/lib/module/index.js`,
    `${root}/lib/typescript/commonjs/src/index.d.ts`,
    `${root}/lib/typescript/module/src/index.d.ts`,
  ];

  test.each([
    // Reads `types` and `main`. Expo SDK 51 still uses it in its base config.
    ['node', ts.ModuleResolutionKind.Node10, 'commonjs'],
    // Reads `exports`. The React Native template uses it.
    ['bundler', ts.ModuleResolutionKind.Bundler, 'module'],
  ])('are found with "%s" resolution', (_name, moduleResolution, output) => {
    const { resolvedModule } = ts.resolveModuleName(
      'react-native-observable-list',
      '/app/App.tsx',
      { moduleResolution, module: ts.ModuleKind.ESNext, allowJs: true },
      {
        fileExists: (path) => installedFiles.includes(path),
        readFile: (path) =>
          path === `${root}/package.json` ? packageJson : undefined,
      }
    );

    expect(resolvedModule?.resolvedFileName).toBe(
      `${root}/lib/typescript/${output}/src/index.d.ts`
    );
  });

  // An app that emits declarations cannot refer to modules inside the package.
  test('of an exported observed list do not import an internal module', () => {
    const source = `
      import type { FC } from 'react';
      import { FlatList, type FlatListProps } from 'react-native';
      import { observe } from './index';
      declare const Feed: FC<FlatListProps<string>>;
      export const ObservableFlatList = observe(FlatList);
      export const ObservableFeed = observe(Feed);
    `;
    const options: ts.CompilerOptions = {
      declaration: true,
      emitDeclarationOnly: true,
      esModuleInterop: true,
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      target: ts.ScriptTarget.ESNext,
      types: [],
    };
    const host = ts.createCompilerHost(options);
    const fileName = `${host.getCurrentDirectory()}/src/app.ts`;
    const { getSourceFile } = host;
    host.getSourceFile = (name, ...rest) =>
      name === fileName
        ? ts.createSourceFile(name, source, ts.ScriptTarget.ESNext)
        : getSourceFile(name, ...rest);
    const program = ts.createProgram([fileName], options, host);

    let declarations = '';
    program.emit(program.getSourceFile(fileName), (_name, text) => {
      declarations = text;
    });
    expect(declarations).toContain('ObservableFlatList: typeof FlatList');
    expect(declarations).toContain('ObservableFeed: FC<FlatListProps<string>>');
    expect(declarations).not.toContain('import("./');
  });
});
