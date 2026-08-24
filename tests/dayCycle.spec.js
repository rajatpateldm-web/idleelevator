const { test, expect } = require('@playwright/test');

test.describe('Overnight Phase, Daily Rent Settlement & Summary Tests', () => {
  test('should advance through phases to OVERNIGHT and render Daily Summary', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (exception) => {
      pageErrors.push(exception);
    });

    await page.goto('/?dev=true');
    const canvas = page.locator('canvas');
    await expect(canvas).toBeVisible({ timeout: 10000 });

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

    // Verify initial day state
    const initialDayState = await page.evaluate(() => {
      return new Function('return import("/systems/daySystem.js")')().then(mod => mod.getDayState());
    });

    expect(initialDayState.currentDay).toBe(1);
    expect(initialDayState.currentPhaseId).toBe('MORNING');

    // Fast-forward or set phase to CLOSING
    await page.evaluate(() => {
      window.__daySystemDev.setPhase('CLOSING');
    });
    await page.waitForTimeout(200);

    const closingState = await page.evaluate(() => {
      return new Function('return import("/systems/daySystem.js")')().then(mod => mod.getDayState());
    });
    expect(closingState.currentPhaseId).toBe('CLOSING');

    // Transition to OVERNIGHT
    await page.evaluate(() => {
      window.__daySystemDev.setPhase('OVERNIGHT');
    });
    await page.waitForTimeout(400);

    // Verify Overnight state, pause state, and Daily Summary modal
    const overnightState = await page.evaluate(() => {
      return Promise.all([
        new Function('return import("/systems/daySystem.js")')(),
        new Function('return import("/state/sessionState.js")')(),
        new Function('return import("/systems/daySettlementSystem.js")')()
      ]).then(([dayMod, sessionMod, settleMod]) => {
        return {
          dayState: dayMod.getDayState(),
          isPaused: dayMod.isDayPaused(),
          isDailySummaryOpen: sessionMod.sessionState.isDailySummaryOpen,
          hasModalContainer: !!sessionMod.sessionState.dailySummaryModalContainer,
          ledger: settleMod.getDailyLedger(),
          lastRentCollectedDay: settleMod.getLastRentCollectedDay()
        };
      });
    });

    expect(overnightState.dayState.currentPhaseId).toBe('OVERNIGHT');
    expect(overnightState.isPaused).toBe(true);
    expect(overnightState.isDailySummaryOpen).toBe(true);
    expect(overnightState.hasModalContainer).toBe(true);
    expect(overnightState.lastRentCollectedDay).toBe(1);
    expect(overnightState.ledger.rentCollected).toBeGreaterThan(0);

    // Dismiss summary modal and start Day 2
    await page.evaluate(() => {
      return Promise.all([
        new Function('return import("/ui/modals.js")')(),
        new Function('return import("/systems/daySystem.js")')()
      ]).then(([modalMod, dayMod]) => {
        modalMod.hideDailySummaryModal();
        dayMod.advanceToNextDay();
      });
    });
    await page.waitForTimeout(200);

    const day2State = await page.evaluate(() => {
      return Promise.all([
        new Function('return import("/systems/daySystem.js")')(),
        new Function('return import("/state/sessionState.js")')(),
        new Function('return import("/systems/daySettlementSystem.js")')()
      ]).then(([dayMod, sessionMod, settleMod]) => {
        return {
          dayState: dayMod.getDayState(),
          isPaused: dayMod.isDayPaused(),
          isDailySummaryOpen: sessionMod.sessionState.isDailySummaryOpen,
          ledger: settleMod.getDailyLedger()
        };
      });
    });

    expect(day2State.dayState.currentDay).toBe(2);
    expect(day2State.dayState.currentPhaseId).toBe('MORNING');
    expect(day2State.isPaused).toBe(false);
    expect(day2State.isDailySummaryOpen).toBe(false);
    expect(day2State.ledger.rentCollected).toBe(0);

    expect(pageErrors).toHaveLength(0);
  });

  test('should handle save and reload during Overnight without duplicate rent', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (exception) => {
      pageErrors.push(exception);
    });

    await page.goto('/?dev=true');
    const canvas = page.locator('canvas');
    await expect(canvas).toBeVisible({ timeout: 10000 });

    // Enter gameplay and advance to Overnight on Day 1
    const initialCoins = await page.evaluate(() => {
      return Promise.all([
        new Function('return import("/state/gameState.js")')(),
        new Function('return import("/systems/daySystem.js")')(),
        new Function('return import("/state/playerState.js")')()
      ]).then(([gameMod, dayMod, playerMod]) => {
        gameMod.setAppState(gameMod.APP_STATES.GAMEPLAY);
        dayMod.startNextDay();
        window.__daySystemDev.setPhase('OVERNIGHT');
        return playerMod.playerState.coins;
      });
    });

    await page.waitForTimeout(300);

    // Save and reload
    await page.evaluate(() => {
      return new Function('return import("/save/saveManager.js")')().then(mod => mod.saveGameData());
    });

    await page.reload();
    await expect(page.locator('canvas')).toBeVisible({ timeout: 10000 });

    const postReloadState = await page.evaluate(() => {
      return Promise.all([
        new Function('return import("/save/saveManager.js")')(),
        new Function('return import("/state/playerState.js")')(),
        new Function('return import("/systems/daySettlementSystem.js")')()
      ]).then(([saveMod, playerMod, settleMod]) => {
        saveMod.loadSavedData();
        const coinsBeforeRepeat = playerMod.playerState.coins;
        // Trigger settlement for Day 1 again to verify idempotency guard
        settleMod.settleDailyRentAndStats(null, 1);
        const coinsAfterRepeat = playerMod.playerState.coins;

        return {
          coinsBeforeRepeat,
          coinsAfterRepeat,
          lastRentCollectedDay: settleMod.getLastRentCollectedDay()
        };
      });
    });

    expect(postReloadState.coinsAfterRepeat).toBe(postReloadState.coinsBeforeRepeat);
    expect(postReloadState.lastRentCollectedDay).toBe(1);
    expect(pageErrors).toHaveLength(0);
  });
});
