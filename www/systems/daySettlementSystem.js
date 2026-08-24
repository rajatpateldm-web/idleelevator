// Daily Ledger & Rent Settlement System
//
// Responsibilities:
//   - Tracks daily statistics (fares, tips, passengers served, walkouts, rating change, reputation debt)
//   - Executes idempotent daily rent settlement during the Overnight phase
//   - Emits mission hooks for daily rent and completion
//   - Preserves lifetime statistics while providing a clean per-day summary

import { buildingState } from '../state/buildingState.js';
import { playerState } from '../state/playerState.js';
import { isDevModeActive } from '../config/devConfig.js';

// ─── Internal State ───────────────────────────────────────────────────────────

let _lastRentCollectedDay = 0;

const _dailyLedger = {
    rentCollected: 0,
    faresEarned: 0,
    tipsEarned: 0,
    totalCoinsEarned: 0,
    passengersServed: 0,
    walkouts: 0,
    startingRating: 3.5,
    endingRating: 3.5,
    ratingDelta: 0,
    startingReputationDebt: 0,
    endingReputationDebt: 0
};

let _onMissionProgressCallback = null;
export function registerDaySettlementMissionProgress(fn) {
    _onMissionProgressCallback = fn;
}

// ─── Recording Hooks ──────────────────────────────────────────────────────────

export function recordDailyFare(amount) {
    if (typeof amount === 'number' && amount > 0) {
        _dailyLedger.faresEarned += amount;
        _dailyLedger.totalCoinsEarned = _dailyLedger.faresEarned + _dailyLedger.rentCollected;
    }
}

export function recordDailyTip(amount) {
    if (typeof amount === 'number' && amount > 0) {
        _dailyLedger.tipsEarned += amount;
    }
}

export function recordDailyPassengerServed() {
    _dailyLedger.passengersServed++;
}

export function recordDailyWalkout() {
    _dailyLedger.walkouts++;
}

export function getDailyLedger() {
    return { ..._dailyLedger };
}

export function getLastRentCollectedDay() {
    return _lastRentCollectedDay;
}

export function setLastRentCollectedDay(dayNumber) {
    if (typeof dayNumber === 'number' && dayNumber >= 0) {
        _lastRentCollectedDay = dayNumber;
    }
}

/** Resets the daily ledger at the beginning of a new day. */
export function resetDailyLedger(startRating = 3.5, startDebt = 0) {
    _dailyLedger.rentCollected = 0;
    _dailyLedger.faresEarned = 0;
    _dailyLedger.tipsEarned = 0;
    _dailyLedger.totalCoinsEarned = 0;
    _dailyLedger.passengersServed = 0;
    _dailyLedger.walkouts = 0;
    _dailyLedger.startingRating = typeof startRating === 'number' ? startRating : (buildingState.buildingRating || 3.5);
    _dailyLedger.endingRating = _dailyLedger.startingRating;
    _dailyLedger.ratingDelta = 0;
    _dailyLedger.startingReputationDebt = typeof startDebt === 'number' ? startDebt : (buildingState.reputationDebt || 0);
    _dailyLedger.endingReputationDebt = _dailyLedger.startingReputationDebt;

    if (isDevModeActive()) {
        console.log(`[DAY LEDGER] Reset for new day. Starting Rating: ${_dailyLedger.startingRating.toFixed(2)}, Debt: ${_dailyLedger.startingReputationDebt}`);
    }
}

// ─── Daily Rent Settlement ────────────────────────────────────────────────────

/**
 * Calculates and collects daily rent for all active tenants on unlocked floors.
 * Idempotent: If called multiple times for the same day, does not charge or collect twice.
 * 
 * @param {Phaser.Scene} scene
 * @param {number} dayNumber
 * @returns {Object} Finalized daily ledger
 */
export function settleDailyRentAndStats(scene, dayNumber) {
    // 1. Check idempotency guard
    if (_lastRentCollectedDay >= dayNumber) {
        if (isDevModeActive()) {
            console.log(`[DAY SETTLEMENT] Day ${dayNumber} already settled on lastRentCollectedDay ${_lastRentCollectedDay}. Skipping duplicate collection.`);
        }
        _dailyLedger.endingRating = buildingState.buildingRating || 3.5;
        _dailyLedger.ratingDelta = Number((_dailyLedger.endingRating - _dailyLedger.startingRating).toFixed(2));
        _dailyLedger.endingReputationDebt = buildingState.reputationDebt || 0;
        _dailyLedger.totalCoinsEarned = _dailyLedger.faresEarned + _dailyLedger.rentCollected;
        return { ..._dailyLedger };
    }

    // 2. Tally active tenant rents across unlocked floors
    let totalRentCollected = 0;
    if (buildingState.unlockedFloors && Array.isArray(buildingState.unlockedFloors)) {
        buildingState.unlockedFloors.forEach(f => {
            if (f === 0) return; // Lobby generates no rent
            const shop = buildingState.shops ? buildingState.shops[f] : null;
            if (shop && shop.active && typeof shop.rent === 'number' && shop.rent > 0) {
                totalRentCollected += shop.rent;
            }
        });
    }

    // 3. Deposit rent into player economy
    if (totalRentCollected > 0) {
        playerState.coins += totalRentCollected;
        playerState.totalCoinsEarnedLifetime += totalRentCollected;
    }

    // 4. Update ledger snapshot
    _dailyLedger.rentCollected = totalRentCollected;
    _dailyLedger.totalCoinsEarned = _dailyLedger.faresEarned + _dailyLedger.rentCollected;
    _dailyLedger.endingRating = buildingState.buildingRating || 3.5;
    _dailyLedger.ratingDelta = Number((_dailyLedger.endingRating - _dailyLedger.startingRating).toFixed(2));
    _dailyLedger.endingReputationDebt = buildingState.reputationDebt || 0;

    // 5. Update settlement guard
    _lastRentCollectedDay = dayNumber;

    if (isDevModeActive()) {
        console.log(`[DAY SETTLEMENT] Day ${dayNumber} Settled: Rent +${totalRentCollected} 💰, Fares +${_dailyLedger.faresEarned} 💰, Tips +${_dailyLedger.tipsEarned} 💎, Passengers: ${_dailyLedger.passengersServed}, Walkouts: ${_dailyLedger.walkouts}`);
    }

    // 6. Fire mission progress hooks
    if (_onMissionProgressCallback) {
        try {
            if (totalRentCollected > 0) {
                _onMissionProgressCallback(scene, 'rent', 1);
                _onMissionProgressCallback(scene, 'coins', totalRentCollected);
                _onMissionProgressCallback(scene, 'daily_rent_collected', totalRentCollected);
            }
            _onMissionProgressCallback(scene, 'day_completed', 1);
        } catch (e) {
            console.error('[DAY SETTLEMENT] Error emitting mission callbacks:', e);
        }
    }

    return { ..._dailyLedger };
}

// ─── Persistence Helpers ──────────────────────────────────────────────────────

export function restoreDaySettlementState(lastDay, savedLedger) {
    if (typeof lastDay === 'number' && lastDay >= 0) {
        _lastRentCollectedDay = lastDay;
    }
    if (savedLedger && typeof savedLedger === 'object') {
        Object.assign(_dailyLedger, savedLedger);
    }
}
