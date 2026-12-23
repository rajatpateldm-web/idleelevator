// Elevator Idle - Application Entry Point & Orchestrator
import { createGameConfig } from './config/gameConfig.js';
import { RANDOM_EVENTS } from './config/passengers.js';
import { TIMING_BALANCE } from './config/timing.js';
import { BREAKDOWN_BALANCE } from './config/breakdown.js';
import { elevatorState } from './state/elevatorState.js';
import { sessionState } from './state/sessionState.js';
import { getAudioContext } from './audio/audioManager.js';
import { initAdMob } from './ads/adManager.js';
import { loadSavedData, saveGameData, checkAndShowOfflineEarnings } from './save/saveManager.js';
import { generateSolidTextures } from './world/visuals.js';
import { createBuildingVisuals } from './world/building.js';
import { createElevatorVisuals } from './entities/elevator.js';
import { createFloorButtons } from './ui/floorButtons.js';
import { createPinnedHUD, updateHUD } from './ui/hud.js';
import { handleOperatorTick } from './systems/operatorSystem.js';
import { handleShopRentAndLifecycle } from './systems/shopSystem.js';
import { spawnPassenger, updatePassengers, clearAllPassengers } from './systems/passengerSystem.js';
import { handleRandomEventTick, triggerRandomEvent, closeAllGameplayModals, openDailySummaryModal } from './ui/modals.js';
import { tickDayCycle, startNextDay, restoreDayNumber, onDayOvernight } from './systems/daySystem.js';
import { settleDailyRentAndStats } from './systems/daySettlementSystem.js';
import { createDayHUD, tickDayHUD } from './ui/dayHud.js';
import { initRushSystem } from './systems/rushSystem.js';
import { isGameplayActive } from './state/gameState.js';
import { showMainMenu, registerEnterGameplay, registerExitToMainMenu } from './ui/navigationMenus.js';

function create() {
    const scene = this;
    if (typeof window !== 'undefined') {
        window.__gameScene = scene;
    }

    // 1. Persistence & Ad Integration
    loadSavedData();
    initAdMob();

    // 2. Procedural Crisp Textures
    generateSolidTextures(scene);

    // 3. Extended Vertical Skyscraper Camera Bounds
    scene.cameras.main.setBounds(0, -60, 360, 1100);
    scene.cameras.main.scrollY = 320;
    setupFreeTouchScroll(scene);

    elevatorState.passengersUntilBreakdown = Phaser.Math.Between(
        BREAKDOWN_BALANCE.MIN_PASSENGERS_THRESHOLD,
        BREAKDOWN_BALANCE.MAX_PASSENGERS_THRESHOLD
    );

    // 4. Building Architecture, Staircases & Floor Units
    createBuildingVisuals(scene);

    // 5. Elevator System
    createElevatorVisuals(scene);

    // 6. Floor Action Call Buttons
    createFloorButtons(scene);

    // 7. Fixed HUD & Upgrade Panels
    createPinnedHUD(scene);

    // 7a. Day/Clock HUD strip (placed below existing HUD banners)
    createDayHUD(scene);

    // 8. Breakdown Warning Banner
    elevatorState.breakdownBanner = scene.add.text(145, 120, '⚠️ OUT OF ORDER', {
        fontSize: '10px',
        color: '#ff4757',
        backgroundColor: '#1e272e',
        padding: { x: 4, y: 2 },
        fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(40).setVisible(false);

    // 9. Dynamic Passenger Spawner (Only active during GAMEPLAY)
    sessionState.passengerSpawnEvent = scene.time.addEvent({
        delay: TIMING_BALANCE.PASSENGER_SPAWN_INTERVAL_MS,
        callback: () => {
            if (!isGameplayActive() || sessionState.isDailySummaryOpen) return;
            spawnPassenger(scene);
            if (sessionState.activeRandomEvent && sessionState.activeRandomEvent.id === 'shopping_rush') {
                scene.time.delayedCall(TIMING_BALANCE.SHOPPING_RUSH_EXTRA_SPAWN_DELAY_MS, () => {
                    if (isGameplayActive() && !sessionState.isDailySummaryOpen) spawnPassenger(scene);
                });
            }
        },
        loop: true
    });

    // 10. Automation Operator Loop (Only active during GAMEPLAY)
    scene.time.addEvent({
        delay: TIMING_BALANCE.OPERATOR_LOOP_MS,
        callback: () => {
            if (isGameplayActive() && !sessionState.isDailySummaryOpen) handleOperatorTick(scene);
        },
        loop: true
    });

    // 11. Passive Commercial Shop Rent & Contract Loop (Only active during GAMEPLAY)
    scene.time.addEvent({
        delay: TIMING_BALANCE.SHOP_RENT_TICK_MS,
        callback: () => {
            if (isGameplayActive() && !sessionState.isDailySummaryOpen) handleShopRentAndLifecycle(scene);
        },
        loop: true
    });

    // 12. Auto-Save Timer (Only active during GAMEPLAY)
    scene.time.addEvent({
        delay: TIMING_BALANCE.AUTO_SAVE_INTERVAL_MS,
        callback: () => {
            if (isGameplayActive()) saveGameData();
        },
        loop: true
    });

    // 13. Investor Boost, Random Event & Day Cycle Countdown Loop (Only active during GAMEPLAY)
    scene.time.addEvent({
        delay: TIMING_BALANCE.COUNTDOWN_TICK_MS,
        callback: () => {
            if (!isGameplayActive()) return;

            if (sessionState.isDailySummaryOpen) return;

            if (sessionState.investorBoostTimeRemaining > 0) {
                sessionState.investorBoostTimeRemaining--;
                if (sessionState.investorBoostText) {
                    sessionState.investorBoostText.setText(`💰 +50% Surge: ${sessionState.investorBoostTimeRemaining}s`).setVisible(true);
                }
            } else if (sessionState.investorBoostText) {
                sessionState.investorBoostText.setVisible(false);
            }

            handleRandomEventTick(scene);
            tickDayCycle(scene);
            tickDayHUD();
        },
        loop: true
    });

    // 14. Natural Occasional Random Event Evaluator (Only active during GAMEPLAY)
    scene.time.addEvent({
        delay: TIMING_BALANCE.NATURAL_EVENT_INTERVAL_MS,
        callback: () => {
            if (!isGameplayActive() || sessionState.isDailySummaryOpen) return;
            if (!sessionState.activeRandomEvent && !elevatorState.isBrokenDown && Math.random() < TIMING_BALANCE.NATURAL_EVENT_PROBABILITY) {
                const eventKeys = Object.keys(RANDOM_EVENTS);
                const chosenKey = Phaser.Utils.Array.GetRandom(eventKeys);
                triggerRandomEvent(scene, chosenKey);
            }
        },
        loop: true
    });

    // 14b. Overnight Settlement & Daily Summary Listener
    onDayOvernight((dayNumber) => {
        if (!isGameplayActive()) return;
        const ledger = settleDailyRentAndStats(scene, dayNumber);
        saveGameData();
        updateHUD();
        openDailySummaryModal(scene, ledger, dayNumber + 1);
    });

    // 15. Navigation Callbacks
    registerEnterGameplay((s, isFresh) => {
        updateHUD();
        tickDayHUD();
        if (isFresh) {
            clearAllPassengers();
            startNextDay();
            spawnPassenger(s);
        } else {
            if (!sessionState.hasStartedDayCycle) {
                sessionState.hasStartedDayCycle = true;
                startNextDay();
            }
        }
    });

    registerExitToMainMenu((s) => {
        closeAllGameplayModals();
        clearAllPassengers();
    });

    // 16. Audio Context Unlock on First User Touch
    scene.input.once('pointerdown', () => {
        getAudioContext();
    });

    // 17. Application Launch: Start at Main Menu
    showMainMenu(scene);
}

function update(time, delta) {
    if (!isGameplayActive() || sessionState.isDailySummaryOpen) return;
    updatePassengers(delta);
}

function setupFreeTouchScroll(scene) {
    let isDragging = false;
    let dragStartY = 0;
    let cameraStartY = 0;

    scene.input.on('pointerdown', (pointer) => {
        if (pointer.y > 72 && pointer.y < 545) {
            isDragging = true;
            dragStartY = pointer.y;
            cameraStartY = scene.cameras.main.scrollY;
        }
    });

    scene.input.on('pointermove', (pointer) => {
        if (isDragging) {
            const deltaY = (pointer.y - dragStartY) * 1.15;
            scene.cameras.main.scrollY = Phaser.Math.Clamp(cameraStartY - deltaY, -60, 320);
        }
    });

    scene.input.on('pointerup', () => {
        isDragging = false;
    });
}

// Instantiate Phaser Game Instance
const gameConfig = createGameConfig({ create, update });
const game = new Phaser.Game(gameConfig);