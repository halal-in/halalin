import { test, expect, type Page } from 'playwright/test';

// Run against an isolated server with test policies and non-delivering mail.
async function submitRegistration(
    page: Page,
    email: string,
    confirmation = 'UjiZawjan!2026',
) {
    const response = await page.goto('/register');
    expect(
        response?.status(),
        'Registration requires all three policy fixtures',
    ).toBe(200);
    await page.fill('#name', 'Siti Rahma');
    await page.fill('#email', email);
    await page.fill('#date_of_birth', '2000-01-01');
    await page.fill('#password', 'UjiZawjan!2026');
    await page.fill('#password_confirmation', confirmation);
    await page.check('#policy-terms_of_service');
    await page.check('#policy-privacy_policy');
    await page.check('#policy-taaruf_acknowledgement');
    await page.click('[data-test="register-user-button"]');
}

test.describe('UI Testing - Fitur Auth Zawjan', () => {
    test('UI-AUTH-001: Login dengan kredensial valid mengarahkan ke dashboard', async ({
        page,
    }) => {
        await page.goto('/login');
        await page.fill('#email', 'zayd@halalin.test');
        await page.fill('#password', 'password');
        await page.click('[data-test="login-button"]');

        await expect(page).toHaveURL(/\/dashboard$/);
        await expect(page.locator('body')).toContainText('Akh Zayd');
    });

    test('UI-AUTH-002: Pesan error tampil saat password salah', async ({
        page,
    }) => {
        await page.goto('/login');
        await page.fill('#email', 'zayd@halalin.test');
        await page.fill('#password', 'salah123');
        await page.click('[data-test="login-button"]');

        await expect(page).toHaveURL(/\/login$/);
        await expect(page.locator('body')).toContainText(
            'These credentials do not match our records.',
        );
    });

    test('UI-AUTH-003: Form login tidak terkirim bila field kosong', async ({
        page,
    }) => {
        await page.goto('/login');
        await page.click('[data-test="login-button"]');

        await expect(page).toHaveURL(/\/login$/);
        const emailValid = await page
            .locator('#email')
            .evaluate((el: HTMLInputElement) => el.validity.valid);
        expect(emailValid).toBe(false);
    });

    test('UI-AUTH-004: Format email tidak lengkap ditahan oleh input type=email', async ({
        page,
    }) => {
        await page.goto('/login');
        await page.fill('#email', 'zayd@');
        await page.fill('#password', 'password');
        await page.click('[data-test="login-button"]');

        await expect(page).toHaveURL(/\/login$/);
        const emailValid = await page
            .locator('#email')
            .evaluate((el: HTMLInputElement) => el.validity.valid);
        expect(emailValid).toBe(false);
    });

    test('Pendaftaran menampilkan kesalahan di kolom pertama yang tidak valid', async ({
        page,
    }) => {
        await page.goto('/register');
        const submit = page.locator('[data-test="register-user-button"]');
        await submit.click();

        const name = page.locator('#name');
        await expect(name).toBeFocused();
        await expect(name).toHaveAccessibleDescription('Nama lengkap wajib diisi.');
        await name.fill('Siti Rahma');
        await expect(name).not.toHaveAttribute('aria-invalid', 'true');

        const email = page.locator('#email');
        await email.fill('siti@');
        await submit.click();
        await expect(email).toBeFocused();
        await expect(email).toHaveAccessibleDescription(
            'Masukkan alamat email yang valid.',
        );
    });

    test('UI-AUTH-005: User dapat mendaftar melalui form register', async ({
        page,
    }) => {
        const email = `siti-${Date.now()}@halalin.test`;
        await submitRegistration(page, email);
        await expect(page).toHaveURL(/\/email\/verify$/, { timeout: 15_000 });
        await expect(page.getByText(email, { exact: true })).toBeVisible();
    });

    test('UI-AUTH-006: Error tampil bila konfirmasi password berbeda', async ({
        page,
    }) => {
        await submitRegistration(page, 'siti.beda@halalin.test', 'Rahasia999!');

        await expect(page).toHaveURL(/\/register$/);
        await expect(page.locator('#register-password-error')).toContainText(
            'confirmation',
        );
    });

    test('UI-AUTH-007: Error tampil bila mendaftar dengan email yang sudah dipakai', async ({
        page,
    }) => {
        await submitRegistration(page, 'khadijah@halalin.test');

        await expect(page).toHaveURL(/\/register$/);
        await expect(page.locator('#register-email-error')).toContainText(
            'The email has already been taken.',
        );
    });

    test('UI-AUTH-008: Logout mengakhiri sesi secara nyata', async ({
        page,
    }) => {
        await page.goto('/login');
        await page.fill('#email', 'zayd@halalin.test');
        await page.fill('#password', 'password');
        await page.click('[data-test="login-button"]');
        await expect(page).toHaveURL(/\/dashboard$/);

        await page.getByRole('button', { name: 'Keluar' }).click();
        await expect(page).toHaveURL(/\/$/);

        await page.goto('/dashboard');
        await expect(page).toHaveURL(/\/login$/);
    });

    test('UI-AUTH-009: Guest yang membuka halaman chat diarahkan ke login', async ({
        page,
    }) => {
        await page.goto('/chat');
        await expect(page).toHaveURL(/\/login$/);
    });

    test('UI-AUTH-010: Navigasi antar halaman login dan register berfungsi', async ({
        page,
    }) => {
        await page.goto('/login');
        await page.getByRole('link', { name: 'Daftar' }).click();

        await expect(page).toHaveURL(/\/register$/);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(
            'Buat akun Zawjan',
        );
        await expect(page.getByRole('link', { name: 'Masuk' })).toHaveAttribute(
            'href',
            '/login',
        );
        const links = page.getByRole('link', { name: /^Baca / });
        await expect(links).toHaveCount(3);
        for (const link of await links.all()) {
            const opened = page.waitForEvent('popup');
            await link.click();
            const document = await opened;
            await expect(document.locator('main h1')).toContainText('Zawjan');
            await expect(document.locator('main')).toContainText(
                'Dokumen sementara',
            );
            await document.close();
        }
    });

    test('Pendaftaran undangan mempertahankan akses kembali ke undangan', async ({
        page,
    }) => {
        await page.goto('/register?invited=1');
        await expect(page.getByRole('link', { name: 'Masuk' })).toHaveAttribute(
            'href',
            '/pendamping/invitation/redeem?continue=sign-in',
        );
        await expect(
            page.getByRole('link', { name: 'Kembali ke undangan' }),
        ).toHaveAttribute('href', '/pendamping/invitation/redeem');
    });
});
