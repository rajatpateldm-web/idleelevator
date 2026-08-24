// Main Menu, Pause Menu, Settings, and Confirmation Modals
import { APP_STATES, getAppState, getPreviousAppState, setAppState, isGameplayActive } from '../state/gameState.js';
import { sessionState } from '../state/sessionState.js';
import { playerState } from '../state/playerState.js';
import { buildingState } from '../state/buildingState.js';
import { elevatorState } from '../state/elevatorState.js';
import { playSound } from '../audio/audioManager.js';
import { showFloatingText } from './floatingText.js';
import { saveGameData, loadSavedData, hasExistingSave, resetGameState, checkAndShowOfflineEarnings } from '../save/saveManager.js';
import { closeAllGameplayModals } from './modals.js';
import { createCrispText, getTouchBounds } from '../config/uiConfig.js';

let _mainMenuContainer = null;
let _pauseMenuContainer = null;
let _settingsContainer = null;
let _confirmModalContainer = null;

// Callbacks to notify game orchestrator when transitioning to/from gameplay
let onEnterGameplayCallback = null;
export function registerEnterGameplay(fn) {
    onEnterGameplayCallback = fn;
}

let onExitToMainMenuCallback = null;
export function registerExitToMainMenu(fn) {
    onExitToMainMenuCallback = fn;
}

// ─── 1. Main Menu Screen ──────────────────────────────────────────────────────

export function showMainMenu(scene) {
    hideAllNavigationScreens();
    setAppState(APP_STATES.MAIN_MENU);

    const currentCamY = scene.cameras.main.scrollY;
    const centerY = currentCamY + 320;

    const overlay = scene.add.rectangle(180, centerY, 360, 640, 0x0a0e17, 0.98).setInteractive();

    // Skyscraper Graphic / Title Header
    const titleIcon = createCrispText(scene, 180, centerY - 210, '🛗', {
        fontSize: 38,
        origin: 0.5
    });

    const titleText = createCrispText(scene, 180, centerY - 165, 'ELEVATOR IDLE', {
        category: 'PRIMARY',
        fontSize: 22,
        color: '#facc15',
        fontStyle: 'bold',
        origin: 0.5
    });

    const subTitleText = createCrispText(scene, 180, centerY - 140, 'Skyscraper Management & Flow', {
        category: 'SECONDARY_LABEL',
        fontSize: 12,
        color: '#94a3b8',
        origin: 0.5
    });

    const saveExists = hasExistingSave();

    // 1. CONTINUE BUTTON
    const continueTouch = getTouchBounds(260, 48, 40);
    const continueY = centerY - 60;
    const continueBg = scene.add.rectangle(180, continueY, continueTouch.width, continueTouch.height, saveExists ? 0x238636 : 0x1e293b)
        .setStrokeStyle(1.5, saveExists ? 0x2ea043 : 0x334155);

    const continueLabel = saveExists ? '▶ CONTINUE' : '▶ NO SAVE';
    const continueColor = saveExists ? '#ffffff' : '#64748b';
    const continueText = createCrispText(scene, 180, continueY, continueLabel, {
        category: 'PRIMARY_BUTTON',
        fontSize: 14,
        color: continueColor,
        fontStyle: 'bold',
        origin: 0.5
    });

    if (saveExists) {
        continueBg.setInteractive(continueTouch.hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
        continueBg.on('pointerdown', () => {
            playSound('click');
            loadSavedData();
            hideMainMenu();
            setAppState(APP_STATES.GAMEPLAY);
            if (onEnterGameplayCallback) onEnterGameplayCallback(scene, false);
            checkAndShowOfflineEarnings(scene);
        });
    }

    // 2. NEW GAME BUTTON
    const newGameTouch = getTouchBounds(260, 48, 40);
    const newGameY = centerY + 10;
    const newGameBg = scene.add.rectangle(180, newGameY, newGameTouch.width, newGameTouch.height, 0x1f6feb)
        .setStrokeStyle(1.5, 0x388bfd)
        .setInteractive(newGameTouch.hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });

    const newGameText = createCrispText(scene, 180, newGameY, '✨ NEW GAME', {
        category: 'PRIMARY_BUTTON',
        fontSize: 14,
        color: '#ffffff',
        fontStyle: 'bold',
        origin: 0.5
    });

    newGameBg.on('pointerdown', () => {
        playSound('click');
        if (hasExistingSave()) {
            showNewGameConfirmation(scene);
        } else {
            startFreshGame(scene);
        }
    });

    // 3. SETTINGS BUTTON
    const settingsTouch = getTouchBounds(260, 48, 40);
    const settingsY = centerY + 80;
    const settingsBg = scene.add.rectangle(180, settingsY, settingsTouch.width, settingsTouch.height, 0x30363d)
        .setStrokeStyle(1.5, 0x484f58)
        .setInteractive(settingsTouch.hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });

    const settingsText = createCrispText(scene, 180, settingsY, '⚙️ SETTINGS', {
        category: 'PRIMARY_BUTTON',
        fontSize: 14,
        color: '#ffffff',
        fontStyle: 'bold',
        origin: 0.5
    });

    settingsBg.on('pointerdown', () => {
        playSound('click');
        showSettingsScreen(scene);
    });

    // Version Footer
    const footerText = createCrispText(scene, 180, centerY + 240, 'v0.4.0 • Mobile Edition', {
        category: 'SECONDARY_LABEL',
        fontSize: 11,
        color: '#475569',
        origin: 0.5
    });

    _mainMenuContainer = scene.add.container(0, 0, [
        overlay, titleIcon, titleText, subTitleText,
        continueBg, continueText,
        newGameBg, newGameText,
        settingsBg, settingsText,
        footerText
    ]).setDepth(300);
}

export function hideMainMenu() {
    if (_mainMenuContainer) {
        _mainMenuContainer.destroy();
        _mainMenuContainer = null;
    }
}

function startFreshGame(scene) {
    resetGameState();
    hideMainMenu();
    setAppState(APP_STATES.GAMEPLAY);
    if (onEnterGameplayCallback) onEnterGameplayCallback(scene, true);
}

// ─── 2. New Game Confirmation Modal ───────────────────────────────────────────

function showNewGameConfirmation(scene) {
    const currentCamY = scene.cameras.main.scrollY;
    const centerY = currentCamY + 320;

    const overlay = scene.add.rectangle(180, centerY, 360, 640, 0x000000, 0.85).setInteractive();
    const modalBg = scene.add.rectangle(180, centerY, 310, 260, 0x161b22).setStrokeStyle(2, 0xef4444);

    const title = createCrispText(scene, 180, centerY - 95, '⚠️ OVERWRITE SAVE?', {
        category: 'PRIMARY',
        fontSize: 15,
        color: '#f87171',
        fontStyle: 'bold',
        origin: 0.5
    });

    const desc = createCrispText(scene, 180, centerY - 45, 'Starting a New Game will erase your\nexisting building and coins.\n\nAre you sure you want to proceed?', {
        category: 'BODY_MODAL',
        fontSize: 12,
        color: '#cbd5e1',
        align: 'center',
        origin: 0.5
    });

    // Cancel Button
    const cancelTouch = getTouchBounds(120, 42, 40);
    const cancelX = 115;
    const btnY = centerY + 65;
    const cancelBg = scene.add.rectangle(cancelX, btnY, cancelTouch.width, cancelTouch.height, 0x334155)
        .setStrokeStyle(1.2, 0x64748b)
        .setInteractive(cancelTouch.hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
    const cancelText = createCrispText(scene, cancelX, btnY, 'CANCEL', {
        category: 'PRIMARY_BUTTON',
        fontSize: 12,
        color: '#ffffff',
        fontStyle: 'bold',
        origin: 0.5
    });

    cancelBg.on('pointerdown', () => {
        playSound('click');
        if (_confirmModalContainer) {
            _confirmModalContainer.destroy();
            _confirmModalContainer = null;
        }
    });

    // Confirm Start Fresh Button
    const confirmTouch = getTouchBounds(130, 42, 40);
    const confirmX = 245;
    const confirmBg = scene.add.rectangle(confirmX, btnY, confirmTouch.width, confirmTouch.height, 0xb91c1c)
        .setStrokeStyle(1.2, 0xef4444)
        .setInteractive(confirmTouch.hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
    const confirmText = createCrispText(scene, confirmX, btnY, 'OVERWRITE', {
        category: 'PRIMARY_BUTTON',
        fontSize: 12,
        color: '#ffffff',
        fontStyle: 'bold',
        origin: 0.5
    });

    confirmBg.on('pointerdown', () => {
        playSound('click');
        if (_confirmModalContainer) {
            _confirmModalContainer.destroy();
            _confirmModalContainer = null;
        }
        startFreshGame(scene);
    });

    _confirmModalContainer = scene.add.container(0, 0, [
        overlay, modalBg, title, desc,
        cancelBg, cancelText,
        confirmBg, confirmText
    ]).setDepth(350);
}

// ─── 3. In-Game Pause Menu Screen ─────────────────────────────────────────────

export function showPauseMenu(scene) {
    hideAllNavigationScreens();
    closeAllGameplayModals();
    setAppState(APP_STATES.PAUSED);

    const currentCamY = scene.cameras.main.scrollY;
    const centerY = currentCamY + 320;

    const overlay = scene.add.rectangle(180, centerY, 360, 640, 0x000000, 0.85).setInteractive();
    const modalBg = scene.add.rectangle(180, centerY, 310, 390, 0x161b22).setStrokeStyle(2, 0x58a6ff);

    const title = createCrispText(scene, 180, centerY - 155, '⏸️ GAME PAUSED', {
        category: 'PRIMARY',
        fontSize: 17,
        color: '#58a6ff',
        fontStyle: 'bold',
        origin: 0.5
    });

    const subTitle = createCrispText(scene, 180, centerY - 130, 'Simulation is currently frozen', {
        category: 'SECONDARY_LABEL',
        fontSize: 11,
        color: '#94a3b8',
        origin: 0.5
    });

    // 1. RESUME
    const resumeTouch = getTouchBounds(250, 42, 40);
    const resumeY = centerY - 80;
    const resumeBg = scene.add.rectangle(180, resumeY, resumeTouch.width, resumeTouch.height, 0x238636)
        .setStrokeStyle(1.2, 0x2ea043)
        .setInteractive(resumeTouch.hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
    const resumeText = createCrispText(scene, 180, resumeY, '▶ RESUME', {
        category: 'PRIMARY_BUTTON',
        fontSize: 13,
        color: '#ffffff',
        fontStyle: 'bold',
        origin: 0.5
    });

    resumeBg.on('pointerdown', () => {
        playSound('click');
        resumeGame(scene);
    });

    // 2. SETTINGS
    const settingsTouch = getTouchBounds(250, 42, 40);
    const settingsY = centerY - 25;
    const settingsBg = scene.add.rectangle(180, settingsY, settingsTouch.width, settingsTouch.height, 0x30363d)
        .setStrokeStyle(1.2, 0x484f58)
        .setInteractive(settingsTouch.hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
    const settingsText = createCrispText(scene, 180, settingsY, '⚙️ SETTINGS', {
        category: 'PRIMARY_BUTTON',
        fontSize: 13,
        color: '#ffffff',
        fontStyle: 'bold',
        origin: 0.5
    });

    settingsBg.on('pointerdown', () => {
        playSound('click');
        showSettingsScreen(scene);
    });

    // 3. SAVE
    const saveTouch = getTouchBounds(250, 42, 40);
    const saveY = centerY + 30;
    const saveBg = scene.add.rectangle(180, saveY, saveTouch.width, saveTouch.height, 0x1f6feb)
        .setStrokeStyle(1.2, 0x388bfd)
        .setInteractive(saveTouch.hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
    const saveText = createCrispText(scene, 180, saveY, '💾 SAVE GAME', {
        category: 'PRIMARY_BUTTON',
        fontSize: 13,
        color: '#ffffff',
        fontStyle: 'bold',
        origin: 0.5
    });

    saveBg.on('pointerdown', () => {
        playSound('click');
        saveGameData();
        showFloatingText(scene, 180, centerY - 10, '💾 GAME SAVED!', '#2ecc71');
    });

    // 4. MAIN MENU
    const menuTouch = getTouchBounds(250, 42, 40);
    const menuY = centerY + 85;
    const menuBg = scene.add.rectangle(180, menuY, menuTouch.width, menuTouch.height, 0x8957e5)
        .setStrokeStyle(1.2, 0xa371f7)
        .setInteractive(menuTouch.hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
    const menuText = createCrispText(scene, 180, menuY, '🏠 MAIN MENU', {
        category: 'PRIMARY_BUTTON',
        fontSize: 13,
        color: '#ffffff',
        fontStyle: 'bold',
        origin: 0.5
    });

    menuBg.on('pointerdown', () => {
        playSound('click');
        showReturnToMenuConfirmation(scene);
    });

    // 5. EXIT GAME
    const exitTouch = getTouchBounds(250, 40, 40);
    const exitY = centerY + 140;
    const exitBg = scene.add.rectangle(180, exitY, exitTouch.width, exitTouch.height, 0x21262d)
        .setStrokeStyle(1.2, 0xda3633)
        .setInteractive(exitTouch.hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
    const exitText = createCrispText(scene, 180, exitY, '🚪 EXIT GAME', {
        category: 'PRIMARY_BUTTON',
        fontSize: 12,
        color: '#f85149',
        fontStyle: 'bold',
        origin: 0.5
    });

    exitBg.on('pointerdown', () => {
        playSound('click');
        handleExitGame(scene);
    });

    _pauseMenuContainer = scene.add.container(0, 0, [
        overlay, modalBg, title, subTitle,
        resumeBg, resumeText,
        settingsBg, settingsText,
        saveBg, saveText,
        menuBg, menuText,
        exitBg, exitText
    ]).setDepth(300);
}

export function hidePauseMenu() {
    if (_pauseMenuContainer) {
        _pauseMenuContainer.destroy();
        _pauseMenuContainer = null;
    }
}

export function resumeGame(scene) {
    hidePauseMenu();
    setAppState(APP_STATES.GAMEPLAY);
}

// ─── 4. Return to Main Menu Confirmation Modal ────────────────────────────────

function showReturnToMenuConfirmation(scene) {
    const currentCamY = scene.cameras.main.scrollY;
    const centerY = currentCamY + 320;

    const overlay = scene.add.rectangle(180, centerY, 360, 640, 0x000000, 0.85).setInteractive();
    const modalBg = scene.add.rectangle(180, centerY, 310, 240, 0x161b22).setStrokeStyle(2, 0x8957e5);

    const title = createCrispText(scene, 180, centerY - 80, 'RETURN TO MAIN MENU?', {
        category: 'PRIMARY',
        fontSize: 15,
        color: '#d8b4fe',
        fontStyle: 'bold',
        origin: 0.5
    });

    const desc = createCrispText(scene, 180, centerY - 35, 'Your current game progress\nwill be saved automatically.', {
        category: 'BODY_MODAL',
        fontSize: 12,
        color: '#cbd5e1',
        align: 'center',
        origin: 0.5
    });

    // Cancel Button
    const cancelTouch = getTouchBounds(120, 42, 40);
    const cancelX = 110;
    const btnY = centerY + 55;
    const cancelBg = scene.add.rectangle(cancelX, btnY, cancelTouch.width, cancelTouch.height, 0x334155)
        .setStrokeStyle(1.2, 0x64748b)
        .setInteractive(cancelTouch.hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
    const cancelText = createCrispText(scene, cancelX, btnY, 'CANCEL', {
        category: 'PRIMARY_BUTTON',
        fontSize: 12,
        color: '#ffffff',
        fontStyle: 'bold',
        origin: 0.5
    });

    cancelBg.on('pointerdown', () => {
        playSound('click');
        if (_confirmModalContainer) {
            _confirmModalContainer.destroy();
            _confirmModalContainer = null;
        }
    });

    // Save & Return Button
    const confirmTouch = getTouchBounds(140, 42, 40);
    const confirmX = 245;
    const confirmBg = scene.add.rectangle(confirmX, btnY, confirmTouch.width, confirmTouch.height, 0x238636)
        .setStrokeStyle(1.2, 0x2ea043)
        .setInteractive(confirmTouch.hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
    const confirmText = createCrispText(scene, confirmX, btnY, 'SAVE & RETURN', {
        category: 'PRIMARY_BUTTON',
        fontSize: 11.5,
        color: '#ffffff',
        fontStyle: 'bold',
        origin: 0.5
    });

    confirmBg.on('pointerdown', () => {
        playSound('click');
        saveGameData();
        if (_confirmModalContainer) {
            _confirmModalContainer.destroy();
            _confirmModalContainer = null;
        }
        hidePauseMenu();
        if (onExitToMainMenuCallback) onExitToMainMenuCallback(scene);
        showMainMenu(scene);
    });

    _confirmModalContainer = scene.add.container(0, 0, [
        overlay, modalBg, title, desc,
        cancelBg, cancelText,
        confirmBg, confirmText
    ]).setDepth(350);
}

// ─── 5. Exit Game Handler ─────────────────────────────────────────────────────

function handleExitGame(scene) {
    saveGameData();
    if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
        window.Capacitor.Plugins.App.exitApp();
    } else {
        // Fallback for browser environment
        showReturnToMenuConfirmation(scene);
    }
}

// ─── 6. Settings Screen ───────────────────────────────────────────────────────

export function showSettingsScreen(scene) {
    hideAllNavigationScreens();
    setAppState(APP_STATES.SETTINGS);

    const currentCamY = scene.cameras.main.scrollY;
    const centerY = currentCamY + 320;

    const overlay = scene.add.rectangle(180, centerY, 360, 640, 0x0a0e17, 0.95).setInteractive();
    const modalBg = scene.add.rectangle(180, centerY, 310, 360, 0x161b22).setStrokeStyle(2, 0x484f58);

    const title = createCrispText(scene, 180, centerY - 140, '⚙️ SETTINGS', {
        category: 'PRIMARY',
        fontSize: 17,
        color: '#e2e8f0',
        fontStyle: 'bold',
        origin: 0.5
    });

    // 1. Sound Option Row (SFX)
    const row1Y = centerY - 80;
    const soundLabel = createCrispText(scene, 50, row1Y, '🔊 Sound Effects', {
        category: 'BODY_MODAL',
        fontSize: 13,
        color: '#ffffff',
        origin: [0, 0.5]
    });

    const soundTouch = getTouchBounds(70, 36, 40);
    const soundBtnBg = scene.add.rectangle(265, row1Y, soundTouch.width, soundTouch.height, !sessionState.isAudioMuted ? 0x238636 : 0x334155)
        .setStrokeStyle(1.2, !sessionState.isAudioMuted ? 0x2ea043 : 0x64748b)
        .setInteractive(soundTouch.hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });

    const soundBtnText = createCrispText(scene, 265, row1Y, !sessionState.isAudioMuted ? 'ON' : 'OFF', {
        category: 'PRIMARY_BUTTON',
        fontSize: 12,
        color: '#ffffff',
        fontStyle: 'bold',
        origin: 0.5
    });

    soundBtnBg.on('pointerdown', () => {
        sessionState.isAudioMuted = !sessionState.isAudioMuted;
        soundBtnBg.setFillStyle(!sessionState.isAudioMuted ? 0x238636 : 0x334155);
        soundBtnBg.setStrokeStyle(1.2, !sessionState.isAudioMuted ? 0x2ea043 : 0x64748b);
        soundBtnText.setText(!sessionState.isAudioMuted ? 'ON' : 'OFF');
        if (!sessionState.isAudioMuted) playSound('click');
        saveGameData();
    });

    // 2. Music Option Row
    const row2Y = centerY - 25;
    const musicLabel = createCrispText(scene, 50, row2Y, '🎵 Music', {
        category: 'BODY_MODAL',
        fontSize: 13,
        color: '#ffffff',
        origin: [0, 0.5]
    });

    const musicTouch = getTouchBounds(70, 36, 40);
    const musicBtnBg = scene.add.rectangle(265, row2Y, musicTouch.width, musicTouch.height, !sessionState.isMusicMuted ? 0x238636 : 0x334155)
        .setStrokeStyle(1.2, !sessionState.isMusicMuted ? 0x2ea043 : 0x64748b)
        .setInteractive(musicTouch.hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });

    const musicBtnText = createCrispText(scene, 265, row2Y, !sessionState.isMusicMuted ? 'ON' : 'OFF', {
        category: 'PRIMARY_BUTTON',
        fontSize: 12,
        color: '#ffffff',
        fontStyle: 'bold',
        origin: 0.5
    });

    musicBtnBg.on('pointerdown', () => {
        sessionState.isMusicMuted = !sessionState.isMusicMuted;
        musicBtnBg.setFillStyle(!sessionState.isMusicMuted ? 0x238636 : 0x334155);
        musicBtnBg.setStrokeStyle(1.2, !sessionState.isMusicMuted ? 0x2ea043 : 0x64748b);
        musicBtnText.setText(!sessionState.isMusicMuted ? 'ON' : 'OFF');
        playSound('click');
        saveGameData();
    });

    // 3. Vibration Option Row
    const row3Y = centerY + 30;
    const vibLabel = createCrispText(scene, 50, row3Y, '📳 Vibration', {
        category: 'BODY_MODAL',
        fontSize: 13,
        color: '#ffffff',
        origin: [0, 0.5]
    });

    const vibTouch = getTouchBounds(70, 36, 40);
    const vibBtnBg = scene.add.rectangle(265, row3Y, vibTouch.width, vibTouch.height, sessionState.isVibrationEnabled ? 0x238636 : 0x334155)
        .setStrokeStyle(1.2, sessionState.isVibrationEnabled ? 0x2ea043 : 0x64748b)
        .setInteractive(vibTouch.hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });

    const vibBtnText = createCrispText(scene, 265, row3Y, sessionState.isVibrationEnabled ? 'ON' : 'OFF', {
        category: 'PRIMARY_BUTTON',
        fontSize: 12,
        color: '#ffffff',
        fontStyle: 'bold',
        origin: 0.5
    });

    vibBtnBg.on('pointerdown', () => {
        sessionState.isVibrationEnabled = !sessionState.isVibrationEnabled;
        vibBtnBg.setFillStyle(sessionState.isVibrationEnabled ? 0x238636 : 0x334155);
        vibBtnBg.setStrokeStyle(1.2, sessionState.isVibrationEnabled ? 0x2ea043 : 0x64748b);
        vibBtnText.setText(sessionState.isVibrationEnabled ? 'ON' : 'OFF');
        playSound('click');
        saveGameData();
    });

    // BACK BUTTON
    const backTouch = getTouchBounds(250, 42, 40);
    const backY = centerY + 115;
    const backBg = scene.add.rectangle(180, backY, backTouch.width, backTouch.height, 0x21262d)
        .setStrokeStyle(1.2, 0x484f58)
        .setInteractive(backTouch.hitArea, Phaser.Geom.Rectangle.Contains, { useHandCursor: true });

    const backText = createCrispText(scene, 180, backY, '◀ BACK', {
        category: 'PRIMARY_BUTTON',
        fontSize: 13,
        color: '#ffffff',
        fontStyle: 'bold',
        origin: 0.5
    });

    backBg.on('pointerdown', () => {
        playSound('click');
        hideSettingsScreen();
        const prev = getPreviousAppState();
        if (prev === APP_STATES.PAUSED) {
            showPauseMenu(scene);
        } else {
            showMainMenu(scene);
        }
    });

    _settingsContainer = scene.add.container(0, 0, [
        overlay, modalBg, title,
        soundLabel, soundBtnBg, soundBtnText,
        musicLabel, musicBtnBg, musicBtnText,
        vibLabel, vibBtnBg, vibBtnText,
        backBg, backText
    ]).setDepth(300);
}

export function hideSettingsScreen() {
    if (_settingsContainer) {
        _settingsContainer.destroy();
        _settingsContainer = null;
    }
}

export function hideAllNavigationScreens() {
    hideMainMenu();
    hidePauseMenu();
    hideSettingsScreen();
    if (_confirmModalContainer) {
        _confirmModalContainer.destroy();
        _confirmModalContainer = null;
    }
}
