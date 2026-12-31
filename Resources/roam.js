'use strict';
(function(G) {
    const PAUSE_ACTIONS = ['look', 'sit', 'stretch', 'roll', 'lick'];
    const ACTION_CLIPS = new Set(['pawLeft', 'pawRight', 'pawBoth', 'roll', 'stretch', 'purr360', 'meow', 'spinFall']);
    const STAMINA_DEFAULTS = Object.freeze({
        max: 100,
        runDrain: 12.0,
        walkDrain: 2.8,
        actionDrain: 3.5,
        idleRecover: 16.0,
        sleepRecover: 22.0,
        restRecover: 22.0,
        recoverThreshold: 92,
        minRestSec: 2.5,
        drainScale: 1.0,
        recoverScale: 1.2,
        restClip: 'bellyPant'
    });
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

    function createStaminaPool(options) {
        let cfg = Object.assign({}, STAMINA_DEFAULTS, options || {});
        let stamina = cfg.max;

        function setConfig(nextCfg, resetFull) {
            cfg = Object.assign({}, STAMINA_DEFAULTS, nextCfg || {});
            if (resetFull !== false) {
                stamina = cfg.max;
            } else {
                stamina = clamp(stamina, 0, cfg.max);
            }
        }

        function reset(val) {
            stamina = val != null && isFinite(val) ? clamp(val, 0, cfg.max) : cfg.max;
        }

        function classifyRate(poseState, opts) {
            const o = opts || {};
            if (o.dragging) return 0;
            if (o.isResting) return cfg.restRecover * cfg.recoverScale;
            if (poseState === 'run') return -cfg.runDrain * cfg.drainScale;
            if (poseState === 'walk') return -cfg.walkDrain * cfg.drainScale;
            if (o.heldYarn || ACTION_CLIPS.has(poseState)) return -cfg.actionDrain * cfg.drainScale;
            if (poseState === 'lieDown' || poseState === 'sleep') return cfg.sleepRecover * cfg.recoverScale;
            return cfg.idleRecover * cfg.recoverScale;
        }

        function step(dt, poseState, opts) {
            const rawDt = Math.max(0, dt || 0);
            const rate = classifyRate(poseState, opts);
            const effDt = rate < 0 ? Math.min(rawDt, 0.1) : rawDt;
            const floor = opts && opts.preventExhaust ? Math.min(stamina, 5) : 0;
            stamina = clamp(stamina + rate * effDt, floor, cfg.max);
            return stamina;
        }

        function isReadyToWake(restElapsedSec) {
            return stamina >= cfg.recoverThreshold && (restElapsedSec || 0) >= cfg.minRestSec;
        }

        function estimateRestRemaining(restElapsedSec) {
            const elapsed = Math.max(0, restElapsedSec || 0);
            const rate = Math.max(0.001, cfg.restRecover * cfg.recoverScale);
            const timeToThreshold = Math.max(0, (cfg.recoverThreshold - stamina) / rate);
            const minLeft = Math.max(0, cfg.minRestSec - elapsed);
            return Math.max(timeToThreshold, minLeft);
        }

        function getState() {
            return {
                stamina,
                maxStamina: cfg.max,
                drainScale: cfg.drainScale,
                recoverScale: cfg.recoverScale,
                recoverThreshold: cfg.recoverThreshold,
                minRestSec: cfg.minRestSec,
                restClip: cfg.restClip
            };
        }

        return {
            setConfig,
            reset,
            feed(amount) {
                if (Number.isFinite(amount) && amount > 0) reset(stamina + amount);
                return stamina;
            },
            classifyRate,
            step,
            isReadyToWake,
            estimateRestRemaining,
            getState,
            get stamina() { return stamina; },
            get maxStamina() { return cfg.max; },
            get config() { return cfg; },
            get restClip() { return cfg.restClip; },
            get drainScale() { return cfg.drainScale; },
            get recoverScale() { return cfg.recoverScale; }
        };
    }

    function create(options) {
        const opts = options || {};
        const rng = typeof opts.rng === 'function' ? opts.rng : Math.random;
        const baseSleepAfterSec = opts.sleepAfterSec != null ? opts.sleepAfterSec : 45;
        const basePauseMinSec = opts.pauseMinSec != null ? opts.pauseMinSec : 6;
        const basePauseMaxSec = opts.pauseMaxSec != null ? opts.pauseMaxSec : 15;
        const baseSleepMinSec = opts.sleepMinSec != null ? opts.sleepMinSec : 90;
        const baseSleepMaxSec = opts.sleepMaxSec != null ? opts.sleepMaxSec : 180;

        let activeProfile = opts.profile || null;
        let pool = opts.staminaPool || createStaminaPool(opts.stamina || null);
        let state = 'inactive';
        let idleSeconds = 0;
        let sleepSeconds = 0;
        let wakeSeconds = 0;
        let exhaustedElapsed = 0;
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

        function setStaminaConfig(cfg, resetFull) {
            pool.setConfig(cfg, resetFull);
        }

        function setStaminaPool(nextPool) {
            if (nextPool) pool = nextPool;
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

        function enterExhausted(ctx) {
            const clip = pool.restClip || 'bellyPant';
            state = 'exhausted';
            stateElapsed = 0;
            exhaustedElapsed = 0;
            pauseAction = null;
            actionTriggered = false;
            if (ctx.stopInPlace) ctx.stopInPlace();
            if (ctx.cat && ctx.cat.trigger) ctx.cat.trigger(clip, clip === 'lieDown');
            desiredFps = clip === 'bellyPant' ? 30 : 20;
        }

        function suspend() {
            state = 'inactive';
            exhaustedElapsed = 0;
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
            exhaustedElapsed = 0;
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
                return {state, desiredFps: 60, stamina: pool.stamina, maxStamina: pool.maxStamina, isExhausted: false, resting: false};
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
                pool.step(stepDt, isRunning || ctx.poseState === 'run' ? 'run' : 'walk');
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
                if (pool.stamina <= 0) {
                    enterExhausted(ctx);
                } else if ((dist <= 2 && catDist <= arriveRadius) || stateElapsed >= maxWalkSec) {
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
                const activeAction = (pauseAction === 'roll' && stateElapsed < 2.0)
                    || (pauseAction === 'stretch' && stateElapsed < 2.6)
                    || (pauseAction === 'lick' && (stateElapsed < 0.6 || (stateElapsed >= 2.4 && stateElapsed < 3.0)));
                const staminaPose = activeAction ? 'roll' : (pauseAction === 'lieDown' ? 'lieDown' : 'sit');
                pool.step(stepDt, staminaPose);
                if (pool.stamina <= 0) {
                    enterExhausted(ctx);
                } else if (idleSeconds > ep.sleepAfterSec && !(pauseAction === 'roll' && stateElapsed < 2.0) && !(pauseAction === 'stretch' && stateElapsed < 2.5)) {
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
            } else if (state === 'exhausted') {
                exhaustedElapsed += stepDt;
                stateElapsed += stepDt;
                pool.step(stepDt, 'idle', {isResting: true});
                desiredFps = pool.restClip === 'bellyPant' ? 30 : 20;
                if (pool.isReadyToWake(exhaustedElapsed)) {
                    state = 'exhausted_wake';
                    stateElapsed = 0;
                    wakeSeconds = 0;
                    desiredFps = 60;
                    if (ctx.cat && ctx.cat.trigger) ctx.cat.trigger('wake');
                }
            } else if (state === 'exhausted_wake') {
                wakeSeconds += stepDt;
                stateElapsed += stepDt;
                pool.step(stepDt, 'wake');
                desiredFps = 60;
                if (wakeSeconds >= 0.35) {
                    if (ctx.cat && ctx.cat.trigger) ctx.cat.trigger('idle');
                    pickWaypoint(ctx);
                }
            } else if (state === 'sleep') {
                sleepSeconds += stepDt;
                stateElapsed += stepDt;
                pool.step(stepDt, 'sleep');
                desiredFps = sleepSeconds < 2.3 ? 20 : 10;
                if (sleepSeconds >= sleepDuration) {
                    enterWake(ctx);
                }
            } else if (state === 'wake') {
                wakeSeconds += stepDt;
                stateElapsed += stepDt;
                pool.step(stepDt, 'wake');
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
                stamina: pool.stamina,
                maxStamina: pool.maxStamina,
                isExhausted: state === 'exhausted',
                resting: state === 'exhausted',
                restClip: pool.restClip,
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
            wakeAfterSnack() {
                if (state !== 'exhausted') return false;
                state = 'exhausted_wake';
                stateElapsed = wakeSeconds = 0;
                desiredFps = 60;
                return true;
            },
            update,
            suspend,
            notifyInteraction,
            reset,
            setProfile,
            setStaminaConfig,
            setStaminaPool,
            getStaminaState: () => pool.getState(),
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
            get stamina() { return pool.stamina; },
            get maxStamina() { return pool.maxStamina; },
            get isExhausted() { return state === 'exhausted'; },
            get resting() { return state === 'exhausted'; },
            get restClip() { return pool.restClip; },
            get target() { return {x: targetX, y: targetY}; }
        };
    }

    function deriveStaminaFromProfile(profile) {
        if (!profile) return null;
        if (profile.stamina) return profile.stamina;
        const isYuanbao = !!profile.walkOnly;
        const isWubai = !isYuanbao && profile.maxChaseSpeed != null && profile.maxChaseSpeed > 0;
        return {
            restClip: profile.restClip || 'bellyPant',
            drainScale: isYuanbao ? 4.5 : (isWubai ? 2.6 : 1.0),
            recoverScale: isYuanbao ? 0.85 : (isWubai ? 1.0 : 1.2)
        };
    }

    function createPlayPacer(options) {
        const opts = options || {};
        const wakeDurationSec = opts.wakeDurationSec != null ? opts.wakeDurationSec : 0.35;
        const maxStepDt = opts.maxStepDt != null ? opts.maxStepDt : 0.05;

        let profile = opts.profile || null;
        let pool = opts.staminaPool || createStaminaPool(opts.stamina || deriveStaminaFromProfile(profile) || null);
        let staminaEnabled = !!(opts.stamina || opts.staminaPool || profile);
        let state = 'chasing';
        let guideX = 0;
        let guideY = 0;
        let hasGuide = false;
        let rawX = 0;
        let rawY = 0;
        let hasRaw = false;
        let restElapsedSec = 0;
        let wakeRemainingSec = 0;

        function isCapped() {
            return !!(profile && (profile.walkOnly || (profile.maxChaseSpeed != null && profile.maxChaseSpeed > 0)));
        }

        function isActive() {
            return isCapped() || staminaEnabled;
        }

        function reset(anchorX, anchorY, keepRaw) {
            state = 'chasing';
            restElapsedSec = 0;
            wakeRemainingSec = 0;
            pool.reset();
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

        function setProfile(nextProfile, nextStamina, anchorX, anchorY) {
            if (typeof nextStamina === 'number') {
                anchorY = anchorX;
                anchorX = nextStamina;
                nextStamina = null;
            }
            profile = nextProfile || null;
            if (nextStamina && typeof nextStamina === 'object') {
                pool.setConfig(nextStamina, true);
                staminaEnabled = true;
            } else if (profile) {
                pool.setConfig(deriveStaminaFromProfile(profile), true);
                staminaEnabled = true;
            } else {
                staminaEnabled = false;
            }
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
            const capped = isCapped();
            if (!isActive()) {
                return {
                    active: false,
                    capped: false,
                    state: 'passthrough',
                    guideX: rawX,
                    guideY: rawY,
                    shouldMove: hasRaw,
                    trigger: null,
                    holdRest: false,
                    stamina: pool.stamina,
                    maxStamina: pool.maxStamina,
                    isExhausted: false,
                    resting: false,
                    restClip: pool.restClip,
                    restElapsedSec: 0,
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
                restElapsedSec = 0;
                wakeRemainingSec = 0;
                if (pool.stamina < 15) pool.reset(15);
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
                restElapsedSec += stepDt;
                pool.step(stepDt, 'idle', {isResting: true});
                if (pool.isReadyToWake(restElapsedSec)) {
                    state = 'waking';
                    wakeRemainingSec = wakeDurationSec;
                    return {
                        active: true,
                        capped,
                        state,
                        guideX,
                        guideY,
                        shouldMove: false,
                        trigger: 'wake',
                        holdRest: false,
                        stamina: pool.stamina,
                        maxStamina: pool.maxStamina,
                        isExhausted: false,
                        resting: false,
                        restClip: pool.restClip,
                        restElapsedSec,
                        restRemainingSec: 0
                    };
                }
                return {
                    active: true,
                    capped,
                    state,
                    guideX,
                    guideY,
                    shouldMove: false,
                    trigger: null,
                    holdRest: pool.restClip === 'lieDown',
                    stamina: pool.stamina,
                    maxStamina: pool.maxStamina,
                    isExhausted: true,
                    resting: true,
                    restClip: pool.restClip,
                    restElapsedSec,
                    restRemainingSec: pool.estimateRestRemaining(restElapsedSec)
                };
            }

            if (state === 'waking') {
                wakeRemainingSec -= stepDt;
                pool.step(stepDt, 'wake');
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
                    capped,
                    state,
                    guideX,
                    guideY,
                    shouldMove: false,
                    trigger: null,
                    holdRest: false,
                    stamina: pool.stamina,
                    maxStamina: pool.maxStamina,
                    isExhausted: false,
                    resting: false,
                    restClip: pool.restClip,
                    restElapsedSec: 0,
                    restRemainingSec: 0
                };
            }

            if (ctx && (ctx.dizzy || ctx.poseState === 'spinFall')) {
                if (isFinite(ctx.hotspotX) && isFinite(ctx.hotspotY)) {
                    guideX = ctx.hotspotX;
                    guideY = ctx.hotspotY;
                    hasGuide = true;
                }
                pool.step(stepDt * 0.35, 'spinFall', {preventExhaust: true});
                return {
                    active: true,
                    capped,
                    state: 'chasing',
                    guideX,
                    guideY,
                    shouldMove: false,
                    trigger: null,
                    holdRest: false,
                    stamina: pool.stamina,
                    maxStamina: pool.maxStamina,
                    isExhausted: false,
                    resting: false,
                    restClip: pool.restClip,
                    restElapsedSec: 0,
                    restRemainingSec: 0
                };
            }

            let moved = 0;
            if (hasRaw) {
                if (capped) {
                    const width = (ctx && ctx.width) || 1280;
                    const height = (ctx && ctx.height) || 800;
                    const scale = (ctx && ctx.scale > 0) ? ctx.scale : 0.78;
                    const maxSpeed = profile.maxChaseSpeed != null ? profile.maxChaseSpeed : 95;
                    const moveDt = Math.min(stepDt, maxStepDt);
                    const maxStep = maxSpeed * scale * moveDt;
                    const dx = rawX - guideX;
                    const dy = rawY - guideY;
                    const dist = Math.hypot(dx, dy);
                    if (dist > 0.5) {
                        const stepLen = Math.min(dist, maxStep);
                        guideX = clamp(guideX + (dx / dist) * stepLen, 0, width);
                        guideY = clamp(guideY + (dy / dist) * stepLen, 0, height);
                        moved = stepLen;
                    }
                } else {
                    guideX = rawX;
                    guideY = rawY;
                }
            }

            const pose = (ctx && ctx.poseState) || 'idle';
            const actionKey = pose === 'run'
                ? 'run'
                : (pose === 'walk' || (capped && moved > 0.25) ? 'walk' : pose);
            pool.step(stepDt, actionKey, {heldYarn: !!(ctx && ctx.heldYarn)});

            if (pool.stamina <= 0 && !(ctx && ctx.heldYarn)) {
                if (ctx && isFinite(ctx.hotspotX) && isFinite(ctx.hotspotY)) {
                    const width = (ctx && ctx.width) || 1280;
                    const height = (ctx && ctx.height) || 800;
                    guideX = clamp(ctx.hotspotX, 0, width);
                    guideY = clamp(ctx.hotspotY, 0, height);
                }
                state = 'resting';
                restElapsedSec = 0;
                const clip = pool.restClip || 'bellyPant';
                return {
                    active: true,
                    capped,
                    state,
                    guideX,
                    guideY,
                    shouldMove: false,
                    trigger: clip,
                    holdRest: clip === 'lieDown',
                    stamina: 0,
                    maxStamina: pool.maxStamina,
                    isExhausted: true,
                    resting: true,
                    restClip: clip,
                    restElapsedSec: 0,
                    restRemainingSec: pool.estimateRestRemaining(0)
                };
            }

            return {
                active: true,
                capped,
                state,
                guideX,
                guideY,
                shouldMove: capped && moved > 0,
                trigger: null,
                holdRest: false,
                stamina: pool.stamina,
                maxStamina: pool.maxStamina,
                isExhausted: false,
                resting: false,
                restClip: pool.restClip,
                restElapsedSec: 0,
                restRemainingSec: 0
            };
        }

        function getState() {
            return {
                active: isActive(),
                capped: isCapped(),
                state,
                guideX,
                guideY,
                hasGuide,
                rawX,
                rawY,
                hasRaw,
                stamina: pool.stamina,
                maxStamina: pool.maxStamina,
                isExhausted: state === 'resting',
                resting: state === 'resting',
                restClip: pool.restClip,
                restElapsedSec,
                restRemainingSec: state === 'resting' ? pool.estimateRestRemaining(restElapsedSec) : 0,
                wakeRemainingSec
            };
        }

        return {
            wakeAfterSnack() {
                if (state !== 'resting') return false;
                state = 'waking';
                wakeRemainingSec = wakeDurationSec;
                return true;
            },
            isActive,
            isCapped,
            setProfile,
            reset,
            anchor,
            setRawTarget,
            step,
            getState,
            get state() { return state; },
            get stamina() { return pool.stamina; },
            get maxStamina() { return pool.maxStamina; },
            get isExhausted() { return state === 'resting'; },
            get resting() { return state === 'resting'; },
            get restClip() { return pool.restClip; },
            get restElapsedSec() { return restElapsedSec; },
            get restRemainingSec() { return state === 'resting' ? pool.estimateRestRemaining(restElapsedSec) : 0; }
        };
    }

    const personalities = {
        wubai: {choices: ['squint', 'grumpy', 'wide', 'happy', 'blank'], delay: 2.5, jitter: 3.5},
        yuanbao: {choices: ['blank', 'squint', 'happy'], delay: 9, jitter: 9},
        cola: {choices: ['wide', 'squint', 'happy'], delay: 8, jitter: 8}
    };
    const agentExpressions = {
        thinking: 'squint', tool_running: 'wide', waiting_approval: 'grumpy', completed: 'happy'
    };
    const protectedClips = new Set(['sleep', 'lieDown', 'wake', 'spinFall', 'dangling', 'bellyPant']);
    const relaxedClips = new Set(['idle', 'walk', 'run', 'sit', 'stretch']);

    // Own the envelope per stage. Never mutate the controller's blend source.
    function createExpressions(options = {}) {
        const rng = options.rng || Math.random;
        let coat, profile, current, weight, remaining, spontaneous, previous;
        function reset(nextCoat) {
            coat = nextCoat;
            profile = personalities[coat];
            current = spontaneous = previous = null;
            weight = 0;
            remaining = profile ? profile.delay + rng() * profile.jitter : 0;
        }
        function step(dt, nextCoat, clip, agent) {
            if (coat !== nextCoat) reset(nextCoat);
            if (!profile) return null;
            if (protectedClips.has(clip)) {
                current = spontaneous = null;
                weight = 0;
                remaining = profile.delay;
                return null;
            }
            let target = clip === 'purr360' ? 'happy' : agentExpressions[agent];
            if (target || agent !== 'idle' || !relaxedClips.has(clip)) {
                spontaneous = null;
                remaining = profile.delay;
            } else {
                remaining -= dt;
                if (remaining <= 0) {
                    if (spontaneous) {
                        spontaneous = null;
                        remaining = profile.delay + rng() * profile.jitter;
                    } else {
                        const choices = profile.choices.filter(name => name !== previous);
                        spontaneous = previous = choices[Math.min(choices.length - 1, Math.floor(rng() * choices.length))];
                        remaining = 1.8 + rng() * 1.8;
                    }
                }
                target = spontaneous;
            }
            // Fade the previous emotion out before bringing in a different one.
            if (current && current !== target) {
                weight = Math.max(0, weight - dt / 0.22);
                if (!weight) current = null;
            } else if (target) {
                current = target;
                weight = Math.min(1, weight + dt / 0.28);
            }
            return current ? {name: current, weight: weight * weight * (3 - 2 * weight)} : null;
        }
        return {step, reset};
    }

    const StaminaPool = {create: createStaminaPool, DEFAULTS: STAMINA_DEFAULTS, ACTION_CLIPS};
    const PlayPacer = {create: createPlayPacer};
    const ExpressionController = {create: createExpressions};
    const CatRoam = {create, PAUSE_ACTIONS, PlayPacer, ExpressionController, StaminaPool};
    G.StaminaPool = StaminaPool;
    G.ExpressionController = ExpressionController;
    G.PlayPacer = PlayPacer;
    G.CatRoam = CatRoam;
    if (typeof module !== 'undefined') module.exports = CatRoam;
})(typeof globalThis !== 'undefined' ? globalThis : window);
