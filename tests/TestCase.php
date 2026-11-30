<?php

namespace Tests;

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use Laravel\Fortify\Features;
use RuntimeException;

abstract class TestCase extends BaseTestCase
{
    public function createApplication(): Application
    {
        $app = parent::createApplication();

        $this->assertIsolatedDatabase($app);

        return $app;
    }

    protected function assertIsolatedDatabase(Application $app): void
    {
        $config = $app->make('config');
        $sqlite = $config->get('database.connections.sqlite');

        // A separate test profile can verify a different, explicitly isolated database.
        if (! $app->environment('testing')
            || $app->configurationIsCached()
            || $config->get('database.default') !== 'sqlite'
            || ($sqlite['driver'] ?? null) !== 'sqlite'
            || ($sqlite['database'] ?? null) !== ':memory:'
            || ! in_array($sqlite['url'] ?? null, [null, ''], true)
            || ($sqlite['foreign_key_constraints'] ?? null) !== true
            || $config->get('mail.default') !== 'array'
            || $config->get('session.driver') !== 'array'
            || $config->get('cache.default') !== 'array'
            || $config->get('queue.default') !== 'sync'
        ) {
            throw new RuntimeException('The default test suite requires uncached testing configuration, isolated SQLite with foreign keys, and local test service drivers.');
        }
    }

    protected function skipUnlessFortifyHas(string $feature, ?string $message = null): void
    {
        if (! Features::enabled($feature)) {
            $this->markTestSkipped($message ?? "Fortify feature [{$feature}] is not enabled.");
        }
    }
}
