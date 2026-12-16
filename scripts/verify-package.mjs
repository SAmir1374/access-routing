import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

const repoRoot = path.resolve(import.meta.dirname, '..');
const tmpBase = fs.mkdtempSync(path.join(os.tmpdir(), 'access-routing-consumer-'));

function cleanup() {
  fs.rmSync(tmpBase, { recursive: true, force: true });
}

try {
  // 1. Pack actual npm tarball
  const packDir = path.join(tmpBase, 'pack');
  const npmCacheDir = path.join(tmpBase, 'npm-cache');
  fs.mkdirSync(packDir, { recursive: true });
  fs.mkdirSync(npmCacheDir, { recursive: true });
  const tgzFilename = execFileSync('npm', ['pack', '--pack-destination', packDir], {
    cwd: repoRoot,
    encoding: 'utf8',
    env: {
      ...process.env,
      npm_config_cache: npmCacheDir,
    },
  })
    .trim()
    .split('\n')
    .pop();

  assert.ok(tgzFilename, 'npm pack must produce a .tgz filename');
  const tgzPath = path.join(packDir, tgzFilename);

  // 2. Verify no forbidden files in tarball
  const tarList = execFileSync('tar', ['-tzf', tgzPath], { encoding: 'utf8' })
    .trim()
    .split('\n');
  for (const forbidden of ['vite.svg', 'index.html', '.tgz', 'tests/', 'examples/']) {
    assert.equal(
      tarList.some((entry) => entry.includes(forbidden)),
      false,
      `Tarball must not contain ${forbidden}`
    );
  }
  assert.ok(tarList.includes('package/dist/index.d.ts'), 'Tarball must include dist/index.d.ts');
  assert.ok(tarList.includes('package/README.md'), 'Tarball must include README.md');
  assert.ok(tarList.includes('package/CHANGELOG.md'), 'Tarball must include CHANGELOG.md');

  // 3. Extract tarball into temporary consumer fixture
  const consumerDir = path.join(tmpBase, 'consumer');
  const consumerNodeModules = path.join(consumerDir, 'node_modules');
  const pkgTargetDir = path.join(consumerNodeModules, 'access-routing');
  fs.mkdirSync(pkgTargetDir, { recursive: true });
  execFileSync('tar', ['-xzf', tgzPath, '--strip-components=1', '-C', pkgTargetDir]);

  // Symlink peer dependencies and types from repoRoot/node_modules (offline-safe)
  const peerPackages = ['react', 'react-dom', 'react-router', 'cookie', 'set-cookie-parser'];
  for (const pkg of peerPackages) {
    const src = path.join(repoRoot, 'node_modules', pkg);
    const dest = path.join(consumerNodeModules, pkg);
    if (fs.existsSync(src)) {
      fs.symlinkSync(src, dest, 'dir');
    }
  }
  fs.mkdirSync(path.join(consumerNodeModules, '@types'), { recursive: true });
  for (const typePkg of ['react', 'react-dom']) {
    const src = path.join(repoRoot, 'node_modules', '@types', typePkg);
    const dest = path.join(consumerNodeModules, '@types', typePkg);
    if (fs.existsSync(src)) {
      fs.symlinkSync(src, dest, 'dir');
    }
  }

  // 4. Verify zero unresolved '@/' aliases in packed .d.ts files
  const dtsFiles = [];
  function collectDts(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) collectDts(full);
      else if (entry.name.endsWith('.d.ts')) dtsFiles.push(full);
    }
  }
  collectDts(path.join(pkgTargetDir, 'dist'));
  assert.ok(dtsFiles.length > 0, 'Expected declaration files in packed dist');
  for (const dts of dtsFiles) {
    const content = fs.readFileSync(dts, 'utf8');
    assert.equal(content.includes('@/'), false, `Unresolved @/ alias found in ${dts}`);
  }

  // 5. Verify bundle externalization (React & React Router must NOT be bundled)
  const esBundle = fs.readFileSync(path.join(pkgTargetDir, 'dist', 'access-routing.es.js'), 'utf8');
  assert.equal(esBundle.includes('react-jsx-runtime.production'), false, 'react/jsx-runtime must be external');
  assert.equal(esBundle.includes('useViewTransitionState'), false, 'react-router must be external');

  // 6. Verify ESM & CommonJS imports from packed package
  const esmMod = await import(pathToFileURL(path.join(pkgTargetDir, 'dist', 'access-routing.es.js')).href);
  const requireFromConsumer = createRequire(path.join(consumerDir, 'package.json'));
  const cjsMod = requireFromConsumer('access-routing');

  const expectedRuntimeExports = [
    'AccessProvider',
    'AccessRoutingProvider',
    'RootRouter',
    'PageTitleWrapper',
    'useAccessRouting',
    'useAccessAuth',
    'useAccessContext',
    'useAccessNavigate',
    'useAccessParams',
    'evaluateRouteAccess',
    'filterAccessibleRoutes',
    'normalizeAuthState',
    'createUnauthenticatedState',
    'normalizeRouteRule',
    'validateRouteConfig',
    'sanitizeRedirectPath',
    'findMatchedRouteBranch',
    'isPathMatching',
    'resolveNavigationDecision',
  ];

  for (const sym of expectedRuntimeExports) {
    assert.equal(typeof esmMod[sym], 'function', `ESM export ${sym} must be a function`);
    assert.equal(typeof cjsMod[sym], 'function', `CJS export ${sym} must be a function`);
  }

  // 7. Create consumer TypeScript fixture & verify Editor Capabilities via TS Language Service
  fs.writeFileSync(
    path.join(consumerDir, 'package.json'),
    JSON.stringify({ name: 'consumer-fixture', private: true, type: 'module' }, null, 2)
  );

  const validConsumerPath = path.join(consumerDir, 'consumer.tsx');
  const validConsumerCode = `import {
  AccessProvider,
  AccessRoutingProvider,
  RootRouter,
  evaluateRouteAccess,
  filterAccessibleRoutes,
  resolveNavigationDecision,
  useAccessParams,
  useAccessRouting,
  type AccessAuthState,
  type RouteItemType,
} from 'access-routing';

const Home = () => <div>Home</div>;

const routes: readonly RouteItemType[] = [
  {
    path: '/',
    pageComponents: Home,
    isPublic: true,
    pageTitle: 'Home',
  },
];

const customRoutes = [
  { path: '/', isPublic: true, customOrder: 1 },
  { path: '/admin', isPublic: false, roles: ['admin'], customOrder: 2 },
] as const;

const auth: AccessAuthState = {
  isAuthenticated: true,
  roles: ['admin'],
  groupRoles: [],
};

const filtered = filterAccessibleRoutes(customRoutes, auth);
const firstOrder = filtered[0]?.customOrder;

const evalRes = evaluateRouteAccess({ isPublic: false, roles: ['admin'] }, auth);
const navDecision = resolveNavigationDecision({
  pathname: '/admin',
  auth,
  allRoutes: routes,
});

function ConsumerView() {
  const { allowedRoutes, allowRouter } = useAccessRouting();
  const params = useAccessParams<{ userId: string }>();
  return (
    <AccessProvider routes={routes} auth={auth}>
      <span>{allowedRoutes.length + allowRouter.length}</span>
      <span>{params.userId}</span>
      <RootRouter />
    </AccessProvider>
  );
}

function LegacyConsumerView() {
  return (
    <AccessRoutingProvider routes={routes} auth={auth}>
      <RootRouter />
    </AccessRoutingProvider>
  );
}

const routeObj: RouteItemType = {
  path: '/test',
  pageComponents: Home,
  
};

export { ConsumerView, LegacyConsumerView, evalRes, firstOrder, navDecision, routeObj };
`;

  const invalidConsumerPath = path.join(consumerDir, 'invalid.tsx');
  const invalidConsumerCode = `import { AccessProvider, type RouteItemType } from 'access-routing';

const Home = () => <div />;
const badRoute: RouteItemType = {
  path: '/bad',
  pageComponents: Home,
  nonExistentRouteProp: 123,
};

export function BadApp() {
  return (
    <AccessProvider routes={[badRoute]} unknownProviderProp="nope">
      <div />
    </AccessProvider>
  );
}
`;

  fs.writeFileSync(validConsumerPath, validConsumerCode);
  fs.writeFileSync(invalidConsumerPath, invalidConsumerCode);

  const exampleFiles = fs
    .readdirSync(path.join(repoRoot, 'examples'))
    .filter((f) => f.endsWith('.tsx'))
    .map((f) => {
      const dest = path.join(consumerDir, f);
      const srcContent = fs.readFileSync(path.join(repoRoot, 'examples', f), 'utf8');
      fs.writeFileSync(dest, srcContent);
      return [dest, srcContent];
    });

  const compilerOptions = {
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.Bundler,
    jsx: ts.JsxEmit.ReactJSX,
    strict: true,
    skipLibCheck: true,
    noEmit: true,
    baseUrl: consumerDir,
  };

  const files = new Map([
    [validConsumerPath, validConsumerCode],
    [invalidConsumerPath, invalidConsumerCode],
    ...exampleFiles,
  ]);

  const serviceHost = {
    getScriptFileNames: () => Array.from(files.keys()),
    getScriptVersion: () => '1',
    getScriptSnapshot: (fileName) => {
      if (files.has(fileName)) return ts.ScriptSnapshot.fromString(files.get(fileName));
      if (fs.existsSync(fileName)) return ts.ScriptSnapshot.fromString(fs.readFileSync(fileName, 'utf8'));
      return undefined;
    },
    getCurrentDirectory: () => consumerDir,
    getCompilationSettings: () => compilerOptions,
    getDefaultLibFileName: (opts) => ts.getDefaultLibFilePath(opts),
    fileExists: ts.sys.fileExists,
    readFile: ts.sys.readFile,
    readDirectory: ts.sys.readDirectory,
    directoryExists: ts.sys.directoryExists,
    getDirectories: ts.sys.getDirectories,
  };

  const ls = ts.createLanguageService(serviceHost, ts.createDocumentRegistry());

  // 7a. Import Resolution check
  const resolved = ts.resolveModuleName('access-routing', validConsumerPath, compilerOptions, ts.sys);
  assert.ok(
    resolved.resolvedModule?.resolvedFileName.endsWith(
      path.join('node_modules', 'access-routing', 'dist', 'index.d.ts')
    ),
    `Expected import resolution to packed index.d.ts, got ${resolved.resolvedModule?.resolvedFileName}`
  );

  // 7b. Semantic diagnostics on valid consumer and all README examples (must be 0 errors!)
  for (const checkPath of [validConsumerPath, ...exampleFiles.map(([p]) => p)]) {
    const diags = ls.getSemanticDiagnostics(checkPath);
    assert.equal(
      diags.length,
      0,
      `Expected 0 semantic errors in ${path.basename(checkPath)}, got: ${diags
        .map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'))
        .join('; ')}`
    );
  }

  // 7c. Invalid Property Detection on invalid.tsx (must fail TS compilation!)
  const invalidDiagnostics = ls.getSemanticDiagnostics(invalidConsumerPath);
  const invalidMessages = invalidDiagnostics.map((d) =>
    ts.flattenDiagnosticMessageText(d.messageText, '\n')
  );
  assert.ok(
    invalidMessages.some((m) => m.includes('nonExistentRouteProp')),
    'Expected TS error for invalid RouteItemType property'
  );
  assert.ok(
    invalidMessages.some((m) => m.includes('unknownProviderProp')),
    'Expected TS error for invalid AccessProvider prop'
  );

  // 7d. Deprecated API Warnings (TS6385)
  const suggestions = ls.getSuggestionDiagnostics(validConsumerPath);
  assert.ok(
    suggestions.some((d) => d.code === 6385),
    'Expected @deprecated suggestion diagnostics (code 6385) for AccessRoutingProvider / allowRouter'
  );

  // 7e. Auto Completion inside RouteItemType object literal
  const blankRouteMarker = '  pageComponents: Home,\n  ';
  const markerIdx = validConsumerCode.lastIndexOf(blankRouteMarker);
  assert.ok(markerIdx !== -1, 'Marker must exist');
  const completionOffset = markerIdx + blankRouteMarker.length;
  const completions = ls.getCompletionsAtPosition(validConsumerPath, completionOffset, {});
  const completionNames = new Set(completions?.entries.map((e) => e.name) ?? []);
  for (const expectedProp of ['isPublic', 'roles', 'groupRoles', 'permissions', 'pageTitle']) {
    assert.ok(
      completionNames.has(expectedProp),
      `Expected completion entry "${expectedProp}", got sample: ${Array.from(completionNames).slice(0, 20).join(', ')}`
    );
  }

  // 7f. Hover Documentation (QuickInfo)
  const accessProviderPos = validConsumerCode.indexOf('AccessProvider routes={routes}');
  const quickInfo = ls.getQuickInfoAtPosition(validConsumerPath, accessProviderPos);
  const docText = ts.displayPartsToString(quickInfo?.documentation ?? []);
  assert.ok(
    docText.includes('Reactive React Context provider'),
    `Expected JSDoc hover documentation for AccessProvider, got: "${docText}"`
  );

  // 7g. Generic Type Inference check on `firstOrder` & `params.userId`
  const firstOrderPos = validConsumerCode.indexOf('firstOrder =');
  const firstOrderInfo = ls.getQuickInfoAtPosition(validConsumerPath, firstOrderPos);
  const firstOrderDisplay = ts.displayPartsToString(firstOrderInfo?.displayParts ?? []);
  assert.ok(
    firstOrderDisplay.includes('1 | 2') || firstOrderDisplay.includes('number'),
    `Expected generic type inference on firstOrder, got: "${firstOrderDisplay}"`
  );

  // 7h. Function Signature Help on `evaluateRouteAccess`
  const sigCallPos = validConsumerCode.indexOf('evaluateRouteAccess({ isPublic') + 'evaluateRouteAccess('.length;
  const sigHelp = ls.getSignatureHelpItems(validConsumerPath, sigCallPos, {});
  assert.ok(sigHelp && sigHelp.items.length > 0, 'Expected SignatureHelp items for evaluateRouteAccess');
  const paramNames = sigHelp.items[0].parameters.map((p) =>
    ts.displayPartsToString(p.name ? [{ text: p.name, kind: 'parameterName' }] : p.displayParts)
  );
  assert.ok(
    paramNames.some((n) => n.includes('rule')) && paramNames.some((n) => n.includes('authState')),
    `Expected rule & authState parameters in signature help, got: ${paramNames.join(', ')}`
  );

  console.log(
    JSON.stringify(
      {
        tarball: tgzFilename,
        dtsFilesChecked: dtsFiles.length,
        esBundleBytes: Buffer.byteLength(esBundle),
        esmAndCjsVerified: expectedRuntimeExports.length,
        editorChecks: {
          importResolution: true,
          autoCompletion: ['isPublic', 'roles', 'groupRoles', 'permissions', 'pageTitle'],
          hoverDocumentation: true,
          signatureHelp: true,
          genericInference: firstOrderDisplay,
          invalidPropertyErrorsDetected: invalidMessages.length,
          deprecatedWarningsDetected: suggestions.filter((d) => d.code === 6385).length,
        },
      },
      null,
      2
    )
  );
} finally {
  cleanup();
}
