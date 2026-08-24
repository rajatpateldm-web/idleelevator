// Daily Building Cycle — Phase Configuration
// All durations are in seconds.
// Change DEV_MODE_DURATIONS to false to use PRODUCTION_DURATIONS.

export const DAY_PHASES = [
    {
        id: 'MORNING',
        label: 'Morning',
        emoji: '🌅',
        devDuration: 60,
        prodDuration: 480  // 8 minutes
    },
    {
        id: 'MORNING_RUSH',
        label: 'Morning Rush',
        emoji: '☕',
        devDuration: 60,
        prodDuration: 300  // 5 minutes
    },
    {
        id: 'MIDDAY',
        label: 'Midday',
        emoji: '🌞',
        devDuration: 60,
        prodDuration: 600  // 10 minutes
    },
    {
        id: 'LUNCH_RUSH',
        label: 'Lunch Rush',
        emoji: '🍱',
        devDuration: 60,
        prodDuration: 300  // 5 minutes
    },
    {
        id: 'EVENING',
        label: 'Evening',
        emoji: '🌆',
        devDuration: 60,
        prodDuration: 480  // 8 minutes
    },
    {
        id: 'EVENING_RUSH',
        label: 'Evening Rush',
        emoji: '🌇',
        devDuration: 60,
        prodDuration: 300  // 5 minutes
    },
    {
        id: 'CLOSING',
        label: 'Closing',
        emoji: '🌙',
        devDuration: 30,
        prodDuration: 120  // 2 minutes
    },
    {
        id: 'OVERNIGHT',
        label: 'Overnight',
        emoji: '🌌',
        devDuration: 60,
        prodDuration: 90  // 1.5 minutes
    }
];

// Set to true to use devDuration for all phases (fast testing).
// Set to false to use prodDuration for production gameplay.
export const DAY_USE_DEV_DURATIONS = true;

// Total phases in the day cycle
export const DAY_PHASE_COUNT = DAY_PHASES.length;
