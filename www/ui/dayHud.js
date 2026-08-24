// Day/Clock & Unified Context Strip HUD Indicator (Row 3)
// Reads the daySystem and mission API and displays a single unified Context Strip (Row 3):
//   - Day / Phase / Countdown / Progress bar during regular gameplay
//   - Active Random Event alert if an event is running
//   - Mission Ready alert when an active mission is completed and ready to claim
//
// Updated once per second via tickDayHUD() called from game.js's 1s countdown loop.

import { getCurrentDay, getCurrentPhase, getPhaseRemainingTime, getPhaseProgress, isDayActive } from '../systems/daySystem.js';
import { createCrispText } from '../config/uiConfig.js';
import { sessionState } from '../state/sessionState.js';
import { playSound } from '../audio/audioManager.js';
import { openMissionsModal } from './modals.js';

// ─── Internal References ──────────────────────────────────────────────────────

let _bg = null;
let _dayLabelText = null;   // "DAY 1" or Mission Alert
let _phaseLabelText = null; // "🌅 Morning"
let _timerText = null;      // "07:42"
let _progressBarBg = null;  // dark track
let _progressBarFill = null;// coloured fill

// Layout constants — Row 3 Context Strip placed at y=61.5 (height=18, Y: 52.5 - 70.5)
const STRIP_Y = 61.5;
const STRIP_H = 18;
const STRIP_W = 352;
const BAR_W = 54;
const BAR_H = 4;

// ─── Phase Colour Palette ─────────────────────────────────────────────────────

const PHASE_COLORS = {
    MORNING:      { text: '#fbbf24', bar: 0xfbbf24 },
    MORNING_RUSH: { text: '#f97316', bar: 0xf97316 },
    MIDDAY:       { text: '#facc15', bar: 0xfacc15 },
    LUNCH_RUSH:   { text: '#fb923c', bar: 0xfb923c },
    EVENING:      { text: '#c084fc', bar: 0xc084fc },
    EVENING_RUSH: { text: '#f87171', bar: 0xf87171 },
    CLOSING:      { text: '#94a3b8', bar: 0x94a3b8 },
    OVERNIGHT:    { text: '#818cf8', bar: 0x818cf8 }
};

function _getPhaseColor(phaseId) {
    return PHASE_COLORS[phaseId] || PHASE_COLORS.MORNING;
}

// ─── Formatting Helpers ───────────────────────────────────────────────────────

function _formatMMSS(totalSeconds) {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Creates the Unified Context Strip HUD (Row 3). Called once from game.js create().
 * All GameObjects use scrollFactor 0 and depth 1001/1002 for direct input & rendering.
 */
export function createDayHUD(scene) {
    // Background strip (solid opaque)
    _bg = scene.add.rectangle(180, STRIP_Y, STRIP_W, STRIP_H, 0x131924, 1.0)
        .setStrokeStyle(1, 0x212b3b)
        .setDepth(1001)
        .setScrollFactor(0)
        .setInteractive({ useHandCursor: true });

    _bg.on('pointerdown', () => {
        playSound('click');
        openMissionsModal(scene);
    });

    // DAY N / Mission Alert label — left side
    _dayLabelText = createCrispText(scene, 14, STRIP_Y, 'DAY 1', {
        fontSize: 10,
        color: '#e2e8f0',
        fontStyle: 'bold',
        depth: 1002,
        scrollFactor: 0,
        origin: [0, 0.5]
    });

    // Phase emoji + label — centre-left
    _phaseLabelText = createCrispText(scene, 64, STRIP_Y, '🌅 Morning', {
        fontSize: 10,
        color: '#fbbf24',
        fontStyle: 'bold',
        depth: 1002,
        scrollFactor: 0,
        origin: [0, 0.5]
    });

    // MM:SS countdown — right of phase label
    _timerText = createCrispText(scene, 246, STRIP_Y, '08:00', {
        fontSize: 10,
        color: '#cbd5e1',
        fontStyle: 'bold',
        depth: 1002,
        scrollFactor: 0,
        origin: [0, 0.5]
    });

    // Progress bar track (dark)
    _progressBarBg = scene.add.rectangle(296, STRIP_Y, BAR_W, BAR_H, 0x212b3b)
        .setDepth(1002)
        .setScrollFactor(0)
        .setOrigin(0, 0.5);

    // Progress bar fill (coloured, will be resized each tick)
    _progressBarFill = scene.add.rectangle(296, STRIP_Y, 0, BAR_H, 0xfbbf24)
        .setDepth(1002)
        .setScrollFactor(0)
        .setOrigin(0, 0.5);
}

/**
 * Updates the Unified Context Strip HUD.
 * Called once per second from the existing COUNTDOWN_TICK_MS loop in game.js.
 */
export function tickDayHUD() {
    if (!_bg) return;

    const visible = isDayActive();
    _bg.setVisible(visible);
    _dayLabelText.setVisible(visible);

    if (!visible) {
        _phaseLabelText.setVisible(false);
        _timerText.setVisible(false);
        _progressBarBg.setVisible(false);
        _progressBarFill.setVisible(false);
        return;
    }

    // 1. Check if any missions are ready to claim (highest priority notification)
    const readyCount = sessionState.activeMissions ? sessionState.activeMissions.filter(m => m.completed && !m.claimed).length : 0;

    if (readyCount > 0) {
        _dayLabelText.setText(`🎁 ${readyCount} Mission${readyCount > 1 ? 's' : ''} Ready to Claim! (Tap to View)`).setColor('#5eead4');
        _phaseLabelText.setVisible(false);
        _timerText.setVisible(false);
        _progressBarBg.setVisible(false);
        _progressBarFill.setVisible(false);
        return;
    }

    // 2. Check if an active random event is running (second priority)
    if (sessionState.activeRandomEvent && sessionState.randomEventTimeRemaining > 0) {
        _dayLabelText.setText(`⚡ ${sessionState.activeRandomEvent.title} (${sessionState.randomEventTimeRemaining}s)`).setColor('#facc15');
        _phaseLabelText.setVisible(false);
        _timerText.setVisible(false);
        _progressBarBg.setVisible(false);
        _progressBarFill.setVisible(false);
        return;
    }

    // 3. Default Day / Phase clock display
    _phaseLabelText.setVisible(true);
    _timerText.setVisible(true);
    _progressBarBg.setVisible(true);
    _progressBarFill.setVisible(true);

    const day = getCurrentDay();
    const phase = getCurrentPhase();
    const remaining = getPhaseRemainingTime();
    const progress = getPhaseProgress();

    if (!phase) return;

    const colors = _getPhaseColor(phase.id);

    _dayLabelText.setText(`DAY ${day}`).setColor('#e2e8f0');
    const displayLabel = (phase.id === 'CLOSING' || phase.id === 'OVERNIGHT') ? phase.label.toUpperCase() : phase.label;
    _phaseLabelText.setText(`${phase.emoji} ${displayLabel}`).setColor(colors.text);
    _timerText.setText(_formatMMSS(remaining));

    const fillW = Math.round(BAR_W * progress);
    _progressBarFill.setSize(fillW, BAR_H);
    _progressBarFill.setFillStyle(colors.bar);
}
