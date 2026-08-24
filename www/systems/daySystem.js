// Daily Building Cycle Engine
//
// Responsibilities:
//   - Tracks current day number (persisted) and current phase (not persisted)
//   - Advances phases on a 1-second tick (fed from game.js countdown loop via registerDayTick)
//   - Emits phase-change, day-start, day-closing, day-overnight, and day-complete callbacks
//   - Exposes read-only API for demandSystem and future systems to query
//
// What this system does NOT do:
//   - Does NOT directly modify passengers, tenants, elevator, rating, or economy
//   - Does NOT apply traffic multipliers (handled via demandSystem)
//   - Does NOT create its own scene timers (integrates into existing 1s countdown tick)

import { DAY_PHASES, DAY_USE_DEV_DURATIONS, DAY_PHASE_COUNT } from '../config/dayConfig.js';
import { isDevModeActive } from '../config/devConfig.js';
import { settleDailyRentAndStats, resetDailyLedger, getDailyLedger } from './daySettlementSystem.js';

// ─── Internal State ───────────────────────────────────────────────────────────

const _dayState = {
    currentDay: 1,          // persisted
    currentPhaseIndex: 0,   // not persisted
    phaseElapsedSeconds: 0, // not persisted
    isActive: false,
    isPaused: false
};

// ─── Event Callbacks ──────────────────────────────────────────────────────────

const _callbacks = {
    onDayStarted:   [],  // ()
    onPhaseChanged: [],  // (phase, dayNumber)
    onDayClosing:   [],  // (dayNumber)
    onDayOvernight: [],  // (dayNumber)
    onDayCompleted: []   // (dayNumber)
};

function _emit(eventName, ...args) {
    for (const fn of _callbacks[eventName]) {
        try { fn(...args); } catch (e) {
            console.error(`[DAY] Error in ${eventName} callback:`, e);
        }
    }
}

// ─── Phase Resolution ─────────────────────────────────────────────────────────

function _getPhaseDuration(phase) {
    return DAY_USE_DEV_DURATIONS ? phase.devDuration : phase.prodDuration;
}

function _currentPhaseObj() {
    return DAY_PHASES[_dayState.currentPhaseIndex] || DAY_PHASES[0];
}

// ─── Public API ───────────────────────────────────────────────────────────────

/** Current calendar day number (starts at 1, increments each full cycle). */
export function getCurrentDay() {
    return _dayState.currentDay;
}

/** Current phase object from DAY_PHASES, or null if day not active. */
export function getCurrentPhase() {
    if (!_dayState.isActive) return null;
    return _currentPhaseObj();
}

/** Fraction 0.0–1.0 through the current phase. */
export function getPhaseProgress() {
    if (!_dayState.isActive) return 0;
    const duration = _getPhaseDuration(_currentPhaseObj());
    return Math.min(1.0, _dayState.phaseElapsedSeconds / duration);
}

/** Seconds remaining in the current phase. */
export function getPhaseRemainingTime() {
    if (!_dayState.isActive) return 0;
    const duration = _getPhaseDuration(_currentPhaseObj());
    return Math.max(0, duration - _dayState.phaseElapsedSeconds);
}

/** Whether the day cycle is running. */
export function isDayActive() {
    return _dayState.isActive;
}

/** Whether the day cycle countdown is paused (e.g. while Daily Summary modal is open). */
export function isDayPaused() {
    return _dayState.isPaused;
}

export function setDayPaused(isPaused) {
    _dayState.isPaused = !!isPaused;
    if (isDevModeActive()) {
        console.log(`[DAY] Pause state changed: ${_dayState.isPaused}`);
    }
}

/** Returns a snapshot of the full day state (for save or debugging). */
export function getDayState() {
    const phase = _currentPhaseObj();
    return {
        currentDay: _dayState.currentDay,
        currentPhaseId: phase ? phase.id : null,
        currentPhaseIndex: _dayState.currentPhaseIndex,
        phaseElapsedSeconds: _dayState.phaseElapsedSeconds,
        phaseRemainingSeconds: getPhaseRemainingTime(),
        phaseProgress: getPhaseProgress(),
        isActive: _dayState.isActive,
        isPaused: _dayState.isPaused
    };
}

/** Starts or restarts the day cycle at MORNING (used on fresh launch). */
export function startNextDay() {
    _dayState.currentPhaseIndex = 0;
    _dayState.phaseElapsedSeconds = 0;
    _dayState.isActive = true;
    _dayState.isPaused = false;
    resetDailyLedger();

    const phase = _currentPhaseObj();
    if (isDevModeActive()) {
        console.log(`[DAY] Day ${_dayState.currentDay} started`);
        console.log(`[DAY] Phase: ${phase.id}`);
    }

    _emit('onDayStarted');
    _emit('onPhaseChanged', phase, _dayState.currentDay);
}

/** Increments day number to next day, resets phase to MORNING, and unpauses cycle. */
export function advanceToNextDay() {
    const completedDay = _dayState.currentDay;
    _dayState.currentDay++;
    _dayState.currentPhaseIndex = 0;
    _dayState.phaseElapsedSeconds = 0;
    _dayState.isActive = true;
    _dayState.isPaused = false;
    resetDailyLedger();

    const phase = _currentPhaseObj();
    if (isDevModeActive()) {
        console.log(`[DAY] Advanced from Day ${completedDay} to Day ${_dayState.currentDay}`);
        console.log(`[DAY] Phase: ${phase.id}`);
    }

    _emit('onDayStarted');
    _emit('onPhaseChanged', phase, _dayState.currentDay);
}

// ─── Callback Registration ────────────────────────────────────────────────────

/** Called when any new day begins (including day 1). */
export function onDayStarted(fn) {
    if (typeof fn === 'function') _callbacks.onDayStarted.push(fn);
}

/** Called on every phase transition including day start. Receives (phase, dayNumber). */
export function onPhaseChanged(fn) {
    if (typeof fn === 'function') _callbacks.onPhaseChanged.push(fn);
}

/** Called when the CLOSING phase begins. Receives (dayNumber). */
export function onDayClosing(fn) {
    if (typeof fn === 'function') _callbacks.onDayClosing.push(fn);
}

/** Called when the OVERNIGHT phase begins. Receives (dayNumber). */
export function onDayOvernight(fn) {
    if (typeof fn === 'function') _callbacks.onDayOvernight.push(fn);
}

/** Called when full day cycle completes. Receives (completedDayNumber). */
export function onDayCompleted(fn) {
    if (typeof fn === 'function') _callbacks.onDayCompleted.push(fn);
}

// ─── Tick Integration ─────────────────────────────────────────────────────────
// Called once per second by game.js's existing COUNTDOWN_TICK_MS loop.
// Does NOT create its own scene.time.addEvent.

export function tickDayCycle(scene = null) {
    if (!_dayState.isActive || _dayState.isPaused) return;

    _dayState.phaseElapsedSeconds++;

    const phase = _currentPhaseObj();
    const duration = _getPhaseDuration(phase);

    if (_dayState.phaseElapsedSeconds < duration) {
        // Still within this phase — nothing to do
        return;
    }

    // Phase complete: advance
    const nextIndex = _dayState.currentPhaseIndex + 1;

    if (nextIndex >= DAY_PHASE_COUNT) {
        // All phases (including OVERNIGHT) done — day complete
        const completedDay = _dayState.currentDay;
        _dayState.isActive = false;
        _dayState.phaseElapsedSeconds = 0;
        _dayState.currentPhaseIndex = 0;

        if (isDevModeActive()) {
            console.log(`[DAY] Day ${completedDay} completed`);
        }

        _emit('onDayCompleted', completedDay);

        // Advance to next day MORNING
        advanceToNextDay();
    } else {
        // Advance to next phase
        _dayState.currentPhaseIndex = nextIndex;
        _dayState.phaseElapsedSeconds = 0;

        const nextPhase = _currentPhaseObj();

        if (isDevModeActive()) {
            console.log(`[DAY] Phase: ${nextPhase.id}`);
        }

        // Fire CLOSING callback
        if (nextPhase.id === 'CLOSING') {
            _emit('onDayClosing', _dayState.currentDay);
        }

        // Fire OVERNIGHT callback (triggers settlement and Daily Summary)
        if (nextPhase.id === 'OVERNIGHT') {
            _emit('onDayOvernight', _dayState.currentDay);
        }

        _emit('onPhaseChanged', nextPhase, _dayState.currentDay);
    }
}

// ─── Persistence Helpers ──────────────────────────────────────────────────────
// Save: read _dayState.currentDay via getCurrentDay()
// Load: call restoreDayNumber(n) during loadSavedData

/** Sets the persisted day counter on load. Does not start the cycle. */
export function restoreDayNumber(dayNumber) {
    if (typeof dayNumber === 'number' && dayNumber >= 1) {
        _dayState.currentDay = dayNumber;
    }
}

// Dev Mode Helpers exposed to window for manual/automated browser testing
if (typeof window !== 'undefined') {
    window.__daySystemDev = {
        fastForward: (seconds) => {
            _dayState.phaseElapsedSeconds += seconds;
            // Let the regular tick process the boundary transition if it exceeds duration
        },
        setPhase: (phaseId) => {
            const idx = DAY_PHASES.findIndex(p => p.id === phaseId);
            if (idx !== -1) {
                _dayState.currentPhaseIndex = idx;
                _dayState.phaseElapsedSeconds = 0;
                if (DAY_PHASES[idx].id === 'CLOSING') {
                    _emit('onDayClosing', _dayState.currentDay);
                }
                if (DAY_PHASES[idx].id === 'OVERNIGHT') {
                    _emit('onDayOvernight', _dayState.currentDay);
                }
                _emit('onPhaseChanged', DAY_PHASES[idx], _dayState.currentDay);
            }
        },
        getDayState,
        getDailyLedger,
        startNextDay,
        advanceToNextDay,
        isDayPaused,
        setDayPaused
    };
}
