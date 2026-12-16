import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { writeSync } from 'node:fs';
import { copyFile, mkdir, mkdtemp, open, rm, stat, writeFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { basename, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const fixture = 'tests/Browser/Cv/fixture.php';
const mode = process.argv[2] ?? 'all';
if (!['all', 'unit', 'ui'].includes(mode)) {
    throw new Error('Expected all, unit, or ui.');
}

const reports = join(root, 'storage/logs/cv-testing');
await mkdir(reports, { recursive: true });
const report = await mkdtemp(join(reports, 'run-'));
const work = join(report, 'work');
const relativeWork = relative(root, work).split(sep).join('/');
await mkdir(join(work, 'views'), { recursive: true });
console.log('CV test reports: ' + report);

const systemEnv = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    /^(PATH|SYSTEMROOT|WINDIR|SYSTEMDRIVE|COMSPEC|PATHEXT|OS|USERPROFILE|LOCALAPPDATA|APPDATA|PROGRAMDATA|PROGRAMFILES(?:\(X86\))?|TEMP|TMP|TMPDIR|HOME|LANG|LC_.*|XDG_.*|HTTPS?_PROXY|NO_PROXY)$/i.test(key),
));
const unitEnv = {
    ...systemEnv,
    CV_TEST_WORK_DIRECTORY: relativeWork,
    APP_ENV: 'testing',
    REGISTRATION_USE_PLACEHOLDERS: 'false',
    APP_NAME: 'Zawjan',
    APP_DEBUG: 'false',
    APP_KEY: 'base64:' + randomBytes(32).toString('base64'),
    APP_CONFIG_CACHE: relativeWork + '/config.php',
    APP_ROUTES_CACHE: relativeWork + '/routes.php',
    APP_EVENTS_CACHE: relativeWork + '/events.php',
    APP_PACKAGES_CACHE: relativeWork + '/packages.php',
    APP_SERVICES_CACHE: relativeWork + '/services.php',
    LARAVEL_STORAGE_PATH: work,
    APP_MAINTENANCE_DRIVER: 'file',
    VIEW_COMPILED_PATH: join(work, 'views'),
    DB_CONNECTION: 'sqlite',
    DB_DATABASE: ':memory:',
    DB_URL: '',
    DB_FOREIGN_KEYS: 'true',
    SESSION_DRIVER: 'array',
    CACHE_STORE: 'array',
    MAIL_MAILER: 'array',
    QUEUE_CONNECTION: 'sync',
    BROADCAST_CONNECTION: 'null',
    LOG_CHANNEL: 'stderr',
    BCRYPT_ROUNDS: '4',
};

function start(command, args, env, stdio) {
    const child = spawn(command, args, {
        cwd: root, env, stdio, windowsHide: true,
    });
    const done = new Promise((resolve, reject) => {
        child.once('error', reject);
        child.once('close', (code, signal) => resolve({ code, signal }));
    });
    // The server may exit while readiness is being checked.
    done.catch(() => {});
    return { child, done };
}

async function run(label, command, args, env, filename, stdoutToReportOnly = false) {
    const log = await open(join(report, filename), 'w');
    try {
        const { child, done } = start(command, args, env, ['ignore', 'pipe', 'pipe']);
        child.stdout.on('data', chunk => {
            writeSync(log.fd, chunk);
            if (!stdoutToReportOnly) process.stdout.write(chunk);
        });
        child.stderr.on('data', chunk => {
            if (!stdoutToReportOnly) writeSync(log.fd, chunk);
            process.stderr.write(chunk);
        });
        const { code, signal } = await done;
        if (code !== 0) {
            throw Object.assign(new Error(label + ' exited with ' + (signal ?? code)), {
                exitCode: code,
            });
        }
    } finally {
        await log.close();
    }
}

async function loopbackPort() {
    const socket = createServer();
    await new Promise((resolve, reject) => {
        socket.once('error', reject);
        socket.listen(0, '127.0.0.1', resolve);
    });
    const { port } = socket.address();
    await new Promise((resolve, reject) => {
        socket.close(error => error ? reject(error) : resolve());
    });
    return port;
}

async function startFixture(port, env) {
    const log = await open(join(report, 'server.log'), 'w');
    try {
        return start('php', [
            '-d', 'opcache.enable_cli=1', '-d', 'opcache.validate_timestamps=0',
            '-S', '127.0.0.1:' + port, '-t', join(work, 'public'), join(root, fixture),
        ],
            env, ['ignore', log.fd, log.fd]);
    } finally {
        await log.close();
    }
}

async function waitForFixture(server, url, runId) {
    for (let attempt = 0; attempt < 40; attempt++) {
        if (server.child.exitCode !== null || server.child.signalCode || !server.child.pid) {
            await server.done;
            throw new Error('The loopback PHP server exited during startup. See server.log.');
        }
        try {
            const response = await fetch(url + '/up', { signal: AbortSignal.timeout(1000) });
            await response.body?.cancel();
            if (response.ok && response.headers.get('x-cv-test-run') === runId) return;
        } catch {
            // PHP may still be starting.
        }
        await delay(150);
    }
    throw new Error('The loopback PHP server failed its readiness check. See server.log.');
}

async function runUnit() {
    await run('CV schema unit tests', 'php', [
        'vendor/bin/pest', 'tests/Unit/CvSchemaTest.php', '--colors=never',
        '--cache-directory', join(work, 'pest-cache'),
        '--log-junit', join(report, 'unit-junit.xml'),
    ], unitEnv, 'unit.log');
}

async function runBrowser() {
    if (!process.env.npm_execpath) {
        throw new Error('Start the CV browser suite with npm run test:cv:ui.');
    }
    await mkdir(join(work, 'public'));
    // Keep the usual site icons and artwork in the private document root.
    for (const asset of ['apple-touch-icon.png', 'favicon.ico', 'favicon.svg', 'robots.txt', 'zawjan-hero.svg']) {
        await copyFile(join(root, 'public', asset), join(work, 'public', asset));
    }
    await run('Frontend build', process.execPath, [process.env.npm_execpath, 'run', 'build'],
        unitEnv, 'build.log');
    await stat(join(work, 'public/build/manifest.json'));

    const port = await loopbackPort();
    const runId = basename(report);
    const url = 'http://127.0.0.1:' + port;
    const database = join(work, 'cv-fixtures.sqlite');
    const browserEnv = {
        ...unitEnv,
        APP_ENV: 'local',
        APP_URL: url,
        DB_DATABASE: database,
        SESSION_DRIVER: 'database',
        SESSION_CONNECTION: 'sqlite',
        SESSION_DOMAIN: '',
        SESSION_SECURE_COOKIE: 'false',
        SESSION_COOKIE: 'cv_test_session',
        CACHE_STORE: 'database',
        DB_CACHE_CONNECTION: 'sqlite',
        DB_CACHE_LOCK_CONNECTION: 'sqlite',
        CV_TEST_PASSWORD: 'Fixture!' + randomBytes(16).toString('hex'),
        CV_TEST_REPORT_DIRECTORY: report,
    };
    let server;
    let browserError;
    try {
        await writeFile(database, '', { flag: 'wx' });
        await run('CV fixture setup', 'php', [fixture, 'seed'], browserEnv, 'fixture.log');
        server = await startFixture(port, browserEnv);
        await waitForFixture(server, url, runId);
        console.log('CV loopback server ready at ' + url + ' (PID ' + server.child.pid + ').');
        await run('CV browser scenarios', process.execPath, ['tests/Browser/Cv/scenarios.mjs'], {
            ...browserEnv,
            ...(process.env.PLAYWRIGHT_BROWSERS_PATH !== undefined && {
                PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH,
            }),
        }, 'browser.log');
    } catch (error) {
        browserError = error;
    } finally {
        if (server) {
            server.child.kill();
            await server.done.catch(() => {});
            console.log('CV loopback server stopped.');
        }
        if (server) {
            try {
                await run('CV database audit', 'php', [fixture, browserError ? 'audit' : 'verify'],
                    browserEnv, 'browser-db-audit.json', true);
            } catch (error) {
                if (!browserError) throw error;
                console.error(error.message);
            }
        }
    }
    if (browserError) throw browserError;
}

try {
    if (mode !== 'ui') await runUnit();
    if (mode !== 'unit') await runBrowser();
    console.log('CV testing passed.');
} catch (error) {
    console.error(error.message);
    process.exitCode = error.exitCode || 1;
} finally {
    await rm(work, { recursive: true, force: true, maxRetries: 3 });
    console.log('Disposable CV test files removed.');
}
