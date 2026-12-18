import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import { chromium } from 'playwright';
const origin = new URL(process.env.APP_URL);
assert.match(origin.origin, /^http:\/\/127\.0\.0\.1:\d+$/);
const out = process.env.CV_TEST_REPORT_DIRECTORY;
const results = [];
const screenshots = [];
const uncaught = [];
const unexpectedRequests = [];
let blockedLegacyFontRequests = 0;
const draftUrl = new URL('/cv/draft', origin).href;
const password = process.env.CV_TEST_PASSWORD;
assert.match(password, /^Fixture![a-f0-9]{32}$/);
const desktop = { width: 1440, height: 930 };
const mobile = { width: 320, height: 720 };
let browser;
const json = { Accept: 'application/json' };
const field = (page, id) => page.locator('#cv-' + id);
const button = (page, name) => page.getByRole('button', { name, exact: true });
const shown = (page, text) => page.getByText(text, { exact: true }).first().waitFor();
const savedStatus = /^Tersimpan · \d/;
const saved = page => page.getByText(savedStatus).first().waitFor();
const section = (page, name) => page.getByRole('heading', { name, exact: true }).waitFor();
const packet = (page, method) => page.waitForResponse(r => r.url() === draftUrl && r.request().method() === method);
const save = page => button(page, 'Simpan draf');
const preview = page => button(page, 'Pratinjau').click();

async function context(viewport, dark) {
    const ctx = await browser.newContext({ viewport, colorScheme: dark ? 'dark' : 'light', serviceWorkers: 'block' });
    await ctx.addInitScript(({ theme, fixtureOrigin }) => {
        if (location.origin === fixtureOrigin) localStorage.setItem('appearance', theme);
    }, { theme: dark ? 'dark' : 'light', fixtureOrigin: origin.origin });
    await ctx.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin === origin.origin || url.protocol === 'data:') {
            if (/^\/cv\/(?!(draft|visibility|publication)$)/.test(url.pathname)) unexpectedRequests.push(url.pathname);
            return route.continue();
        }
        const documentUrl = new URL(route.request().frame().url());
        if (url.hostname === 'fonts.googleapis.com' && documentUrl.pathname !== '/cv/draft') {
            blockedLegacyFontRequests++;
        } else {
            unexpectedRequests.push({ origin: url.origin, document: documentUrl.pathname });
        }
        return route.abort();
    });
    ctx.on('page', page => {
        page.setDefaultTimeout(18000);
        page.on('pageerror', error => uncaught.push(String(error)));
    });
    return ctx;
}

async function scenario(name, test, viewport = desktop, dark = false) {
    const ctx = await context(viewport, dark);
    try {
        const page = await ctx.newPage();
        const facts = await test(page, ctx);
        results.push({ name, passed: true, facts });
        console.log('PASS ' + name + ' ' + JSON.stringify(facts));
    } catch (error) {
        const message = String(error.stack ?? error).replaceAll(password, '[fixture password]');
        results.push({ name, passed: false, error: message });
        console.log('FAIL ' + name + ' ' + message);
    } finally {
        await ctx.close();
    }
}

async function go(page, path) {
    return page.goto(new URL(path, origin).href, { waitUntil: 'domcontentloaded' });
}

async function submitLogin(page, account) {
    await go(page, '/login');
    await page.locator('[name=email]').fill(account + '@cv-testing.test');
    await page.locator('[name=password]').fill(password);
    await page.locator('[data-test=login-button]').click();
}

async function login(page, account) {
    await submitLogin(page, account);
    await page.waitForURL(/\/(onboarding|directory|dashboard|email\/verify|cv\/draft)$/);
}

async function logout(page) {
    const result = await page.evaluate(async () => {
        const token = document.cookie.split('; ').find(part => part.startsWith('XSRF-TOKEN='))?.slice(11);
        const response = await fetch('/logout', {
            method: 'POST', redirect: 'manual',
            headers: { 'X-XSRF-TOKEN': decodeURIComponent(token) },
        });
        return response.type;
    });
    assert.equal(result, 'opaqueredirect');
    assert.equal((await page.request.get(draftUrl, { headers: json })).status(), 401);
}

async function editor(page, account) {
    if (account) await login(page, account);
    const response = await go(page, '/cv/draft');
    assert.equal(response.status(), 200);
    assert.match(response.headers()['cache-control'], /private/);
    assert.match(response.headers()['cache-control'], /no-store/);
    assert.equal(response.headers()['referrer-policy'], 'no-referrer');
    await section(page, 'Data dasar');
    await field(page, 'displayName').waitFor();
    return response;
}

async function draft(page) {
    const response = await page.request.get(draftUrl, { headers: json });
    assert.equal(response.status(), 200);
    assert.match(response.headers()['cache-control'], /private/);
    assert.match(response.headers()['cache-control'], /no-store/);
    return response.json();
}

async function saveAs(page, status, name = 'Simpan draf') {
    const [response] = await Promise.all([packet(page, 'PUT'), button(page, name).click()]);
    assert.equal(response.status(), status);
    const sent = response.request().postDataJSON();
    assert.ok(Number.isInteger(sent.lock_version));
    assert.ok(Object.values(sent.answers).every(value => typeof value === 'string'));
    assert.equal('displayName' in sent.answers, false);
    assert.equal('city' in sent.answers, false);
    return sent;
}

async function next(page, name, version) {
    const sent = await saveAs(page, 204, name === 'Pratinjau draf pribadi' ? 'Tinjau' : 'Bagian berikutnya');
    assert.equal(sent.lock_version, version);
    await section(page, name);
}

async function shot(page, name) {
    const file = name + '.png';
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: join(out, file), fullPage: true, animations: 'disabled' });
    screenshots.push(file);
}

async function noOverflow(page) {
    const sizes = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    assert.equal(sizes[0], sizes[1]);
    return sizes[1];
}

async function runScenarios() {
    await scenario('Authorized empty draft, incomplete profile, CSRF and keyboard at 320px', async page => {
        await login(page, 'partial');
        await go(page, '/dashboard');
        await page.getByRole('link', { name: 'CV Saya', exact: true }).click();
        await section(page, 'Data dasar');
        await field(page, 'displayName').waitFor();
        assert.equal(await noOverflow(page), 320);
        assert.equal(await field(page, 'displayName').getAttribute('readonly'), '');
        assert.equal(await field(page, 'city').inputValue(), '');
        assert.equal(await page.getByRole('link', { name: 'Pengaturan profil' }).count(), 0);
        assert.equal(await page.getByLabel('Nama tampilan', { exact: true }).inputValue(), 'Profil Sintetis Partial');
        assert.equal((await draft(page)).draft.lock_version, 0);
        const csrf = await page.request.put(draftUrl, { headers: json, data: { answers: {}, lock_version: 0 } });
        assert.equal(csrf.status(), 419);
        await field(page, 'displayName').focus();
        await page.keyboard.press('Tab');
        assert.equal(await field(page, 'city').evaluate(el => el === document.activeElement), true);
        await page.keyboard.press('Tab');
        assert.equal(await field(page, 'maritalStatus').evaluate(el => el === document.activeElement), true);
        await field(page, 'occupation').fill('Aktivitas sintetis');
        assert.deepEqual(await saveAs(page, 204), { answers: { occupation: 'Aktivitas sintetis' }, lock_version: 0 });
        await saved(page);
        await button(page, 'Bagian berikutnya').click();
        await shown(page, 'Lengkapi data ini di Pengaturan profil untuk melanjutkan.');
        assert.equal(await field(page, 'city').evaluate(el => el === document.activeElement), true);
        assert.equal(await field(page, 'city').getAttribute('aria-invalid'), 'true');
        await shot(page, 'editor-mobile-320');
        await preview(page);
        await section(page, 'Pratinjau draf pribadi');
        assert.equal(await page.getByRole('list', { name: 'Bagian CV' }).locator('svg').count(), 0);
        assert.equal(await noOverflow(page), 320);
        await shown(page, 'CV perlu persetujuan Anda untuk dipublikasikan');
        await saved(page);
        assert.equal(await page.getByText('Pratinjau memuat perubahan yang belum tersimpan.').count(), 0);
        return { width: 320, latestVersion: (await draft(page)).draft.lock_version, csrf: csrf.status() };
    }, mobile, true);

    await scenario('Authorization excludes guests, unconfirmed, Pendamping, blocked and underage owners', async (page, ctx) => {
        assert.equal((await ctx.request.get(draftUrl, { headers: json })).status(), 401);
        assert.match((await go(page, '/cv/draft')).url(), /\/login$/);
        await login(page, 'unconfirmed');
        assert.match((await go(page, '/cv/draft')).url(), /\/email\/verify$/);
        const failures = {};
        for (const account of ['unconfirmed', 'wali', 'underage', 'blocked']) {
            const blocked = account === 'blocked';
            if (blocked) {
                await submitLogin(page, account);
                await page.getByText(/Akun Anda diblokir/).waitFor();
                assert.equal(new URL(page.url()).pathname, '/login');
            } else if (account !== 'unconfirmed') {
                await login(page, account);
            }

            // Fortify rejects blocked accounts before a session can be established.
            const expected = blocked ? 401 : 403;
            const denied = await ctx.request.get(draftUrl, { headers: json });
            assert.equal(denied.status(), expected);
            assert.doesNotMatch(await denied.text(), /Synthetic private marker/);
            assert.equal((await ctx.request.put(draftUrl, { headers: { ...json, 'Sec-Fetch-Site': 'same-origin' }, data: { answers: {}, lock_version: 1 } })).status(), expected);
            if (account !== 'unconfirmed') {
                assert.equal(await page.getByRole('link', { name: 'CV Saya', exact: true }).count(), 0);
                const response = await go(page, '/cv/draft');
                if (blocked) assert.match(response.url(), /\/login$/);
                else assert.equal(response.status(), 403);
            }
            failures[account] = denied.status();
            if (!blocked) await logout(page);
        }
        return failures;
    });

    await scenario('All sections, normalization, complete maps, clearing, reload and saved preview', async page => {
        await editor(page, 'workflow');
        await field(page, 'maritalStatus').selectOption('Belum pernah menikah');
        await field(page, 'education').selectOption('Sarjana');
        await field(page, 'occupation').fill('  Ilustrator sintetis  ');
        await shot(page, 'editor-desktop');
        await next(page, 'Tentang saya', 0);
        await button(page, 'Sebelumnya').click();
        await section(page, 'Data dasar');
        assert.equal(await field(page, 'occupation').inputValue(), 'Ilustrator sintetis');
        await next(page, 'Tentang saya', 1);
        await button(page, 'Bagian berikutnya').click();
        await shown(page, 'Isi jawaban ini untuk melanjutkan.');
        await field(page, 'about').fill('Draf sintetis.\nBaris kedua.');
        await field(page, 'hobbies').fill('Membaca');
        await next(page, 'Tujuan dan kesiapan menikah', 1);
        await field(page, 'readiness').fill('Jawaban kesiapan sintetis.');
        await field(page, 'timeline').selectOption('6–12 bulan');
        await next(page, 'Kriteria calon', 2);
        await field(page, 'criteria').fill('Kriteria sintetis.');
        await next(page, 'Rencana domisili', 3);
        await field(page, 'relocation').selectOption('Didiskusikan bersama');
        await next(page, 'Nilai dan komunikasi', 4);
        await field(page, 'values').fill('Nilai sintetis.');
        await field(page, 'communication').fill('Komunikasi sintetis.');
        await next(page, 'Pratinjau draf pribadi', 5);
        await shown(page, 'CV perlu persetujuan Anda untuk dipublikasikan');
        await saved(page);
        assert.equal(await page.getByText('Pratinjau memuat perubahan yang belum tersimpan.').count(), 0);
        await shown(page, 'Ilustrator sintetis');
        await shown(page, 'Kabupaten Sintetis');
        await shot(page, 'preview-desktop');
        assert.equal(await noOverflow(page), 1440);
        assert.equal(await page.getByRole('button', { name: /terbitkan/i }).count(), 0);
        await page.getByRole('button', { name: 'Ubah bagian Tentang saya' }).click();
        await field(page, 'hobbies').fill('');
        const change = await saveAs(page, 204);
        assert.equal(change.lock_version, 6);
        assert.equal(change.answers.hobbies, '');
        assert.equal(change.answers.education, 'Sarjana');
        assert.equal(change.answers.values, 'Nilai sintetis.');
        await saved(page);
        await page.reload();
        await section(page, 'Data dasar');
        assert.equal(await field(page, 'occupation').inputValue(), 'Ilustrator sintetis');
        await preview(page);
        await page.getByRole('button', { name: 'Ubah bagian Tentang saya' }).click();
        assert.equal(await field(page, 'hobbies').inputValue(), '');
        assert.equal(await field(page, 'about').inputValue(), 'Draf sintetis.\nBaris kedua.');
        const actual = await draft(page);
        assert.equal(actual.draft.lock_version, 7);
        assert.equal('hobbies' in actual.draft.answers, false);
        return { sections: Object.keys(actual.schema.sections).length, fields: Object.values(actual.schema.sections).flatMap(s => Object.keys(s.fields)).length, version: 7 };
    });

    await scenario('Server 422 keeps inputs and exposes accessible errors', async page => {
        await editor(page, 'validation');
        await field(page, 'education').selectOption('Diploma');
        await field(page, 'occupation').fill('x'.repeat(61));
        await saveAs(page, 422);
        await shown(page, 'Gunakan maksimal 60 karakter.');
        assert.equal(await field(page, 'education').inputValue(), 'Diploma');
        assert.equal(await field(page, 'occupation').inputValue(), 'x'.repeat(61));
        assert.equal(await field(page, 'occupation').getAttribute('aria-invalid'), 'true');
        assert.match(await field(page, 'occupation').getAttribute('aria-describedby'), /cv-occupation-hint cv-occupation-error/);
        assert.equal(await field(page, 'occupation').evaluate(el => el === document.activeElement), true);
        assert.equal((await draft(page)).draft.lock_version, 0);
        await shot(page, 'validation-mobile-320');
        assert.equal(await noOverflow(page), 320);
        return { http: 422, editPreserved: true, focusAndDescriptions: true };
    }, mobile);

    await scenario('Two tabs conflict, compare and explicitly reconcile', async (page, ctx) => {
        await editor(page, 'race');
        const second = await ctx.newPage();
        await editor(second);
        await field(page, 'education').selectOption('Sarjana');
        await field(page, 'occupation').fill('Versi tersimpan');
        await saveAs(page, 204);
        await saved(page);
        await field(second, 'occupation').fill('Versi tab kedua');
        assert.equal((await saveAs(second, 409)).lock_version, 0);
        assert.equal(await field(second, 'occupation').inputValue(), 'Versi tab kedua');
        assert.equal(await save(second).isDisabled(), true);
        await button(second, 'Periksa draf tersimpan').click();
        await button(second, 'Terapkan isian saya').waitFor();
        await second.getByText('Tersimpan · Versi tersimpan').waitFor();
        assert.equal((await draft(second)).draft.answers.occupation, 'Versi tersimpan');
        await shot(second, 'conflict-desktop');
        await button(second, 'Terapkan isian saya').click();
        assert.equal((await draft(second)).draft.lock_version, 1);
        assert.equal(await field(second, 'education').inputValue(), 'Sarjana');
        assert.deepEqual(await saveAs(second, 204), { answers: { occupation: 'Versi tab kedua', education: 'Sarjana' }, lock_version: 1 });
        await saved(second);
        return { staleResponse: 409, version: (await draft(second)).draft.lock_version, unrelatedAnswerPreserved: true };
    });

    await scenario('Real SQLite storage failure holds the section and allows retry', async page => {
        await editor(page, 'storage');
        await field(page, 'maritalStatus').selectOption('Cerai hidup');
        await field(page, 'education').selectOption('Sarjana');
        await field(page, 'occupation').fill('fixture-storage-block');
        await saveAs(page, 503, 'Bagian berikutnya');
        await shown(page, 'Penyimpanan sedang terganggu. Isian Anda masih ada di halaman ini. Coba simpan lagi.');
        await section(page, 'Data dasar');
        assert.equal(await field(page, 'occupation').inputValue(), 'fixture-storage-block');
        assert.equal((await draft(page)).draft.lock_version, 0);
        await field(page, 'occupation').fill('Aktivitas setelah gagal');
        await next(page, 'Tentang saya', 0);
        return { http: 503, latestVersion: (await draft(page)).draft.lock_version };
    });

    await scenario('Lost network before submission and after a committed write', async page => {
        await editor(page, 'network');
        let mode = 'before';
        let committed;
        await page.route(draftUrl, async route => {
            if (route.request().method() !== 'PUT') return route.fallback();
            if (mode === 'after') committed = (await route.fetch()).status();
            return route.abort('failed');
        });
        await field(page, 'occupation').fill('Isian jaringan sintetis');
        await save(page).click();
        await button(page, 'Periksa draf tersimpan').waitFor();
        assert.equal((await draft(page)).draft.lock_version, 0);
        assert.equal(await field(page, 'occupation').inputValue(), 'Isian jaringan sintetis');
        await button(page, 'Periksa draf tersimpan').click();
        await button(page, 'Terapkan isian saya').click();
        mode = 'after';
        await save(page).click();
        await button(page, 'Periksa draf tersimpan').waitFor();
        assert.equal(committed, 204);
        assert.equal((await draft(page)).draft.lock_version, 1);
        await button(page, 'Periksa draf tersimpan').click();
        await shown(page, 'Draf tersimpan sudah memuat perubahan Anda.');
        await button(page, 'Gunakan draf tersimpan').click();
        await saved(page);
        return { beforeCommitVersion: 0, committedHttp: 204, afterRecoveryVersion: 1 };
    });

    await scenario('Duplicate clicks yield one PUT and failed post-save reload is ambiguous', async page => {
        await editor(page, 'repeat');
        let count = 0;
        let reloadAborted = false;
        await page.route(draftUrl, async route => {
            if (route.request().method() === 'PUT') {
                count++;
                await new Promise(resolve => setTimeout(resolve, 450));
                return route.fallback();
            }
            if (count && !reloadAborted) {
                reloadAborted = true;
                return route.abort('failed');
            }
            return route.fallback();
        });
        await field(page, 'occupation').fill('Nilai kirim sekali');
        const sent = packet(page, 'PUT');
        await save(page).evaluate(el => { el.click(); el.click(); el.click(); });
        assert.equal((await sent).status(), 204);
        await button(page, 'Periksa draf tersimpan').waitFor();
        assert.equal(count, 1);
        assert.equal(await page.getByText(savedStatus).count(), 0);
        assert.equal(await field(page, 'occupation').inputValue(), 'Nilai kirim sekali');
        await button(page, 'Periksa draf tersimpan').click();
        await button(page, 'Gunakan draf tersimpan').click();
        await saved(page);
        return { putCount: count, followUpReadFailed: reloadAborted, version: (await draft(page)).draft.lock_version };
    });

    await scenario('Unsaved preview, canceled leave, then navigation after confirmation', async page => {
        await editor(page, 'navigation');
        await field(page, 'occupation').fill('Belum disimpan saat pratinjau');
        await preview(page);
        await shown(page, 'Pratinjau memuat perubahan yang belum tersimpan.');
        await shown(page, 'Belum disimpan saat pratinjau');
        assert.equal((await draft(page)).draft.lock_version, 0);
        await button(page, 'Kembali mengedit').click();
        assert.equal(await field(page, 'occupation').inputValue(), 'Belum disimpan saat pratinjau');
        const leave = page.getByRole('link', { name: 'Kembali', exact: true });
        let prompted = 0;
        let discard = false;
        page.on('dialog', async dialog => {
            assert.equal(dialog.type(), 'beforeunload');
            prompted++;
            if (discard) await dialog.accept();
            else await dialog.dismiss();
        });
        await leave.click({ noWaitAfter: true });
        await page.waitForFunction(() => location.pathname === '/cv/draft');
        assert.equal(prompted, 1);
        await saveAs(page, 204);
        await saved(page);
        await leave.click();
        await page.waitForURL(/\/(onboarding|directory)$/);
        assert.equal(prompted, 1);
        await page.goBack({ waitUntil: 'domcontentloaded' });
        await field(page, 'occupation').fill('Isian yang dibuang');
        discard = true;
        await leave.click();
        await page.waitForURL(/\/(onboarding|directory)$/);
        discard = false;
        await page.goBack({ waitUntil: 'domcontentloaded' });
        await field(page, 'occupation').waitFor();
        assert.equal(await field(page, 'occupation').inputValue(), 'Belum disimpan saat pratinjau');
        assert.equal(prompted, 2);
        return { promptCount: prompted, retainedAfterCancel: true, savedLeaveDidNotWarn: true, discardedInputDidNotReturn: true };
    });

    await scenario('Authenticated back restoration, logout back and private history', async page => {
        let bfcacheRestorations = 0;
        page.on('console', message => {
            if (message.text() === 'cv-test-bfcache-restored') bfcacheRestorations++;
        });
        await page.addInitScript(() => {
            addEventListener('pageshow', event => {
                if (event.persisted) console.info('cv-test-bfcache-restored');
            });
        });
        const html = await editor(page, 'owner');
        assert.doesNotMatch(await html.text(), /Synthetic private marker|Kabupaten Sintetis/);
        await preview(page);
        await shown(page, 'Synthetic private marker owner');
        const historyEvidence = await page.evaluate(() => {
            const serialized = [JSON.stringify(window.history.state), JSON.stringify(localStorage), JSON.stringify(sessionStorage)].join(' ');
            return { serialized, encryption: history.state?.page instanceof ArrayBuffer };
        });
        assert.doesNotMatch(historyEvidence.serialized, /Synthetic private marker|Kabupaten Sintetis/);
        assert.equal(historyEvidence.encryption, true);
        await page.getByRole('link', { name: 'Kembali', exact: true }).click();
        await page.waitForURL(/\/(onboarding|directory)$/);
        await page.goBack({ waitUntil: 'domcontentloaded' });
        await section(page, 'Data dasar');
        await preview(page);
        await shown(page, 'Synthetic private marker owner');
        await page.getByRole('link', { name: 'Kembali', exact: true }).click();
        await page.waitForURL(/\/(onboarding|directory)$/);
        await logout(page);
        await page.goBack({ waitUntil: 'domcontentloaded' });
        await page.waitForURL(/\/login$/);
        assert.equal(await page.getByText('Synthetic private marker owner').count(), 0);
        return { encryptedHistory: true, authorizedBackFetched: true, bfcacheRestorations, logoutBackPath: new URL(page.url()).pathname };
    });

    await scenario('Owner isolation and stale editor after switching accounts', async (page, ctx) => {
        await editor(page, 'owner');
        const original = await draft(page);
        await preview(page);
        await shown(page, 'Synthetic private marker owner');
        await button(page, 'Kembali mengedit').click();
        await field(page, 'occupation').fill('Isian lama milik akun pertama');
        // Keep the edit unsaved while the other tab changes the session.
        await preview(page);
        await shown(page, 'Pratinjau memuat perubahan yang belum tersimpan.');
        const second = await ctx.newPage();
        await go(second, '/dashboard');
        await logout(second);
        await login(second, 'other');
        await editor(second);
        await preview(second);
        await shown(second, 'Synthetic private marker other');
        assert.equal(await second.getByText('Synthetic private marker owner').count(), 0);
        assert.equal((await draft(second)).draft.answers.about, 'Synthetic private marker other');
        const resume = button(page, 'Kembali mengedit');
        if (await resume.isVisible()) {
            // Autosave and a manual click race here; either write must be refused.
            const rejected = packet(page, 'PUT');
            await resume.click();
            assert.equal((await rejected).status(), 403);
        }
        await shown(page, 'Akses ke draf berakhir. Masuk kembali dengan akun pemilik yang memenuhi syarat.');
        assert.equal(await page.getByText('Synthetic private marker owner').count(), 0);
        const current = await draft(second);
        assert.equal(current.draft.lock_version, original.draft.lock_version);
        assert.equal('occupation' in current.draft.answers, false);
        return { ownerMarkerIsolated: true, staleEditorClosed: true, secondOwnerVersion: current.draft.lock_version };
    });
}

let fatalError;
let browserVersion;
try {
    browser = await chromium.launch({
        channel: 'chromium',
        args: ['--disable-background-networking', '--no-first-run'],
        ignoreDefaultArgs: ['--disable-back-forward-cache'],
    });
    browserVersion = browser.version();
    console.log('Managed Chromium ' + browserVersion);
    await runScenarios();
} catch (error) {
    fatalError = String(error.stack ?? error).replaceAll(password, '[fixture password]');
    console.error(fatalError);
} finally {
    await browser?.close();
    await writeFile(join(out, 'browser-results.json'), JSON.stringify({
        browserVersion, results, screenshots, uncaught, unexpectedRequests, blockedLegacyFontRequests, fatalError,
    }, null, 2) + '\n');
}

if (uncaught.length || unexpectedRequests.length) console.error({ uncaught, unexpectedRequests });
const passed = results.filter(result => result.passed).length;
console.log('CV browser scenarios: ' + passed + '/' + results.length + ' passed.');
if (fatalError || results.length !== 11 || passed !== 11 || uncaught.length || unexpectedRequests.length) {
    process.exitCode = 1;
}
