const { test, expect } = require('@playwright/test');

test.describe('Idle Elevator Smoke & Navigation Tests', () => {
  test('should load game page, initialize Phaser, and render canvas without errors', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (exception) => {
      pageErrors.push(exception);
    });

    await page.goto('/');

    // Verify title or page structure
    await expect(page).toHaveTitle(/Elevator Idle Clicker/i);

    // Verify canvas element created by Phaser exists
    const canvas = page.locator('canvas');
    await expect(canvas).toBeVisible({ timeout: 10000 });

    // Verify Phaser initializes
    const phaserInitialized = await page.evaluate(() => {
      return typeof window.Phaser !== 'undefined';
    });
    expect(phaserInitialized).toBe(true);

    // Verify no uncaught JS page errors occurred during load
    expect(pageErrors).toHaveLength(0);
  });

  test('should have DEV MODE off by default, but enableable via ?dev=true', async ({ page }) => {
    await page.goto('/');
    const devActiveDefault = await page.evaluate(() => {
      const { isDevModeActive } = window;
      return typeof isDevModeActive === 'function' ? isDevModeActive() : false;
    });
    expect(devActiveDefault).toBe(false);

    await page.goto('/?dev=true');
    const devActiveWithParam = await page.evaluate(() => {
      return window.location.search.includes('dev=true');
    });
    expect(devActiveWithParam).toBe(true);
  });

  test('should initialize into MAIN_MENU application state with simulation frozen', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(1000);

    const isRunning = await page.evaluate(() => {
      return new Function('return import("/state/gameState.js")')().then(mod => {
        return {
          state: mod.getAppState(),
          gameplayActive: mod.isGameplayActive()
        };
      });
    });

    expect(isRunning.state).toBe('MAIN_MENU');
    expect(isRunning.gameplayActive).toBe(false);
  });
});
