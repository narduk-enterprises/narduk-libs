import { NUXT_CLOUDFLARE_WORKFLOW_SHA } from '../src/workflow-pin.js'
import { spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Writable } from 'node:stream'
import { runInNewContext } from 'node:vm'

import * as prettier from 'prettier'
import ts from 'typescript'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as YAML from 'yaml'

import { DEPENDABOT_COOLDOWN_DAYS, DEPENDENCY_UPDATE_LIMITS } from '../src/dependency-policy.js'
import { BUILD_CI_MARKS_OUTPUT, BUILD_CI_REFUSES_DEPLOYED_BUILD } from '../src/ci-test-env.js'
import { buildGeneratedFiles, createNardukApp, PACKAGE_VERSIONS, runCli } from '../src/index.js'

/**
 * The block `narduk-app-tools` hands a new app, read by relative path rather
 * than imported.
 *
 * This generator must not depend on `narduk-app-tools` -- a published
 * `create-narduk-app` requires nothing at runtime -- and a development
 * dependency would not survive CI either, whose per-package gates run
 * `pnpm --filter <name>` without building a workspace sibling's `dist`. The
 * fixture is the pin instead: `narduk-app-tools`' own suite asserts it equals
 * `defaultDeploymentBlock()` and that `readDeploymentBlock` accepts it, so a
 * schema change cannot reach this assertion without going through that one.
 */
const CANONICAL_DEPLOYMENT_BLOCK = new URL(
  '../../narduk-app-tools/fixtures/default-deployment-block.json',
  import.meta.url,
)

/** True when `spec` (an exact pin) is at or above `minimum`. */
function atLeast(spec: string, minimum: string): boolean {
  const left = spec.split('.').map(Number)
  const right = minimum.split('.').map(Number)
  for (let index = 0; index < 3; index += 1) {
    if (left[index] !== right[index]) return left[index] > right[index]
  }
  return true
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

const tempDirectories: string[] = []

async function makeTempDirectory(): Promise<string> {
  const directory = await mkdtemp(join(tmpdir(), 'create-narduk-app-'))
  tempDirectories.push(directory)
  return directory
}

/** Runs the generated validate-manifests.mjs from `apps/web`, as pnpm would. */
function runValidateManifests(webDir: string) {
  return spawnSync(process.execPath, ['scripts/validate-manifests.mjs'], {
    cwd: webDir,
    encoding: 'utf8',
  })
}

function asFileMap(files: ReturnType<typeof buildGeneratedFiles>): Map<string, string> {
  return new Map(files.map((file) => [file.path, file.contents]))
}

function collectVersionedDependencies(manifest: Record<string, unknown>): Record<string, string> {
  return {
    ...(manifest.dependencies as Record<string, string>),
    ...(manifest.devDependencies as Record<string, string>),
  }
}

afterEach(async () => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  await Promise.all(
    tempDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })),
  )
})

describe('create-narduk-app generation contract', () => {
  it.each(['private', 'public'] as const)(
    'uses one supported Node runtime in %s apps',
    (visibility) => {
      const files = asFileMap(
        buildGeneratedFiles({
          appName: 'node-runtime',
          capabilities: [],
          visibility,
          targetDir: '/tmp/node-runtime',
        }),
      )
      const manifest = JSON.parse(files.get('package.json') ?? '{}')
      // `.node-version` is the declared source; `engines`/`volta` are the two
      // mirrors Volta and npm can read from nowhere else. No `.nvmrc`: see
      // ownership.ts NODE_SOURCE_FILE.
      expect(files.get('.node-version')?.trim()).toBe('24.21.0')
      expect(manifest.engines.node).toBe(files.get('.node-version')?.trim())
      expect(manifest.volta.node).toBe(manifest.engines.node)
      expect(files.has('.nvmrc')).toBe(false)
      // CI carries NO Node literal at all -- it points at the source instead.
      const workflow = YAML.parse(files.get('.github/workflows/ci.yml') ?? '')
      const withBlocks = Object.values(
        workflow.jobs as Record<
          string,
          {
            with?: Record<string, unknown>
            steps?: Array<{ with?: Record<string, unknown> }>
          }
        >,
      ).flatMap((job) => [job.with, ...(job.steps ?? []).map((step) => step.with)])
      const files_ = withBlocks.map((block) => block?.['node-version-file']).filter(Boolean)
      expect(files_.length).toBeGreaterThan(0)
      expect(files_.every((value) => value === '.node-version')).toBe(true)
      expect(withBlocks.some((block) => block?.['node-version'] !== undefined)).toBe(false)
    },
  )

  it.each([{ capability: [] }, { capability: ['seo'] }])(
    'includes the share-preview gate with capabilities $capability',
    ({ capability }) => {
      const files = asFileMap(
        buildGeneratedFiles({
          appName: 'shareable-app',
          capabilities: capability,
          targetDir: '/tmp/shareable-app',
          siteUrl: 'https://example.com',
        }),
      )
      const config = JSON.parse(files.get('apps/web/Config/social-previews.json') ?? '{}')
      const manifest = JSON.parse(files.get('apps/web/package.json') ?? '{}')
      // No hand-drawn source: the card renders from Config/brand.json.
      expect(config.defaultImage).toEqual(expect.objectContaining({ path: '/og.png' }))
      expect(config.defaultImage).not.toHaveProperty('source')
      expect(files.has('apps/web/public/og-source.svg')).toBe(false)
      expect(config.routes).toContainEqual({ source: 'index.vue', kind: 'default', paths: ['/'] })
      const brand = JSON.parse(files.get('apps/web/Config/brand.json') ?? '{}')
      expect(brand).toMatchObject({ schemaVersion: 1, name: 'Shareable App' })
      for (const script of [manifest.scripts.build, manifest.scripts['cf:build']]) {
        expect(script).toMatch(
          /^narduk-app assets generate --if-missing && narduk-app og:check && narduk-app assets check && nuxt build/u,
        )
      }
      expect(manifest.scripts['assets:check:live']).toBe('narduk-app assets check --live')
      const rootManifest = JSON.parse(files.get('package.json') ?? '{}')
      expect(rootManifest.scripts['assets:check:live']).toBe(
        'pnpm --filter web run assets:check:live',
      )
      if (!capability.includes('seo')) {
        const nuxtConfig = files.get('apps/web/nuxt.config.ts') ?? ''
        expect(nuxtConfig).toContain("import brand from './Config/brand.json'")
        expect(nuxtConfig).toContain(
          "content: 'themeColor' in brand && typeof brand.themeColor === 'string' ? brand.themeColor : brand.colors.primary, media: '(prefers-color-scheme: light)'",
        )
        expect(nuxtConfig).toContain(
          "content: brand.colors.ink, media: '(prefers-color-scheme: dark)'",
        )
      }
      expect(files.get('apps/web/tests/e2e/social-previews.spec.ts')).toContain(
        'checkSocialPreviews',
      )
      expect(files.get('apps/web/nuxt.config.ts')).toContain(
        capability.includes('seo') ? 'defaultOgImage' : 'og:image',
      )
    },
  )

  it('defaults the local siteUrl to 127.0.0.1, never localhost', () => {
    // narduk-libs: nuxt-site-config's validator flags a "localhost" hostname
    // and the stack can resolve `useSiteConfig().url` to a different host
    // than the literal siteUrl the generator wrote everywhere else. That
    // split made every unconfigured SEO scaffold's rendered `og:image` (from
    // narduk-seo's runtime `useSiteConfig()` fallback) mismatch the
    // `Config/social-previews.json` default the generator emitted from the
    // same siteUrl literal, and `social-previews.spec.ts`'s default-route
    // check failed with "Default route did not select defaultImage.path" on
    // every fresh --capabilities seo scaffold with no --site-url. This is a
    // static check on the generator's own output, not a repro of the runtime
    // resolution mismatch (that needs a live Nuxt server, which is what
    // `social-previews.spec.ts` proves in a generated app's own e2e run) --
    // it exists so a future default that reintroduces "localhost" fails here
    // instead of only downstream in every new app's CI.
    const files = asFileMap(
      buildGeneratedFiles({
        appName: 'local-default-app',
        capabilities: ['seo'],
        localPort: 4321,
        targetDir: '/tmp/local-default-app',
      }),
    )
    const nuxtConfig = files.get('apps/web/nuxt.config.ts') ?? ''
    const socialConfig = JSON.parse(files.get('apps/web/Config/social-previews.json') ?? '{}') as {
      siteUrl: string
    }
    const webPackage = JSON.parse(files.get('apps/web/package.json') ?? '{}') as {
      homepage: string
      narduk: { url: string }
    }
    expect(nuxtConfig).toContain("const siteUrl = 'http://127.0.0.1:4321'")
    expect(nuxtConfig).not.toContain('localhost')
    expect(socialConfig.siteUrl).toBe('http://127.0.0.1:4321')
    expect(webPackage.homepage).toBe('http://127.0.0.1:4321')
    expect(webPackage.narduk.url).toBe('http://127.0.0.1:4321')
  })

  it('produces byte-identical plans independent of target directory', () => {
    const options = {
      appName: 'harbor-notes',
      capabilities: ['mapkit', 'auth', 'seo', 'auth'],
      description: 'A harbor log.',
      displayName: 'Harbor Notes',
      localPort: 4310,
      noGit: true,
      productSpec: {
        audience: 'Boat crews',
        problem: 'Log observations quickly.',
      },
      siteUrl: 'https://harbor.example',
      targetDir: '/one/target',
      visibility: 'public' as const,
    }
    const first = asFileMap(buildGeneratedFiles(options))
    const second = asFileMap(buildGeneratedFiles({ ...options, targetDir: '/two/target' }))

    expect([...first.keys()]).toEqual([...second.keys()])
    expect(first).toEqual(second)
    expect(first.has('create-narduk-app-report.json')).toBe(false)
    expect(first.get('.github/workflows/ci.yml')).toContain('runs-on: ubuntu-24.04')
    expect([...first.values()].join('\n')).not.toContain('/one/target')
    expect([...first.values()].join('\n')).not.toContain('/two/target')
  })

  it.each([
    [{ WORKERS_CI_BRANCH: 'main' }, 'production'],
    [{ WORKERS_CI_BRANCH: 'feature/preview' }, 'preview'],
    [{ NARDUK_DEPLOY_TARGET: 'staging', WORKERS_CI_BRANCH: 'feature/preview' }, 'staging'],
    [{}, 'production'],
  ])('resolves a fresh app target without environment write-back (#1092): %j', (env, target) => {
    const files = asFileMap(
      buildGeneratedFiles({
        appName: 'preview-aware-app',
        capabilities: ['seo'],
        targetDir: '/tmp/preview-aware-app',
      }),
    )
    const config = files.get('apps/web/nuxt.config.ts') ?? ''
    expect(config).toContain(
      "process.env.NARDUK_DEPLOY_TARGET || (isBranchPreview ? 'preview' : 'production')",
    )
    expect(config).not.toContain('process.env.NARDUK_DEPLOY_TARGET ??=')
    const prelude = config.slice(
      config.indexOf('const buildBranch ='),
      config.indexOf('const isCloudflareBuild ='),
    )
    const environment = { ...env }
    expect(runInNewContext(prelude + '\ndeploymentTarget', { process: { env: environment } })).toBe(
      target,
    )
    expect(environment).toEqual(env)
    const [major, minor] = PACKAGE_VERSIONS['@narduk-enterprises/narduk-seo'].split('.').map(Number)
    expect((major ?? 0) > 2 || (major === 2 && (minor ?? 0) >= 8)).toBe(true)
    expect(config).not.toContain('hostAwareIndexing: true')
  })

  it('renders user-provided display text through Vue bindings', async () => {
    const files = asFileMap(
      buildGeneratedFiles({
        appName: 'escaped-copy',
        capabilities: ['seo'],
        description: 'R&D says <ship> & "sail".',
        displayName: 'Fish & <Ships> {{ crew }} learns </script> tags',
        noGit: true,
        targetDir: '/tmp/escaped-copy',
      }),
    )
    const page = files.get('apps/web/app/pages/index.vue') ?? ''

    expect(page).toContain('<h1>{{ displayName }}</h1>')
    expect(page).toContain('<p>{{ description }}</p>')
    expect(page).not.toContain('<h1>Fish & <Ships>')
    expect(page).not.toContain('learns </script> tags')
    expect(page).toContain('learns \\u003C/script> tags')
    expect(
      await prettier.check(page, {
        filepath: 'apps/web/app/pages/index.vue',
        semi: false,
        singleQuote: true,
      }),
    ).toBe(true)
  })

  it.each(['private', 'public'] as const)(
    'ignores Wrangler .dev.vars secrets in the generated %s .gitignore',
    (visibility) => {
      const files = asFileMap(
        buildGeneratedFiles({
          appName: 'gitignore-secrets',
          capabilities: [],
          noGit: true,
          targetDir: '/tmp/gitignore-secrets',
          visibility,
        }),
      )
      const gitignore = files.get('.gitignore') ?? ''
      expect(gitignore).toContain('.env\n')
      expect(gitignore).toContain('.env.*\n')
      expect(gitignore).toContain('!.env.example\n')
      expect(gitignore).toContain('.dev.vars\n')
      expect(gitignore).toContain('**/.dev.vars\n')
      expect(gitignore).toContain('.dev.vars.*\n')
      expect(gitignore).toContain('!.dev.vars.example\n')
    },
  )

  it.each(['private', 'public'] as const)(
    'ignores the directory foundation:check writes, in the generated %s .gitignore',
    (visibility) => {
      const files = asFileMap(
        buildGeneratedFiles({
          appName: 'gitignore-foundation-check',
          capabilities: [],
          noGit: true,
          targetDir: '/tmp/gitignore-foundation-check',
          visibility,
        }),
      )
      const manifest = JSON.parse(files.get('package.json') ?? '{}') as {
        scripts: Record<string, string>
      }
      // A cold scaffold's first local run left this directory untracked (#652).
      expect(manifest.scripts['foundation:check']).toContain('--json foundation-check/')
      expect(files.get('.gitignore')).toContain('\n/foundation-check/\n')
    },
  )

  it.each(['private', 'public'] as const)(
    'ignores .narduk/recovery and output/ at any depth in the generated %s .gitignore',
    (visibility) => {
      const files = asFileMap(
        buildGeneratedFiles({
          appName: 'gitignore-narduk-output',
          capabilities: [],
          noGit: true,
          targetDir: '/tmp/gitignore-narduk-output',
          visibility,
        }),
      )
      const gitignore = files.get('.gitignore') ?? ''
      // Unanchored: no embedded slash before the trailing one, so it matches
      // `apps/web/.narduk/recovery/` -- where narduk-app actually writes recovery
      // artifacts -- not just a root-level `.narduk` (narduk-libs#624).
      expect(gitignore).toContain('.narduk/\n')
      expect(gitignore).not.toContain('.narduk/recovery\n')
      // Where narduk-testkit writes visual-audit artifacts (narduk-libs#630).
      expect(gitignore).toContain('output\n')
    },
  )

  it('selects capabilities, keeps core implicit, and pins every manifest version', () => {
    const files = asFileMap(
      buildGeneratedFiles({
        appName: 'capability-check',
        capabilities: 'auth,seo,analytics,uploads,ai,mapkit,core',
        noGit: true,
        targetDir: '/tmp/capability-check',
      }),
    )
    const rootManifest = JSON.parse(files.get('package.json') ?? '') as Record<string, unknown>
    const webManifest = JSON.parse(files.get('apps/web/package.json') ?? '') as Record<
      string,
      unknown
    >
    const dependencies = collectVersionedDependencies(webManifest)
    expect(dependencies['@narduk-enterprises/narduk-logging']).toBe(
      PACKAGE_VERSIONS['@narduk-enterprises/narduk-logging'],
    )
    // @nuxt/icon must be an exact-pinned direct devDependency, not only a
    // transitive install pulled in by @nuxt/ui: see the moduleList()
    // regression coverage above for why (UNLOADABLE_DEPENDENCY build
    // failure this audit found and fixed).
    expect(dependencies['@nuxt/icon']).toBe(PACKAGE_VERSIONS['@nuxt/icon'])
    expect((webManifest.devDependencies as Record<string, string>)['@nuxt/icon']).toBe(
      PACKAGE_VERSIONS['@nuxt/icon'],
    )
    expect(files.get('apps/web/nuxt.config.ts')).toContain('nardukLogging: {')
    expect(files.get('apps/web/nuxt.config.ts')).toContain("service: 'capability-check'")
    expect(files.get('apps/web/nuxt.config.ts')).toContain("level: 'info'")
    expect(files.get('apps/web/nuxt.config.ts')).toContain('requestLogging: true')
    expect(files.get('docs/logging.md')).toContain('useLogger(event)')
    const knipConfig = JSON.parse(files.get('knip.json') ?? '') as {
      ignoreBinaries: string[]
      ignoreDependencies: string[]
    }

    expect(rootManifest.narduk).toEqual({
      capabilities: ['auth', 'seo', 'analytics', 'uploads', 'ai', 'mapkit'],
      visibility: 'private',
    })
    expect(rootManifest.pnpm).toEqual({
      packageExtensions: {
        '@nuxt/cli@3.37.0': { dependencies: { cac: '6.7.14' } },
      },
      overrides: {
        '@narduk-enterprises/narduk-core': PACKAGE_VERSIONS['@narduk-enterprises/narduk-core'],
        '@narduk-enterprises/narduk-logging':
          PACKAGE_VERSIONS['@narduk-enterprises/narduk-logging'],
        '@narduk-enterprises/narduk-mapkit': PACKAGE_VERSIONS['@narduk-enterprises/narduk-mapkit'],
        '@narduk-enterprises/narduk-platform':
          PACKAGE_VERSIONS['@narduk-enterprises/narduk-platform'],
        '@nuxt/eslint': PACKAGE_VERSIONS['@nuxt/eslint'],
        '@nuxt/kit': PACKAGE_VERSIONS.nuxt,
        'eslint-plugin-vitest>@typescript-eslint/utils':
          PACKAGE_VERSIONS['@typescript-eslint/utils'],
        esbuild: PACKAGE_VERSIONS.esbuild,
        glob: PACKAGE_VERSIONS.glob,
        'miniflare>undici': '^7.29.1',
        'simple-git': '^4.0.2',
        '@simple-git/argv-parser': '^2.0.1',
        sharp: '^0.35.5',
        'shell-quote': '^1.11.0',
        'source-map-js': '^1.2.2',
      },
      peerDependencyRules: {
        // nuxt-auth-utils' optional passkey helpers still peer on
        // `@simplewebauthn/*@^11`; narduk-auth ships its own exact-pinned v13
        // and never calls them (narduk-libs#125 D3).
        allowAny: ['@simplewebauthn/browser', '@simplewebauthn/server'],
      },
      allowedDeprecatedVersions: {
        '@esbuild-kit/core-utils': '*',
        '@esbuild-kit/esm-loader': '*',
      },
    })
    // workflows#241: the shared workflow routes the linux-ci tier by event,
    // so the private caller names no runner; the browser shards keep theirs.
    expect(files.get('.github/workflows/ci.yml')).not.toMatch(/^ {6}runner:/mu)
    expect(files.get('.github/workflows/ci.yml')).toContain('"group":"playwright-isolated"')
    expect(dependencies['@narduk-enterprises/narduk-core']).toBe(
      PACKAGE_VERSIONS['@narduk-enterprises/narduk-core'],
    )
    expect(files.get('apps/web/nuxt.config.ts')).toContain(
      "'#narduk-db': fileURLToPath(new URL('./server/database/schema.ts', import.meta.url))",
    )
    expect(files.get('apps/web/server/utils/database.ts')).toContain(
      "import * as schema from '#narduk-db'",
    )
    expect(dependencies['@narduk-enterprises/narduk-ai']).toBe(
      PACKAGE_VERSIONS['@narduk-enterprises/narduk-ai'],
    )
    expect(dependencies['@narduk-enterprises/narduk-mapkit']).toBe(
      PACKAGE_VERSIONS['@narduk-enterprises/narduk-mapkit'],
    )
    expect(dependencies['@narduk-enterprises/narduk-mapkit-nuxt']).toBe(
      PACKAGE_VERSIONS['@narduk-enterprises/narduk-mapkit-nuxt'],
    )
    expect(dependencies['@narduk-enterprises/narduk-app-tools']).toBe(
      PACKAGE_VERSIONS['@narduk-enterprises/narduk-app-tools'],
    )
    expect(dependencies['@narduk-enterprises/narduk-testkit']).toBe(
      PACKAGE_VERSIONS['@narduk-enterprises/narduk-testkit'],
    )
    // narduk-seo's optional nuxt-og-image peer (narduk-libs#170). Generated
    // SEO apps still request runtime OG, so the scaffold must install it.
    expect(dependencies['nuxt-og-image']).toBe(PACKAGE_VERSIONS['nuxt-og-image'])
    expect(knipConfig.ignoreDependencies).toContain('nuxt-og-image')
    // The ship script runs through nvault, which knip would flag as unlisted.
    expect(knipConfig.ignoreBinaries).toEqual(['nvault'])
    expect(dependencies.nuxt).toBe(PACKAGE_VERSIONS.nuxt)
    expect(Object.values(dependencies).every((version) => /^\d+\.\d+\.\d+$/u.test(version))).toBe(
      true,
    )
    expect(files.get('apps/web/nuxt.config.ts')).toContain("'@narduk-enterprises/narduk-ai'")
    expect(files.get('apps/web/nuxt.config.ts')).toContain(
      "'@narduk-enterprises/narduk-mapkit-nuxt'",
    )
    expect(files.get('apps/web/nuxt.config.ts')).toContain('zeroRuntime: true')
    expect(files.get('apps/web/app/pages/index.vue')).toContain('useWebPageSchema')
    expect(knipConfig.ignoreDependencies).toContain('@narduk-enterprises/narduk-mapkit')
    // narduk-libs#123: the mapkit capability must never scaffold the dead
    // @narduk-geo scope (superseded by @narduk-enterprises/narduk-mapkit@2.x).
    expect([...files.values()].some((contents) => contents.includes('@narduk-geo'))).toBe(false)
  })

  // narduk-libs#1229 (Logan, askme 2026-09-28): a no-flag public app failed
  // `narduk-app foundation:check` item 3.1 (missing narduk-seo/narduk-analytics).
  // Default the no-flag case to both, but only that case.
  describe('default capabilities for a no-flag app (narduk-libs#1229)', () => {
    function rootNarduk(options: Partial<Parameters<typeof buildGeneratedFiles>[0]> = {}) {
      const files = asFileMap(
        buildGeneratedFiles({
          appName: 'default-caps',
          noGit: true,
          targetDir: '/tmp/default-caps',
          ...options,
        }),
      )
      const rootManifest = JSON.parse(files.get('package.json') ?? '{}') as {
        narduk?: { capabilities?: string[] }
      }
      return rootManifest.narduk?.capabilities ?? []
    }

    it('defaults a no-flag app to seo,analytics (it lands on public exposure)', () => {
      expect(rootNarduk()).toEqual(['seo', 'analytics'])
    })

    it('still defaults to seo,analytics for an explicit public exposure', () => {
      expect(rootNarduk({ exposure: 'public' })).toEqual(['seo', 'analytics'])
    })

    it('does not default an authenticated no-flag app', () => {
      expect(rootNarduk({ exposure: 'authenticated' })).toEqual([])
    })

    it('an explicit empty --capabilities wins over the public default', () => {
      expect(rootNarduk({ capabilities: [] })).toEqual([])
      expect(rootNarduk({ capabilities: '' })).toEqual([])
    })

    it('an explicit --capabilities list wins over the public default', () => {
      expect(rootNarduk({ capabilities: ['uploads'] })).toEqual(['uploads'])
      expect(rootNarduk({ capabilities: 'ai' })).toEqual(['ai'])
    })

    it('an explicit auth capability still forces authenticated exposure', () => {
      // auth needs a database; the default d1 backend supplies one.
      expect(rootNarduk({ capabilities: ['auth'] })).toEqual(['auth'])
    })
  })

  it('rejects permanently unsupported capabilities with actionable guidance', () => {
    expect(() =>
      buildGeneratedFiles({ appName: 'no-pwa', capabilities: ['pwa'], targetDir: '/tmp/no-pwa' }),
    ).toThrow(/pwa.*permanently unsupported/u)
    expect(() =>
      buildGeneratedFiles({
        appName: 'no-ingestion',
        capabilities: ['ingestion'],
        targetDir: '/tmp/no-ingestion',
      }),
    ).toThrow(/future narduk-data/u)
  })

  it('enforces the onboarding-safe non-privileged local port range', () => {
    expect(() =>
      buildGeneratedFiles({ appName: 'low-port', localPort: 1023, targetDir: '/tmp/low-port' }),
    ).toThrow(/between 1024 and 65535/u)
    expect(() =>
      buildGeneratedFiles({ appName: 'high-port', localPort: 65536, targetDir: '/tmp/high-port' }),
    ).toThrow(/between 1024 and 65535/u)

    expect(
      buildGeneratedFiles({ appName: 'first-port', localPort: 1024, targetDir: '/tmp/first-port' }),
    ).not.toHaveLength(0)
    expect(
      buildGeneratedFiles({ appName: 'last-port', localPort: 65535, targetDir: '/tmp/last-port' }),
    ).not.toHaveLength(0)
  })

  it('protects non-empty directories and force preserves unrelated files', async () => {
    const targetDir = await makeTempDirectory()
    const sentinel = join(targetDir, 'keep-me.txt')
    await writeFile(sentinel, 'unrelated work\n')

    await expect(
      createNardukApp({
        appName: 'safe-app',
        noGit: true,
        targetDir,
      }),
    ).rejects.toThrow(/not empty/u)
    expect(await readFile(sentinel, 'utf8')).toBe('unrelated work\n')

    const report = await createNardukApp({
      appName: 'safe-app',
      force: true,
      noGit: true,
      targetDir,
    })
    expect(report.gitInitialized).toBe(false)
    expect(await readFile(sentinel, 'utf8')).toBe('unrelated work\n')
    expect(await readFile(join(targetDir, 'package.json'), 'utf8')).toContain('"name": "safe-app"')
  })

  it('initializes only a local git repository when git is enabled', async () => {
    const targetDir = await makeTempDirectory()
    const report = await createNardukApp({
      appName: 'local-git-app',
      targetDir,
    })

    expect(report.gitInitialized).toBe(true)
    expect((await stat(join(targetDir, '.git'))).isDirectory()).toBe(true)
  })

  it('returns a JSON report without touching external services', async () => {
    const targetDir = await makeTempDirectory()
    const chunks: string[] = []
    const output = new Writable({
      write(chunk, _encoding, callback) {
        chunks.push(String(chunk))
        callback()
      },
    })
    const errorOutput = new Writable({
      write(_chunk, _encoding, callback) {
        callback()
      },
    })
    const fetch = vi.fn(() => {
      throw new Error('network access is forbidden')
    })
    vi.stubGlobal('fetch', fetch)

    const exitCode = await runCli({
      argv: [
        'json-app',
        '--capabilities',
        'seo,auth',
        '--no-git',
        '--json',
        '--target-dir',
        targetDir,
      ],
      cwd: process.cwd(),
      stdout: output,
      stderr: errorOutput,
    })

    expect(exitCode).toBe(0)
    expect(fetch).not.toHaveBeenCalled()
    const report = JSON.parse(chunks.join('')) as {
      appName: string
      capabilities: string[]
      packageVersions: Record<string, string>
    }
    expect(report.appName).toBe('json-app')
    expect(report.capabilities).toEqual(['auth', 'seo'])
    expect(report.packageVersions.wrangler).toBe(PACKAGE_VERSIONS.wrangler)
    expect(report.packageVersions['@playwright/test']).toBe(PACKAGE_VERSIONS['@playwright/test'])
    expect(report).toMatchObject({
      validationResults: [
        { check: 'capabilities', passed: true },
        { check: 'exact-package-versions', passed: true },
        { check: 'generated-paths', passed: true },
      ],
    })
  })

  it('emits no forbidden artifacts and parses every generated config surface', () => {
    const files = buildGeneratedFiles({
      appName: 'forbidden-check',
      capabilities: ['auth', 'seo', 'analytics', 'uploads', 'ai', 'mapkit'],
      noGit: true,
      targetDir: '/tmp/forbidden-check',
    })
    const paths = files.map((file) => file.path)
    const forbiddenPaths = [
      '.template-reference',
      '.template-version',
      'narduk.layout.json',
      'scripts/narduk-toolchain.mjs',
      'provision.json',
      'guardrail-exceptions.json',
      'create-narduk-app-report.json',
      '.setup-complete',
      'public/sw.js',
      'public/offline.html',
      'public/site.webmanifest',
      'server/ingestion/jobs.ts',
      'server/cron/ledger.ts',
    ]

    expect(forbiddenPaths.some((forbidden) => paths.includes(forbidden))).toBe(false)
    expect(paths.some((path) => /(?:^|\/)(?:sync|reconcile|drift)(?:\/|\.)/u.test(path))).toBe(
      false,
    )
    expect(paths.some((path) => /service-worker|offline/u.test(path))).toBe(false)
    expect(paths.some((path) => path.includes('command'))).toBe(false)
    expect(paths).toContain('.npmrc')

    const generatedText = files.map((file) => file.contents).join('\n')
    expect(generatedText).not.toContain('postinstall')
    expect(generatedText).not.toContain('git+')
    expect(generatedText).not.toContain('provision.json')
    // narduk-libs#172 siblings: the committed .npmrc contains explicit registry routing only.
    // pnpm 10 warns 'Failed to replace env in config' on an unresolved
    // ${VAR} and pnpm 11 removes .npmrc env interpolation outright, so the
    // file must carry no _authToken line at all -- not even an env reference.
    expect(files.find((file) => file.path === '.npmrc')?.contents).toBe(
      'registry=https://registry.npmjs.org\n@narduk-enterprises:registry=https://npm.nard.uk\n',
    )
    // Private apps delegate install/cleanup and the fail-closed aggregate to
    // the pinned shared workflow; the public renderer is exercised separately.
    expect(files.find((file) => file.path === '.github/workflows/ci.yml')?.contents).toContain(
      `nuxt-cloudflare.yml@${NUXT_CLOUDFLARE_WORKFLOW_SHA}`,
    )
    expect(files.find((file) => file.path === '.github/workflows/ci.yml')?.contents).not.toContain(
      'NARDUK_PLATFORM_GH_PACKAGES_READ',
    )
    // Default CI and validation callers pass no package-read secret.
    // No setup-node registry-url writing a competing userconfig .npmrc
    // (company-hq#488).
    // Development mode is gone: no explicit-validation caller is emitted.
    expect(files.some((file) => file.path === '.github/workflows/validate.yml')).toBe(false)
    const generatedCi =
      files.find((file) => file.path === '.github/workflows/ci.yml')?.contents ?? ''
    expect(generatedCi).not.toContain('NODE_AUTH_TOKEN')
    expect(generatedCi).not.toContain('registry-url')
    expect(generatedText).not.toContain('NODE_AUTH_TOKEN')
    expect(generatedText).not.toContain('NPM_TOKEN')
    expect(generatedText).not.toContain('GH_PACKAGES_TOKEN')

    for (const file of files.filter((file) => file.path.endsWith('.json'))) {
      expect(() => JSON.parse(file.contents), file.path).not.toThrow()
    }
    for (const file of files.filter(
      (file) => file.path.endsWith('.ts') || file.path.endsWith('.mjs'),
    )) {
      expect(
        () =>
          ts.transpileModule(file.contents, { compilerOptions: { module: ts.ModuleKind.ESNext } }),
        file.path,
      ).not.toThrow()
    }
  })

  it('does not scaffold an app-local health route that shadows narduk-core /api/health', () => {
    // narduk-core is always an implicit module (moduleList()) and registers
    // `runtime/server/api/health.get.ts` via addServerScanDir: the shared
    // health report, which probes the declared database (or reports it
    // not_applicable for databaseBackend 'none') and runs the checks apps add
    // with registerHealthCheck. Nitro resolves an app-local `server/api/*`
    // file before a module's addServerScanDir contribution with the same
    // route, so a generated `apps/web/server/api/health.get.ts` stub would
    // silently shadow that report with a trivial `{ ok: true }` response in
    // every scaffolded app. Apps extend health with registerHealthCheck
    // instead. Regression coverage for that shadowing bug.
    const files = buildGeneratedFiles({
      appName: 'health-shadow-check',
      capabilities: [],
      noGit: true,
      targetDir: '/tmp/health-shadow-check',
    })
    const paths = files.map((file) => file.path)

    expect(paths).not.toContain('apps/web/server/api/health.get.ts')
    expect(paths.some((path) => /(?:^|\/)server\/api\/health\.get\.ts$/u.test(path))).toBe(false)
  })

  // Buoys-parity audit (narduk-libs#D2): every surface below was a gap the
  // generator has just closed. One dedicated assertion per changed template
  // so a future regression in any of them fails here, not only in the
  // broader Prettier-canonical/forbidden-artifact sweeps above.
  it('emits every generator-parity template added for Buoys-shape parity', () => {
    for (const { capabilities, hasDatabase, hasAuth, label } of [
      { capabilities: ['auth', 'seo'], hasDatabase: true, hasAuth: true, label: 'auth+db' },
      {
        capabilities: ['seo'] as string[],
        hasDatabase: true,
        hasAuth: false,
        label: 'db, no auth',
      },
      {
        capabilities: [] as string[],
        hasDatabase: false,
        hasAuth: false,
        label: 'no-db no-auth',
      },
    ]) {
      const files = buildGeneratedFiles({
        appName: 'parity-fixture',
        capabilities,
        databaseBackend: hasDatabase ? 'd1' : 'none',
        noGit: true,
        targetDir: '/tmp/parity-fixture',
      })
      const byPath = asFileMap(files)

      // The Copilot coding-agent setup workflow is no longer generated: it
      // never ran and its GitHub-hosted runner tripped the runner-policy gate.
      expect(byPath.has('.github/workflows/copilot-setup-steps.yml'), label).toBe(false)

      // CONTRACT.md: generic skeleton, conditioned on hasDatabase and the
      // auth capability.
      const contract = byPath.get('CONTRACT.md')
      expect(contract, label).toBeDefined()
      expect(contract, label).toContain('# API Contract')
      expect(contract, label).toContain(
        '| GET    | `/api/health` | Narduk-core shared health report |',
      )
      if (hasDatabase) {
        expect(contract, label).toContain('A required database check reports connectivity')
      } else {
        expect(contract, label).toContain("declares `databaseBackend: 'none'`")
        expect(contract, label).toContain('data.database: "not_applicable"')
      }
      if (hasAuth) {
        expect(contract, label).toContain('This app includes the auth capability')
      } else {
        expect(contract, label).toContain('Strategy: none by default')
      }

      // docs/workers-builds.md: generic Cloudflare connection runbook with
      // explicit TODO(onboarding) markers for the genuinely live parts.
      const runbook = byPath.get('docs/workers-builds.md')
      expect(runbook, label).toBeDefined()
      expect(runbook, label).toContain('## Cloudflare connection')
      expect(runbook, label).toContain(
        '| Build command                 | `pnpm run cf:build`                               |',
      )
      expect(runbook, label).toContain(
        '| `SKIP_DEPENDENCY_INSTALL`     | `1`                                               |',
      )
      expect(runbook, label).toContain('`NUXT_OG_IMAGE_SECRET`')
      expect(runbook, label).toContain(
        '| `NUXT_OG_IMAGE_SECRET`        | Runtime Worker secret, not a build variable       |',
      )
      expect(runbook, label).toContain('`NUXT_SESSION_PASSWORD`')
      expect(runbook, label).toContain('scripts/gh-packages-run.mjs')
      expect(runbook, label).toContain('frozen workspace lockfile')
      expect(runbook, label).toContain('TODO(onboarding):')

      // The deployment standard: a build uploads a version and deploys
      // nothing, so BOTH Cloudflare deploy commands must be the upload one --
      // a production command that deploys puts a `main` push straight into
      // production, which is the failure the standard exists to prevent.
      expect(runbook, label).toContain(
        '| Production deploy command     | `pnpm run cf:deploy:preview`                      |',
      )
      expect(runbook, label).toContain(
        '| Non-production deploy command | `pnpm run cf:deploy:preview`                      |',
      )
      expect(runbook, label).toContain('## The deployment standard')
      expect(runbook, label).toContain('"standard": "narduk-v1"')
      expect(runbook, label).toContain(
        '"productionDeployCommand": "narduk-app deploy versions-upload"',
      )
      // Branch builds start OFF: a preview binds the Worker's production D1,
      // KV and R2, so turning them on before preview bindings exist would let
      // every pull request write production data.
      expect(runbook, label).toContain('"nonProductionBranchBuilds": false')
      expect(runbook, label).toContain(
        '| Non-production branch builds  | disabled until preview bindings exist (see below) |',
      )
      expect(runbook, label).toContain('"previewBindings"')
      expect(runbook, label).toContain('narduk-app foundation:check:deployment')
      expect(runbook, label).toContain('## Public runtime keys vs wrangler vars')
      expect(runbook, label).toContain('does **not** export `wrangler.jsonc` `vars`')
      expect(runbook, label).toContain('Do **not** read `wrangler.jsonc` from `nuxt.config.ts`')
      // narduk-libs#451 defect 2: under `on: workflow_run` GITHUB_SHA is the
      // default branch head at trigger time, not the commit whose run went
      // green, so a snippet that passes it can promote a commit the gate check
      // never saw. The runbook must show the triggering commit and must not
      // hand anyone `$GITHUB_SHA` to copy.
      expect(runbook, label).toContain('narduk-app deploy versions-promote --sha "$VERIFIED_SHA"')
      // narduk-libs#400: the promote binds the gate result to the same commit
      // it promotes -- the gate's checked SHA, never GITHUB_SHA.
      expect(runbook, label).toContain('--gate-verified "ci / Required@$VERIFIED_SHA"')
      expect(runbook, label).not.toContain('Required@$GITHUB_SHA')
      expect(runbook, label).toContain('VERIFIED_SHA: ${{ needs.gate.outputs.sha }}')
      // narduk-libs#787: the promotion can also be dispatched by ci.yml, and a
      // pending run can be replaced in the concurrency group, so the gate
      // ignores whichever SHA started it and promotes main's head once
      // `ci / Required` passed in main's own CI run for that exact commit.
      // NAC-DEPLOY-CONFORM point 2: a pull-request run or a fork's never
      // reaches it -- the event guard names the push/dispatch events and this
      // repository, and the check runs are filtered to main's own CI suites.
      expect(runbook, label).toContain('  workflow_dispatch:\n    inputs:\n      verified-sha:')
      // narduk-libs#1233: a duplicate upload of one commit is a one-click
      // recovery. The dispatch takes an optional version-id (ci.yml's
      // promote-dispatch sends none), keeps every gate -- the commit must be
      // main's head with a passing ci / Required read from the check-runs API --
      // and passes the version to versions-promote beside --sha, never instead.
      expect(runbook, label).toContain(
        '      version-id:\n        description: Worker version to promote when two carry verified-sha (recovery only)\n        required: false\n        type: string',
      )
      expect(runbook, label).toContain('VERSION_ID: ${{ inputs.version-id }}')
      expect(runbook, label).toContain('if [ "$STARTED_FOR" != "$head" ]; then')
      expect(runbook, label).toContain('echo "version_id=$VERSION_ID" >> "$GITHUB_OUTPUT"')
      expect(runbook, label).toContain('version_id: ${{ steps.gate.outputs.version_id }}')
      expect(runbook, label).toContain('VERSION_ID: ${{ needs.gate.outputs.version_id }}')
      expect(runbook, label).toContain(
        'narduk-app deploy versions-promote --sha "$VERIFIED_SHA" ${VERSION_ID:+--version-id "$VERSION_ID"} --gate-verified "ci / Required@$VERIFIED_SHA"',
      )
      expect(runbook, label).toContain(
        'gh workflow run promote.yml --ref main -f verified-sha=<sha> -f version-id=<id>',
      )
      // narduk-libs#1375: a promote that skipped an older commit moved nothing,
      // so the live proof, which asserts production serves it, must not run.
      expect(runbook, label).toContain(
        "      - id: live-proof\n        if: steps.promote.outputs.superseded != 'true'",
      )
      expect(runbook, label).toContain('skipped: live <sha> already contains <sha>')
      expect(runbook, label).not.toContain("github.event.workflow_run.event != 'pull_request'")
      expect(runbook, label).toContain(
        `contains(fromJSON('["push","workflow_dispatch"]'), github.event.workflow_run.event)`,
      )
      expect(runbook, label).toContain(
        'github.event.workflow_run.head_repository.full_name == github.repository',
      )
      expect(runbook, label).toContain('head=$(gh api "repos/$REPO/commits/main" --jq .sha)')
      expect(runbook, label).toContain(
        'actions/workflows/ci.yml/runs?head_sha=$head&branch=main&per_page=100',
      )
      expect(runbook, label).toContain('check-runs?check_name=ci%20%2F%20Required')
      expect(runbook, label).toContain('| sort_by(.id) | last |')
      expect(runbook, label).not.toContain('completed_at')
      expect(runbook, label).toContain('echo "sha=$head" >> "$GITHUB_OUTPUT"')
      // rollback.mode: manual -- the excerpt never rolls back on its own.
      expect(runbook, label).not.toMatch(/^\s+run: narduk-app deploy rollback/mu)
      expect(runbook, label).toContain('**Nothing rolls back automatically.**')
      expect(runbook, label).not.toContain('CANDIDATE')
      expect(runbook, label).not.toContain('--sha "$GITHUB_SHA"')
      expect(runbook, label).not.toContain('--expect-sha "$GITHUB_SHA"')
      // The generator writes the app's own half of Config/cloudflare-app.json
      // and still emits the `deployment` block for onboarding to paste in.
      // Without the file, foundation:check item 1.2 is a decided FAIL on
      // every brand-new app and CI's `foundation-check: true` input fails the
      // build, so the first CI run was red by construction (narduk-libs#617).
      const cloudflareApp = byPath.get('Config/cloudflare-app.json')
      expect(cloudflareApp, label).toBeDefined()
      const declared = JSON.parse(cloudflareApp ?? '{}') as Record<string, never>
      expect(declared, label).toMatchObject({
        schemaVersion: 1,
        worker: {
          nitroPreset: 'cloudflare_module',
          wranglerConfig: 'apps/web/wrangler.jsonc',
          // The same pair wrangler.jsonc sets: closed for an authenticated
          // app, open for a public one. Item 1.4 reads the wrangler flags and
          // this class together, so they must not disagree.
          workersDev: !hasAuth,
          previewUrls: !hasAuth,
        },
        // `auth` defaults the exposure to authenticated (generate.ts), and
        // authenticated maps to the contract's `authenticated-public`.
        access: { exposureClass: hasAuth ? 'authenticated-public' : 'public' },
        bindings: { d1: hasDatabase ? [{ binding: 'DB' }] : [], kv: [], queues: [], cron: [] },
      })
      // Live Cloudflare facts stay ABSENT rather than fabricated -- the same
      // rule wrangler.jsonc's missing `account_id` follows. Onboarding adds
      // these, and the deployment check reports NOT ADOPTED (exit 0) until it
      // does.
      expect(declared.deployment, label).toBeUndefined()
      expect(declared.domains, label).toBeUndefined()
      expect((declared.product as Record<string, unknown>).repository, label).toBeUndefined()

      // docs/e2e-testing.md + apps/web/tests/e2e/visual-audit.spec.ts: the
      // shared narduk-testkit UI-quality toolkit, scoped to the one route
      // every scaffold actually has (generator-parity audit narduk-libs#D2 --
      // the reference app's own doc/spec hardcode ~10 product routes this
      // generator cannot know in advance).
      const e2eDoc = byPath.get('docs/e2e-testing.md')
      expect(e2eDoc, label).toBeDefined()
      expect(e2eDoc, label).toContain('## Visual site QA')
      // The quarantine convention travels with the policy: a scaffolded app
      // that ships failOnFlakyTests without telling anyone how to quarantine a
      // flake teaches the retry-hides-it habit the policy exists to end.
      expect(e2eDoc, label).toContain('## Flake policy')
      expect(e2eDoc, label).toContain('### Quarantine convention')
      expect(e2eDoc, label).toContain('test.fixme(')
      expect(e2eDoc, label).toContain('@narduk-enterprises/narduk-testkit/playwright/ui-quality')
      expect(e2eDoc, label).not.toContain('.template-reference')
      expect(e2eDoc, label).not.toContain('run-web-e2e.mjs')
      expect(e2eDoc, label).toContain('E2E_PREBUILT_ARTIFACT=1')
      expect(e2eDoc, label).toContain('narduk-app e2e-serve')
      expect(e2eDoc, label).toContain('kj::getCaughtExceptionAsKj()')
      const visualAudit = byPath.get('apps/web/tests/e2e/visual-audit.spec.ts')
      expect(visualAudit, label).toBeDefined()
      expect(visualAudit, label).toContain(
        "} from '@narduk-enterprises/narduk-testkit/playwright/ui-quality'",
      )
      // narduk-core's build-info plugin logs this banner via console.warn on
      // every page load (universal, not app-specific), so every scaffold's
      // consoleTracker must ignore it the same way the reference app does --
      // matches narduk-libs PR #347 CI: consoleTracker.expectClean() failed
      // on every generated app without this, live-verified.
      expect(visualAudit, label).toContain('createConsoleTracker(page, [/^\\[build\\]/])')
      expect(visualAudit, label).toContain('await consoleTracker.expectClean()')
      expect(visualAudit, label).toContain("{ name: 'home', path: '/' }")

      // apps/web/scripts/validate-manifests.mjs: manifests:validate's
      // implementation, no-ops gracefully pre-onboarding.
      const validateScript = byPath.get('apps/web/scripts/validate-manifests.mjs')
      expect(validateScript, label).toBeDefined()
      expect(validateScript, label).toContain("error.code === 'ENOENT'")
      expect(validateScript, label).toContain('process.exit(0)')

      // apps/web/tests/e2e/fixtures.ts + global.setup.ts: the Playwright
      // "setup project" readiness gate, asserting narduk-core's exact health
      // contract values (report.ts) for this app's own database backend.
      const fixtures = byPath.get('apps/web/tests/e2e/fixtures.ts')
      expect(fixtures, label).toBeDefined()
      expect(fixtures, label).toContain("} from '@narduk-enterprises/narduk-testkit/e2e/fixtures'")
      const globalSetup = byPath.get('apps/web/tests/e2e/global.setup.ts')
      expect(globalSetup, label).toBeDefined()
      expect(globalSetup, label).toContain("import { expect, test } from './fixtures'")
      if (hasDatabase && hasAuth) {
        // A freshly generated auth+database app has never run
        // db:migrate:local/:remote, so narduk-core's (required: false)
        // auth-tables probe genuinely degrades the health response without
        // failing the request -- asserting a hard 'ok' here would fail
        // every such app's own readiness gate before its first migration
        // (narduk-libs PR #347 CI: schema_error/degraded on a fresh
        // packed-consumer-smoke run, live-verified).
        expect(globalSetup, label).toContain(
          'data: { status: expect.stringMatching(/^(ok|degraded)$/u) },',
        )
        expect(globalSetup, label).not.toContain("database: 'ok'")
      } else {
        expect(globalSetup, label).toContain(
          "data: { status: 'ok', database: " + (hasDatabase ? "'ok'" : "'not_applicable'") + ' },',
        )
      }

      // apps/web/wrangler.jsonc: $schema + observability additions.
      const wrangler = byPath.get('apps/web/wrangler.jsonc')
      expect(wrangler, label).toBeDefined()
      expect(wrangler, label).toContain(
        '"$schema": "https://unpkg.com/wrangler@latest/config-schema.json",',
      )
      expect(wrangler, label).toContain('"observability": { "enabled": true },')

      // Root package.json: build:ci / foundation:check / manifests:validate
      // scripts and the root narduk-app-tools devDependency (pnpm only
      // symlinks a package's own deps' bins into its own node_modules/.bin,
      // so narduk-app needs to be a root dep to resolve at root).
      const rootManifest = JSON.parse(byPath.get('package.json')!) as {
        scripts: Record<string, string>
        devDependencies: Record<string, string>
      }
      expect(rootManifest.scripts['build:ci'], label).toBe(
        BUILD_CI_REFUSES_DEPLOYED_BUILD +
          ' && NUXT_OG_IMAGE_SECRET=narduk-test-only-og-image-secret-000000 NUXT_SESSION_PASSWORD=narduk-test-only-session-password-000000 NARDUK_CLOUDFLARE_BUILD=1 NITRO_PRESET=cloudflare_module pnpm run build && ' +
          BUILD_CI_MARKS_OUTPUT,
      )
      expect(rootManifest.scripts['foundation:check'], label).toBe(
        'mkdir -p foundation-check && narduk-app foundation:check --checkout . --json foundation-check/foundation-check.json',
      )
      expect(rootManifest.scripts['manifests:validate'], label).toBe(
        'pnpm --filter web run manifests:validate',
      )
      expect(rootManifest.devDependencies['@narduk-enterprises/narduk-app-tools'], label).toBe(
        PACKAGE_VERSIONS['@narduk-enterprises/narduk-app-tools'],
      )

      // apps/web/package.json: manifests:validate script + the
      // nitro-cloudflare-dev exact pin (matches Buoys' own lockfile-resolved
      // version, live-verified 2026-09-16).
      const webManifest = JSON.parse(byPath.get('apps/web/package.json')!) as {
        scripts: Record<string, string>
        devDependencies: Record<string, string>
      }
      expect(webManifest.scripts['manifests:validate'], label).toBe(
        'node scripts/validate-manifests.mjs',
      )
      expect(webManifest.devDependencies['nitro-cloudflare-dev'], label).toBe(
        PACKAGE_VERSIONS['nitro-cloudflare-dev'],
      )
      // `--checkout ../..` because the item reads Config/cloudflare-app.json
      // and the wrangler config from the repository root, while pnpm runs this
      // script with the cwd at apps/web (`..` is apps/, narduk-libs#679).
      expect(webManifest.scripts['foundation:deployment'], label).toBe(
        'narduk-app foundation:check:deployment --checkout ../..',
      )
    }
  })

  // narduk-libs#376: `narduk-app doctor --audit` reads accepted advisories
  // from narduk-app.json, so every generated app starts with the empty list
  // and a README that says how to add to it.
  it('scaffolds narduk-app.json with an empty acceptedAdvisories list and the how-to', () => {
    const files = buildGeneratedFiles({
      appName: 'audit-fixture',
      capabilities: [],
      databaseBackend: 'none',
      noGit: true,
      targetDir: '/tmp/audit-fixture',
    })
    const config = files.find((file) => file.path === 'narduk-app.json')
    expect(JSON.parse(config!.contents)).toEqual({ security: { acceptedAdvisories: [] } })
    const readme = files.find((file) => file.path === 'README.md')!.contents
    expect(readme).toContain('## Dependency advisories')
    expect(readme).toContain('pnpm exec narduk-app doctor --audit')
    expect(readme).toContain('{ "id": "GHSA-xxxx-xxxx-xxxx", "reason":')
  })

  // narduk-libs#1531: a fresh app's CI dependency audit stopped on simple-git
  // (via @nuxt/devtools) and sharp (via miniflare). The fix is a floor in the
  // root `pnpm.overrides` for each, and the simple-git floor only installs with
  // devtools off, because devtools 3.x default-imports simple-git and 4.x has
  // no default export. The two travel together, in every capability shape.
  it.each([
    { capabilities: [], databaseBackend: 'none' as const },
    { capabilities: ['auth', 'seo', 'analytics', 'uploads', 'ai'], databaseBackend: 'd1' as const },
  ])(
    'floors the audited advisories and turns devtools off together (%j)',
    ({ capabilities, databaseBackend }) => {
      const files = asFileMap(
        buildGeneratedFiles({
          appName: 'advisory-floor',
          capabilities,
          databaseBackend,
          noGit: true,
          targetDir: '/tmp/advisory-floor',
        }),
      )
      const root = JSON.parse(files.get('package.json') ?? '') as {
        pnpm: { overrides: Record<string, string> }
      }
      expect(root.pnpm.overrides).toMatchObject({
        'simple-git': '^4.0.2',
        '@simple-git/argv-parser': '^2.0.1',
        sharp: '^0.35.5',
        'shell-quote': '^1.11.0',
        'source-map-js': '^1.2.2',
      })
      expect(files.get('apps/web/nuxt.config.ts')).toContain('devtools: { enabled: false },')
    },
  )

  // narduk-libs#378: a D1 app starts with a seed fixture for the table its
  // first migration creates, and a one-command credential-free `dev:seed`.
  it('scaffolds seed fixtures and dev:seed for a D1 app only', () => {
    const withDb = buildGeneratedFiles({
      appName: 'seed-fixture',
      capabilities: [],
      noGit: true,
      targetDir: '/tmp/seed-fixture',
    })
    const byPath = new Map(withDb.map((file) => [file.path, file.contents]))
    const seed = byPath.get('apps/web/seed/d1/DB/0001_app_records.sql')
    expect(seed).toContain('INSERT OR REPLACE INTO `app_records`')
    expect(byPath.get('apps/web/drizzle/0000_app_records.sql')).toContain(
      'CREATE TABLE `app_records`',
    )
    expect(byPath.get('apps/web/seed/README.md')).toContain('narduk-app dev:seed')
    expect(byPath.get('apps/web/wrangler.jsonc')).toContain('"binding": "DB"')
    const web = JSON.parse(byPath.get('apps/web/package.json')!) as {
      scripts: Record<string, string>
    }
    const root = JSON.parse(byPath.get('package.json')!) as { scripts: Record<string, string> }
    expect(web.scripts['dev:seed']).toBe('pnpm run db:migrate:local && narduk-app dev:seed')
    expect(root.scripts['dev:seed']).toBe('pnpm --filter web run dev:seed')

    const withoutDb = buildGeneratedFiles({
      appName: 'seed-fixture',
      capabilities: [],
      databaseBackend: 'none',
      noGit: true,
      targetDir: '/tmp/seed-fixture',
    })
    expect(withoutDb.some((file) => file.path.startsWith('apps/web/seed/'))).toBe(false)
    const bareWeb = JSON.parse(
      withoutDb.find((file) => file.path === 'apps/web/package.json')!.contents,
    ) as { scripts: Record<string, string> }
    expect(bareWeb.scripts['dev:seed']).toBeUndefined()
  })

  // A generated app must not ship a usable password hash: seed files bind
  // `password_hash` to NULL only, and no file carries a `hashUserPassword()`
  // shaped `salt:hash` string.
  it('generates no file with a usable password hash', () => {
    const files = buildGeneratedFiles({
      appName: 'no-hash-fixture',
      capabilities: ['auth'],
      noGit: true,
      targetDir: '/tmp/no-hash-fixture',
    })
    const hashShape = /\b[0-9a-f]{32}:[0-9a-f]{64}\b/iu
    expect(files.some((file) => file.path.endsWith('.sql'))).toBe(true)
    for (const file of files) {
      expect(file.contents, file.path).not.toMatch(hashShape)
      if (!file.path.endsWith('.sql')) continue
      for (const match of file.contents.matchAll(/password_hash`?\s*=\s*('[^']*'|[^\s,;]+)/giu)) {
        expect(match[1], file.path).toMatch(/^(?:NULL|excluded\.password_hash)$/iu)
      }
    }
  })

  it('validate-manifests.mjs runs, no-ops pre-onboarding, and detects a real binding mismatch', async () => {
    const files = buildGeneratedFiles({
      appName: 'validate-manifests-fixture',
      capabilities: [],
      databaseBackend: 'none',
      noGit: true,
      targetDir: '/tmp/validate-manifests-fixture',
    })
    const script = files.find((file) => file.path === 'apps/web/scripts/validate-manifests.mjs')!
    const wrangler = files.find((file) => file.path === 'apps/web/wrangler.jsonc')!
    const root = await makeTempDirectory()
    const webDir = join(root, 'apps', 'web')
    await mkdir(join(webDir, 'scripts'), { recursive: true })
    await writeFile(join(webDir, 'scripts', 'validate-manifests.mjs'), script.contents)
    await writeFile(join(webDir, 'wrangler.jsonc'), wrangler.contents)
    const run = () => runValidateManifests(webDir)

    // Pre-onboarding: ../../Config/cloudflare-app.json does not exist yet.
    // The generator's script must no-op with exit 0, not throw.
    const beforeOnboarding = run()
    expect(beforeOnboarding.status, beforeOnboarding.stderr).toBe(0)
    expect(beforeOnboarding.stdout).toContain('does not exist yet')

    // Onboarding creates Config/cloudflare-app.json with bindings that agree
    // with wrangler.jsonc's zero-binding shape (no database, no uploads).
    await mkdir(join(root, 'Config'), { recursive: true })
    await writeFile(
      join(root, 'Config', 'cloudflare-app.json'),
      JSON.stringify({ bindings: { cron: [], d1: [], kv: [], queues: [], r2: [] } }),
    )
    const agreeing = run()
    expect(agreeing.status, agreeing.stderr).toBe(0)
    expect(agreeing.stdout).toContain('agree')

    // A real disagreement (a manifest claiming a D1 binding this app's
    // wrangler.jsonc does not declare) must fail, not silently pass.
    await writeFile(
      join(root, 'Config', 'cloudflare-app.json'),
      JSON.stringify({
        bindings: { cron: [], d1: [{ binding: 'DB' }], kv: [], queues: [], r2: [] },
      }),
    )
    const disagreeing = run()
    expect(disagreeing.status).not.toBe(0)
    expect(disagreeing.stderr).toContain('wrangler bindings disagree')
  })

  // narduk-libs#914. The generated wrangler.jsonc always carries the string
  // "**/*.mjs"; a regex stripper read its `/*` as a comment opener and deleted
  // everything up to the next `*/`, which a step cron such as "*/15 * * * *"
  // supplies. And the wrangler side's crons were compared unsorted.
  it('validate-manifests.mjs parses a step cron beside the **/*.mjs glob, and sorts both cron lists', async () => {
    const files = buildGeneratedFiles({
      appName: 'validate-manifests-cron-fixture',
      capabilities: [],
      databaseBackend: 'none',
      noGit: true,
      targetDir: '/tmp/validate-manifests-cron-fixture',
    })
    const script = files.find((file) => file.path === 'apps/web/scripts/validate-manifests.mjs')!
    const wrangler = files.find((file) => file.path === 'apps/web/wrangler.jsonc')!
    expect(wrangler.contents).toContain('"**/*.mjs"')
    const root = await makeTempDirectory()
    const webDir = join(root, 'apps', 'web')
    await mkdir(join(webDir, 'scripts'), { recursive: true })
    await mkdir(join(root, 'Config'), { recursive: true })
    await writeFile(join(webDir, 'scripts', 'validate-manifests.mjs'), script.contents)
    const withCrons = (crons: string[]) =>
      // Appended after the glob, so a `*/` in a cron follows its `/*`. A
      // block comment, and a string holding `,]` and `//`, ride along: none
      // may be mistaken for comment or trailing-comma syntax.
      wrangler.contents.replace(
        /,?\s*\}\s*$/u,
        `,\n  /* crons */\n  "triggers": { "crons": ${JSON.stringify(crons)} },\n  "vars": { "NOTE": "a,] b,} c // d" },\n}\n`,
      )
    const writeManifest = (cron: string[]) =>
      writeFile(
        join(root, 'Config', 'cloudflare-app.json'),
        JSON.stringify({ bindings: { cron, d1: [], kv: [], queues: [], r2: [] } }),
      )
    const run = () => runValidateManifests(webDir)

    await writeFile(join(webDir, 'wrangler.jsonc'), withCrons(['*/15 * * * *']))
    await writeManifest(['*/15 * * * *'])
    const stepCron = run()
    expect(stepCron.status, stepCron.stderr).toBe(0)
    expect(stepCron.stdout).toContain('agree')

    await writeFile(join(webDir, 'wrangler.jsonc'), withCrons(['0 5 * * *', '0 1 * * *']))
    await writeManifest(['0 1 * * *', '0 5 * * *'])
    const reordered = run()
    expect(reordered.status, reordered.stderr).toBe(0)
    expect(reordered.stdout).toContain('agree')

    await writeManifest(['0 1 * * *'])
    const disagreeing = run()
    expect(disagreeing.status).not.toBe(0)
    expect(disagreeing.stderr).toContain('wrangler bindings disagree')
  })

  // narduk-libs#435. `setCacheProfile` has always emitted CDN-Cache-Control
  // and Cache-Tag; without `"cache": { "enabled": true }` Cloudflare invokes
  // the Worker on every request and those headers bind to nothing, which is
  // how Buoys came to advertise edge TTLs it did not have.
  //
  // What these assert is not the literal string -- `foundation:check` item
  // 12.7 is what reads this block, and it reads it as parsed JSON plus the
  // narduk-core spec it finds. So the facts pinned here are exactly the ones
  // 12.7 resolves, because getting any of them wrong turns a fresh scaffold's
  // first CI run from `not-applicable` into `unknown` or `fail`, and
  // foundation:check fails the build on either (narduk-libs#617/#622).
  describe('Workers Cache is on, and on a core that keeps errors out of it', () => {
    function wranglerOf(options: Parameters<typeof buildGeneratedFiles>[0]) {
      const files = asFileMap(buildGeneratedFiles(options))
      const parsed = ts.parseConfigFileTextToJson(
        'wrangler.jsonc',
        files.get('apps/web/wrangler.jsonc') ?? '',
      )
      expect(parsed.error, 'the emitted wrangler.jsonc parses as JSONC').toBeUndefined()
      return { files, wrangler: parsed.config as Record<string, unknown> }
    }

    it('enables the Worker cache in every capability shape', () => {
      for (const capabilities of [[], ['auth'], ['seo', 'analytics']] as const) {
        const { wrangler } = wranglerOf({
          appName: 'cache-on',
          capabilities: [...capabilities],
          targetDir: '/tmp/cache-on',
        })
        expect(wrangler.cache, JSON.stringify(capabilities)).toEqual({ enabled: true })
      }
    })

    // A deployment partitions the cache by Worker version by default. Sharing
    // across versions means a rollback serves the previous version's bodies,
    // which wants an app-specific reason rather than a generator default.
    it('leaves cross_version_cache unset', () => {
      const { wrangler } = wranglerOf({ appName: 'cache-scope', targetDir: '/tmp/cache-scope' })
      expect(Object.keys(wrangler.cache as object)).toEqual(['enabled'])
    })

    // 12.7 takes the FIRST package.json in its candidate order that declares
    // narduk-core, and the root is ahead of apps/web in that order. A root
    // that declared core too would decide the verdict from the wrong file.
    it('declares narduk-core where 12.7 looks for it, at a version above the floor', () => {
      const { files } = wranglerOf({ appName: 'cache-core', targetDir: '/tmp/cache-core' })
      const deps = (relative: string): Record<string, string> => {
        const parsed = JSON.parse(files.get(relative) ?? '{}') as {
          dependencies?: Record<string, string>
          devDependencies?: Record<string, string>
        }
        return { ...parsed.dependencies, ...parsed.devDependencies }
      }

      expect(deps('package.json')['@narduk-enterprises/narduk-core']).toBeUndefined()

      // The floor 12.7 compares against: the first narduk-core whose thrown
      // 4xx/5xx/429 and nonce-CSP HTML are private, no-store.
      const core = deps('apps/web/package.json')['@narduk-enterprises/narduk-core']
      expect(core).toMatch(/^\d+\.\d+\.\d+$/u)
      expect(atLeast(core, '2.2.4'), `narduk-core ${core} >= 2.2.4`).toBe(true)

      // `cache` is only read by Wrangler >= 4.69.0; below it the key is
      // ignored and the block is silently inert again.
      const wranglerSpec = deps('apps/web/package.json').wrangler
      expect(wranglerSpec).toMatch(/^\d+\.\d+\.\d+$/u)
      expect(atLeast(wranglerSpec, '4.69.0'), `wrangler ${wranglerSpec} >= 4.69.0`).toBe(true)
    })
  })

  // narduk-libs#384. narduk-seo@2.4.14 already ships the generator for both
  // (narduk-libs#397); what was missing is a new app ever declaring them, so a
  // scaffold shipped no security contact and took an AI-crawler default it
  // never saw.
  //
  // The rule these all turn on: **the generator never invents a reporting
  // address.** narduk-seo refuses to, and a generator that supplied one would
  // publish a mailbox nobody had agreed to answer -- worse than no file, since
  // a security.txt is a promise that someone reads it.
  describe('security.txt and the AI-crawler policy (narduk-libs#384)', () => {
    function seoConfig(options: Partial<Parameters<typeof buildGeneratedFiles>[0]> = {}) {
      const files = asFileMap(
        buildGeneratedFiles({
          appName: 'seo-fixture',
          capabilities: ['seo'],
          targetDir: '/tmp/seo-fixture',
          ...options,
        }),
      )
      return { files, config: files.get('apps/web/nuxt.config.ts') ?? '' }
    }

    it('declares the AI-crawler policy even when it is the default', () => {
      const { config } = seoConfig()
      expect(config).toContain("aiCrawlers: 'allow',")
    })

    it('publishes security.txt only when a contact was given', () => {
      expect(seoConfig().config).not.toContain('securityTxt')

      const { config } = seoConfig({ securityContact: 'mailto:security@example.test' })
      expect(config).toContain('securityTxt: {')
      expect(config).toContain("contact: 'mailto:security@example.test',")
    })

    // The README is where someone looks to find out why there is no
    // security.txt, so the absent case has to say so rather than be silent.
    it('tells the app which of the two it got', () => {
      expect(seoConfig().files.get('README.md')).toContain('serves **no** `security.txt`')

      const withContact = seoConfig({ securityContact: 'security@example.test' })
      expect(withContact.files.get('README.md')).toContain('security@example.test')
    })

    // `nardukSeo` is only a config key when @nuxtjs/seo is installed. Emitting
    // it without the capability fails the new app's `nuxt typecheck` with
    // TS2353 -- the trap `site` fell into (narduk-libs#172) -- so the flag is
    // refused while it is still in view.
    it('refuses a contact without the seo capability', () => {
      expect(() =>
        buildGeneratedFiles({
          appName: 'no-seo',
          capabilities: [],
          securityContact: 'mailto:security@example.test',
          targetDir: '/tmp/no-seo',
        }),
      ).toThrow(/seo capability/u)

      // An explicit empty capability list, not the no-flag case (narduk-libs#1229
      // defaults a no-flag *public* app to seo+analytics), is what keeps this
      // app off nardukSeo.
      expect(
        asFileMap(
          buildGeneratedFiles({ appName: 'no-seo', capabilities: [], targetDir: '/tmp/no-seo' }),
        ).get('apps/web/nuxt.config.ts'),
      ).not.toContain('nardukSeo')
    })

    // Rejected here rather than on the new app's first build, where the error
    // arrives detached from the flag that caused it. The line-break case is
    // not cosmetic: RFC 9116 fields are one per line, so a break would inject
    // a second field into the published body.
    it.each([
      ['not a uri', /mailto:, https: or tel:/u],
      ['   ', /cannot be empty/u],
      ['mailto:a@b.test\nContact: mailto:attacker@evil.test', /line breaks/u],
    ])('rejects %j', (contact, message) => {
      expect(() =>
        buildGeneratedFiles({
          appName: 'bad-contact',
          capabilities: ['seo'],
          securityContact: contact,
          targetDir: '/tmp/bad-contact',
        }),
      ).toThrow(message)
    })

    it('accepts a bare address, which narduk-seo reads as mailto:', () => {
      const { config } = seoConfig({ securityContact: 'security@example.test' })
      expect(config).toContain("contact: 'security@example.test',")
    })
  })

  it('emits files already canonical under the generated Prettier contract', async () => {
    const files = buildGeneratedFiles({
      appName: 'format-check',
      capabilities: ['auth', 'seo', 'analytics', 'uploads', 'ai', 'mapkit'],
      noGit: true,
      targetDir: '/tmp/format-check',
    })
    const supported = /\.(?:css|json|jsonc|md|mjs|ts|vue|ya?ml)$/u

    for (const file of files.filter((candidate) => supported.test(candidate.path))) {
      expect(
        await prettier.check(file.contents, {
          endOfLine: 'lf',
          filepath: file.path,
          printWidth: 100,
          semi: false,
          singleQuote: true,
          trailingComma: 'all',
        }),
        file.path,
      ).toBe(true)
    }
  })

  it('writes a generated fixture with app-owned workspace and direct quality scripts', async () => {
    const targetDir = await makeTempDirectory()
    await createNardukApp({
      appName: 'generated-fixture',
      capabilities: ['auth', 'uploads'],
      description: 'Fixture app',
      displayName: 'Generated Fixture',
      localPort: 4377,
      noGit: true,
      targetDir,
    })

    const files = await readdir(targetDir, { recursive: true })
    expect(files).toContain('apps')
    expect(files).toContain('apps/web')
    expect(files).toContain('apps/web/package.json')
    expect(files).toContain('apps/web/nuxt.config.ts')
    expect(
      JSON.parse(await readFile(join(targetDir, 'apps/web/migrations.sources.json'), 'utf8')),
    ).toMatchObject({
      schemaVersion: 1,
      sources: [
        {
          id: '@narduk-enterprises/narduk-core',
          dir: 'node_modules/@narduk-enterprises/narduk-core/runtime/drizzle',
        },
        {
          id: '@narduk-enterprises/narduk-auth',
          dir: 'node_modules/@narduk-enterprises/narduk-auth/drizzle',
        },
        { id: 'app', dir: 'drizzle' },
      ],
    })
    const rootPackage = JSON.parse(await readFile(join(targetDir, 'package.json'), 'utf8')) as {
      scripts: Record<string, string>
    }
    for (const removed of [
      'deploy:dev',
      'deploy:local',
      'deploy:hotfix',
      'hotfix:check',
      'hotfix:build',
    ])
      expect(rootPackage.scripts[removed], removed).toBeUndefined()
    expect(rootPackage.scripts.ship).toMatch(
      /-c narduk-enterprises-([a-z\d-]+)-worker-deploy -- pnpm --filter web exec narduk-app ship --token-env [A-Z\d_]+_WORKER_DEPLOY_CF_TOKEN$/u,
    )
    expect(rootPackage.scripts['ship:check']).toContain('pnpm run test:unit')
    expect(rootPackage.scripts['ship:check']).not.toContain('build:ci')
    expect(rootPackage.scripts['ship:build']).toContain('pnpm --filter web run cf:build')
    expect(rootPackage.scripts['ship:build']).not.toContain('narduk-test-only')
    expect(rootPackage.scripts['quality:static']).toContain('pnpm run format:check')
    expect(rootPackage.scripts['quality:static']).toContain('pnpm run knip')
    expect(rootPackage.scripts.build).toContain('pnpm --filter web')
    expect(rootPackage.scripts.test).toContain('playwright')
    expect(rootPackage.scripts['cf:build']).toBe(
      'pnpm install --frozen-lockfile && pnpm --filter web run cf:build',
    )
    expect(rootPackage.scripts['cf:deploy']).toBe('pnpm --filter web run cf:deploy')
    expect(rootPackage.scripts.deploy).toBe('pnpm --filter web run deploy')
    const knipConfig = JSON.parse(await readFile(join(targetDir, 'knip.json'), 'utf8')) as {
      ignoreDependencies: string[]
    }
    expect(knipConfig.ignoreDependencies).not.toContain('@narduk-enterprises/narduk-mapkit')
    const webPackage = JSON.parse(
      await readFile(join(targetDir, 'apps/web/package.json'), 'utf8'),
    ) as {
      description: string
      homepage: string
      narduk: Record<string, unknown>
      scripts: Record<string, string>
    }
    expect(webPackage.description).toBe('Fixture app')
    expect(webPackage.homepage).toBe('http://127.0.0.1:4377')
    expect(webPackage.narduk).toMatchObject({
      name: 'generated-fixture',
      displayName: 'Generated Fixture',
      shortName: 'Generated Fixture',
      url: 'http://127.0.0.1:4377',
      localDevNuxtPort: 4377,
    })
    expect(webPackage.scripts['db:migrate:local']).toContain('narduk-app db migrate')
    // narduk-libs#321: the generated dev script starts Nuxt directly. The old
    // wrapper meant an implicit `doppler run` against the retired app-secret
    // store for every generated app.
    expect(webPackage.scripts.dev).toBe('nuxt dev --host 127.0.0.1')
    expect(webPackage.scripts['dev:test']).toBe(
      'narduk-app assets generate --if-missing && TEST=1 nuxt dev --host 127.0.0.1',
    )
    expect(webPackage.scripts['cf:deploy']).toContain('narduk-app db migrate')
    expect(webPackage.scripts['cf:deploy']).toContain('--workers-build-only')
    expect(webPackage.scripts.deploy).toBe('narduk-app deploy deploy')
    expect(webPackage.scripts['deploy:dry-run']).toBe('narduk-app deploy deploy --dry-run')
    for (const removed of [
      'deploy:dev',
      'deploy:local',
      'deploy:hotfix',
      'hotfix:check',
      'hotfix:build',
    ])
      expect(webPackage.scripts[removed], removed).toBeUndefined()
    expect(webPackage.scripts['performance-budget']).toContain('--font-total-budget-kb 140')
    expect(await readFile(join(targetDir, 'apps/web/app/app.vue'), 'utf8')).toContain('<UApp>')
    expect(await readFile(join(targetDir, 'apps/web/app/app.vue'), 'utf8')).toContain(
      '<NuxtLayout>',
    )
    const generatedNuxtConfig = await readFile(join(targetDir, 'apps/web/nuxt.config.ts'), 'utf8')
    // '@nuxt/ui' is deliberately absent from the modules array: narduk-core's
    // own setup already calls installModule('@nuxt/ui') internally, and a
    // second explicit registration here is redundant (matches the reference
    // app, generator-parity audit narduk-libs#D2).
    expect(generatedNuxtConfig).not.toContain("'@nuxt/ui'")
    // '@nuxt/icon' IS explicit, though, and this is NOT redundant -- live
    // regression coverage for a real build failure this audit found.
    // narduk-core's installModule('@nuxt/ui') itself nests an
    // installModule('@nuxt/icon') call, but that nested install does not
    // finish registering the Nuxt Icon client-bundle virtual file
    // (#build/nuxt-icon-client-bundle) before the build step that consumes
    // it, which fails the whole build with UNLOADABLE_DEPENDENCY when
    // '@nuxt/icon' is only reachable that way. Listing it explicitly here
    // (matching the reference app's own modules array and devDependency
    // exactly) fixes it -- verified live against a fresh `pnpm run build`.
    expect(generatedNuxtConfig).toContain("'@nuxt/icon'")
    expect(generatedNuxtConfig.indexOf("'@narduk-enterprises/narduk-core'")).toBeLessThan(
      generatedNuxtConfig.indexOf("'@nuxt/icon'"),
    )
    expect(generatedNuxtConfig.indexOf("'@nuxt/icon'")).toBeLessThan(
      generatedNuxtConfig.indexOf("'@narduk-enterprises/narduk-shell'"),
    )
    const generatedCi = await readFile(join(targetDir, '.github/workflows/ci.yml'), 'utf8')
    expect(generatedCi).toContain(`nuxt-cloudflare.yml@${NUXT_CLOUDFLARE_WORKFLOW_SHA}`)
    expect(generatedCi).toContain('require-scripts: true')
    expect(generatedCi).toContain('run-tests: true')
    expect(generatedCi).toContain('run-e2e: true')
    expect(generatedCi).not.toMatch(/@v\d/u)
    const wranglerConfig = await readFile(join(targetDir, 'apps/web/wrangler.jsonc'), 'utf8')
    expect(wranglerConfig).toContain('"no_bundle": true')
    expect(wranglerConfig).toContain('"find_additional_modules": true')
    expect(wranglerConfig).toContain('"base_dir": ".output/server"')
    const generatedPlaywrightConfig = await readFile(
      join(targetDir, 'playwright.config.ts'),
      'utf8',
    )
    expect(generatedPlaywrightConfig).toContain(
      'NUXT_SESSION_PASSWORD=narduk-test-only-session-password-000000',
    )
    // Flake policy: one retry with a trace on it, and on the default branch a
    // test that only passes on the retry FAILS rather than reporting green.
    // The event branch must be fail-CLOSED -- an unset GITHUB_EVENT_NAME takes
    // the strict path -- so assert the negated pull-request form, not a
    // positive push check that an unset variable would fall out of.
    expect(generatedPlaywrightConfig).toContain('retries: isCI ? 1 : 0,')
    expect(generatedPlaywrightConfig).not.toContain('retries: process.env.CI ? 2 : 0,')
    expect(generatedPlaywrightConfig).toContain('failOnFlakyTests: strictFlakePolicy,')
    expect(generatedPlaywrightConfig).toContain(
      "isCI && !(process.env.GITHUB_EVENT_NAME ?? '').startsWith('pull_request')",
    )
    // narduk-libs#62 and #417: the port must come from the shared resolver --
    // declared in the primary checkout and CI, derived from the checkout path
    // in a linked worktree, PLAYWRIGHT_PORT over both -- and flow into baseURL,
    // the webServer url, AND the webServer command's PORT env. Otherwise two
    // concurrent worktrees attach to the same fixed port and one test run
    // silently exercises the other lane's app.
    expect(generatedPlaywrightConfig).toContain(
      "} from '@narduk-enterprises/narduk-testkit/playwright/dev-port'",
    )
    expect(generatedPlaywrightConfig).toContain('declaredPort: 4377,')
    // Playwright transpiles this config to CJS (the generated root package.json
    // is not `"type": "module"` and nothing injects tsx), where `import.meta`
    // is a SYNTAX error -- caught live by packed-consumer-smoke.
    expect(generatedPlaywrightConfig).toContain('rootDir: process.cwd(),')
    expect(
      generatedPlaywrightConfig
        .split('\n')
        .filter((line) => !line.trim().startsWith('//') && line.includes('import.meta')),
    ).toEqual([])
    expect(generatedPlaywrightConfig).toContain('const port = devPort.port')
    // Reuse is a decision the resolver makes, never the old `!isCI`: a derived
    // port must not adopt a server this checkout did not start.
    expect(generatedPlaywrightConfig).toContain(
      'const reuseExistingServer = shouldReuseExistingServer({ resolution: devPort })',
    )
    expect(generatedPlaywrightConfig).toContain(
      'assertLocalDevPortAvailable({ resolution: devPort })',
    )
    expect(generatedPlaywrightConfig).toContain('reuseExistingServer,')
    expect(generatedPlaywrightConfig).not.toContain('reuseExistingServer: !isCI,')
    expect(generatedPlaywrightConfig).toContain('baseURL: `http://127.0.0.1:${port}`')
    // /api/health, not just '/': Playwright's own readiness probe only checks
    // for an HTTP 200-403 response, which a page that has not finished SSR
    // rendering can still satisfy. The 'setup' project's global.setup.ts
    // verifies the health body and warms a real page render.
    expect(generatedPlaywrightConfig).toContain('url: `http://127.0.0.1:${port}/api/health`')
    expect(generatedPlaywrightConfig).toContain("name: 'setup'")
    expect(generatedPlaywrightConfig).toContain("dependencies: ['setup']")
    expect(generatedPlaywrightConfig).toContain('`PORT=${port} NUXT_SESSION_PASSWORD=')
    expect(generatedPlaywrightConfig).toContain("process.env.E2E_PREBUILT_ARTIFACT === '1'")
    expect(generatedPlaywrightConfig).toContain('narduk-app e2e-serve ${port}')
    expect(generatedPlaywrightConfig).toContain('pnpm --filter web run dev:test')
    expect(
      await readFile(join(targetDir, 'apps/web/drizzle/0000_app_records.sql'), 'utf8'),
    ).toContain('CREATE TABLE `app_records`')
    expect(await stat(join(targetDir, 'apps/web/wrangler.jsonc'))).toBeDefined()
  })
})

describe('generated app typecheck and lint surfaces', () => {
  const capabilitySets: Array<{ capabilities: string[]; label: string }> = [
    { capabilities: [], label: 'core-only' },
    { capabilities: ['auth'], label: 'auth-only' },
    { capabilities: ['analytics', 'uploads', 'ai', 'mapkit'], label: 'no-seo capabilities' },
    { capabilities: ['seo'], label: 'seo-only' },
    {
      capabilities: ['auth', 'seo', 'analytics', 'uploads', 'ai', 'mapkit'],
      label: 'every capability',
    },
  ]

  function generate(capabilities: string[]): Map<string, string> {
    return asFileMap(
      buildGeneratedFiles({
        appName: 'surface-check',
        capabilities,
        noGit: true,
        targetDir: '/tmp/surface-check',
      }),
    )
  }

  // narduk-libs#172: `site` is a nuxt-site-config key that only reaches the app
  // through @nuxtjs/seo. Emitting it for every capability set made a core-only
  // or auth-only scaffold fail `nuxt typecheck` with TS2353 on its first run.
  it('emits the nuxt-site-config `site` block only for an seo scaffold', () => {
    for (const { capabilities, label } of capabilitySets) {
      const files = generate(capabilities)
      const nuxtConfig = files.get('apps/web/nuxt.config.ts') ?? ''
      const hasSeo = capabilities.includes('seo')
      const webManifest = JSON.parse(files.get('apps/web/package.json') ?? '{}') as {
        dependencies?: Record<string, string>
      }
      const knip = JSON.parse(files.get('knip.json') ?? '{}') as {
        ignoreDependencies?: string[]
      }

      expect(nuxtConfig.includes('  site: {'), label).toBe(hasSeo)
      expect(nuxtConfig.includes('zeroRuntime: true'), label).toBe(hasSeo)
      // A prerendered home would be served without the enforced CSP.
      expect(nuxtConfig, label).not.toContain('prerender: true')
      expect(
        webManifest.dependencies?.['nuxt-og-image'] === PACKAGE_VERSIONS['nuxt-og-image'],
        label,
      ).toBe(hasSeo)
      expect(knip.ignoreDependencies?.includes('nuxt-og-image'), label).toBe(hasSeo)
      // The consts the seo block reads stay used by runtimeConfig either way, so
      // dropping the block never leaves an unused binding behind.
      expect(nuxtConfig).toContain('      appName,')
      expect(nuxtConfig).toContain('      siteUrl,')
    }
  })

  // narduk-libs#349: X reads `og:*` when no `twitter:*` tag is present, and Unhead 3
  // reports every `twitter:*` meta name -- `twitter:card` included -- as deprecated,
  // which turns the shared browser-console contract red on every route of a scaffold.
  it('scaffolds an Open Graph head with declared dimensions and no twitter:* meta', () => {
    for (const { capabilities, label } of capabilitySets) {
      const nuxtConfig = generate(capabilities).get('apps/web/nuxt.config.ts') ?? ''

      expect(nuxtConfig.includes('twitter:'), label).toBe(false)
      if (capabilities.includes('seo')) continue
      // A no-seo scaffold hand-writes the head that narduk-seo would otherwise own.
      for (const tag of [
        "{ property: 'og:title', content: appName }",
        "{ property: 'og:image:alt', content: appName + ' \u2014 ' + appDescription }",
        "{ property: 'og:image:width', content: '1200' }",
        "{ property: 'og:image:height', content: '630' }",
      ]) {
        expect(nuxtConfig, label).toContain(tag)
      }
    }
  })

  // narduk-libs#321: a generated app must not acquire an implicit dependency on
  // a secret manager just by running `pnpm run dev`. The retired wrapper shape
  // `narduk-app dev --project … --config …` meant `doppler run`, so no
  // generated file may carry it, and no generated file may name Doppler at all.
  it('starts development without any secret-store dependency, for every capability set', () => {
    for (const { capabilities, label } of capabilitySets) {
      const files = generate(capabilities)
      const webPackage = JSON.parse(files.get('apps/web/package.json') ?? '{}') as {
        scripts: Record<string, string>
      }
      const rootPackage = JSON.parse(files.get('package.json') ?? '{}') as {
        scripts: Record<string, string>
      }
      const generatedText = [...files.values()].join('\n')

      expect(webPackage.scripts.dev, label).toBe('nuxt dev --host 127.0.0.1')
      expect(rootPackage.scripts.dev, label).toBe('pnpm --filter web run dev')
      // No generated script invokes the wrapper at all, and nothing anywhere in
      // the scaffold carries the retired selector shape or names Doppler.
      // `narduk-app dev:seed` (#378) is a separate, credential-free command,
      // not the wrapper, so a `:` after `dev` is not a match.
      for (const [name, script] of Object.entries({
        ...rootPackage.scripts,
        ...webPackage.scripts,
      })) {
        expect(`${name}: ${script}`, label).not.toMatch(/narduk-app dev(?![\w:-])/u)
      }
      expect(generatedText, label).not.toMatch(/narduk-app dev --project/u)
      expect(generatedText, label).not.toMatch(/doppler/iu)
      // The route an app adopts when it does need credentials locally is named
      // in the generated README, so the migration target is discoverable.
      expect(files.get('README.md'), label).toContain('--credentials nvault')
    }
  })

  // The shared eslint config's type-aware pack resolves each file through the
  // nearest tsconfig.json. apps/web/tsconfig.json extends .nuxt/tsconfig.json,
  // whose include excludes server/**, so without this file the first server
  // directory an app adds fails lint with "was not found by the project
  // service".
  it('emits a server tsconfig for every capability set', () => {
    for (const { capabilities, label } of capabilitySets) {
      const files = generate(capabilities)

      expect([...files.keys()], label).toContain('apps/web/server/tsconfig.json')
      expect(files.get('apps/web/server/tsconfig.json'), label).toBe(
        '{\n  "extends": "../.nuxt/tsconfig.server.json"\n}\n',
      )
    }
  })

  it('puts test-only Nuxt build env in public CI jobs and on private build:ci', () => {
    const publicFiles = generate(['seo'])
    // generate() defaults to private; rebuild public explicitly.
    const publicCi = asFileMap(
      buildGeneratedFiles({
        appName: 'surface-check',
        capabilities: ['seo'],
        noGit: true,
        targetDir: '/tmp/surface-check',
        visibility: 'public',
      }),
    ).get('.github/workflows/ci.yml')!
    expect(publicCi).toContain('NUXT_OG_IMAGE_SECRET: narduk-test-only-og-image-secret-000000')
    expect(publicCi).toContain('NUXT_SESSION_PASSWORD: narduk-test-only-session-password-000000')
    expect(publicCi).toContain('- run: pnpm run quality:static')
    expect(publicCi).not.toContain('secrets.NUXT_OG_IMAGE_SECRET')

    const privateRoot = JSON.parse(publicFiles.get('package.json') ?? '{}') as {
      scripts: Record<string, string>
    }
    expect(privateRoot.scripts['build:ci']).toContain(
      'NUXT_OG_IMAGE_SECRET=narduk-test-only-og-image-secret-000000',
    )
  })

  it('keeps registry auth out of the committed .npmrc for every capability set', () => {
    for (const { capabilities, label } of capabilitySets) {
      const files = generate(capabilities)
      const npmrc = files.get('.npmrc') ?? ''
      const ci = files.get('.github/workflows/ci.yml') ?? ''
      const readme = files.get('README.md') ?? ''

      expect(npmrc, label).toBe(
        'registry=https://registry.npmjs.org\n@narduk-enterprises:registry=https://npm.nard.uk\n',
      )
      expect(npmrc, label).not.toContain('_authToken')
      expect(npmrc, label).not.toContain('${')
      expect(npmrc, label).not.toContain('npm.pkg.github.com')
      expect(ci, label).toContain(`nuxt-cloudflare.yml@${NUXT_CLOUDFLARE_WORKFLOW_SHA}`)
      expect(ci, label).not.toContain('NARDUK_PLATFORM_GH_PACKAGES_READ')
      expect(ci, label).not.toContain('npm.pkg.github.com')
      expect(readme, label).not.toContain('narduk/tokens:GH_PACKAGES_READ')
      expect(readme, label).toContain('https://npm.nard.uk')
      expect(readme, label).toContain('gh-packages-run')
      expect(readme, label).toContain('scope-less `npm-nard-uk` registry')
      expect(files.has('scripts/package-registry-auth.mjs'), label).toBe(false)
      expect(files.has('scripts/gh-packages-run.mjs'), label).toBe(true)
      const root = JSON.parse(files.get('package.json') ?? '{}') as {
        scripts: Record<string, string>
      }
      expect(root.scripts['cf:build'], label).toBe(
        'pnpm install --frozen-lockfile && pnpm --filter web run cf:build',
      )
      expect(root.scripts['cf:build'], label).not.toContain('gh-packages-run')
    }
  })

  // Matches the reference app's live shape (company-hq D-TOOLCHAIN-1,
  // gonogo#104 / narduk-libs#U2). The one registry is the scope-less
  // npm.nard.uk entry Dependabot's proxy needs (narduk-libs#1129); a
  // `scope:` would drop the committed `.npmrc` (narduk-libs#568). Two npm groups, split by `update-types` into a
  // `safe` (minor + patch) lane and a `majors` lane, replace the old single
  // all-in `dependencies` group: a main-branch merge still can't trigger
  // more than one PR per lane (foundation:check item 5.2's "grouping
  // .github/dependabot.yml" acceptance shape, narduk-libs#233, is
  // indifferent to which group name carries the scope).
  it('emits a .github/dependabot.yml with two update-type-split npm groups and a github-actions ecosystem block', () => {
    for (const { capabilities, label } of capabilitySets) {
      const files = generate(capabilities)
      const dependabot = files.get('.github/dependabot.yml') ?? ''

      expect(dependabot, label).toContain("package-ecosystem: 'npm'")
      expect(dependabot, label).toContain("package-ecosystem: 'github-actions'")
      expect(dependabot, label).not.toContain('scope:')
      expect(dependabot, label).toContain('safe:')
      expect(dependabot, label).toContain('majors:')
      expect(dependabot, label).toContain("- '@narduk-enterprises/*'")
      expect(dependabot, label).not.toContain('npm.pkg.github.com')
      expect(dependabot, label).not.toContain('NARDUK_PLATFORM_GH_PACKAGES_READ')
      expect(() => YAML.parse(dependabot), label).not.toThrow()
      const parsed = YAML.parse(dependabot) as {
        version: number
        registries?: Record<string, unknown>
        updates: Array<{
          'package-ecosystem': string
          directory?: string
          registries?: string[]
          'open-pull-requests-limit'?: number
          cooldown?: Record<string, unknown>
          ignore?: Array<{ 'dependency-name': string; versions: string[] }>
          groups: Record<
            string,
            { patterns: string[]; 'update-types'?: string[]; 'applies-to'?: string }
          >
        }>
      }
      expect(parsed.version, label).toBe(2)
      expect(parsed.registries, label).toEqual({
        'npm-nard-uk': {
          type: 'npm-registry',
          url: 'https://npm.nard.uk',
          token: '${{secrets.NPM_NARD_UK_PLACEHOLDER}}',
        },
      })
      expect(parsed.updates, label).toHaveLength(2)
      const npmUpdate = parsed.updates.find((update) => update['package-ecosystem'] === 'npm')
      expect(npmUpdate?.directory, label).toBe('/')
      expect(npmUpdate?.cooldown, label).toEqual({
        'default-days': DEPENDABOT_COOLDOWN_DAYS,
        'semver-major-days': DEPENDABOT_COOLDOWN_DAYS,
        exclude: ['@narduk-enterprises/*'],
      })
      expect(npmUpdate?.ignore, label).toEqual(
        Object.entries(DEPENDENCY_UPDATE_LIMITS).map(([name, limit]) => ({
          'dependency-name': name,
          versions: [`${limit.inclusive ? '>' : '>='}${limit.version}`],
        })),
      )
      const workspace = YAML.parse(files.get('pnpm-workspace.yaml') ?? '') as Record<
        string,
        unknown
      >
      expect(workspace.minimumReleaseAgeExclude, label).toContain('@narduk-enterprises/*')
      expect(npmUpdate?.registries, label).toEqual(['npm-nard-uk'])
      expect(npmUpdate?.['open-pull-requests-limit'], label).toBe(2)
      expect(npmUpdate?.groups['safe'].patterns, label).toEqual(['*', '@narduk-enterprises/*'])
      expect(npmUpdate?.groups['safe']['applies-to'], label).toBe('version-updates')
      expect(npmUpdate?.groups['safe']['update-types'], label).toEqual(['minor', 'patch'])
      expect(npmUpdate?.groups.majors.patterns, label).toEqual(['*', '@narduk-enterprises/*'])
      expect(npmUpdate?.groups.majors['update-types'], label).toEqual(['major'])
      const actionsUpdate = parsed.updates.find(
        (update) => update['package-ecosystem'] === 'github-actions',
      )
      expect(actionsUpdate?.directory, label).toBe('/')
      expect(actionsUpdate?.['open-pull-requests-limit'], label).toBe(1)
      expect(files.has('renovate.json'), label).toBe(false)
    }
  })

  // Merges the `safe` lane once CI is green on its exact head; the majors
  // and github-actions lanes stay manual (gonogo#104 / narduk-libs#U2).
  it('emits a .github/workflows/dependabot-merge.yml that triggers on CI completion and merges only the safe lane', () => {
    for (const { capabilities, label } of capabilitySets) {
      const files = generate(capabilities)
      const mergeWorkflow = files.get('.github/workflows/dependabot-merge.yml') ?? ''

      expect(mergeWorkflow, label).toContain('workflow_run:')
      expect(mergeWorkflow, label).toContain('workflows: [CI]')
      expect(mergeWorkflow, label).toContain(
        "startsWith(github.event.workflow_run.head_branch, 'dependabot/npm_and_yarn/')",
      )
      expect(mergeWorkflow, label).toContain('gh pr merge')
      expect(mergeWorkflow, label).toContain('gh workflow run ci.yml')
      expect(() => YAML.parse(mergeWorkflow), label).not.toThrow()

      // narduk-libs#787: that dispatched CI fires no workflow_run, so the
      // generated ci.yml starts promote.yml itself for a bot-dispatched main
      // run -- after every CI job passed, only for main's head, and only when
      // promote.yml takes `verified-sha`. Nothing waits.
      expect(mergeWorkflow, label).not.toContain('gh run watch')
      const ciWorkflow = files.get('.github/workflows/ci.yml') ?? ''
      const ci = YAML.parse(ciWorkflow) as {
        jobs: Record<
          string,
          {
            needs?: string
            if?: string
            permissions?: Record<string, string>
            steps?: Array<{ run?: string }>
          }
        >
      }
      const dispatch = ci.jobs['promote-dispatch']
      expect(dispatch?.needs, label).toBe('ci')
      expect(dispatch?.if, label).toBe(
        "github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main' && github.actor == 'github-actions[bot]'",
      )
      expect(dispatch?.permissions, label).toEqual({ actions: 'write', contents: 'read' })
      expect(ciWorkflow, label).toContain("grep -Eq '^[[:space:]]+verified-sha:[[:space:]]*$'")
      // Only a 404 reads as "not adopted"; any other API error fails the job.
      expect(ciWorkflow, label).toContain('grep -q "HTTP 404" "$RUNNER_TEMP/promote-lookup.err" ||')
      expect(dispatch?.steps?.[0]?.run, label).not.toContain('|| true')
      expect(ciWorkflow, label).toContain('if [ "$head" != "$VERIFIED_SHA" ]; then')
      expect(ciWorkflow, label).toContain(
        'gh workflow run promote.yml --repo "$REPO" --ref main -f "verified-sha=$VERIFIED_SHA"',
      )
    }
  })

  // components-library-plan.md #2 item 4 (narduk-libs#251): every new app
  // starts on the Nuxt UI element discipline and Tailwind v4 token tier
  // (`design-system`) and the legacy-API guardrails (`nuxt-ui`), the same way
  // it already starts on `core`, `correctness`, `complexity` and `formatting`.
  it('adds the design-system and nuxt-ui capability packs to both generated eslint configs', () => {
    for (const { capabilities, label } of capabilitySets) {
      const files = generate(capabilities)
      const appConfig = files.get('apps/web/eslint.config.mjs') ?? ''
      const rootConfig = files.get('eslint.config.mjs') ?? ''

      expect(appConfig, label).toContain("capabilityPacks: ['core', 'correctness', 'complexity'")
      expect(appConfig, label).toContain("'design-system', 'nuxt-ui']")
      expect(rootConfig, label).toContain("'core',")
      expect(rootConfig, label).toContain("'design-system',")
      expect(rootConfig, label).toContain("'nuxt-ui',")
    }
  })

  // Logan 2026-10-01: strict, 0 errors and 0 warnings. The web app lints through
  // narduk-lint, which fails any warning, so a new app has no warning budget at
  // all (a scaffolded `maxWarnings: 10` would itself fail the lint).
  it('lints the web app through narduk-lint with no warning budget file', () => {
    for (const { capabilities, label } of capabilitySets) {
      const files = generate(capabilities)
      const webManifest = JSON.parse(files.get('apps/web/package.json') ?? '{}') as {
        scripts: Record<string, string>
      }

      expect(webManifest.scripts.lint, label).toBe('nuxt prepare && narduk-lint')
      expect(webManifest.scripts.lint, label).not.toContain('--max-warnings')
      expect(files.has('apps/web/lint-budget.json'), label).toBe(false)
    }
  })

  // SPEC S2 (2026-09-27): a one-day release-age cooldown and an explicit
  // dependency build-script allowlist, both in pnpm-workspace.yaml, read by
  // the pinned pnpm 10.33.4. The estate scope is excluded because the
  // generator pins versions published minutes before it.
  it('writes the supply-chain settings into pnpm-workspace.yaml for every capability set', () => {
    for (const { capabilities, label } of capabilitySets) {
      const files = generate(capabilities)
      const source = files.get('pnpm-workspace.yaml') ?? ''
      const workspace = YAML.parse(source) as Record<string, unknown>
      expect(workspace, label).toEqual({
        packages: ['apps/*'],
        minimumReleaseAge: 1440,
        minimumReleaseAgeExclude: ['@narduk-enterprises/*'],
        allowBuilds: {
          'core-js': false,
          esbuild: true,
          'unrs-resolver': true,
          'vue-demi': false,
          workerd: true,
        },
      })
      // The urgent-bump path is documented where an agent will look for it.
      expect(source, label).toContain('An urgent security bump that cannot wait a day')
      // One allowlist, not two: the root manifest no longer carries one.
      const rootManifest = JSON.parse(files.get('package.json') ?? '{}') as {
        pnpm?: Record<string, unknown>
      }
      expect(rootManifest.pnpm?.onlyBuiltDependencies, label).toBeUndefined()
      expect(rootManifest.pnpm?.allowBuilds, label).toBeUndefined()
    }
  })

  it('pins a pnpm that reads minimumReleaseAgeExclude and allowBuilds', () => {
    // allowBuilds arrived in pnpm 10.26; minimumReleaseAgeExclude in 10.16.
    const rootManifest = JSON.parse(generate([]).get('package.json') ?? '{}') as {
      packageManager: string
    }
    const match = /^pnpm@(\d+)\.(\d+)\.\d+$/u.exec(rootManifest.packageManager)
    expect(match).not.toBeNull()
    const [major, minor] = [Number(match?.[1]), Number(match?.[2])]
    expect(major > 10 || (major === 10 && minor >= 26)).toBe(true)
  })

  // SPEC S3 (2026-09-27): the managed router region carries a checkable
  // quality bar, one line per rule, each linking its handbook chapter.
  it('puts the quality bar in the managed AGENTS.md router region', () => {
    for (const { capabilities, label } of capabilitySets) {
      const agents = generate(capabilities).get('AGENTS.md') ?? ''
      const start = agents.indexOf('<!-- narduk:router:start -->')
      const end = agents.indexOf('<!-- narduk:router:end -->')
      const region = agents.slice(start, end)
      expect(start, label).toBeGreaterThan(-1)
      expect(end, label).toBeGreaterThan(start)

      expect(region, label).toContain('**Quality bar.**')
      expect(region, label).toContain(
        '- Lint: 0 errors, 0 warnings. `narduk-lint` fails any warning, and there is no warning budget: fix a warning, never record it, and delete any `lint-budget.json` the app still has.',
      )
      // narduk-libs#2127: agents look up libs exports before writing a helper.
      expect(region, label).toContain(
        'Before writing a composable, util, server helper or component, search what libs ships: `~/.local/share/agent-infrastructure/scripts/libs-find <need>`. Mark a copy you keep on purpose with `// LIBS-KEEP: <export> <reason>`.',
      )
      // The social-previews line stays as it was.
      expect(region, label).toContain(
        'Every shareable route needs a preview. Maintain the route inventory and run the checks in [docs/social-previews.md](docs/social-previews.md) when adding pages or shipping.',
      )
      const rules = region.split('\n').filter((line) => line.startsWith('- '))
      expect(rules.length, label).toBe(11)
      for (const rule of rules) {
        expect(rule, label).toMatch(
          /\(\[ch\d{2}\]\(https:\/\/github\.com\/narduk-enterprises\/coding-standards\/blob\/main\/standards\/\d{2}-[a-z-]+\.md\)\)$/u,
        )
      }
      for (const needle of [
        '`defineUserMutation`',
        '`withValidatedBody(schema.parse)`',
        '`/api/admin/**`',
        'only what is verified',
        '320 and 375 px',
        '`useSsrNow(key)`',
        '`strict-dynamic`',
        '`expectAccessible`',
        '`pnpm run performance-budget`',
        'only if CI runs it',
        // A private app's CI runs these gates, so the lines state them.
        'which CI runs against every pull request preview',
        'the home spec has it',
        'which CI runs over every build',
        '- CI: this app runs `quality-level: standard`; opting out of a check needs a written reason in `quality-opt-out`.',
      ]) {
        expect(region, label + ': ' + needle).toContain(needle)
      }
      expect(region, label).not.toContain('CSP target:')
      expect(region, label).not.toContain('CI does not run it')
    }
  })

  // A public app does not call the shared workflow, and `upgrade` renders an
  // existing app's block from its own ci.yml: neither may claim a gate its CI
  // does not run.
  it('words the CI-backed quality-bar lines as adoption steps without the standard level', () => {
    for (const options of [
      { visibility: 'public' as const },
      { visibility: 'private' as const, ciQualityLevel: 'legacy' as const },
    ]) {
      const label = JSON.stringify(options)
      const agents =
        asFileMap(
          buildGeneratedFiles({
            appName: 'surface-check',
            noGit: true,
            targetDir: '/tmp/surface-check',
            ...options,
          }),
        ).get('AGENTS.md') ?? ''
      const region = agents.slice(
        agents.indexOf('<!-- narduk:router:start -->'),
        agents.indexOf('<!-- narduk:router:end -->'),
      )
      const rules = region.split('\n').filter((line) => line.startsWith('- '))
      expect(rules.length, label).toBe(10)
      expect(region, label).toContain('CSP target:')
      expect(region, label).toContain('Add it to any route spec you create or change.')
      expect(region, label).toContain('CI does not run it until this app adopts')
      expect(region, label).not.toContain('quality-level: standard')
    }
  })

  // workflows#158 standard gates: what a fresh app needs to pass them. Proven
  // on a built, served scaffold on 2026-09-27; these pin the inputs.
  it('scaffolds the enforced CSP, a budget-sized font set and an accessible home page', () => {
    for (const { capabilities, label } of capabilitySets) {
      const files = generate(capabilities)
      const config = files.get('apps/web/nuxt.config.ts') ?? ''
      expect(config, label).toContain('      headers: { enabled: true, enforce: true },')
      expect(config, label).toContain("    defaults: { subsets: ['latin'] },")
      const web = JSON.parse(files.get('apps/web/package.json') ?? '{}')
      expect(web.devDependencies['nuxt-security'], label).toBe(PACKAGE_VERSIONS['nuxt-security'])
      expect(web.devDependencies['@axe-core/playwright'], label).toBe(
        PACKAGE_VERSIONS['@axe-core/playwright'],
      )
      const home = files.get('apps/web/tests/e2e/home.spec.ts') ?? ''
      expect(home, label).toContain(
        "import { expectAccessible } from '@narduk-enterprises/narduk-testkit/playwright/accessibility'",
      )
      expect(home, label).toContain("await expectAccessible(page, { key: '/' })")
    }
    // axe's html-has-lang is serious: without a lang the home spec fails.
    expect(generate([]).get('apps/web/nuxt.config.ts')).toContain("htmlAttrs: { lang: 'en' },")
  })

  // components-library-plan.md #2 item 4: narduk-shell ships to every
  // generated app by default -- not behind a capability flag, the same way
  // narduk-core always ships -- with an exact pin.
  it('installs narduk-shell as a default module and dependency for every capability set', () => {
    for (const { capabilities, label } of capabilitySets) {
      const files = generate(capabilities)
      const nuxtConfig = files.get('apps/web/nuxt.config.ts') ?? ''
      const webManifest = JSON.parse(files.get('apps/web/package.json') ?? '{}') as {
        dependencies: Record<string, string>
      }

      expect(nuxtConfig, label).toContain("'@narduk-enterprises/narduk-shell'")
      expect(webManifest.dependencies['@narduk-enterprises/narduk-shell'], label).toBe(
        PACKAGE_VERSIONS['@narduk-enterprises/narduk-shell'],
      )
    }
  })

  // components-library-plan.md #2 item 4: unlike every other capability
  // package, narduk-charts is not a Nuxt module (no `nuxt` peer, no
  // `module.ts`) -- it is a plain Vue component library the app imports from
  // directly, so it must never appear in the Nuxt `modules: [...]` array, and
  // it needs a knip ignore because nothing in the scaffold imports it yet.
  it('pins narduk-charts for the charts capability without registering it as a Nuxt module', () => {
    const withCharts = generate(['charts'])
    const webManifest = JSON.parse(withCharts.get('apps/web/package.json') ?? '{}') as {
      dependencies: Record<string, string>
    }
    const nuxtConfig = withCharts.get('apps/web/nuxt.config.ts') ?? ''
    const knipConfig = JSON.parse(withCharts.get('knip.json') ?? '{}') as {
      ignoreDependencies: string[]
    }

    expect(webManifest.dependencies['@narduk-enterprises/narduk-charts']).toBe(
      PACKAGE_VERSIONS['@narduk-enterprises/narduk-charts'],
    )
    expect(nuxtConfig).not.toContain("'@narduk-enterprises/narduk-charts'")
    // narduk-shell still ships regardless of the charts capability.
    expect(nuxtConfig).toContain("'@narduk-enterprises/narduk-shell'")
    expect(knipConfig.ignoreDependencies).toContain('@narduk-enterprises/narduk-charts')

    const withoutCharts = generate([])
    const webManifestWithout = JSON.parse(withoutCharts.get('apps/web/package.json') ?? '{}') as {
      dependencies: Record<string, string>
    }
    const knipConfigWithout = JSON.parse(withoutCharts.get('knip.json') ?? '{}') as {
      ignoreDependencies: string[]
    }
    expect(webManifestWithout.dependencies['@narduk-enterprises/narduk-charts']).toBeUndefined()
    expect(knipConfigWithout.ignoreDependencies).not.toContain('@narduk-enterprises/narduk-charts')
  })

  // narduk-maps follows narduk-charts: a plain Vue library, never a Nuxt module.
  it('pins narduk-maps for the maps capability without registering it as a Nuxt module', () => {
    const withMaps = generate(['maps'])
    const webManifest = JSON.parse(withMaps.get('apps/web/package.json') ?? '{}') as {
      dependencies: Record<string, string>
    }
    const nuxtConfig = withMaps.get('apps/web/nuxt.config.ts') ?? ''
    const knipConfig = JSON.parse(withMaps.get('knip.json') ?? '{}') as {
      ignoreDependencies: string[]
    }

    expect(webManifest.dependencies['@narduk-enterprises/narduk-maps']).toBe(
      PACKAGE_VERSIONS['@narduk-enterprises/narduk-maps'],
    )
    expect(nuxtConfig).not.toContain("'@narduk-enterprises/narduk-maps'")
    // narduk-shell still ships regardless of the maps capability.
    expect(nuxtConfig).toContain("'@narduk-enterprises/narduk-shell'")
    expect(knipConfig.ignoreDependencies).toContain('@narduk-enterprises/narduk-maps')

    const withoutMaps = generate([])
    const webManifestWithout = JSON.parse(withoutMaps.get('apps/web/package.json') ?? '{}') as {
      dependencies: Record<string, string>
    }
    const knipConfigWithout = JSON.parse(withoutMaps.get('knip.json') ?? '{}') as {
      ignoreDependencies: string[]
    }
    expect(webManifestWithout.dependencies['@narduk-enterprises/narduk-maps']).toBeUndefined()
    expect(knipConfigWithout.ignoreDependencies).not.toContain('@narduk-enterprises/narduk-maps')
  })
})

describe('database-free scaffold', () => {
  const DATABASE_PATHS = [
    'apps/web/drizzle.config.ts',
    'apps/web/drizzle/README.md',
    'apps/web/drizzle/0000_app_records.sql',
    'apps/web/server/database/schema.ts',
    'apps/web/server/utils/database.ts',
    'apps/web/migrations.sources.json',
  ]

  function scaffold(databaseBackend: 'd1' | 'none' | undefined, capabilities: string[] = []) {
    return asFileMap(
      buildGeneratedFiles({
        appName: 'publication-viewer',
        capabilities,
        databaseBackend,
        noGit: true,
        targetDir: '/tmp/publication-viewer',
      }),
    )
  }

  it('keeps every database artifact for the default and explicit d1 scaffolds', () => {
    for (const backend of [undefined, 'd1'] as const) {
      const files = scaffold(backend)
      for (const path of DATABASE_PATHS) {
        expect([...files.keys()], String(backend)).toContain(path)
      }
      expect(files.get('apps/web/nuxt.config.ts')).toContain("'#narduk-db'")
      expect(files.get('apps/web/wrangler.jsonc')).toContain('"d1_databases"')
      expect(files.get('apps/web/nuxt.config.ts')).not.toContain("databaseBackend: 'none'")
    }
  })

  it('omits every database artifact when the app declares no database', () => {
    const files = scaffold('none')
    for (const path of DATABASE_PATHS) {
      expect([...files.keys()]).not.toContain(path)
    }
    expect([...files.keys()].some((path) => path.includes('drizzle'))).toBe(false)
  })

  it("declares databaseBackend 'none' to narduk-core instead of aliasing #narduk-db", () => {
    const config = scaffold('none').get('apps/web/nuxt.config.ts') ?? ''

    expect(config).toContain('nardukCore: {')
    expect(config).toContain("databaseBackend: 'none',")
    expect(config).not.toContain('#narduk-db')
    // fileURLToPath is no longer database-only: nitro.cloudflareDev.configPath
    // (nitro-cloudflare-dev wiring) needs it unconditionally now, to resolve
    // wrangler.jsonc's path regardless of databaseBackend.
    expect(config).toContain("import { fileURLToPath } from 'node:url'")
    expect(config).toContain("configPath: fileURLToPath(new URL('./wrangler.jsonc'")
  })

  it('drops the D1 binding from wrangler while keeping other bindings', () => {
    expect(scaffold('none').get('apps/web/wrangler.jsonc')).not.toContain('d1_databases')
    expect(scaffold('none').get('apps/web/wrangler.jsonc')).not.toContain('migrations_dir')
    expect(scaffold('none', ['uploads']).get('apps/web/wrangler.jsonc')).toContain('r2_buckets')
  })

  it('drops the migrate scripts and the drizzle pins from both manifests', () => {
    const files = scaffold('none')
    const web = JSON.parse(files.get('apps/web/package.json') ?? '{}')
    const root = JSON.parse(files.get('package.json') ?? '{}')

    expect(web.scripts).not.toHaveProperty('db:migrate:local')
    expect(web.scripts).not.toHaveProperty('db:migrate:remote')
    expect(root.scripts).not.toHaveProperty('db:migrate:local')
    expect(root.scripts).not.toHaveProperty('db:migrate:remote')
    expect(web.scripts['cf:deploy']).toBe('narduk-app deploy deploy')
    expect(collectVersionedDependencies(web)).not.toHaveProperty('drizzle-orm')
    expect(collectVersionedDependencies(web)).not.toHaveProperty('drizzle-kit')

    const d1Web = JSON.parse(scaffold('d1').get('apps/web/package.json') ?? '{}')
    expect(d1Web.scripts['db:migrate:remote']).toContain('narduk-app db migrate')
    expect(d1Web.scripts['cf:deploy']).toContain('narduk-app db migrate')
    expect(collectVersionedDependencies(d1Web)).toHaveProperty('drizzle-orm')
  })

  it('emits a knip config that still parses without the #narduk-db path mapping', () => {
    const knip = scaffold('none').get('knip.json') ?? ''

    expect(() => JSON.parse(knip)).not.toThrow()
    expect(knip).not.toContain('#narduk-db')
    expect(JSON.parse(knip).workspaces['apps/web']).not.toHaveProperty('paths')
    expect(
      JSON.parse(scaffold('d1').get('knip.json') ?? '{}').workspaces['apps/web'].paths,
    ).toEqual({ '#narduk-db': ['server/database/schema.ts'] })
  })

  it('points app guidance at registerHealthCheck rather than at the schema', () => {
    const guidance = scaffold('none').get('apps/web/AGENTS.md') ?? ''

    expect(guidance).toContain('registerHealthCheck')
    expect(guidance).toContain('not_applicable')
    expect(guidance).not.toContain('#narduk-db')
  })

  it('rejects the auth capability without a database', () => {
    expect(() => scaffold('none', ['auth'])).toThrow(/cannot be combined with databaseBackend/u)
    expect(() => scaffold('none', ['auth'])).toThrow(/Drop the auth capability/u)
  })

  it('rejects a backend the generator cannot scaffold', () => {
    expect(() =>
      buildGeneratedFiles({
        appName: 'hyperdrive-app',
        databaseBackend: 'postgres' as 'd1',
        noGit: true,
        targetDir: '/tmp/hyperdrive-app',
      }),
    ).toThrow(/databaseBackend must be one of 'd1', 'none'/u)
  })

  it('still emits Prettier-canonical files and parses every config surface', async () => {
    const files = buildGeneratedFiles({
      appName: 'no-db-format',
      capabilities: ['seo', 'analytics', 'uploads', 'ai', 'mapkit'],
      databaseBackend: 'none',
      noGit: true,
      targetDir: '/tmp/no-db-format',
    })
    const supported = /\.(?:css|json|jsonc|md|mjs|ts|vue|ya?ml)$/u

    for (const file of files.filter((candidate) => supported.test(candidate.path))) {
      expect(
        await prettier.check(file.contents, {
          endOfLine: 'lf',
          filepath: file.path,
          printWidth: 100,
          semi: false,
          singleQuote: true,
          trailingComma: 'all',
        }),
        file.path,
      ).toBe(true)
    }
    for (const file of files.filter((file) => file.path.endsWith('.json'))) {
      expect(() => JSON.parse(file.contents), file.path).not.toThrow()
    }
    for (const file of files.filter(
      (file) => file.path.endsWith('.ts') || file.path.endsWith('.mjs'),
    )) {
      expect(
        () =>
          ts.transpileModule(file.contents, { compilerOptions: { module: ts.ModuleKind.ESNext } }),
        file.path,
      ).not.toThrow()
    }
  })

  it('records the resolved backend in the JSON report', async () => {
    const targetDir = await makeTempDirectory()
    const report = await createNardukApp({
      appName: 'reported-no-db',
      databaseBackend: 'none',
      noGit: true,
      targetDir,
    })

    expect(report.databaseBackend).toBe('none')
    expect(report.files).not.toContain('apps/web/server/database/schema.ts')
    expect(report.packageVersions).not.toHaveProperty('drizzle-orm')
  })
})

describe('CLI argument parsing', () => {
  it('keeps app exposure independent from repository visibility', async () => {
    const { parseCliArguments } = await import('../src/cli.js')
    const parsed = parseCliArguments([
      'public-viewer',
      '--visibility',
      'private',
      '--exposure',
      'public',
    ])
    const files = asFileMap(buildGeneratedFiles(parsed.options))
    const wrangler = ts.parseConfigFileTextToJson(
      'wrangler.jsonc',
      files.get('apps/web/wrangler.jsonc') ?? '',
    ).config
    expect(wrangler.workers_dev).toBe(true)
    expect(wrangler.preview_urls).toBe(true)
    expect(parsed.options.visibility).toBe('private')
  })

  // narduk-libs#1229: normalizeOptions tells a no-flag app apart from an
  // explicit-but-empty one by `options.capabilities === undefined`, so the CLI
  // has to preserve that distinction rather than joining both to `''`.
  it('leaves capabilities undefined when neither flag was passed, but not otherwise', async () => {
    const { parseCliArguments } = await import('../src/cli.js')
    expect(parseCliArguments(['no-flags']).options.capabilities).toBeUndefined()
    // `--capabilities ''` (a separate empty argument) reads as "flag with no
    // value" and throws, same as any other flag -- `--capabilities=` is the
    // form that carries an explicit empty value.
    expect(parseCliArguments(['explicit-empty', '--capabilities=']).options.capabilities).toBe('')
    expect(parseCliArguments(['explicit-one', '--capability', 'seo']).options.capabilities).toBe(
      'seo',
    )
  })

  // The flag carries no default on purpose (narduk-libs#384): parsing it is
  // pass-through, and every rule about the value lives in normalizeOptions so
  // it holds for a programmatic caller that never touches the CLI.
  it('passes --security-contact through and defaults it to absent', async () => {
    const { parseCliArguments } = await import('../src/cli.js')
    expect(
      parseCliArguments([
        'contactful',
        '--capabilities',
        'seo',
        '--security-contact',
        'mailto:a@b.test',
      ]).options.securityContact,
    ).toBe('mailto:a@b.test')
    expect(parseCliArguments(['contactless']).options.securityContact).toBeUndefined()
  })

  it.each([
    { capabilities: ['auth'], exposure: undefined },
    { capabilities: [], exposure: 'authenticated' as const },
  ])('closes direct hostnames for authenticated apps: %j', (options) => {
    const files = asFileMap(
      buildGeneratedFiles({
        appName: 'private-tool',
        targetDir: '/tmp/private-tool',
        ...options,
      }),
    )
    const wrangler = ts.parseConfigFileTextToJson(
      'wrangler.jsonc',
      files.get('apps/web/wrangler.jsonc') ?? '',
    ).config
    expect(wrangler.workers_dev).toBe(false)
    expect(wrangler.preview_urls).toBe(false)
  })

  // S9 -- the runbook tells every new app to paste this block and then run the
  // check. Until now the block was ~24 hand-typed string literals and the only
  // assertions on it were substrings, so adding a required key to the schema
  // would have shipped a generator whose paste-this block fails the very check
  // it tells you to run -- discovered by the first app to try it, not by CI.
  describe('the deployment block the runbook tells you to paste', () => {
    function pastedBlock(appName: string): unknown {
      const files = asFileMap(buildGeneratedFiles({ appName, targetDir: `/tmp/${appName}` }))
      const runbook = files.get('docs/workers-builds.md') ?? ''
      const fence = /```jsonc\n("deployment": [\s\S]*?)\n```/u.exec(runbook)
      expect(fence, 'the runbook carries a fenced jsonc deployment block').not.toBeNull()
      // The fence holds a fragment ("deployment": {...}) meant to be pasted
      // INTO an object, so it is parsed as one.
      return JSON.parse(`{${fence?.[1] ?? ''}}`)
    }

    it('is valid JSON, not prose that happens to look like it', () => {
      const parsed = pastedBlock('paste-check') as Record<string, unknown>
      expect(isRecord(parsed.deployment)).toBe(true)
    })

    it('is exactly the block narduk-app-tools hands a new app', async () => {
      // narduk-app-tools' own suite pins this fixture to
      // `defaultDeploymentBlock()` AND to `readDeploymentBlock` accepting it,
      // so equality here means the pasted block satisfies the very check the
      // runbook tells the new app to run.
      const canonical: unknown = JSON.parse(await readFile(CANONICAL_DEPLOYMENT_BLOCK, 'utf8'))
      const parsed = pastedBlock('paste-check') as Record<string, unknown>
      expect(parsed.deployment).toEqual(canonical)
    })

    it('names this app in the promotion credential', () => {
      const parsed = pastedBlock('other-app') as {
        deployment: { promotion: { credential: string } }
      }
      expect(parsed.deployment.promotion.credential).toBe(
        'cloudflare/prd/narduk-enterprises-other-app-promote',
      )
    })
  })

  it('rejects a public-preview override for an auth app', () => {
    expect(() =>
      buildGeneratedFiles({
        appName: 'private-tool',
        targetDir: '/tmp/private-tool',
        capabilities: ['auth'],
        exposure: 'public',
      }),
    ).toThrow('Auth apps require authenticated exposure')
  })

  it('supports named options and exact local target resolution', async () => {
    const parsed = (await import('../src/cli.js')).parseCliArguments(
      ['--name', 'named-app', '--target-dir', 'output', '--local-dev-port=3456', '--no-git'],
      '/workspace',
    )
    expect(parsed.options.appName).toBe('named-app')
    expect(parsed.options.targetDir).toBe('/workspace/output')
    expect(parsed.options.localPort).toBe(3456)
    expect(parsed.options.noGit).toBe(true)
  })

  it.each([
    { argv: ['--no-database'], expected: 'none' },
    { argv: ['--database', 'none'], expected: 'none' },
    { argv: ['--database=none'], expected: 'none' },
    { argv: ['--database-backend=d1'], expected: 'd1' },
    { argv: [], expected: undefined },
  ])('parses $argv into databaseBackend $expected', async ({ argv, expected }) => {
    const parsed = (await import('../src/cli.js')).parseCliArguments(
      ['db-flag-app', ...argv],
      '/workspace',
    )
    expect(parsed.options.databaseBackend).toBe(expected)
  })

  it('rejects a database backend the generator cannot scaffold', async () => {
    const { parseCliArguments } = await import('../src/cli.js')
    expect(() => parseCliArguments(['pg-app', '--database', 'postgres'], '/workspace')).toThrow(
      /--database must be d1 or none/u,
    )
  })

  it('documents the database flags in help output', async () => {
    const chunks: string[] = []
    const output = new Writable({
      write(chunk, _encoding, callback) {
        chunks.push(String(chunk))
        callback()
      },
    })
    await runCli({ argv: ['--help'], stdout: output })
    expect(chunks.join('')).toContain('--no-database')
    expect(chunks.join('')).toContain('--database <value>')
  })

  it('prints help without generating files', async () => {
    const chunks: string[] = []
    const output = new Writable({
      write(chunk, _encoding, callback) {
        chunks.push(String(chunk))
        callback()
      },
    })
    const code = await runCli({ argv: ['--help'], stdout: output })
    expect(code).toBe(0)
    expect(chunks.join('')).toContain('create-narduk-app')
  })
})

/**
 * narduk-libs#617: a fresh scaffold could not pass its own gate, and its
 * first CI run was red by construction. Each case below pins one of the
 * defects that made that true, in the direction that proves the fix rather
 * than the direction that happened to be green on a short fixture.
 */
describe('a fresh scaffold passes its own gate', () => {
  // The exact description from the narduk-libs#617 reproduction. Long free
  // text is what crossed printWidth; a short one masks the whole class.
  const LONG_DESCRIPTION =
    'Youth running club site for Austin Rising Runners: season schedule, meets, results, ' +
    'roster and club information for member families.'
  const LONG_DISPLAY_NAME = 'Austin Rising Runners Youth Track and Cross Country Club'

  const PRETTIER_OPTIONS = {
    endOfLine: 'lf',
    printWidth: 100,
    semi: false,
    singleQuote: true,
    trailingComma: 'all',
  } as const

  it('stays Prettier-canonical when the caller free text is long', async () => {
    const files = buildGeneratedFiles({
      appName: 'long-text',
      capabilities: ['auth', 'seo', 'analytics', 'uploads'],
      description: LONG_DESCRIPTION,
      displayName: LONG_DISPLAY_NAME,
      siteUrl: 'https://austin-rising-runners-youth-track-and-cross-country.example.nard.uk',
      noGit: true,
      targetDir: '/tmp/long-text',
    })
    const supported = /\.(?:css|json|jsonc|md|mjs|ts|vue|ya?ml)$/u

    for (const file of files.filter((candidate) => supported.test(candidate.path))) {
      expect(
        await prettier.check(file.contents, { ...PRETTIER_OPTIONS, filepath: file.path }),
        file.path,
      ).toBe(true)
    }
  })

  it('breaks a long const after the "=" exactly where Prettier does', () => {
    const files = new Map(
      buildGeneratedFiles({
        appName: 'long-const',
        capabilities: ['seo'],
        description: LONG_DESCRIPTION,
        noGit: true,
        targetDir: '/tmp/long-const',
      }).map((file) => [file.path, file.contents]),
    )
    // Both emitters that interpolate the description, both broken.
    expect(files.get('apps/web/app/pages/index.vue')).toContain(
      `const description =\n  '${LONG_DESCRIPTION}'`,
    )
    expect(files.get('apps/web/nuxt.config.ts')).toContain(
      `const appDescription =\n  '${LONG_DESCRIPTION}'`,
    )
    // A short one still fits on the declaration line, which is also what
    // Prettier produces -- the helper must not break unconditionally.
    const short = new Map(
      buildGeneratedFiles({
        appName: 'short-const',
        capabilities: ['seo'],
        description: 'A short description.',
        noGit: true,
        targetDir: '/tmp/short-const',
      }).map((file) => [file.path, file.contents]),
    )
    expect(short.get('apps/web/nuxt.config.ts')).toContain(
      "const appDescription = 'A short description.'\n",
    )
  })

  it('does not report its own deliberate pins as unused dependencies', () => {
    const files = new Map(
      buildGeneratedFiles({
        appName: 'knip-fixture',
        capabilities: ['auth', 'seo', 'analytics', 'uploads'],
        noGit: true,
        targetDir: '/tmp/knip-fixture',
      }).map((file) => [file.path, file.contents]),
    )
    const knip = JSON.parse(files.get('knip.json') ?? '{}') as { ignoreDependencies: string[] }
    const web = JSON.parse(files.get('apps/web/package.json') ?? '{}') as {
      dependencies: Record<string, string>
      devDependencies: Record<string, string>
    }
    // Both are really in the generated manifest -- an ignore entry for a
    // dependency the app does not declare would be dead config, and knip
    // reports those too.
    expect(web.dependencies['@narduk-enterprises/narduk-logging']).toBeDefined()
    expect(web.devDependencies.eslint).toBeDefined()
    // Neither is reachable by a named import: narduk-logging is wired through
    // runtimeConfig.nardukLogging, eslint through the narduk-lint binary.
    expect(knip.ignoreDependencies).toContain('@narduk-enterprises/narduk-logging')
    expect(knip.ignoreDependencies).toContain('eslint')
  })

  it('never emits narduk-ai runtimeConfig into an app without the ai capability', () => {
    for (const capabilities of [
      ['auth', 'seo', 'analytics', 'uploads'],
      [],
      ['ai'],
    ] as Capability[][]) {
      const config =
        buildGeneratedFiles({
          appName: 'xai-fixture',
          capabilities,
          noGit: true,
          targetDir: '/tmp/xai-fixture',
        }).find((file) => file.path === 'apps/web/nuxt.config.ts')?.contents ?? ''
      // @narduk-enterprises/narduk-ai declares xaiApiKey itself, with a
      // validator, through defu. An app-side `process.env.XAI_API_KEY || ''`
      // both leaked the key into capability sets that never asked for it and
      // WON that merge for the apps that did, replacing the validated value
      // with an empty string.
      expect(config, JSON.stringify(capabilities)).not.toContain('xaiApiKey:')
    }
  })

  it('builds the local gate with the same script CI builds with', () => {
    const root = JSON.parse(
      buildGeneratedFiles({
        appName: 'gate-fixture',
        capabilities: ['seo'],
        noGit: true,
        targetDir: '/tmp/gate-fixture',
      }).find((file) => file.path === 'package.json')?.contents ?? '{}',
    ) as { scripts: Record<string, string> }
    const segments = root.scripts['quality:static'].split(' && ')

    // `build` alone throws in any seo app with an empty NUXT_OG_IMAGE_SECRET,
    // so the documented local gate was red where CI was green.
    expect(segments).toContain('pnpm run build:ci')
    expect(segments).not.toContain('pnpm run build')
    // `build` survives as the real-secret path.
    expect(root.scripts.build).toBe('pnpm --filter web run build')
    expect(root.scripts['build:ci']).toContain('pnpm run build')
  })

  it('warns that a repo missing from the runner groups queues its first run forever', () => {
    const readme = (visibility: 'private' | 'public') =>
      buildGeneratedFiles({
        appName: 'runner-fixture',
        capabilities: ['seo'],
        noGit: true,
        targetDir: '/tmp/runner-fixture',
        visibility,
      }).find((file) => file.path === 'README.md')?.contents ?? ''

    // Self-hosted jobs sit in `queued` with no log when no runner can pick
    // them up; the portal's runner-queue-eligibility gate flags that centrally.
    expect(readme('private')).toContain('scripts/register-app')
    expect(readme('private')).toContain('runner-queue-eligibility')
    expect(readme('private')).not.toContain('Runner group onboarding')
    // Public apps run on GitHub-hosted runners and never hit this.
    expect(readme('public')).not.toContain('register-app')
  })

  it('carries no development mode, hotfix or validate.yml, and documents ship', () => {
    const files = (visibility: 'private' | 'public') =>
      new Map(
        buildGeneratedFiles({
          appName: 'development-fixture',
          capabilities: ['seo'],
          noGit: true,
          targetDir: '/tmp/development-fixture',
          visibility,
        }).map((file) => [file.path, file.contents]),
      )
    for (const map of [files('private'), files('public')]) {
      expect(map.has('.github/workflows/validate.yml')).toBe(false)
      const docs = map.get('docs/workers-builds.md') ?? ''
      expect(docs).not.toContain('## Development mode')
      expect(docs).not.toContain('development-mode')
      expect(docs).not.toContain('deploy:dev')
      expect(docs).toContain('## Ship')
      expect(docs).toContain('`pnpm ship`')
      expect(map.get('Config/cloudflare-app.json')).not.toContain('"development"')
      const scripts = JSON.parse(map.get('package.json') ?? '{}').scripts
      expect(scripts.ship).toBeDefined()
      for (const removed of ['deploy:dev', 'deploy:local', 'deploy:hotfix', 'hotfix:check'])
        expect(scripts[removed], removed).toBeUndefined()
    }
  })

  it('declares its own half of Config/cloudflare-app.json, agreeing with wrangler.jsonc', async () => {
    const files = buildGeneratedFiles({
      appName: 'declaration-fixture',
      capabilities: ['auth', 'seo', 'analytics', 'uploads'],
      noGit: true,
      targetDir: '/tmp/declaration-fixture',
    })
    const byPath = new Map(files.map((file) => [file.path, file.contents]))
    const root = await makeTempDirectory()
    const webDir = join(root, 'apps', 'web')
    await mkdir(join(webDir, 'scripts'), { recursive: true })
    await mkdir(join(root, 'Config'), { recursive: true })
    for (const path of [
      'apps/web/scripts/validate-manifests.mjs',
      'apps/web/wrangler.jsonc',
      'Config/cloudflare-app.json',
    ]) {
      await writeFile(join(root, path), byPath.get(path)!)
    }

    // The generated pair must agree on the generator's own output -- this is
    // the check that runs pre-deploy on every build, and before this change
    // it could only ever no-op.
    const result = spawnSync(process.execPath, ['scripts/validate-manifests.mjs'], {
      cwd: webDir,
      encoding: 'utf8',
    })
    expect(result.status, result.stderr).toBe(0)
    expect(result.stdout).toContain('agree')
    expect(result.stdout).not.toContain('does not exist yet')
  })
})
