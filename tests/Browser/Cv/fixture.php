<?php

use App\Models\Role;
use App\Models\User;
use Illuminate\Contracts\Console\Kernel as ConsoleKernel;
use Illuminate\Foundation\Bootstrap\LoadConfiguration;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Symfony\Component\Console\Input\ArgvInput;

if (! in_array(PHP_SAPI, ['cli', 'cli-server'], true)
    || (PHP_SAPI === 'cli-server' && ($_SERVER['REMOTE_ADDR'] ?? '') !== '127.0.0.1')) {
    http_response_code(403);
    exit;
}

$root = dirname(__DIR__, 3);
$relativeWork = getenv('CV_TEST_WORK_DIRECTORY');
if (! is_string($relativeWork) || ! preg_match('#^storage/logs/cv-testing/run-[a-zA-Z0-9]{6}/work$#D', $relativeWork)) {
    throw new RuntimeException('Expected a disposable CV test directory.');
}
$work = realpath($root.'/'.$relativeWork);
if ($work === false || str_replace('\\', '/', $work) !== str_replace('\\', '/', $root.'/'.$relativeWork)) {
    throw new RuntimeException('CV test directory must resolve inside this checkout.');
}

$command = PHP_SAPI === 'cli' ? ($argv[1] ?? null) : null;
$building = $command === 'wayfinder:generate';
if (PHP_SAPI === 'cli' && ! in_array($command, ['wayfinder:generate', 'seed', 'audit', 'verify'], true)) {
    throw new RuntimeException('Expected a CV test build, seed, or audit command.');
}

require $root.'/vendor/autoload.php';
$app = require $root.'/bootstrap/app.php';
$app->useEnvironmentPath($work);
$app->usePublicPath($work.'/public');

$app->afterBootstrapping(LoadConfiguration::class, static function ($app) use ($building, $work): void {
    $config = $app['config'];
    $sqlite = $config->get('database.connections.sqlite');
    $database = $sqlite['database'] ?? null;
    $safeDatabase = $building
        ? $database === ':memory:'
        : is_string($database) && is_file($database)
            && realpath($database) === $work.DIRECTORY_SEPARATOR.'cv-fixtures.sqlite';

    if (! $app->environment($building ? 'testing' : 'local')
        || $app->configurationIsCached()
        || is_file($app->getCachedRoutesPath())
        || ! $safeDatabase
        || $config->get('database.default') !== 'sqlite'
        || ($sqlite['driver'] ?? null) !== 'sqlite'
        || ($sqlite['foreign_key_constraints'] ?? null) !== true
        || ! blank($sqlite['url'] ?? null)
        || $config->get('session.driver') !== ($building ? 'array' : 'database')
        || $config->get('cache.default') !== ($building ? 'array' : 'database')
        || (! $building && (
            ! preg_match('#^http://127\.0\.0\.1:\d+$#D', $config->get('app.url'))
            || $config->get('session.connection') !== 'sqlite'
            || $config->get('cache.stores.database.connection') !== 'sqlite'
            || $config->get('cache.stores.database.lock_connection') !== 'sqlite'
        ))
        || $config->get('mail.default') !== 'array'
        || $config->get('queue.default') !== 'sync'
        || ! in_array($config->get('broadcasting.default'), [null, 'null'], true)
        || $config->get('registration.policies') !== []
    ) {
        throw new RuntimeException('Unsafe CV test environment. Expected uncached, isolated SQLite and local service drivers.');
    }
});

if ($building) {
    exit($app->handleCommand(new ArgvInput));
}

if (PHP_SAPI === 'cli') {
    $app->make(ConsoleKernel::class)->bootstrap();

    $db = realpath(config('database.connections.sqlite.database'));
    if (realpath(DB::select('PRAGMA database_list')[0]->file ?? '') !== $db) {
        throw new RuntimeException('Unexpected SQLite connection for the CV test fixture.');
    }

    if (in_array($command, ['audit', 'verify'], true)) {
        $drafts = DB::table('cv_drafts')
            ->join('users', 'users.id', '=', 'cv_drafts.user_id')
            ->orderBy('users.email')
            ->get(['users.email', 'cv_drafts.answers', 'cv_drafts.lock_version']);
        $publications = DB::table('cv_publications')->count();
        echo json_encode([
            'drafts' => $drafts,
            'publications' => $publications,
        ], JSON_THROW_ON_ERROR | JSON_PRETTY_PRINT).PHP_EOL;

        if ($command === 'verify') {
            $expectedVersions = [
                'blocked' => 1, 'navigation' => 1, 'network' => 1, 'other' => 1,
                'owner' => 1, 'partial' => 1, 'race' => 2, 'repeat' => 1, 'storage' => 1,
                'unconfirmed' => 1, 'underage' => 1, 'wali' => 1, 'workflow' => 7,
            ];
            $expectedMarkers = ['blocked', 'other', 'owner', 'unconfirmed', 'underage', 'wali'];
            $versions = [];
            foreach ($drafts as $draft) {
                $account = explode('@', $draft->email, 2)[0];
                $versions[$account] = $draft->lock_version;
                $answers = json_decode($draft->answers, true, flags: JSON_THROW_ON_ERROR);
                if (in_array($account, $expectedMarkers, true) && $answers !== ['about' => 'Synthetic private marker '.$account]) {
                    fwrite(STDERR, "A denied or stale editor altered a fixture owner draft.\n");
                    exit(1);
                }
            }
            ksort($versions);
            if ($versions !== $expectedVersions || $publications !== 0) {
                fwrite(STDERR, "Unexpected CV test writes or publication rows.\n");
                exit(1);
            }
        }
        exit;
    }

    if (filesize($db) !== 0) {
        throw new RuntimeException('Expected a fresh disposable database.');
    }
    if (Artisan::call('migrate', ['--force' => true]) !== 0) {
        throw new RuntimeException('Fixture migrations failed.');
    }

    $password = getenv('CV_TEST_PASSWORD');
    if (! is_string($password) || ! preg_match('/^Fixture![a-f0-9]{32}$/D', $password)) {
        throw new RuntimeException('Missing disposable login password.');
    }
    $account = static fn (string $key, array $attributes = []) => User::factory()->create([
        'email' => $key.'@cv-testing.test',
        'name' => 'Profil Sintetis '.ucfirst($key),
        'password' => $password,
        'date_of_birth' => '1996-02-17',
        'is_verified' => false,
        'phone_number' => null,
        'location' => 'Kabupaten Sintetis',
        ...$attributes,
    ]);

    $account('partial', ['date_of_birth' => null, 'age' => null, 'location' => null]);
    foreach (['workflow', 'race', 'validation', 'network', 'storage', 'repeat', 'navigation'] as $key) {
        $account($key);
    }
    foreach ([
        'owner' => [],
        'other' => ['location' => 'Kota Pemilik Kedua'],
        'unconfirmed' => ['email_verified_at' => null],
        'wali' => ['role_id' => Role::query()->where('name', 'guardian')->sole()->id],
        'blocked' => ['is_blocked' => true],
        'underage' => ['date_of_birth' => null, 'age' => '17'],
    ] as $key => $attributes) {
        $account($key, $attributes)->cvDraft()->create([
            'answers' => (object) ['about' => 'Synthetic private marker '.$key],
            'lock_version' => 1,
        ]);
    }

    DB::unprepared(<<<'SQL'
        CREATE TRIGGER reject_fixture_draft BEFORE INSERT ON cv_drafts
        WHEN instr(NEW.answers, 'fixture-storage-block') > 0
        BEGIN
            SELECT RAISE(ABORT, 'Fixture CV storage failure');
        END
        SQL);

    echo "Disposable CV browser fixtures seeded.\n";
    exit;
}

$path = urldecode(parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH));
$public = $app->publicPath();
$asset = realpath($public.$path);
if ($asset && str_starts_with($asset, realpath($public).DIRECTORY_SEPARATOR) && is_file($asset)) {
    return false;
}

if ($path === '/up') {
    header('X-CV-Test-Run: '.basename(dirname($work)));
}
$app->handleRequest(Request::capture());
