// Rush Hour Demand Modifier System (Phase 2)
//
// Responsibilities:
//   - Defines rush-phase modifiers (traffic multiplier and archetype weighting)
//   - Registers a demand modifier provider with demandSystem.js
//   - Emits dev-mode logging on phase transitions
//   - Keeps rush demand modifications composable and isolated from tenant profiles

import { registerDemandModifierProvider } from './demandSystem.js';
import { getCurrentPhase, onPhaseChanged } from './daySystem.js';
import { isDevModeActive } from '../config/devConfig.js';

// ─── Rush Demand Configurations ──────────────────────────────────────────────

export const RUSH_MODIFIERS = {
    MORNING_RUSH: {
        trafficRateMultiplier: 1.40,
        patienceMultiplier: 1.0,
        fareMultiplier: 1.0,
        tipMultiplier: 1.0,
        archetypeWeightModifier: {
            exec: 1.8,
            investor: 1.5,
            shopper: 0.9
        }
    },
    LUNCH_RUSH: {
        trafficRateMultiplier: 1.60,
        patienceMultiplier: 1.0,
        fareMultiplier: 1.0,
        tipMultiplier: 1.0,
        archetypeWeightModifier: {
            shopper: 1.5,
            student: 1.4,
            senior: 1.3
        }
    },
    EVENING_RUSH: {
        trafficRateMultiplier: 1.40,
        patienceMultiplier: 1.0,
        fareMultiplier: 1.0,
        tipMultiplier: 1.0,
        archetypeWeightModifier: {
            vip: 1.6,
            exec: 1.4,
            investor: 1.3,
            celebrity: 1.2
        }
    }
};

/**
 * Demand modifier provider function for demandSystem pipeline.
 * Evaluates current day phase and returns rush modifiers, or null if not in a rush phase.
 * 
 * @param {number} floor
 * @param {Object} shop
 * @param {Object} businessType
 * @returns {Object|null}
 */
export function getRushDemandModifier(floor, shop, businessType) {
    const phase = getCurrentPhase();
    if (!phase || !phase.id || !RUSH_MODIFIERS[phase.id]) {
        return null;
    }
    return RUSH_MODIFIERS[phase.id];
}

let isInitialized = false;

function handlePhaseTransition(phase, dayNumber) {
    if (isDevModeActive() && phase) {
        if (RUSH_MODIFIERS[phase.id]) {
            const mod = RUSH_MODIFIERS[phase.id];
            console.log(`[RUSH] ${phase.id} active on Day ${dayNumber}`);
            console.log(`[RUSH] traffic x${mod.trafficRateMultiplier.toFixed(2)}`);
            console.log(`[RUSH] archetype modifiers:`, mod.archetypeWeightModifier);
        }
    }
}

/**
 * Initializes the Rush system by registering with demandSystem and daySystem.
 * Safe to call multiple times (idempotent).
 */
export function initRushSystem() {
    if (isInitialized) return;
    registerDemandModifierProvider(getRushDemandModifier);
    onPhaseChanged(handlePhaseTransition);
    isInitialized = true;
}

// Auto-register on import
initRushSystem();
