'use strict';
(function(G) {
    const PAUSE_ACTIONS = ['look', 'sit', 'stretch', 'roll', 'lick'];
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

    function create(options) {
        const opts = options || {};
        const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;
        const sleepAfterSec = opts.sleepAfterSec != null ? opts.sleepAfterSec : 45;
        const pauseMinSec = opts.pauseMinSec != null ? opts.pauseMinSec : 6;
        const pauseMaxSec = opts.pauseMaxSec != null ? opts.pauseMaxSec : 15;
        const sleepMinSec = opts.sleepMinSec != null ? opts.sleepMinSec : 90;
        const sleepMaxSec = opts.sleepMaxSec != null ? opts.sleepMaxSec : 180;

        let state = 'inactive';
        let idleSeconds = 0;
        let sleepSeconds = 0;
        let wakeSeconds = 0;
        let stateElapsed = 0;
        let pauseDuration = pauseMinSec;
        let sleepDuration = sleepMinSec;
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
        let maxWalkSec = 10;
        let hasGuide = false;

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
            const minDist = Math.min(180, (b.maxX - b.minX) * 0.3);
            let tx = guideX;
            let ty = guideY;
            let dist = 0;
            for (let i = 0; i < 8; i++) {
                tx = b.minX + rng() * (b.maxX - b.minX);
                ty = b.minY + rng() * (b.maxY - b.minY);
                dist = Math.hypot(tx - guideX, ty - guideY);
                if (dist >= minDist) break;
            }
            targetX = clamp(tx, b.minX, b.maxX);
            targetY = clamp(ty, b.minY, b.maxY);
            dist = Math.hypot(targetX - guideX, targetY - guideY);
            const shouldRun = dist > 320 && rng() < 0.25;
            walkSpeed = (shouldRun ? 265 : 115) * b.s;
            maxWalkSec = Math.max(3, dist / Math.max(40, walkSpeed) + 3.5);
            state = 'walk';
            stateElapsed = 0;
            pauseAction = null;
            actionTriggered = false;
            desiredFps = 60;
        }

        function enterPause(ctx, customMin, customMax) {
            const lo = customMin != null ? customMin : pauseMinSec;
            const hi = customMax != null ? customMax : pauseMaxSec;
            state = 'pause';
            stateElapsed = 0;
            pauseDuration = lo + rng() * Math.max(0, hi - lo);
            actionTriggered = false;
            lickStage = 0;
            lookPhase = 0;
            pauseAction = PAUSE_ACTIONS[Math.min(PAUSE_ACTIONS.length - 1, Math.floor(rng() * PAUSE_ACTIONS.length))];
            if (ctx.stopInPlace) ctx.stopInPlace();
            desiredFps = pauseAction === 'stretch' || pauseAction === 'roll' ? 60 : 15;
        }

        function enterSleep(ctx) {
            state = 'sleep';
            stateElapsed = 0;
            sleepSeconds = 0;
            pauseAction = null;
            sleepDuration = sleepMinSec + rng() * Math.max(0, sleepMaxSec - sleepMinSec);
            if (ctx.stopInPlace) ctx.stopInPlace();
            if (ctx.cat && ctx.cat.trigger) ctx.cat.trigger('lieDown');
            desiredFps = 20;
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
            idleSeconds = 0;
            sleepSeconds = 0;
            if (state === 'sleep' || state === 'wake') {
                state = 'pause';
                stateElapsed = 0;
                pauseDuration = pauseMinSec;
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
            const stepDt = Math.max(0, dt || 0);
            if (state === 'inactive') {
                guideX = isFinite(ctx.x) ? ctx.x : (hasGuide ? guideX : (ctx.width || 1280) * 0.75);
                guideY = isFinite(ctx.y) ? ctx.y : (hasGuide ? guideY : (ctx.height || 800) * 0.75);
                hasGuide = true;
                if (idleSeconds > sleepAfterSec) {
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
                    if (idleSeconds > sleepAfterSec) {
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
                if (idleSeconds > sleepAfterSec && !(pauseAction === 'roll' && stateElapsed < 2.0) && !(pauseAction === 'stretch' && stateElapsed < 2.5)) {
                    enterSleep(ctx);
                } else {
                    runPauseAction(now, ctx);
                    if (stateElapsed >= pauseDuration) {
                        if (idleSeconds > sleepAfterSec) {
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
                    enterPause(ctx, 3, Math.min(6, pauseMaxSec));
                }
            }

            return {
                state,
                desiredFps,
                pauseAction,
                idleSeconds,
                sleepSeconds,
                target: {x: targetX, y: targetY}
            };
        }

        function runPauseAction(now, ctx) {
            const b = computeBounds(ctx.width, ctx.height, ctx.scale);
            if (!actionTriggered) {
                actionTriggered = true;
                if (pauseAction === 'sit' && ctx.cat && ctx.cat.trigger) {
                    ctx.cat.trigger('sit');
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
            get state() { return state; },
            get idleSeconds() { return idleSeconds; },
            get sleepSeconds() { return sleepSeconds; },
            get desiredFps() { return desiredFps; },
            get pauseAction() { return pauseAction; },
            get target() { return {x: targetX, y: targetY}; }
        };
    }

    const CatRoam = {create, PAUSE_ACTIONS};
    G.CatRoam = CatRoam;
    if (typeof module !== 'undefined') module.exports = CatRoam;
})(typeof globalThis !== 'undefined' ? globalThis : window);
