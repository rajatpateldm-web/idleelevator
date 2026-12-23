// Fixed Master Screen-Space HUD Architecture (3 Dedicated Fixed Rows)
import { playerState } from '../state/playerState.js';
import { buildingState } from '../state/buildingState.js';
import { sessionState } from '../state/sessionState.js';
import { ECONOMY_BALANCE } from '../config/economy.js';
import { playSound } from '../audio/audioManager.js';
import { showFloatingText } from './floatingText.js';
import { saveGameData, initDefaultMissions, registerHUDUpdater as registerSaveHUD, registerMissionProgressUpdater } from '../save/saveManager.js';
import { openMissionsModal, openHQManagementModal, registerHUDUpdater as registerModalHUD } from './modals.js';
import { showPauseMenu } from './navigationMenus.js';
import { createBottomUpgradePanel, registerHUDUpdater as registerUpgradeHUD } from './upgradePanel.js';
import { createDevButton, registerDevHUDUpdater } from './devPanel.js';
import { registerHUDUpdater as registerStairsHUD, registerModifyRating } from '../world/stairs.js';
import { registerHUDUpdater as registerBuildingHUD } from '../world/building.js';
import { registerHUDUpdater as registerShopHUD, registerMissionProgress as registerShopMission } from '../systems/shopSystem.js';
import { registerHUDUpdater as registerPassengerHUD, registerMissionProgress as registerPassengerMission } from '../systems/passengerSystem.js';
import { registerHUDUpdater as registerAdHUD } from '../ads/adManager.js';
import { modifyBuildingRating, getReputationTier } from '../systems/ratingSystem.js';
import { tickDayHUD } from './dayHud.js';
import { createCrispText } from '../config/uiConfig.js';

// ==============================================================================
// FIXED ROW GEOMETRY (360x640 logical canvas)
// ==============================================================================
export const HUD_CONTENT_LEFT = 14;
export const ICON_BOX_SIZE = 16;

export const ROW1_TOP = 0;
export const ROW1_BOTTOM = 28;
export const ROW1_CENTER_Y = 14;

export const ROW2_TOP = 28;
export const ROW2_BOTTOM = 51;
export const ROW2_CENTER_Y = 39.5;

export const ROW3_TOP = 51;
export const ROW3_BOTTOM = 72;
export const ROW3_CENTER_Y = 61.5;

export function getMissionBannerString() {
    initDefaultMissions();
    const readyCount = sessionState.activeMissions.filter(m => m.completed && !m.claimed).length;
    if (readyCount > 0) {
        return `🎁 ${readyCount} Mission${readyCount > 1 ? 's' : ''} Ready to Claim! (Tap to View)`;
    }
    const firstActive = sessionState.activeMissions.find(m => !m.completed);
    if (firstActive) {
        return `📜 Mission: ${firstActive.desc} [${firstActive.progress}/${firstActive.target}] (+${firstActive.rewardCoins}💰)`;
    }
    return `📜 Missions: 3 Active Slots (Tap to View)`;
}

export function updateHUD() {
    if (sessionState.coinText) sessionState.coinText.setText(`${playerState.coins}`);
    if (sessionState.tipText) sessionState.tipText.setText(`${playerState.tips}`);
    if (sessionState.ratingText) {
        const tier = getReputationTier();
        sessionState.ratingText.setText(`${buildingState.buildingRating.toFixed(1)} ${tier.label}`).setColor(tier.color);
    }
    if (sessionState.hqBtnText) {
        sessionState.hqBtnText.setText(`🏢 Lv.${playerState.skyscraperLevel}`);
    }
    tickDayHUD();
}

export function updateMissionProgress(scene, eventType, amount = 1) {
    let changed = false;

    sessionState.activeMissions.forEach((m) => {
        if (!m.completed && !m.claimed) {
            if (m.type === eventType) {
                m.progress += amount;
                if (m.progress >= m.target) {
                    m.progress = m.target;
                    m.completed = true;
                    playSound('tip');
                    showFloatingText(scene, 180, 110, `🎯 Mission Ready: ${m.desc}!`, '#2ecc71');
                }
                changed = true;
            } else if (m.type === 'passengers_quick' && eventType === 'passengers') {
                m.progress += amount;
                if (m.progress >= m.target) {
                    m.progress = m.target;
                    m.completed = true;
                    playSound('tip');
                    showFloatingText(scene, 180, 110, `🎯 Mission Ready: ${m.desc}!`, '#2ecc71');
                }
                changed = true;
            } else if (m.type === 'coins_burst' && eventType === 'coins') {
                m.progress += amount;
                if (m.progress >= m.target) {
                    m.progress = m.target;
                    m.completed = true;
                    playSound('tip');
                    showFloatingText(scene, 180, 110, `🎯 Mission Ready: ${m.desc}!`, '#2ecc71');
                }
                changed = true;
            } else if (m.type === 'tips_vip' && eventType === 'tips') {
                m.progress += amount;
                if (m.progress >= m.target) {
                    m.progress = m.target;
                    m.completed = true;
                    playSound('tip');
                    showFloatingText(scene, 180, 110, `🎯 Mission Ready: ${m.desc}!`, '#2ecc71');
                }
                changed = true;
            } else if (
                (m.type === 'special_passengers' && eventType === 'special_passengers') ||
                (m.type === 'vip_passengers' && eventType === 'vip_passengers') ||
                (m.type === 'celebrity_delivery' && eventType === 'celebrity_delivery') ||
                (m.type === 'rusher_bonus' && eventType === 'rusher_bonus') ||
                (m.type === 'investor_served' && eventType === 'investor_served') ||
                (m.type === 'phase_passengers' && eventType === 'phase_passengers')
            ) {
                m.progress += amount;
                if (m.progress >= m.target) {
                    m.progress = m.target;
                    m.completed = true;
                    playSound('tip');
                    showFloatingText(scene, 180, 110, `🎯 Mission Ready: ${m.desc}!`, '#2ecc71');
                }
                changed = true;
            }
        }
    });

    if (changed) {
        tickDayHUD();
        saveGameData();
    }
}

/**
 * Creates an internally aligned status component with a fixed-size icon slot
 * and perfectly vertically centered text on centerY.
 */
function layoutHudStat(scene, startX, centerY, icon, initialValue, textConfig = {}, iconBoxSize = ICON_BOX_SIZE) {
    // 1. Icon centered in fixed slot with per-icon Y offset
    const iconCenterX = startX + iconBoxSize / 2;
    const iconYOffset = textConfig.iconYOffset || 0;

    const iconObj = createCrispText(scene, iconCenterX, centerY + iconYOffset, icon, {
        fontSize: textConfig.iconFontSize || 12,
        align: 'center',
        padding: textConfig.iconPadding || { x: 0, y: 0 },
        depth: 1001,
        scrollFactor: 0,
        origin: 0.5
    });

    // 2. Value text starting immediately after icon slot with shared centerY
    const valueStartX = startX + iconBoxSize + 2;
    const valObj = createCrispText(scene, valueStartX, centerY, String(initialValue), {
        category: textConfig.category || 'SECONDARY_LABEL',
        fontSize: textConfig.fontSize || 11.5,
        color: textConfig.color || '#ffffff',
        fontStyle: 'bold',
        padding: textConfig.padding || { x: 2, y: 0 },
        depth: 1001,
        scrollFactor: 0,
        origin: [0, 0.5]
    });

    // Intercept setText to cleanly strip leading emojis if passed by external callers
    const origSetText = valObj.setText.bind(valObj);
    valObj.setText = function (newVal) {
        const cleaned = typeof newVal === 'string' ? newVal.replace(/^(💰|💎|⭐)\s*/, '') : String(newVal);
        return origSetText(cleaned);
    };

    return {
        iconObj,
        valObj
    };
}

/**
 * ROW 1 — BUILDING STATUS (Fixed Y: ROW1_TOP - ROW1_BOTTOM, center Y = ROW1_CENTER_Y = 14)
 * Contains ONLY: [ 💰 COINS ] [ 💎 DIAMONDS ] [ ⭐ RATING ]
 */
function layoutRow1(scene) {
    // 1. Coins (starts at HUD_CONTENT_LEFT = 14)
    const coinStat = layoutHudStat(scene, HUD_CONTENT_LEFT, ROW1_CENTER_Y, '💰', playerState.coins, {
        category: 'SECONDARY_LABEL',
        fontSize: 11.5,
        color: '#ffdf5d',
        iconFontSize: 12,
        iconYOffset: 2,
        padding: { x: 2, y: 0 }
    });
    sessionState.coinText = coinStat.valObj;

    // 2. Diamonds (starts at x = 88)
    const tipStat = layoutHudStat(scene, 88, ROW1_CENTER_Y, '💎', playerState.tips, {
        category: 'SECONDARY_LABEL',
        fontSize: 11.5,
        color: '#58a6ff',
        iconFontSize: 12,
        iconYOffset: 0,
        padding: { x: 2, y: 0 }
    });
    sessionState.tipText = tipStat.valObj;

    // 3. Rating (starts at x = 148)
    const initTier = getReputationTier();
    const ratingStat = layoutHudStat(scene, 148, ROW1_CENTER_Y, '⭐', `${buildingState.buildingRating.toFixed(1)} ${initTier.label}`, {
        category: 'SECONDARY_LABEL',
        fontSize: 11.5,
        color: initTier.color,
        iconFontSize: 12,
        iconYOffset: 1,
        padding: { x: 2, y: 0 }
    });
    sessionState.ratingText = ratingStat.valObj;
}

/**
 * ROW 2 — ACTION CONTROLS (Fixed Y: ROW2_TOP - ROW2_BOTTOM, center Y = ROW2_CENTER_Y = 39.5)
 * Contains ONLY: [ 📋 TASKS ] [ 🏢 Lv.1 / HQ ] [ ⏸ PAUSE ]
 */
function layoutRow2(scene) {
    // 1. TASKS Button (center x=190, w=74, h=22) - Touch hitArea is 80x38
    const tasksBtnBg = scene.add.rectangle(190, ROW2_CENTER_Y, 74, 22, 0x238636, 1.0)
        .setStrokeStyle(1.2, 0x2ea043)
        .setDepth(1001)
        .setScrollFactor(0);
    tasksBtnBg.setInteractive(new Phaser.Geom.Rectangle(-3, -8, 80, 38), Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
    
    createCrispText(scene, 190, ROW2_CENTER_Y, '📋 TASKS', {
        category: 'PRIMARY_BUTTON',
        fontSize: 10.5,
        color: '#ffffff',
        align: 'center',
        fontStyle: 'bold',
        depth: 1002,
        scrollFactor: 0,
        origin: 0.5
    });
    tasksBtnBg.on('pointerdown', () => {
        playSound('click');
        openMissionsModal(scene);
    });

    // 2. HQ Button (center x=265, w=64, h=22) - Touch hitArea is 70x38
    const hqBtnBg = scene.add.rectangle(265, ROW2_CENTER_Y, 64, 22, 0x1f6feb, 1.0)
        .setStrokeStyle(1.2, 0x58a6ff)
        .setDepth(1001)
        .setScrollFactor(0);
    hqBtnBg.setInteractive(new Phaser.Geom.Rectangle(-3, -8, 70, 38), Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
    
    sessionState.hqBtnText = createCrispText(scene, 265, ROW2_CENTER_Y, `🏢 Lv.${playerState.skyscraperLevel}`, {
        category: 'PRIMARY_BUTTON',
        fontSize: 10.5,
        color: '#ffffff',
        align: 'center',
        fontStyle: 'bold',
        depth: 1002,
        scrollFactor: 0,
        origin: 0.5
    });
    hqBtnBg.on('pointerdown', () => {
        playSound('click');
        openHQManagementModal(scene);
    });

    // 3. PAUSE Button (center x=328, w=38, h=22) - Touch hitArea is 42x38
    const pauseBtnBg = scene.add.rectangle(328, ROW2_CENTER_Y, 38, 22, 0x21262d, 1.0)
        .setStrokeStyle(1.2, 0x484f58)
        .setDepth(1001)
        .setScrollFactor(0);
    pauseBtnBg.setInteractive(new Phaser.Geom.Rectangle(-2, -8, 42, 38), Phaser.Geom.Rectangle.Contains, { useHandCursor: true });
    
    createCrispText(scene, 328, ROW2_CENTER_Y, '⏸️', {
        fontSize: 13,
        depth: 1002,
        scrollFactor: 0,
        origin: 0.5
    });
    pauseBtnBg.on('pointerdown', () => {
        playSound('click');
        showPauseMenu(scene);
    });
}

/**
 * Creates the Master Fixed Screen-Space HUD Layer (Rows 1, 2, and bottom upgrade panel)
 */
export function createPinnedHUD(scene) {
    // 1. Solid Opaque Safe Area Background (Y = 0 to 72, depth = 1000)
    // Completely covers the top 72px so scrollable world never renders underneath or through
    const hudBg = scene.add.rectangle(180, 36, 360, 72, 0x0a0d14, 1.0)
        .setDepth(1000)
        .setScrollFactor(0);

    const hudBorder = scene.add.rectangle(180, 71.5, 360, 1, 0x30363d, 1.0)
        .setDepth(1000)
        .setScrollFactor(0);

    // 2. ROW 1 — BUILDING STATUS
    layoutRow1(scene);

    // 3. ROW 2 — ACTION CONTROLS (TASKS, HQ, PAUSE)
    layoutRow2(scene);

    // Development Mode Badge Button (Depth 1003, unobtrusive in top margin at x=44, y=7)
    createDevButton(scene);

    // Bottom Upgrade Panel
    createBottomUpgradePanel(scene);
}

// Wire up HUD updater callbacks across all modules
registerSaveHUD(updateHUD);
registerModalHUD(updateHUD);
registerUpgradeHUD(updateHUD);
registerDevHUDUpdater(updateHUD);
registerStairsHUD(updateHUD);
registerBuildingHUD(updateHUD);
registerShopHUD(updateHUD);
registerPassengerHUD(updateHUD);
registerAdHUD(updateHUD);

// Wire up Mission progress callbacks
registerMissionProgressUpdater(updateMissionProgress);
registerShopMission(updateMissionProgress);
registerPassengerMission(updateMissionProgress);

// Wire up Rating modification from stairs walkout
registerModifyRating(modifyBuildingRating);
