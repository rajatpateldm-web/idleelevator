// Application Navigation State Machine & Lifecycle Controller
// States:
//   MAIN_MENU - Title screen, Continue/New Game/Settings
//   GAMEPLAY  - Active skyscraper simulation
//   PAUSED    - In-game pause menu overlay, simulation frozen
//   SETTINGS  - Options screen (Sound/Music/Vibration), accessible from MAIN_MENU or PAUSED

export const APP_STATES = {
    MAIN_MENU: 'MAIN_MENU',
    GAMEPLAY: 'GAMEPLAY',
    PAUSED: 'PAUSED',
    SETTINGS: 'SETTINGS'
};

let _currentAppState = APP_STATES.MAIN_MENU;
let _previousAppState = APP_STATES.MAIN_MENU; // Tracks return target from SETTINGS (MAIN_MENU vs PAUSED)

const _listeners = [];

/**
 * Returns current application state.
 */
export function getAppState() {
    return _currentAppState;
}

/**
 * Returns previous application state (useful for Back button in Settings).
 */
export function getPreviousAppState() {
    return _previousAppState;
}

/**
 * Transition to a new application state and notifies listeners.
 */
export function setAppState(newState) {
    if (!APP_STATES[newState]) {
        console.warn(`[APP_STATE] Invalid state: ${newState}`);
        return;
    }
    if (_currentAppState === newState) return;

    _previousAppState = _currentAppState;
    _currentAppState = newState;

    console.log(`[APP_STATE] Transition: ${_previousAppState} -> ${_currentAppState}`);
    _listeners.forEach(fn => {
        try {
            fn(_currentAppState, _previousAppState);
        } catch (e) {
            console.error('[APP_STATE] Error in state change listener:', e);
        }
    });
}

/**
 * Register state change listener.
 */
export function onAppStateChange(fn) {
    if (typeof fn === 'function') {
        _listeners.push(fn);
    }
}

/**
 * Helper to check if active gameplay simulation should run.
 */
export function isGameplayActive() {
    return _currentAppState === APP_STATES.GAMEPLAY;
}
