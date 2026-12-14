import { test, expect } from '@playwright/test';

test.describe('UI Testing - Fitur Auth Zawjan', () => {
    test('UI-AUTH-001: Login dengan kredensial valid mengarahkan ke dashboard', async ({ page }) => {
        await page.goto('/login');
        await page.fill('#email', 'zayd@halalin.test');
        await page.fill('#password', 'password');
        await page.click('[data-test="login-button"]');

        await expect(page).toHaveURL(/\/dashboard$/);
        await expect(page.locator('body')).toContainText('Akh Zayd');
    });

    test('UI-AUTH-002: Pesan error tampil saat password salah', async ({ page }) => {
        await page.goto('/login');
        await page.fill('#email', 'zayd@halalin.test');
        await page.fill('#password', 'salah123');
        await page.click('[data-test="login-button"]');

        await expect(page).toHaveURL(/\/login$/);
        await expect(page.locator('body')).toContainText(
            'These credentials do not match our records.'
        );
    });

    test('UI-AUTH-003: Form login tidak terkirim bila field kosong', async ({ page }) => {
        await page.goto('/login');
        await page.click('[data-test="login-button"]');

        await expect(page).toHaveURL(/\/login$/);
        const emailValid = await page.locator('#email').evaluate((el: HTMLInputElement) => el.validity.valid);
        expect(emailValid).toBe(false);
    });

    test('UI-AUTH-004: Format email tidak lengkap ditahan oleh input type=email', async ({ page }) => {
        await page.goto('/login');
        await page.fill('#email', 'zayd@');
        await page.fill('#password', 'password');
        await page.click('[data-test="login-button"]');

        await expect(page).toHaveURL(/\/login$/);
        const emailValid = await page.locator('#email').evaluate((el: HTMLInputElement) => el.validity.valid);
        expect(emailValid).toBe(false);
    });

    test('UI-AUTH-005: User dapat mendaftar melalui form register', async ({ page }) => {
        await page.goto('/register');
        await page.fill('#name', 'Siti Rahma');
        await page.fill('#email', 'siti@halalin.test');
        await page.fill('#password', 'rahasia123');
        await page.fill('#password_confirmation', 'rahasia123');
        await page.click('[data-test="register-user-button"]');

        await expect(page).toHaveURL(/\/dashboard$/);
    });

    test('UI-AUTH-006: Error tampil bila konfirmasi password berbeda', async ({ page }) => {
        await page.goto('/register');
        await page.fill('#name', 'Siti Rahma');
        await page.fill('#email', 'siti.beda@halalin.test');
        await page.fill('#password', 'rahasia123');
        await page.fill('#password_confirmation', 'rahasia999');
        await page.click('[data-test="register-user-button"]');

        await expect(page).toHaveURL(/\/register$/);
        await expect(page.locator('body')).toContainText('password');
    });

    test('UI-AUTH-007: Error tampil bila mendaftar dengan email yang sudah dipakai', async ({ page }) => {
        await page.goto('/register');
        await page.fill('#name', 'Khadijah Duplikat');
        await page.fill('#email', 'khadijah@halalin.test');
        await page.fill('#password', 'rahasia123');
        await page.fill('#password_confirmation', 'rahasia123');
        await page.click('[data-test="register-user-button"]');

        await expect(page).toHaveURL(/\/register$/);
        await expect(page.locator('body')).toContainText(
            'The email has already been taken.'
        );
    });

    test('UI-AUTH-008: Logout mengakhiri sesi secara nyata', async ({ page }) => {
        await page.goto('/login');
        await page.fill('#email', 'zayd@halalin.test');
        await page.fill('#password', 'password');
        await page.click('[data-test="login-button"]');
        await expect(page).toHaveURL(/\/dashboard$/);

        await page.click('[data-test="logout-button"]');
        await expect(page).toHaveURL(/\/$/);

        await page.goto('/dashboard');
        await expect(page).toHaveURL(/\/login$/);
    });

    test('UI-AUTH-009: Guest yang membuka halaman chat diarahkan ke login', async ({ page }) => {
        await page.goto('/chat');
        await expect(page).toHaveURL(/\/login$/);
    });

    test('UI-AUTH-010: Navigasi antar halaman login dan register berfungsi', async ({ page }) => {
        await page.goto('/login');
        await page.click('text=Sign up');

        await expect(page).toHaveURL(/\/register$/);
        await expect(page.locator('body')).toContainText('Create an account');
    });
});
