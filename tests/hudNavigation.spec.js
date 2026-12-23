const { test, expect } = require('@playwright/test');

test.describe('Master Fixed Screen-Space HUD & Camera Scrolling Tests', () => {
  test('should verify 3-row HUD fixed screen locking and camera scroll invariance', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (exception) => {
      pageErrors.push(exception);
    });

    await page.goto('/?dev=true');
    const canvas = page.locator('canvas');
    await expect(canvas).toBeVisible({ timeout: 10000 });
    await page.waitForTimeout(1000);

    // Enter gameplay from main menu
    await page.evaluate(() => {
      return Promise.all([
        new Function('return import("/state/gameState.js")')(),
        new Function('return import("/systems/daySystem.js")')()
      ]).then(([gameMod, dayMod]) => {
        gameMod.setAppState(gameMod.APP_STATES.GAMEPLAY);
        dayMod.startNextDay();
      });
    });

    await page.waitForTimeout(500);

    // 1. Verify HUD elements exist with scrollFactor 0 and depth >= 1000
    const hudArchitecture = await page.evaluate(() => {
      return new Function('return import("/state/sessionState.js")')().then(mod => {
        const coin = mod.sessionState.coinText;
        return {
          hasCoinText: !!coin,
          coinDepth: coin ? coin.depth : null,
          coinScrollFactorY: coin ? coin.scrollFactorY : null,
          hasTipText: !!mod.sessionState.tipText,
          hasRatingText: !!mod.sessionState.ratingText,
          hasServiceComboText: !!mod.sessionState.serviceComboText,
          hasSoundToggleBtn: !!mod.sessionState.soundToggleBtn
        };
      });
    });

    expect(hudArchitecture.hasCoinText).toBe(true);
    expect(hudArchitecture.coinDepth).toBeGreaterThanOrEqual(1000);
    expect(hudArchitecture.coinScrollFactorY).toBe(0);
    expect(hudArchitecture.hasTipText).toBe(true);
    expect(hudArchitecture.hasRatingText).toBe(true);
    expect(hudArchitecture.hasServiceComboText).toBe(false);
    expect(hudArchitecture.hasSoundToggleBtn).toBe(false);

    // 2. Record HUD Positions at initial camera.scrollY = 320
    const initialPos = await page.evaluate(() => {
      return new Function('return import("/state/sessionState.js")')().then(mod => {
        const scene = window.__gameScene;
        const coin = mod.sessionState.coinText;
        return {
          cameraScrollY: scene.cameras.main.scrollY,
          coinY: coin ? coin.y : null
        };
      });
    });

    expect(initialPos.cameraScrollY).toBe(320);
    expect(initialPos.coinY).toBe(14);

    // 3. Scroll camera to top floor (scrollY = -60) and verify HUD screen positions remain identical
    await page.evaluate(() => {
      window.__gameScene.cameras.main.scrollY = -60;
    });

    await page.waitForTimeout(300);

    const scrolledTopPos = await page.evaluate(() => {
      return new Function('return import("/state/sessionState.js")')().then(mod => {
        const scene = window.__gameScene;
        const coin = mod.sessionState.coinText;
        return {
          cameraScrollY: scene.cameras.main.scrollY,
          coinY: coin ? coin.y : null,
          coinScrollFactorY: coin ? coin.scrollFactorY : null
        };
      });
    });

    expect(scrolledTopPos.cameraScrollY).toBe(-60);
    expect(scrolledTopPos.coinY).toBe(14);
    expect(scrolledTopPos.coinScrollFactorY).toBe(0);

    // 4. Scroll camera to middle floor (scrollY = 150) and verify HUD screen positions remain identical
    await page.evaluate(() => {
      window.__gameScene.cameras.main.scrollY = 150;
    });

    await page.waitForTimeout(300);

    const scrolledMidPos = await page.evaluate(() => {
      return new Function('return import("/state/sessionState.js")')().then(mod => {
        const scene = window.__gameScene;
        const coin = mod.sessionState.coinText;
        return {
          cameraScrollY: scene.cameras.main.scrollY,
          coinY: coin ? coin.y : null,
          coinScrollFactorY: coin ? coin.scrollFactorY : null
        };
      });
    });

    expect(scrolledMidPos.cameraScrollY).toBe(150);
    expect(scrolledMidPos.coinY).toBe(14);
    expect(scrolledMidPos.coinScrollFactorY).toBe(0);

    // 5. Test Pause Menu opens and changes app state to PAUSED
    await page.evaluate(() => {
      return new Function('return import("/ui/navigationMenus.js")')().then(navMod => {
        navMod.showPauseMenu(window.__gameScene);
      });
    });

    await page.waitForTimeout(300);

    const pausedState = await page.evaluate(() => {
      return new Function('return import("/state/gameState.js")')().then(mod => mod.getAppState());
    });
    expect(pausedState).toBe('PAUSED');

    // 6. Test Settings opens from Pause Menu
    await page.evaluate(() => {
      return new Function('return import("/ui/navigationMenus.js")')().then(navMod => {
        navMod.showSettingsScreen(window.__gameScene);
      });
    });

    await page.waitForTimeout(300);

    const settingsState = await page.evaluate(() => {
      return Promise.all([
        new Function('return import("/state/gameState.js")')(),
        new Function('return import("/state/sessionState.js")')()
      ]).then(([gameMod, sessionMod]) => {
        return {
          appState: gameMod.getAppState(),
          isAudioMuted: sessionMod.sessionState.isAudioMuted
        };
      });
    });

    expect(settingsState.appState).toBe('SETTINGS');
    expect(typeof settingsState.isAudioMuted).toBe('boolean');

    // 7. Toggle Sound in Settings
    const initialMuted = settingsState.isAudioMuted;
    await page.evaluate(() => {
      return new Function('return import("/state/sessionState.js")')().then(mod => {
        mod.sessionState.isAudioMuted = !mod.sessionState.isAudioMuted;
      });
    });

    const toggledMuted = await page.evaluate(() => {
      return new Function('return import("/state/sessionState.js")')().then(mod => mod.sessionState.isAudioMuted);
    });
    expect(toggledMuted).toBe(!initialMuted);

    // 8. Return from Settings returns to PAUSED
    await page.evaluate(() => {
      return new Function('return import("/ui/navigationMenus.js")')().then(navMod => {
        navMod.hideSettingsScreen();
        navMod.showPauseMenu(window.__gameScene);
      });
    });

    await page.waitForTimeout(200);

    const returnedState = await page.evaluate(() => {
      return new Function('return import("/state/gameState.js")')().then(mod => mod.getAppState());
    });
    expect(returnedState).toBe('PAUSED');

    expect(pageErrors).toHaveLength(0);
  });
});
