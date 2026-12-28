'use strict';
(function(G) {
    const PAUSE_ACTIONS = ['look', 'sit', 'stretch', 'roll', 'lick'];
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

    function create(options) {
        const opts = options || {};
        const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;
        const baseSleepAfterSec = opts.sleepAfterSec != null ? opts.sleepAfterSec : 45;
        const basePauseMinSec = opts.pauseMinSec != null ? opts.pauseMinSec : 6;
        const basePauseMaxSec = opts.pauseMaxSec != null ? opts.pauseMaxSec : 15;
        const baseSleepMinSec = opts.sleepMinSec != null ? opts.sleepMinSec : 90;
        const baseSleepMaxSec = opts.sleepMaxSec != null ? opts.sleepMaxSec : 180;

        let activeProfile = opts.profile || null;
        let state = 'inactive';
        let idleSeconds = 0;
        let sleepSeconds = 0;
        let wakeSeconds = 0;
        let stateElapsed = 0;
        let pauseDuration = basePauseMinSec;
        let sleepDuration = baseSleepMinSec;
        let pauseAction = null;
        let actionTriggered = false;
        let lickStage = 0;
        let lookPhase = 0;
        let desiredFps = 60;
        let guideX = 0;
        let guideY = 0;
        let targetX = 0;
        let targetY = 0;
        let walkSpeed = 115;
        let isRunning = false;
        let maxWalkSec = 10;
        let hasGuide = false;

        function effParams() {
            const p = activeProfile;
            return {
                runChance: p && p.runChance != null ? p.runChance : 0.25,
                walkSpeed: p && p.walkSpeed != null ? p.walkSpeed : 115,
                runSpeed: p && p.runSpeed != null ? p.runSpeed : 265,
                maxStepDist: p && p.maxStepDist != null && p.maxStepDist > 0 ? p.maxStepDist : null,
                pauseMinSec: p && p.pauseMinSec != null ? p.pauseMinSec : basePauseMinSec,
                pauseMaxSec: p && p.pauseMaxSec != null ? p.pauseMaxSec : basePauseMaxSec,
                pauseActions: p && Array.isArray(p.pauseActions) && p.pauseActions.length > 0 ? p.pauseActions : PAUSE_ACTIONS,
                sleepAfterSec: p && p.sleepAfterSec != null ? p.sleepAfterSec : baseSleepAfterSec,
                sleepMinSec: p && p.sleepMinSec != null ? p.sleepMinSec : baseSleepMinSec,
                sleepMaxSec: p && p.sleepMaxSec != null ? p.sleepMaxSec : baseSleepMaxSec
            };
        }

        function setProfile(profile) {
            activeProfile = profile || null;
            const ep = effParams();
            if (state === 'pause' && pauseDuration > ep.pauseMaxSec) {
                pauseDuration = ep.pauseMaxSec;
            }
            if (state === 'sleep' && sleepDuration > ep.sleepMaxSec) {
                sleepDuration = ep.sleepMaxSec;
            }
        }

        function computeBounds(width, height, scale) {
            const w = Math.max(120, width || 1280);
            const h = Math.max(120, height || 800);
            const s = scale || 0.78;
            const mx = Math.min(Math.max(70, Math.round(90 * s)), w * 0.15);
            const mt = Math.min(Math.max(95, Math.round(120 * s)), h * 0.2);
            const mb = Math.min(Math.max(55, Math.round(75 * s)), h * 0.2);
            const minX = mx;
            const maxX = Math.max(minX, w - mx);
            const minY = mt;
            const maxY = Math.max(minY, h - mb);
            return {minX, maxX, minY, maxY, w, h, s};
        }

        function pickWaypoint(ctx) {
            const b = computeBounds(ctx.width, ctx.height, ctx.scale);
            const ep = effParams();
            let tx = guideX;
            let ty = guideY;
            let dist = 0;
            let shouldRun = false;

            if (ep.maxStepDist != null) {
                shouldRun = rng() < ep.runChance;
                const minStep = Math.min(shouldRun ? 105 : 48, ep.maxStepDist * 0.75);
                const minAccept = Math.min(36, ep.maxStepDist * 0.3);
                for (let i = 0; i < 8; i++) {
                    const theta = rng() * Math.PI * 2;
                    const r = minStep + rng() * (ep.maxStepDist - minStep);
                    tx = clamp(guideX + Math.cos(theta) * r, b.minX, b.maxX);
                    ty = clamp(guideY + Math.sin(theta) * r, b.minY, b.maxY);
                    dist = Math.hypot(tx - guideX, ty - guideY);
                    if (dist >= minAccept && dist <= ep.maxStepDist + 1e-6) break;
                }
                walkSpeed = (shouldRun ? ep.runSpeed : ep.walkSpeed) * b.s;
            } else {
                const minDist = Math.min(180, (b.maxX - b.minX) * 0.3);
                for (let i = 0; i < 8; i++) {
                    tx = b.minX + rng() * (b.maxX - b.minX);
                    ty = b.minY + rng() * (b.maxY - b.minY);
                    dist = Math.hypot(tx - guideX, ty - guideY);
                    if (dist >= minDist) break;
                }
                tx = clamp(tx, b.minX, b.maxX);
                ty = clamp(ty, b.minY, b.maxY);
                dist = Math.hypot(tx - guideX, ty - guideY);
                shouldRun = dist > 320 && rng() < ep.runChance;
                walkSpeed = (shouldRun ? ep.runSpeed : ep.walkSpeed) * b.s;
            }

            isRunning = shouldRun;
            targetX = clamp(tx, b.minX, b.maxX);
            targetY = clamp(ty, b.minY, b.maxY);
            dist = Math.hypot(targetX - guideX, targetY - guideY);
            maxWalkSec = Math.max(3, dist / Math.max(40, walkSpeed) + 3.5);
            state = 'walk';
            stateElapsed = 0;
            pauseAction = null;
            actionTriggered = false;
            desiredFps = 60;
        }

        function enterPause(ctx, customMin, customMax) {
            const ep = effParams();
            const lo = customMin != null ? customMin : ep.pauseMinSec;
            const hi = customMax != null ? customMax : ep.pauseMaxSec;
            const actions = ep.pauseActions;
            state = 'pause';
            stateElapsed = 0;
            pauseDuration = lo + rng() * Math.max(0, hi - lo);
            actionTriggered = false;
            lickStage = 0;
            lookPhase = 0;
            pauseAction = actions[Math.min(actions.length - 1, Math.floor(rng() * actions.length))];
            if (ctx.stopInPlace) ctx.stopInPlace();
            desiredFps = pauseAction === 'stretch' || pauseAction === 'roll'
                ? 60
                : (pauseAction === 'lieDown' ? 20 : 15);
        }

        function enterSleep(ctx) {
            const ep = effParams();
            const alreadyDown = pauseAction === 'lieDown' && actionTriggered;
            const prevElapsed = stateElapsed;
            state = 'sleep';
            stateElapsed = 0;
            sleepSeconds = alreadyDown ? Math.min(2.3, prevElapsed) : 0;
            pauseAction = null;
            sleepDuration = ep.sleepMinSec + rng() * Math.max(0, ep.sleepMaxSec - ep.sleepMinSec);
            if (ctx.stopInPlace) ctx.stopInPlace();
            if (!alreadyDown && ctx.cat && ctx.cat.trigger) ctx.cat.trigger('lieDown');
            desiredFps = sleepSeconds < 2.3 ? 20 : 10;
        }

        function enterWake(ctx) {
            state = 'wake';
            stateElapsed = 0;
            wakeSeconds = 0;
            pauseAction = null;
            if (ctx.cat && ctx.cat.trigger) ctx.cat.trigger('wake');
            desiredFps = 60;
        }

        function suspend() {
            state = 'inactive';
            desiredFps = 60;
        }

        function notifyInteraction() {
            const ep = effParams();
            idleSeconds = 0;
            sleepSeconds = 0;
            if (state === 'sleep' || state === 'wake') {
                state = 'pause';
                stateElapsed = 0;
                pauseDuration = ep.pauseMinSec;
                pauseAction = 'sit';
                actionTriggered = true;
                desiredFps = 15;
            }
        }

        function reset(x, y) {
            state = 'inactive';
            idleSeconds = 0;
            sleepSeconds = 0;
            wakeSeconds = 0;
            stateElapsed = 0;
            pauseAction = null;
            actionTriggered = false;
            isRunning = false;
            desiredFps = 60;
            if (isFinite(x) && isFinite(y)) {
                guideX = targetX = x;
                guideY = targetY = y;
                hasGuide = true;
            } else {
                hasGuide = false;
            }
        }

        function update(dt, now, ctx) {
            if (!ctx || ctx.mode !== 'work' || ctx.agentState !== 'idle' || ctx.dragging) {
                idleSeconds = 0;
                sleepSeconds = 0;
                suspend();
                return {state, desiredFps: 60};
            }
            const ep = effParams();
            const stepDt = Math.max(0, dt || 0);
            if (state === 'inactive') {
                guideX = isFinite(ctx.x) ? ctx.x : (hasGuide ? guideX : (ctx.width || 1280) * 0.75);
                guideY = isFinite(ctx.y) ? ctx.y : (hasGuide ? guideY : (ctx.height || 800) * 0.75);
                hasGuide = true;
                if (idleSeconds > ep.sleepAfterSec) {
                    enterSleep(ctx);
                } else {
                    pickWaypoint(ctx);
                }
            }

            if (state === 'walk') {
                idleSeconds += stepDt;
                stateElapsed += stepDt;
                const dx = targetX - guideX;
                const dy = targetY - guideY;
                const dist = Math.hypot(dx, dy);
                const maxStep = Math.min(dist, walkSpeed * stepDt, 140);
                if (dist > 1) {
                    guideX += (dx / dist) * maxStep;
                    guideY += (dy / dist) * maxStep;
                }
                if (ctx.cat && ctx.cat.pointerMove) {
                    ctx.cat.pointerMove(guideX, guideY, now);
                }
                const catDist = isFinite(ctx.x) && isFinite(ctx.y)
                    ? Math.hypot(targetX - ctx.x, targetY - ctx.y)
                    : dist;
                const arriveRadius = Math.max(36, 48 * (ctx.scale || 0.78));
                if ((dist <= 2 && catDist <= arriveRadius) || stateElapsed >= maxWalkSec) {
                    if (idleSeconds > ep.sleepAfterSec) {
                        enterSleep(ctx);
                    } else {
                        enterPause(ctx);
                    }
                } else {
                    desiredFps = 60;
                }
            } else if (state === 'pause') {
                idleSeconds += stepDt;
                stateElapsed += stepDt;
                if (idleSeconds > ep.sleepAfterSec && !(pauseAction === 'roll' && stateElapsed < 2.0) && !(pauseAction === 'stretch' && stateElapsed < 2.5)) {
                    enterSleep(ctx);
                } else {
                    runPauseAction(now, ctx);
                    if (stateElapsed >= pauseDuration) {
                        if (idleSeconds > ep.sleepAfterSec) {
                            enterSleep(ctx);
                        } else {
                            pickWaypoint(ctx);
                        }
                    }
                }
            } else if (state === 'sleep') {
                sleepSeconds += stepDt;
                stateElapsed += stepDt;
                desiredFps = sleepSeconds < 2.3 ? 20 : 10;
                if (sleepSeconds >= sleepDuration) {
                    enterWake(ctx);
                }
            } else if (state === 'wake') {
                wakeSeconds += stepDt;
                stateElapsed += stepDt;
                desiredFps = 60;
                if (wakeSeconds >= 2.9) {
                    idleSeconds = 0;
                    sleepSeconds = 0;
                    enterPause(ctx, 3, Math.min(6, ep.pauseMaxSec));
                }
            }

            return {
                state,
                desiredFps,
                pauseAction,
                idleSeconds,
                sleepSeconds,
                isRunning,
                walkSpeed,
                target: {x: targetX, y: targetY}
            };
        }

        function runPauseAction(now, ctx) {
            const b = computeBounds(ctx.width, ctx.height, ctx.scale);
            if (!actionTriggered) {
                actionTriggered = true;
                if (pauseAction === 'sit' && ctx.cat && ctx.cat.trigger) {
                    ctx.cat.trigger('sit');
                } else if (pauseAction === 'lieDown' && ctx.cat && ctx.cat.trigger) {
                    ctx.cat.trigger('lieDown');
                } else if (pauseAction === 'stretch' && ctx.cat && ctx.cat.trigger) {
                    ctx.cat.trigger('stretch');
                } else if (pauseAction === 'roll' && ctx.cat && ctx.cat.trigger) {
                    ctx.cat.trigger('roll');
                } else if (pauseAction === 'lick' && ctx.cat && ctx.cat.press) {
                    ctx.cat.press(rng() < 0.5 ? 'left' : 'right', guideX, guideY, now);
                    lickStage = 1;
                }
            }
            if (pauseAction === 'look') {
                const phase = Math.floor(stateElapsed / 2.2);
                if (phase !== lookPhase && phase >= 1 && phase <= 2) {
                    lookPhase = phase;
                    const offset = (phase === 1 ? -28 : 28) * b.s;
                    const lx = clamp(guideX + offset, b.minX, b.maxX);
                    if (ctx.cat && ctx.cat.pointerMove) ctx.cat.pointerMove(lx, guideY, now);
                    desiredFps = 60;
                } else {
                    desiredFps = stateElapsed % 2.2 < 0.9 ? 30 : 15;
                }
            } else if (pauseAction === 'stretch') {
                desiredFps = stateElapsed < 2.6 ? 60 : 15;
            } else if (pauseAction === 'roll') {
                desiredFps = stateElapsed < 2.1 ? 60 : 15;
            } else if (pauseAction === 'lieDown') {
                desiredFps = stateElapsed < 2.3 ? 20 : 10;
            } else if (pauseAction === 'lick') {
                if (lickStage === 1 && stateElapsed > 2.4 && ctx.cat && ctx.cat.press) {
                    lickStage = 2;
                    ctx.cat.press(rng() < 0.5 ? 'left' : 'right', guideX, guideY, now);
                }
                desiredFps = (stateElapsed < 0.6 || (stateElapsed > 2.4 && stateElapsed < 3.0)) ? 60 : 15;
            } else {
                desiredFps = 15;
            }
        }

        return {
            update,
            suspend,
            notifyInteraction,
            reset,
            setProfile,
            get profile() { return activeProfile; },
            get state() { return state; },
            get idleSeconds() { return idleSeconds; },
            get sleepSeconds() { return sleepSeconds; },
            get sleepDuration() { return sleepDuration; },
            get pauseDuration() { return pauseDuration; },
            get desiredFps() { return desiredFps; },
            get pauseAction() { return pauseAction; },
            get isRunning() { return isRunning; },
            get walkSpeed() { return walkSpeed; },
            get target() { return {x: targetX, y: targetY}; }
        };
    }

    function createPlayPacer(options) {
        const opts = options || {};
        const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;
        const wakeDurationSec = opts.wakeDurationSec != null ? opts.wakeDurationSec : 0.35;
        const maxStepDt = opts.maxStepDt != null ? opts.maxStepDt : 0.05;

        let profile = opts.profile || null;
        let state = 'chasing';
        let guideX = 0;
        let guideY = 0;
        let hasGuide = false;
        let rawX = 0;
        let rawY = 0;
        let hasRaw = false;
        let walkedSec = 0;
        let staminaLimitSec = 0;
        let restRemainingSec = 0;
        let wakeRemainingSec = 0;

        function drawRange(lo, hi) {
            return lo + rng() * Math.max(0, hi - lo);
        }

        function isActive() {
            return !!(profile && profile.walkOnly);
        }

        function reset(anchorX, anchorY, keepRaw) {
            state = 'chasing';
            walkedSec = 0;
            restRemainingSec = 0;
            wakeRemainingSec = 0;
            staminaLimitSec = isActive()
                ? drawRange(
                    profile.staminaMinSec != null ? profile.staminaMinSec : 5.0,
                    profile.staminaMaxSec != null ? profile.staminaMaxSec : 9.0
                )
                : 0;
            if (isFinite(anchorX) && isFinite(anchorY)) {
                guideX = anchorX;
                guideY = anchorY;
                hasGuide = true;
            } else {
                hasGuide = false;
            }
            if (!keepRaw) {
                hasRaw = false;
            }
        }

        function setProfile(nextProfile, anchorX, anchorY) {
            profile = nextProfile || null;
            reset(anchorX, anchorY, false);
        }

        function anchor(x, y) {
            if (isFinite(x) && isFinite(y)) {
                guideX = x;
                guideY = y;
                hasGuide = true;
            }
        }

        function setRawTarget(x, y) {
            if (isFinite(x) && isFinite(y)) {
                rawX = x;
                rawY = y;
                hasRaw = true;
            }
        }

        function step(dt, ctx) {
            const stepDt = Math.max(0, dt || 0);
            if (!isActive()) {
                return {
                    active: false,
                    state: 'passthrough',
                    guideX: rawX,
                    guideY: rawY,
                    shouldMove: hasRaw,
                    trigger: null,
                    walkedSec: 0,
                    staminaLimitSec: 0,
                    restRemainingSec: 0
                };
            }
            if (!hasGuide) {
                if (ctx && isFinite(ctx.hotspotX) && isFinite(ctx.hotspotY)) {
                    guideX = ctx.hotspotX;
                    guideY = ctx.hotspotY;
                } else if (ctx && isFinite(ctx.catX) && isFinite(ctx.catY)) {
                    guideX = ctx.catX;
                    guideY = ctx.catY;
                } else if (hasRaw) {
                    guideX = rawX;
                    guideY = rawY;
                } else {
                    guideX = ((ctx && ctx.width) || 1280) * 0.78;
                    guideY = ((ctx && ctx.height) || 800) * 0.76;
                }
                hasGuide = true;
            }

            if (ctx && ctx.heldYarn && (state === 'resting' || state === 'waking')) {
                state = 'chasing';
                restRemainingSec = 0;
                wakeRemainingSec = 0;
                walkedSec = 0;
                if (ctx && isFinite(ctx.hotspotX) && isFinite(ctx.hotspotY)) {
                    guideX = ctx.hotspotX;
                    guideY = ctx.hotspotY;
                    hasGuide = true;
                } else if (ctx && isFinite(ctx.catX) && isFinite(ctx.catY)) {
                    guideX = ctx.catX;
                    guideY = ctx.catY;
                    hasGuide = true;
                }
            }

            if (state === 'resting') {
                restRemainingSec -= stepDt;
                if (restRemainingSec <= 0) {
                    state = 'waking';
                    wakeRemainingSec = wakeDurationSec;
                    walkedSec = 0;
                    staminaLimitSec = drawRange(
                        profile.staminaMinSec != null ? profile.staminaMinSec : 5.0,
                        profile.staminaMaxSec != null ? profile.staminaMaxSec : 9.0
                    );
                    return {
                        active: true,
                        state,
                        guideX,
                        guideY,
                        shouldMove: false,
                        trigger: 'wake',
                        walkedSec,
                        staminaLimitSec,
                        restRemainingSec: 0
                    };
                }
                return {
                    active: true,
                    state,
                    guideX,
                    guideY,
                    shouldMove: false,
                    trigger: null,
                    walkedSec,
                    staminaLimitSec,
                    restRemainingSec
                };
            }

            if (state === 'waking') {
                wakeRemainingSec -= stepDt;
                if (wakeRemainingSec <= 0) {
                    state = 'chasing';
                    wakeRemainingSec = 0;
                    if (ctx && isFinite(ctx.hotspotX) && isFinite(ctx.hotspotY)) {
                        guideX = ctx.hotspotX;
                        guideY = ctx.hotspotY;
                        hasGuide = true;
                    } else if (ctx && isFinite(ctx.catX) && isFinite(ctx.catY)) {
                        guideX = ctx.catX;
                        guideY = ctx.catY;
                        hasGuide = true;
                    }
                }
                return {
                    active: true,
                    state,
                    guideX,
                    guideY,
                    shouldMove: false,
                    trigger: null,
                    walkedSec,
                    staminaLimitSec,
                    restRemainingSec: 0
                };
            }

            if (!hasRaw) {
                return {
                    active: true,
                    state,
                    guideX,
                    guideY,
                    shouldMove: false,
                    trigger: null,
                    walkedSec,
                    staminaLimitSec,
                    restRemainingSec: 0
                };
            }

            const width = (ctx && ctx.width) || 1280;
            const height = (ctx && ctx.height) || 800;
            const scale = (ctx && ctx.scale > 0) ? ctx.scale : 0.78;
            const maxSpeed = profile.maxChaseSpeed != null ? profile.maxChaseSpeed : 95;
            const moveDt = Math.min(stepDt, maxStepDt);
            const maxStep = maxSpeed * scale * moveDt;
            const dx = rawX - guideX;
            const dy = rawY - guideY;
            const dist = Math.hypot(dx, dy);
            let moved = 0;
            if (dist > 0.5) {
                const stepLen = Math.min(dist, maxStep);
                guideX = clamp(guideX + (dx / dist) * stepLen, 0, width);
                guideY = clamp(guideY + (dy / dist) * stepLen, 0, height);
                moved = stepLen;
            }

            const activelyChasing = moved > 0.25 || (ctx && ctx.poseState === 'walk');
            if (activelyChasing && !(ctx && ctx.heldYarn)) {
                walkedSec += Math.min(stepDt, 0.1);
            }
            if (walkedSec >= staminaLimitSec && !(ctx && ctx.heldYarn)) {
                if (ctx && isFinite(ctx.hotspotX) && isFinite(ctx.hotspotY)) {
                    guideX = clamp(ctx.hotspotX, 0, width);
                    guideY = clamp(ctx.hotspotY, 0, height);
                }
                state = 'resting';
                restRemainingSec = drawRange(
                    profile.restMinSec != null ? profile.restMinSec : 3.5,
                    profile.restMaxSec != null ? profile.restMaxSec : 6.0
                );
                return {
                    active: true,
                    state,
                    guideX,
                    guideY,
                    shouldMove: true,
                    trigger: 'lieDown',
                    walkedSec,
                    staminaLimitSec,
                    restRemainingSec
                };
            }

            return {
                active: true,
                state,
                guideX,
                guideY,
                shouldMove: moved > 0,
                trigger: null,
                walkedSec,
                staminaLimitSec,
                restRemainingSec: 0
            };
        }

        function getState() {
            return {
                active: isActive(),
                state,
                guideX,
                guideY,
                hasGuide,
                rawX,
                rawY,
                hasRaw,
                walkedSec,
                staminaLimitSec,
                restRemainingSec,
                wakeRemainingSec
            };
        }

        if (isActive()) reset(undefined, undefined, false);

        return {
            isActive,
            setProfile,
            reset,
            anchor,
            setRawTarget,
            step,
            getState,
            get state() { return state; },
            get walkedSec() { return walkedSec; },
            get staminaLimitSec() { return staminaLimitSec; },
            get restRemainingSec() { return restRemainingSec; }
        };
    }

    const PlayPacer = {create: createPlayPacer};
    const CatRoam = {create, PAUSE_ACTIONS, PlayPacer};
    G.PlayPacer = PlayPacer;
    G.CatRoam = CatRoam;
    if (typeof module !== 'undefined') module.exports = CatRoam;
})(typeof globalThis !== 'undefined' ? globalThis : window);
