# Current Project State

## Current Version

v0.4.0

## Working

- Elevator movement
- Passenger spawning
- Passenger queues
- Shops
- Rent
- Tips
- Rating
- Upgrades
- Operator
- Breakdown
- Repair
- Save/load
- Browser ad fallback
- Service combo system
- Random events system (Shopping Rush, Corporate Event, Celebrity Visit, Power Surge, Happy Hour)
- Offline idle earnings system (8h cap, Welcome Back modal, 2X ad doubler)
- Tenant -> Passenger feedback loop system (data-driven tier modifiers, expectation/patience scaling, fare/tip multipliers, archetype weighting)
- Daily Building Cycle Engine (data-driven Morning/Rushes/Closing state machine, 1s tick synchronization)
- Day HUD (fixed screen Clock/Phase Indicator Strip, MM:SS countdown, responsive progress bar)
- Special passenger missions (VIP, Celebrity, Rusher, Investor, Rush-hour delivery, generic special — 14 total mission types)
- Rush hour demand modifiers (Phase 2 traffic multipliers — Morning Rush x1.4, Lunch Rush x1.6, Evening Rush x1.4, archetype biasing)
- Master Fixed Screen-Space HUD Architecture (3-row fixed layout, 100% opaque safe area background, depth 1000+, zero world overlap/bleed-through during camera scrolling)

## Currently Building

(Nothing in progress)

## Known Bugs

- Passenger queue occasionally desyncs after boarding
- Floor 4 camera positioning needs testing

## Do Not Touch

- AdMob IDs
- Android manifest
- Save format

## Next

1. Mission difficulty scaling and tier gating
2. Timed missions and daily challenge rotation