import inertia from '@inertiajs/vite';
import { wayfinder } from '@laravel/vite-plugin-wayfinder';
import babel from '@rolldown/plugin-babel';
import tailwindcss from '@tailwindcss/vite';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { bunny } from 'laravel-vite-plugin/fonts';
import { resolve } from 'node:path';
import { defineConfig, lazyPlugins } from 'vite-plus';

const cvTestDirectory = process.env.CV_TEST_WORK_DIRECTORY;
if (cvTestDirectory && !/^storage\/logs\/cv-testing\/run-[a-zA-Z0-9]{6}\/work$/.test(cvTestDirectory)) {
    throw new Error('Expected a disposable CV test build directory.');
}

export default defineConfig({
    ...(cvTestDirectory && {
        envDir: cvTestDirectory,
        build: { outDir: resolve(cvTestDirectory, 'public/build') },
        resolve: {
            alias: {
                '@/actions': resolve(cvTestDirectory, 'wayfinder/actions'),
                '@/routes': resolve(cvTestDirectory, 'wayfinder/routes'),
                '@/wayfinder': resolve(cvTestDirectory, 'wayfinder/wayfinder'),
            },
        },
    }),
    plugins: lazyPlugins(() => [
        laravel({
            input: [
                'resources/css/app.css',
                'resources/js/app.tsx',
            ],
            refresh: true,
            fonts: [
                bunny('Instrument Sans', {
                    weights: [400, 500, 600],
                }),
                // Zawjan Panel Moderator
                bunny('Plus Jakarta Sans', {
                    weights: [400, 500, 600, 700],
                }),
                bunny('Playfair Display', {
                    weights: [600, 700],
                }),
            ],
        }),
        inertia(),
        react(),
        babel({
            presets: [reactCompilerPreset()],
        }),
        tailwindcss(),
        wayfinder({
            formVariants: true,
            ...(cvTestDirectory && {
                command: 'php tests/Browser/Cv/fixture.php wayfinder:generate',
                path: `${cvTestDirectory}/wayfinder`,
            }),
        }),
    ]),
    server: {
        watch: {
            ignored: [
                '**/.agents/**',
                '**/.claude/**',
                '**/.cursor/**',
                '**/.junie/**',
                '**/vendor/**',
            ],
        },
    },
    lint: {
        ignorePatterns: [
            'vendor/**',
            'node_modules/**',
            'public/**',
            'bootstrap/ssr/**',
            'tailwind.config.js',
            'resources/js/actions/**',
            'resources/js/components/ui/*',
            'resources/js/routes/**',
            'resources/js/wayfinder/**',
        ],
        options: {
            denyWarnings: true,
            typeAware: true,
        },
    },
    fmt: {
        printWidth: 80,
        tabWidth: 4,
        singleQuote: true,
        semi: true,
        singleAttributePerLine: false,
        htmlWhitespaceSensitivity: 'css',
        ignorePatterns: [
            '.github/**',
            'composer.json',
            'resources/js/components/ui/*',
            'resources/views/mail/*',
        ],
        sortTailwindcss: {
            functions: ['clsx', 'cn', 'cva'],
            stylesheet: 'resources/css/app.css',
        },
    },
});
