'use strict';
(function(G) {
    const WORK_SIT_AFTER = 1e6;
    const WORK_SLEEP_AFTER = 1e9;
    const PLAY_SIT_AFTER = 1;
    const PLAY_SLEEP_AFTER = 2.2;
    const DEFAULT_RUN_ON = 185;
    const WALK_ONLY_RUN_ON = 1e9;
    const AGENT_STATES = new Set([
        'idle', 'thinking', 'streaming', 'tool_running',
        'waiting_approval', 'completed', 'error'
    ]);
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const stateAliases = new Map([
        ['tool', 'tool_running'], ['waiting', 'waiting_approval'],
        ['needs-you', 'waiting_approval'], ['done', 'completed']
    ]);

    function create(options) {
        const opts = options || {};
        const CatRigRef = opts.CatRig || G.CatRig;
        const CatClipsRef = opts.CatClips || G.CatClips;
        const CatControllerRef = opts.CatController || G.CatController;
        const CatRoamRef = opts.CatRoam || G.CatRoam;
        const PlayPacerRef = opts.PlayPacer || G.PlayPacer || (CatRoamRef && CatRoamRef.PlayPacer);
        const createYarnFn = opts.createYarn || G.createYarn;

        const canvas = opts.canvas;
        const ballCanvas = opts.ballCanvas;
        const ctx = canvas.getContext('2d');
        const brush = ballCanvas.getContext('2d');
        const ratio = opts.getDevicePixelRatio ? opts.getDevicePixelRatio() : (G.devicePixelRatio || 1);
        canvas.width = canvas.height = 300 * ratio;
        ctx.scale(ratio, ratio);
        ballCanvas.width = ballCanvas.height = 300 * ratio;
        brush.scale(ratio, ratio);

        const sin = Math.sin(CatRigRef.ELEVATION);
        const cos = Math.cos(CatRigRef.ELEVATION);
        const onStatus = typeof opts.onStatus === 'function' ? opts.onStatus : function() {};
        const getViewport = typeof opts.getViewport === 'function'
            ? opts.getViewport
            : function() { return {width: G.innerWidth || 1280, height: G.innerHeight || 800}; };
        const reqFrame = opts.requestFrame || (cb => G.requestAnimationFrame(cb));
        const cancelFrame = opts.cancelFrame || (id => G.cancelAnimationFrame(id));
        const nowFn = opts.now || (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));

        const staminaPool = CatRoamRef.StaminaPool ? CatRoamRef.StaminaPool.create(opts.staminaOptions || {}) : null;
        const roam = CatRoamRef.create(Object.assign({}, opts.roamOptions || {}, staminaPool ? {staminaPool} : {}));
        const expressions = CatRoamRef.ExpressionController?.create(opts.expressionOptions);
        const presets = opts.CatExpressions || CatRigRef.expressions || G.CatExpressions;
        let expression = null;
        const playPacer = PlayPacerRef
            ? PlayPacerRef.create(Object.assign({}, opts.playPacerOptions || {}, staminaPool ? {staminaPool} : {}))
            : null;
        const GAZE_PROTECTED = new Set(['sleep', 'lieDown', 'bellyPant', 'spinFall', 'dangling']);
        const CARE_HINT_PROTECTED = new Set(['sleep', 'lieDown', 'wake', 'spinFall', 'dangling', 'bellyPant', 'purr360', 'meow']);
        const rawShake = CatControllerRef && CatControllerRef.Shake ? new CatControllerRef.Shake() : null;
        let rawOrbit = [];
        let rawPointer = {x: 0, y: 0, valid: false};
        let shakeCooldownUntil = -1e9;
        let purrCooldownUntil = -1e9;
        let wasSpinFall = false;
        let gazeX = 0;
        let gazeY = 0;
        let lastRenderedPose = null;

        function resetRawGestureState(clearPointer) {
            if (rawShake) rawShake.reset();
            rawOrbit.length = 0;
            if (clearPointer) {
                rawPointer.valid = false;
                shakeCooldownUntil = -1e9;
                purrCooldownUntil = -1e9;
                wasSpinFall = false;
                gazeX = 0;
                gazeY = 0;
                lastRenderedPose = null;
            }
        }

        function detectOrbitSpin(x, y, ts) {
            while (rawOrbit.length > 0 && ts - rawOrbit[0].t > 1200) rawOrbit.shift();
            if (rawOrbit.length > 0) {
                const prev = rawOrbit[rawOrbit.length - 1];
                if (ts - prev.t > 260) rawOrbit = [];
                else if (Math.hypot(x - prev.x, y - prev.y) < 3) return false;
            }
            rawOrbit.push({x, y, t: ts});
            if (rawOrbit.length > 120) rawOrbit.splice(0, rawOrbit.length - 120);
            const n = rawOrbit.length;
            if (n < 12) return false;
            const spanSec = (rawOrbit[n - 1].t - rawOrbit[0].t) / 1000;
            if (spanSec < 0.22) return false;
            let cx = 0;
            let cy = 0;
            let pathLen = 0;
            for (let i = 0; i < n; i += 1) {
                cx += rawOrbit[i].x;
                cy += rawOrbit[i].y;
                if (i > 0) pathLen += Math.hypot(rawOrbit[i].x - rawOrbit[i - 1].x, rawOrbit[i].y - rawOrbit[i - 1].y);
            }
            cx /= n;
            cy /= n;
            if (pathLen < 420 || pathLen / spanSec < 550) return false;
            let rSum = 0;
            for (let i = 0; i < n; i += 1) rSum += Math.hypot(rawOrbit[i].x - cx, rawOrbit[i].y - cy);
            if (rSum / n < 22) return false;
            let signedSum = 0;
            let absSum = 0;
            let prevAngle = null;
            for (let i = 0; i < n; i += 1) {
                const rx = rawOrbit[i].x - cx;
                const ry = rawOrbit[i].y - cy;
                if (Math.hypot(rx, ry) < 14) continue;
                const ang = Math.atan2(ry, rx);
                if (prevAngle !== null) {
                    const d = Math.atan2(Math.sin(ang - prevAngle), Math.cos(ang - prevAngle));
                    signedSum += d;
                    absSum += Math.abs(d);
                }
                prevAngle = ang;
            }
            return Math.abs(signedSum) >= 1.8 * Math.PI * 2 && absSum > 0 && Math.abs(signedSum) / absSum >= 0.78;
        }

        function feedRawShake(x, y, t) {
            if (mode !== 'play' || !cat || draggingCat || held) return;
            const resting = (playPacer && (playPacer.state === 'resting' || playPacer.state === 'waking'))
                || cat.state === 'bellyPant'
                || (cat.isHoldingRest && cat.isHoldingRest());
            if (resting || cat.state === 'spinFall') return;
            const ts = Math.max(t, testClock);
            let res = null;
            if (rawShake && rawShake.add(x, y, ts)) {
                res = rawShake.read(ts);
            }
            const orbitHard = detectOrbitSpin(x, y, ts);
            const kind = orbitHard ? 'hard' : (res && res.kind);
            if (kind === 'hard' && ts >= shakeCooldownUntil) {
                cat.trigger('spinFall');
                shakeCooldownUntil = ts + 4800;
                resetRawGestureState(false);
                if (playPacer && typeof playPacer.anchor === 'function') {
                    const hs = getCatHotspot();
                    playPacer.anchor(hs.x, hs.y);
                }
            } else if (kind === 'soft' && ts >= purrCooldownUntil && ts >= shakeCooldownUntil && cat.state !== 'purr360') {
                cat.trigger('purr360');
                purrCooldownUntil = ts + 3800;
                resetRawGestureState(false);
            }
        }

        function applyPlayLaserGaze(basePose, p, dt) {
            if (mode !== 'play' || !rawPointer.valid || GAZE_PROTECTED.has(p.state)) {
                gazeX = 0;
                gazeY = 0;
                return basePose;
            }
            const yaw = p.pose && p.pose.root ? p.pose.root.yaw : -Math.PI / 4;
            const refDist = Math.max(80, 140 * scale);
            const headScreenX = p.x + Math.sin(yaw) * 18 * scale;
            const headScreenY = p.y - 42 * scale;
            const sx = rawPointer.x - headScreenX;
            const sy = rawPointer.y - headScreenY;
            const dxW = rawPointer.x - p.x;
            const dzW = (rawPointer.y - p.y) / sin;
            const cy = Math.cos(yaw);
            const syaw = Math.sin(yaw);
            const sideGround = dxW * cy - dzW * syaw;
            const fwdGround = dxW * syaw + dzW * cy;
            const horizAngle = Math.atan2(sideGround, Math.max(refDist * 0.45, Math.abs(fwdGround) + refDist * 0.35));
            const screenHoriz = Math.atan2(sx * (cy >= -0.2 ? 1 : -1), refDist * 0.85);
            const frontWeight = clamp((cy + 0.35) / 0.85, 0, 1);
            const targetLookX = clamp((horizAngle * (1 - frontWeight) + screenHoriz * frontWeight) * 1.15, -1, 1);
            const targetLookY = clamp(Math.atan2(-sy, refDist * 0.85) * 1.2, -1, 1);
            const smooth = 1 - Math.exp(-Math.min(dt, 0.25) / 0.06);
            gazeX += (targetLookX - gazeX) * smooth;
            gazeY += (targetLookY - gazeY) * smooth;
            const out = CatClipsRef.tools ? CatClipsRef.tools.clone(basePose) : JSON.parse(JSON.stringify(basePose));
            out.eyes.lookX = clamp(gazeX, -1, 1);
            out.eyes.lookY = clamp(gazeY, -1, 1);
            out.head.yaw = (out.head.yaw || 0) + clamp(gazeX * 0.26, -0.26, 0.26);
            out.head.pitch = (out.head.pitch || 0) + clamp(-gazeY * 0.16, -0.16, 0.16);
            return out;
        }

        let mode = 'work';
        let coat = 'black';
        let scale = 0.78;
        let limited = false;
        let soundBubble = true;
        let meowCount = 0;
        let activeBehavior = null;
        let restPawPendingFlop = false;

        let agentState = 'idle';
        let effectiveState = 'idle';
        let agentSeq = null;
        let transientRemaining = 0;
        let alertAcked = false;
        let alertTimer = 0;
        let pawDelay = -1;
        let pawSide = 'left';

        let cat = null;
        let lastMove = null;
        let last = 0;
        let lastSim = 0;
        let nextDraw = 0;
        let frame = null;
        let reported = false;
        let frameCount = 0;
        let started = 0;
        let worst = 0;
        let testClock = 0;

        let yarn = null;
        let held = false;
        let released = 0;
        let gripTime = 0;
        let grabbed = false;

        let toolYarn = null;
        let toolPhase = 'grab';
        let toolTimer = 0;
        let toolPawTimer = 0;
        let toolPawSide = 'left';
        let toolFade = 0;

        let draggingCat = false;
        let dragX = 0;
        let dragY = 0;
        let dragVx = 0;
        let dragPhase = 0;
        let dragYaw = -Math.PI / 4;
        let dragSwing = 0;

        let catX = 0;
        let catY = 0;
        let lastPoseState = 'idle';
        let lastSentPos = {x: -1e9, y: -1e9, state: ''};
        let vpWidth = getViewport().width;
        let vpHeight = getViewport().height;

        function getCoatBehavior(coatName) {
            if (typeof CatRigRef.getBehavior === 'function') {
                return CatRigRef.getBehavior(coatName);
            }
            const entry = CatRigRef.COATS && CatRigRef.COATS[coatName];
            return (entry && entry.behavior) || null;
        }

        function getCatHotspot() {
            if (!cat) return {x: catX, y: catY};
            const reach = cat._ && cat._.facts ? cat._.facts.reach : 41.8;
            const yaw = cat._ ? cat._.yaw : -Math.PI / 4;
            return {
                x: clamp(catX + reach * scale * Math.sin(yaw), 0, vpWidth),
                y: clamp(catY + reach * scale * sin * Math.cos(yaw), 0, vpHeight)
            };
        }

        function applyCoat(nextCoat) {
            if (!nextCoat || !CatRigRef.COATS[nextCoat]) return false;
            const changed = nextCoat !== coat;
            if (changed && (cat?.state === 'bellyPant' || cat?.isHoldingRest?.())) {
                if (typeof cat.cancelRest === 'function') cat.cancelRest();
                else cat.trigger('idle');
            }
            if (changed) {
                equipped = {};
                feedFx = null;
                careFx = null;
                careState = {hunger: 100, cleanliness: 100, vibrant: true, hungry: false, dirty: false};
                lastStamina = -1;
            }
            coat = nextCoat;
            CatRigRef.coat = coat;
            CatClipsRef.animal = CatRigRef.animal;
            const nextBehavior = getCoatBehavior(coat);
            const staminaCfg = typeof CatRigRef.getStaminaConfig === 'function'
                ? CatRigRef.getStaminaConfig(coat)
                : (nextBehavior && nextBehavior.stamina) || null;
            if (changed || nextBehavior !== activeBehavior || !initializedBehavior) {
                initializedBehavior = true;
                activeBehavior = nextBehavior;
                if (staminaPool && typeof staminaPool.setConfig === 'function') {
                    staminaPool.setConfig(staminaCfg, true);
                }
                if (typeof roam.setProfile === 'function') {
                    roam.setProfile(activeBehavior ? activeBehavior.roam : null);
                }
                if (typeof roam.setStaminaConfig === 'function') {
                    roam.setStaminaConfig(staminaCfg, true);
                }
                if (playPacer) {
                    const hs = cat ? getCatHotspot() : {x: undefined, y: undefined};
                    playPacer.setProfile(activeBehavior ? activeBehavior.play : null, staminaCfg, hs.x, hs.y);
                }
                restPawPendingFlop = false;
                resetRawGestureState(true);
                applyTuneForMode(mode);
            }
            return true;
        }

        let equipped = {}, feedFx = null, careFx = null, careHintPhase = 0, lastStamina = -1, nextStats = 0;
        let careState = {hunger: 100, cleanliness: 100, vibrant: true, hungry: false, dirty: false};
        let initializedBehavior = false;
        applyCoat(coat);

        function applyTuneForMode(m) {
            if (m === 'play') {
                CatControllerRef.TUNE.sitAfter = PLAY_SIT_AFTER;
                CatControllerRef.TUNE.sleepAfter = PLAY_SLEEP_AFTER;
            } else {
                CatControllerRef.TUNE.sitAfter = WORK_SIT_AFTER;
                CatControllerRef.TUNE.sleepAfter = WORK_SLEEP_AFTER;
            }
            const walkOnlyPlay = m === 'play' && !!(activeBehavior && activeBehavior.play && activeBehavior.play.walkOnly);
            CatControllerRef.TUNE.runOn = walkOnlyPlay ? WALK_ONLY_RUN_ON : DEFAULT_RUN_ON;
        }

        applyTuneForMode(mode);

        function syncViewportFromHost() {
            const vp = getViewport();
            if (vp.width > 0 && vp.height > 0) {
                vpWidth = vp.width;
                vpHeight = vp.height;
                if (cat) cat.setBounds(vpWidth, vpHeight);
            }
        }

        function setViewportSize(width, height) {
            if (!(width > 0) || !(height > 0)) return;
            const changed = width !== vpWidth || height !== vpHeight;
            vpWidth = width;
            vpHeight = height;
            if (changed) {
                lastSentPos = {x: -1e9, y: -1e9, state: ''};
            }
            if (cat) {
                cat.setBounds(vpWidth, vpHeight);
                if (changed && !draggingCat) {
                    const minX = vpWidth > 80 ? 40 : 0;
                    const maxX = vpWidth > 80 ? vpWidth - 40 : vpWidth;
                    const minY = vpHeight > 80 ? 60 : 0;
                    const maxY = vpHeight > 80 ? vpHeight - 20 : vpHeight;
                    if (catX < minX || catX > maxX || catY < minY || catY > maxY) {
                        const now = nowFn();
                        resetCatAtCurrentPos(now, true);
                        roam.reset(catX, catY);
                        if (mode === 'work') applyAgentStateNow(now);
                    }
                }
            }
            if (yarn) yarn.bounds(0, vpWidth, 0, vpHeight, scale, false);
            if (toolYarn) toolYarn.bounds(0, vpWidth, 0, vpHeight, scale, false);
        }

        function attachCatListeners(c) {
            if (c && typeof c.on === 'function') {
                c.on('meow', () => { meowCount += 1; });
            }
            return c;
        }

        function ensureCat(x, y, now) {
            if (cat) return cat;
            syncViewportFromHost();
            const startX = isFinite(x) ? x : vpWidth * 0.78;
            const startY = isFinite(y) ? y : vpHeight * 0.76;
            cat = attachCatListeners(CatControllerRef.create({x: startX, y: startY, scale}));
            cat.setBounds(vpWidth, vpHeight);
            catX = cat._ && cat._.root ? cat._.root.x * scale : startX;
            catY = cat._ && cat._.root ? cat._.root.z * scale * sin : startY;
            last = now - 16;
            lastSim = now - 16;
            return cat;
        }

        function ensureLoop() {
            if (mode === 'paused' || frame != null) return;
            const now = nowFn();
            if (!last) last = now - 16;
            if (!lastSim) lastSim = now - 16;
            frame = reqFrame(tick);
        }

        function stopLoop() {
            if (frame != null) {
                cancelFrame(frame);
                frame = null;
            }
            nextDraw = frameCount = started = worst = 0;
        }

        function clearYarn() {
            held = false;
            grabbed = false;
            yarn = null;
            ballCanvas.hidden = true;
            brush.clearRect(0, 0, 300, 300);
        }

        function clearToolYarn() {
            toolYarn = null;
            toolFade = 0;
            if (!yarn) {
                ballCanvas.hidden = true;
                brush.clearRect(0, 0, 300, 300);
            }
        }

        function stopCatInPlace(now) {
            if (!cat) return;
            const hs = getCatHotspot();
            cat.pointerMove(hs.x, hs.y, now);
            lastMove = {x: hs.x, y: hs.y};
        }

        function spawnToolYarn(now) {
            if (!cat || !createYarnFn) return;
            const yaw = cat._ ? cat._.yaw : -Math.PI / 4;
            const reach = (cat._ && cat._.facts ? cat._.facts.reach : 41.8) * scale;
            const bx = clamp(catX + reach * Math.sin(yaw), 30, vpWidth - 30);
            const by = clamp(catY + reach * sin * Math.cos(yaw), 40, vpHeight - 20);
            toolYarn = createYarnFn();
            toolYarn.bounds(0, vpWidth, 0, vpHeight, scale, true);
            const b = toolYarn.b;
            b.x = bx;
            b.z = (by + b.r * cos) / sin;
            for (const [i, t] of b.tail.entries()) {
                t.x = bx + i * b.r * 0.2;
                t.z = b.z + Math.sin(i * 0.62) * b.r * 0.42;
            }
            toolPhase = 'grab';
            toolTimer = 1.4;
            toolPawTimer = 0.75;
            toolFade = 0;
            cat.pointerMove(bx, by, now);
            cat.grab({height: b.r * 1.45 / scale, dy: b.r * cos});
        }

        function applyAgentStateNow(now) {
            if (mode !== 'work' || draggingCat) return;
            ensureCat(undefined, undefined, now);
            cat.setScale(scale);
            transientRemaining = 0;
            pawDelay = -1;
            alertTimer = 0;

            if (effectiveState === 'waiting_approval') {
                roam.suspend();
                if (typeof cat.cancelRest === 'function') cat.cancelRest();
                stopCatInPlace(now);
                cat.setLoading(false);
                cat.drop();
                clearToolYarn();
                if (!alertAcked) {
                    if (soundBubble) {
                        cat.meow(1);
                    } else {
                        cat.trigger('sit');
                    }
                    pawDelay = 0.35;
                    pawSide = 'left';
                } else {
                    cat.trigger('sit');
                }
            } else if (effectiveState === 'error') {
                roam.suspend();
                if (typeof cat.cancelRest === 'function') cat.cancelRest();
                stopCatInPlace(now);
                cat.setLoading(false);
                cat.drop();
                clearToolYarn();
                cat.trigger('spinFall');
                transientRemaining = 3.6;
            } else if (effectiveState === 'tool_running') {
                roam.suspend();
                if (typeof cat.cancelRest === 'function') cat.cancelRest();
                stopCatInPlace(now);
                cat.setLoading(false);
                if (!toolYarn) spawnToolYarn(now);
            } else if (effectiveState === 'thinking') {
                roam.suspend();
                if (typeof cat.cancelRest === 'function') cat.cancelRest();
                stopCatInPlace(now);
                cat.drop();
                clearToolYarn();
                cat.setLoading(true);
            } else if (effectiveState === 'streaming') {
                roam.suspend();
                if (typeof cat.cancelRest === 'function') cat.cancelRest();
                stopCatInPlace(now);
                cat.setLoading(false);
                cat.drop();
                clearToolYarn();
                cat.trigger('sit');
            } else if (effectiveState === 'completed') {
                roam.suspend();
                if (typeof cat.cancelRest === 'function') cat.cancelRest();
                stopCatInPlace(now);
                cat.setLoading(false);
                cat.drop();
                clearToolYarn();
                cat.trigger('purr360');
                transientRemaining = 2.6;
            } else {
                cat.setLoading(false);
                cat.drop();
                clearToolYarn();
            }
        }

        function setAgentState(payload) {
            const p = typeof payload === 'string' ? {state: payload} : (payload || {});
            const nextState = AGENT_STATES.has(p.state) ? p.state : stateAliases.get(p.state) || 'idle';
            const nextSeq = p.seq != null ? p.seq : null;
            const changed = nextState !== agentState || nextSeq !== agentSeq;
            agentState = nextState;
            effectiveState = nextState;
            agentSeq = nextSeq;
            if (nextState === 'waiting_approval') {
                if (changed) alertAcked = Boolean(p.alertAcked);
                else if (p.alertAcked === true) alertAcked = true;
            } else {
                alertAcked = false;
            }
            if (mode === 'work' && !draggingCat) {
                applyAgentStateNow(nowFn());
                ensureLoop();
            }
        }

        function resetCatAtCurrentPos(now, skipViewportSync) {
            if (!cat) {
                ensureCat(undefined, undefined, now);
                return;
            }
            if (!skipViewportSync) syncViewportFromHost();
            const yaw = cat._ ? cat._.yaw : -Math.PI / 4;
            const reach = cat._ && cat._.facts ? cat._.facts.reach : 41.8;
            const baseX = isFinite(catX) && catX > 0 ? catX : vpWidth * 0.78;
            const baseY = isFinite(catY) && catY > 0 ? catY : vpHeight * 0.76;
            const nextX = vpWidth > 80 ? clamp(baseX, 40, vpWidth - 40) : clamp(baseX, 0, vpWidth);
            const nextY = vpHeight > 80 ? clamp(baseY, 60, vpHeight - 20) : clamp(baseY, 0, vpHeight);
            const hx = clamp(nextX + reach * scale * Math.sin(yaw), 0, vpWidth);
            const hy = clamp(nextY + reach * scale * sin * Math.cos(yaw), 0, vpHeight);
            cat = attachCatListeners(CatControllerRef.create({x: hx, y: hy, scale, heading: yaw}));
            cat.setBounds(vpWidth, vpHeight);
            catX = nextX;
            catY = nextY;
            lastPoseState = 'idle';
            last = now - 16;
            lastSim = now - 16;
        }

        function feed(action) {
            if (!action || mode === 'paused' || (action.coat && action.coat !== coat)) return false;
            const caps = { driedFish: 35, freezeDried: 75, cannedFood: 90 };
            const gain = caps[action.itemId];
            if (!gain) return false;
            const rich = action.itemId === 'freezeDried' || action.itemId === 'cannedFood';
            staminaPool?.feed(Math.min(gain, action.staminaGain ?? gain));
            feedFx = {itemId: action.itemId, progress: 0};
            if (rich && !draggingCat && cat) {
                const waking = mode === 'play' ? playPacer?.wakeAfterSnack() : roam.wakeAfterSnack();
                restPawPendingFlop = false;
                if (waking || cat.state === 'bellyPant') cat.trigger('wake');
                else if (!held && (mode === 'play' || effectiveState === 'idle')) cat.trigger('purr360');
            }
            nextStats = 0;
            nextDraw = 0;
            ensureLoop();
            return true;
        }

        function care(action) {
            if (!action || mode === 'paused' || (action.coat && action.coat !== coat)) return false;
            const durations = { groomBrush: 3.2, bubbleBath: 3.6 };
            const staminaCaps = { groomBrush: 0, bubbleBath: 15 };
            const duration = durations[action.itemId];
            if (!duration) return false;
            const bath = action.itemId === 'bubbleBath';
            const gain = staminaCaps[action.itemId];
            if (gain > 0) staminaPool?.feed(Math.min(gain, action.staminaGain ?? gain));
            careFx = {itemId: action.itemId, progress: 0, duration};
            if (!draggingCat && cat) {
                if (bath) {
                    const waking = mode === 'play' ? playPacer?.wakeAfterSnack() : roam.wakeAfterSnack();
                    restPawPendingFlop = false;
                    if (waking || cat.state === 'bellyPant') cat.trigger('wake');
                    else if (!held && (mode === 'play' || effectiveState === 'idle')) cat.trigger('purr360');
                } else if (!held && cat.state !== 'bellyPant' && (mode === 'play' || effectiveState === 'idle')) {
                    cat.trigger('sit');
                }
            }
            nextStats = 0;
            nextDraw = 0;
            ensureLoop();
            return true;
        }

        function setConfig(cfg) {
            const c = cfg || {};
            if (c.coat != null) applyCoat(c.coat);
            if (c.equipped) equipped = {...c.equipped};
            if (c.care && typeof c.care === 'object') {
                careState = {
                    hunger: Number.isFinite(c.care.hunger) ? c.care.hunger : 100,
                    cleanliness: Number.isFinite(c.care.cleanliness) ? c.care.cleanliness : 100,
                    vibrant: Boolean(c.care.vibrant),
                    hungry: Boolean(c.care.hungry),
                    dirty: Boolean(c.care.dirty),
                };
            }
            if (c.mode === 'paused') {
                feedFx = null;
                careFx = null;
            }
            if (typeof c.scale === 'number' && c.scale > 0) {
                scale = c.scale;
                if (cat) cat.setScale(scale);
            }
            if (typeof c.lowPower === 'boolean') setLowPower(c.lowPower);
            if (typeof c.soundBubble === 'boolean') soundBubble = c.soundBubble;
            if (c.mode === 'work' || c.mode === 'play' || c.mode === 'paused') {
                const prevMode = mode;
                mode = c.mode;
                if (mode !== prevMode) {
                    expression = null;
                    expressions?.reset(coat);
                }
                applyTuneForMode(mode);
                if (mode === 'paused') {
                    roam.reset();
                    resetRawGestureState(true);
                    if (staminaPool) staminaPool.reset();
                    if (playPacer) playPacer.reset(undefined, undefined, false);
                    restPawPendingFlop = false;
                    stopLoop();
                    draggingCat = false;
                    clearYarn();
                    clearToolYarn();
                    pawDelay = -1;
                    transientRemaining = 0;
                    alertTimer = 0;
                    lastPoseState = 'idle';
                    ctx.clearRect(0, 0, 300, 300);
                    return;
                }
                const now = nowFn();
                if (prevMode !== mode) {
                    roam.reset(catX, catY);
                    resetRawGestureState(true);
                    if (staminaPool) staminaPool.reset();
                    draggingCat = false;
                    clearYarn();
                    clearToolYarn();
                    pawDelay = -1;
                    transientRemaining = 0;
                    alertTimer = 0;
                    lastMove = null;
                    restPawPendingFlop = false;
                    ctx.clearRect(0, 0, 300, 300);
                    if (cat) resetCatAtCurrentPos(now);
                    else ensureCat(undefined, undefined, now);
                    if (playPacer) {
                        const hs = mode === 'play' && cat ? getCatHotspot() : {x: undefined, y: undefined};
                        playPacer.reset(hs.x, hs.y, false);
                    }
                } else {
                    ensureCat(undefined, undefined, now);
                    if (cat) cat.setScale(scale);
                }
                if (mode === 'play') {
                    roam.suspend();
                    draggingCat = false;
                    clearToolYarn();
                    if (cat) {
                        cat.setLoading(false);
                        cat.drop();
                    }
                } else if (mode === 'work') {
                    clearYarn();
                    if (prevMode !== 'work') {
                        effectiveState = agentState;
                        applyAgentStateNow(now);
                    }
                }
                ensureLoop();
            }
        }

        function setLowPower(enabled) {
            limited = !!enabled;
            nextDraw = frameCount = started = worst = 0;
        }

        function targetFpsForCurrentState() {
            if (mode === 'paused') return 0;
            if (draggingCat) return 60;
            if (mode === 'play') return 60;
            if (effectiveState === 'thinking') return limited ? 30 : 45;
            if (effectiveState === 'streaming') return 20;
            if (effectiveState === 'idle') return roam.desiredFps || 60;
            return 60;
        }

        function emitPos(x, y, stateName) {
            if (Math.hypot(x - lastSentPos.x, y - lastSentPos.y) >= 1 || stateName !== lastSentPos.state) {
                lastSentPos = {x, y, state: stateName};
                onStatus({type: 'pos', x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, state: stateName});
            }
        }

        function beginYarn(x, y, sc) {
            yarn = createYarnFn();
            yarn.bounds(0, vpWidth, 0, vpHeight, sc, true);
            const b = yarn.b;
            b.x = x;
            b.z = (y + b.r * cos) / sin;
            for (const [i, t] of b.tail.entries()) {
                t.x = x + i * b.r * 0.2;
                t.z = b.z + Math.sin(i * 0.62) * b.r * 0.42;
            }
            held = true;
            gripTime = 0;
            grabbed = cat.grab({height: b.r * 1.45 / sc, dy: b.r * cos});
        }

        function releaseYarn(now) {
            if (cat) cat.drop();
            held = false;
            released = now;
            if (!yarn) return;
            const b = yarn.b;
            const speed = Math.hypot(b.vx, b.vz);
            const factor = speed < 60 ? 0 : Math.min(1, 1100 / speed);
            b.vx *= factor;
            b.vz *= factor;
        }

        function drawPlayYarn(p, dt, now) {
            if (!yarn) return;
            const b = yarn.b;
            if (held) {
                if (!grabbed) grabbed = cat.grab({height: b.r * 1.45 / p.scale, dy: b.r * cos});
                gripTime += dt;
                const g = (p.grip && p.grip.g) || 0;
                const angle = p.pose.root.yaw;
                const x = p.hotspot.x;
                const y = p.hotspot.y + b.r * cos;
                const tx = x + g * (((p.grip && p.grip.x) || 0) + Math.sin(angle) * b.r * 0.85 - x);
                const ty = y + g * (((p.grip && p.grip.y) || 0) + Math.cos(angle) * b.r * 0.85 * sin - y);
                const blend = Math.max(1 - Math.exp(-dt / 0.035), Math.min(1, gripTime / 0.3));
                yarn.carry(b.x + (tx - b.x) * blend, b.z + (ty / sin - b.z) * blend, dt);
            } else if (now - released >= 900) {
                ballCanvas.hidden = true;
                yarn = null;
                return;
            }
            yarn.step(dt, held);
            renderBallCanvas(b, held ? 1 : Math.min(1, (900 - now + released) / 500), yarn);
        }

        function stepAndDrawToolYarn(p, dt, now) {
            if (!toolYarn) return;
            const b = toolYarn.b;
            const yaw = cat._ ? cat._.yaw : -Math.PI / 4;
            const reach = (cat._ && cat._.facts ? cat._.facts.reach : 41.8) * scale;
            const homeX = clamp(p.x + reach * Math.sin(yaw), 30, vpWidth - 30);
            const homeY = clamp(p.y + reach * sin * Math.cos(yaw), 40, vpHeight - 20);
            const homeZ = (homeY + b.r * cos) / sin;

            if (effectiveState === 'tool_running') {
                toolFade = 0;
                toolTimer -= dt;
                if (toolPhase === 'grab') {
                    const gx = p.grip && p.grip.g > 0.05 ? p.grip.x : homeX;
                    const gy = p.grip && p.grip.g > 0.05 ? p.grip.y + b.r * cos : homeY + b.r * cos;
                    const blend = 1 - Math.exp(-dt / 0.05);
                    toolYarn.carry(b.x + (gx - b.x) * blend, b.z + (gy / sin - b.z) * blend, dt);
                    if (toolTimer <= 0) {
                        toolPhase = 'paw';
                        toolTimer = 1.8;
                        toolPawTimer = 0.2;
                        cat.drop();
                    }
                } else {
                    toolPawTimer -= dt;
                    if (toolPawTimer <= 0) {
                        toolPawTimer = 0.75;
                        const side = toolPawSide;
                        toolPawSide = side === 'left' ? 'right' : 'left';
                        const by = b.z * sin - b.r * cos;
                        cat.press(side, b.x, by, now);
                        const kick = side === 'left' ? 1 : -1;
                        toolYarn.push(kick * 95 * scale, -35 * scale, 120 * scale);
                    }
                    b.vx += (homeX - b.x) * 2.5 * dt;
                    b.vz += (homeZ - b.z) * 2.5 * dt;
                    if (toolTimer <= 0) {
                        toolPhase = 'grab';
                        toolTimer = 1.4;
                        cat.grab({height: b.r * 1.45 / scale, dy: b.r * cos});
                    }
                }
                toolYarn.step(dt, toolPhase === 'grab');
                renderBallCanvas(b, 1, toolYarn);
            } else {
                toolFade += dt;
                if (toolFade >= 0.45) {
                    clearToolYarn();
                    return;
                }
                toolYarn.step(dt, false);
                renderBallCanvas(b, Math.max(0, 1 - toolFade / 0.45), toolYarn);
            }
        }

        function renderBallCanvas(b, opacity, yObj) {
            const x = Math.round(b.x) - 150;
            const y = Math.round(b.z * sin) - 150;
            ballCanvas.hidden = false;
            ballCanvas.style.opacity = opacity;
            ballCanvas.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
            brush.clearRect(0, 0, 300, 300);
            brush.save();
            brush.translate(-x, -y);
            yObj.draw(brush);
            brush.restore();
        }

        function stepWorkAgent(dt, now) {
            if (effectiveState === 'waiting_approval') {
                if (pawDelay >= 0) {
                    pawDelay -= dt;
                    if (pawDelay < 0) {
                        const side = pawSide;
                        pawSide = side === 'left' ? 'right' : 'left';
                        const yaw = cat._ ? cat._.yaw : -Math.PI / 4;
                        const reach = (cat._ && cat._.facts ? cat._.facts.reach : 41.8) * scale;
                        cat.press(
                            side,
                            clamp(catX + reach * Math.sin(yaw), 0, vpWidth),
                            clamp(catY + reach * sin * Math.cos(yaw), 0, vpHeight),
                            now
                        );
                    }
                }
                if (!alertAcked) {
                    alertTimer += dt;
                    if (alertTimer >= 10) {
                        alertTimer = 0;
                        if (soundBubble) {
                            cat.meow(1);
                        } else {
                            cat.trigger('sit');
                        }
                        pawDelay = 0.35;
                    }
                }
                if (staminaPool) staminaPool.step(dt, cat ? cat.state : lastPoseState, {preventExhaust: true});
            } else if (effectiveState === 'error' || effectiveState === 'completed') {
                if (staminaPool) staminaPool.step(dt, cat ? cat.state : lastPoseState, {preventExhaust: true});
                transientRemaining -= dt;
                if (transientRemaining <= 0) {
                    transientRemaining = 0;
                    effectiveState = 'idle';
                    applyAgentStateNow(now);
                }
            } else if (effectiveState === 'idle') {
                roam.update(dt, now, {
                    mode,
                    agentState: effectiveState,
                    dragging: draggingCat,
                    poseState: cat ? cat.state : lastPoseState,
                    x: catX,
                    y: catY,
                    width: vpWidth,
                    height: vpHeight,
                    scale,
                    cat,
                    stopInPlace: () => stopCatInPlace(now)
                });
            } else if (staminaPool) {
                staminaPool.step(dt, cat ? cat.state : lastPoseState, {preventExhaust: true});
            }
        }

        function renderDangling(dt) {
            dragPhase = (dragPhase + dt / CatClipsRef.clips.dangling.duration) % 1;
            const swingTarget = clamp(-dragVx * 0.00055, -0.35, 0.35);
            dragSwing += (swingTarget - dragSwing) * (1 - Math.exp(-dt / 0.08));
            dragVx *= Math.exp(-dt / 0.08);
            const pose = CatClipsRef.clips.dangling.pose(dragPhase, dragYaw);
            pose.root.yaw += dragYaw;
            pose.root.roll += dragSwing;
            pose.fx.phase = dragPhase;
            const footY = dragY + 46 * scale;
            const x = Math.round(dragX) - 150;
            const y = Math.round(footY) - 190;
            canvas.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
            ctx.clearRect(0, 0, 300, 300);
            ctx.save();
            ctx.translate(-x, -y);
            CatRigRef.coat = coat;
            CatClipsRef.animal = CatRigRef.animal;
            CatRigRef.draw(ctx, pose, {accessories: equipped, feedFx, x: dragX, y: footY, scale, view: [0, 0, vpWidth, vpHeight]});
            ctx.restore();
            lastPoseState = 'dangling';
            emitPos(dragX, dragY - 6 * scale, 'dangling');
        }

        function stepPlayPacer(subDt, tCursor) {
            if (!cat || !playPacer || !playPacer.isActive()) return;
            const prevState = playPacer.state;
            const isDizzy = cat.state === 'spinFall';
            if (wasSpinFall && !isDizzy && typeof playPacer.anchor === 'function') {
                const freshHs = getCatHotspot();
                playPacer.anchor(freshHs.x, freshHs.y);
            }
            wasSpinFall = isDizzy;
            const hs = getCatHotspot();
            const res = playPacer.step(subDt, {
                scale,
                width: vpWidth,
                height: vpHeight,
                catX,
                catY,
                hotspotX: hs.x,
                hotspotY: hs.y,
                heldYarn: held,
                dizzy: isDizzy,
                poseState: cat.state || lastPoseState
            });
            const restClip = (playPacer && playPacer.restClip) || activeBehavior?.stamina?.restClip || activeBehavior?.play?.restClip || 'bellyPant';
            if (res.trigger === restClip) {
                stopCatInPlace(tCursor);
                cat.trigger(restClip, !!res.holdRest);
                restPawPendingFlop = false;
            } else if (res.trigger === 'wake') {
                restPawPendingFlop = false;
                cat.trigger('wake');
            } else if (prevState !== 'chasing' && res.state === 'chasing') {
                stopCatInPlace(tCursor);
                cat.trigger('idle');
                const freshHs = getCatHotspot();
                if (typeof playPacer.anchor === 'function') playPacer.anchor(freshHs.x, freshHs.y);
            } else if (res.shouldMove) {
                if (res.state === 'chasing' && (cat.state === 'sleep' || cat.state === 'lieDown' || cat.state === 'wake')) {
                    stopCatInPlace(tCursor);
                    cat.trigger('idle');
                    const freshHs = getCatHotspot();
                    if (typeof playPacer.anchor === 'function') playPacer.anchor(freshHs.x, freshHs.y);
                } else {
                    cat.pointerMove(res.guideX, res.guideY, tCursor);
                    lastMove = {x: res.guideX, y: res.guideY};
                }
            }
            if (res.state === 'resting' && restPawPendingFlop && cat.state === 'idle') {
                restPawPendingFlop = false;
                stopCatInPlace(tCursor);
                cat.trigger(restClip, restClip === 'lieDown');
            }
        }

        function stepSimulation(totalDt, now) {
            if (draggingCat) return null;
            ensureCat(undefined, undefined, now);
            let rem = Math.max(0.001, Math.min(0.25, totalDt));
            let p = null;
            let tCursor = now - rem * 1000;
            while (rem > 0) {
                const subDt = Math.min(0.05, rem);
                tCursor += subDt * 1000;
                if (mode === 'work') stepWorkAgent(subDt, tCursor);
                else if (mode === 'play') stepPlayPacer(subDt, tCursor);
                p = cat.update(subDt, tCursor);
                catX = p.x;
                catY = p.y;
                rem -= subDt;
            }
            return p;
        }

        function drawFrame(now) {
            if (mode === 'paused') return;
            const totalDt = Math.max(0.001, (now - lastSim) / 1000);
            lastSim = now;
            if (feedFx) {
                feedFx.progress += totalDt / 3.2;
                if (feedFx.progress >= 1) feedFx = null;
            }
            if (careFx) {
                careFx.progress += totalDt / (careFx.duration || 3.2);
                if (careFx.progress >= 1) careFx = null;
            }
            careHintPhase = (careHintPhase + totalDt * 0.2) % 1;
            if (staminaPool && now >= nextStats) {
                nextStats = now + 500;
                const value = Math.round(staminaPool.stamina);
                if (lastStamina !== value) {
                    lastStamina = value;
                    onStatus({type: 'stamina', stamina: value, coat});
                }
            }
            CatRigRef.coat = coat;
            CatClipsRef.animal = CatRigRef.animal;

            if (draggingCat) {
                expression = null;
                expressions?.step(0, coat, 'dangling', 'idle');
                renderDangling(Math.min(0.05, totalDt));
            } else {
                const p = stepSimulation(totalDt, now);
                if (!p) return;
                const x = Math.round(p.x) - 150;
                const y = Math.round(p.y) - 190;
                canvas.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)';
                ctx.clearRect(0, 0, 300, 300);
                ctx.save();
                ctx.translate(-x, -y);
                expression = expressions?.step(Math.min(totalDt, 0.25), coat, p.state,
                    mode === 'work' ? effectiveState : 'idle');
                const exprPose = expression && presets ? presets.apply(p.pose, expression.name, expression.weight) : p.pose;
                const pose = applyPlayLaserGaze(exprPose, p, totalDt);
                lastRenderedPose = {
                    eyes: {lookX: pose.eyes.lookX, lookY: pose.eyes.lookY},
                    head: {yaw: pose.head.yaw, pitch: pose.head.pitch}
                };
                const activeCareHint = (mode === 'work' && effectiveState === 'idle' && !feedFx && !careFx
                    && !CARE_HINT_PROTECTED.has(p.state) && (careState.hungry || careState.dirty))
                    ? {hungry: careState.hungry, dirty: careState.dirty, phase: careHintPhase}
                    : null;
                CatRigRef.draw(ctx, pose, {accessories: equipped, feedFx, careFx, careHint: activeCareHint, x: p.x, y: p.y, scale: p.scale, view: [0, 0, vpWidth, vpHeight]});
                ctx.restore();
                lastPoseState = p.state;
                const visualY = p.y - (p.state === 'sleep' ? 14 : 26) * scale;
                emitPos(p.x, visualY, p.state);
                if (mode === 'play') {
                    drawPlayYarn(p, Math.min(0.05, totalDt), now);
                } else {
                    stepAndDrawToolYarn(p, Math.min(0.05, totalDt), now);
                }
            }

            if (!reported) {
                reported = true;
                onStatus('drawn');
            }
        }

        function tick(now) {
            frame = null;
            if (mode === 'paused') return;
            const fps = targetFpsForCurrentState();
            if (fps > 0 && (limited || fps < 60)) {
                if (now + 2 < nextDraw) {
                    frame = reqFrame(tick);
                    return;
                }
                const interval = 1000 / fps;
                if (!nextDraw || now - nextDraw > interval) nextDraw = now;
                nextDraw += interval;
            }
            if (!started) started = now;
            if (now > started + 500) {
                frameCount++;
                worst = Math.max(worst, now - last);
                if (now > started + 3500) {
                    onStatus('fps ' + (1000 * frameCount / (now - started - 500)).toFixed(1) + ' worstMs ' + worst.toFixed(1));
                    started = frameCount = worst = 0;
                }
            }
            last = now;
            drawFrame(now);
            if (mode !== 'paused') frame = reqFrame(tick);
        }

        function input(x, y, nextCoat, nextScale, action, dx, dy) {
            const now = nowFn();
            if (nextCoat != null) applyCoat(nextCoat);
            if (typeof nextScale === 'number' && nextScale > 0) scale = nextScale;
            if (mode === 'paused') return;
            if (!cat) {
                cat = attachCatListeners(CatControllerRef.create({x, y, scale}));
                cat.setBounds(vpWidth, vpHeight);
                catX = cat._ && cat._.root ? cat._.root.x * scale : x;
                catY = cat._ && cat._.root ? cat._.root.z * scale * sin : y;
                last = now - 16;
                lastSim = now - 16;
                if (playPacer) {
                    const hs = getCatHotspot();
                    playPacer.reset(hs.x, hs.y, false);
                }
                ensureLoop();
            }
            cat.setScale(scale);
            if (mode === 'play' && isFinite(x) && isFinite(y)) {
                rawPointer.x = x;
                rawPointer.y = y;
                rawPointer.valid = true;
                if (!action && !held) feedRawShake(x, y, now);
            }
            if (mode === 'play' && playPacer && playPacer.isActive()) {
                playPacer.setRawTarget(x, y);
                const restingOrWaking = playPacer.state === 'resting' || playPacer.state === 'waking' || cat.state === 'spinFall';
                if (restingOrWaking || playPacer.isCapped()) {
                    if (action === 'drag' && !held) {
                        const st = playPacer.getState();
                        beginYarn(st.hasGuide ? st.guideX : x, st.hasGuide ? st.guideY : y, scale);
                    }
                    if (action === 'drop' && held) releaseYarn(now);
                    if (action === 'drag' || action === 'drop') return;
                    if (action === 'scroll') {
                        if (playPacer.state === 'resting') return;
                        cat.scroll(dx, dy, now);
                    } else if (action) {
                        const st = playPacer.getState();
                        const hs = getCatHotspot();
                        const px = st.hasGuide ? st.guideX : hs.x;
                        const py = st.hasGuide ? st.guideY : hs.y;
                        if (st.state === 'resting') restPawPendingFlop = true;
                        cat.press(action, px, py, now);
                    }
                    return;
                }
            }
            if (!lastMove || x !== lastMove.x || y !== lastMove.y) {
                cat.pointerMove(x, y, now);
                lastMove = {x, y};
            }
            if (action === 'drag' && !held) beginYarn(x, y, scale);
            if (action === 'drop' && held) releaseYarn(now);
            if (action === 'drag' || action === 'drop') return;
            if (action === 'scroll') cat.scroll(dx, dy, now);
            else if (action) cat.press(action, x, y, now);
        }

        function beginCatDrag(x, y) {
            if (mode !== 'work') return;
            roam.suspend();
            roam.notifyInteraction();
            if (playPacer) playPacer.reset(undefined, undefined, false);
            restPawPendingFlop = false;
            clearToolYarn();
            if (cat) {
                if (typeof cat.cancelRest === 'function') cat.cancelRest();
                cat.setLoading(false);
                cat.drop();
            }
            draggingCat = true;
            dragX = x;
            dragY = y;
            dragVx = 0;
            dragPhase = 0;
            dragSwing = 0;
            dragYaw = cat && cat._ ? cat._.yaw : -Math.PI / 4;
            ensureLoop();
        }

        function moveCatDrag(x, y) {
            if (!draggingCat) return;
            dragVx = (x - dragX) * 60;
            dragX = x;
            dragY = y;
        }

        function endCatDrag(x, y) {
            if (!draggingCat) return;
            draggingCat = false;
            const dropX = clamp(isFinite(x) ? x : dragX, 40, vpWidth - 40);
            const dropY = clamp((isFinite(y) ? y : dragY) + 46 * scale, 60, vpHeight - 20);
            const reach = cat && cat._ && cat._.facts ? cat._.facts.reach : 41.8;
            const yaw = dragYaw;
            const hx = clamp(dropX + reach * scale * Math.sin(yaw), 0, vpWidth);
            const hy = clamp(dropY + reach * scale * sin * Math.cos(yaw), 0, vpHeight);
            cat = attachCatListeners(CatControllerRef.create({x: hx, y: hy, scale, heading: yaw}));
            cat.setBounds(vpWidth, vpHeight);
            catX = dropX;
            catY = dropY;
            lastMove = {x: hx, y: hy};
            roam.reset(dropX, dropY);
            roam.notifyInteraction();
            if (playPacer) playPacer.reset(hx, hy, false);
            restPawPendingFlop = false;
            if (mode === 'work') {
                applyAgentStateNow(nowFn());
                ensureLoop();
            }
        }

        function petCat() {
            if (mode === 'paused') return;
            if (mode === 'play' && playPacer?.state === 'resting') return;
            const now = nowFn();
            ensureCat(undefined, undefined, now);
            roam.notifyInteraction();
            if (effectiveState === 'waiting_approval' && !alertAcked) {
                alertAcked = true;
                pawDelay = -1;
                onStatus({type: 'ack_alert', seq: agentSeq});
            }
            cat.trigger('purr360');
            ensureLoop();
        }

        function stopCat() {
            stopLoop();
            draggingCat = false;
            roam.reset();
            resetRawGestureState(true);
            if (playPacer) playPacer.reset(undefined, undefined, false);
            restPawPendingFlop = false;
            clearYarn();
            clearToolYarn();
            CatControllerRef.TUNE.runOn = DEFAULT_RUN_ON;
            cat = lastMove = null;
            lastPoseState = 'idle';
            ctx.clearRect(0, 0, 300, 300);
        }

        function stepTestFrame(dtMs) {
            const step = dtMs > 0 ? dtMs : 16.67;
            testClock += step;
            lastSim = testClock - step;
            last = testClock - step;
            drawFrame(testClock);
            return getTestState();
        }

        function getTestState() {
            return {
                mode,
                coat,
                equipped: {...equipped},
                feedFx: feedFx && {...feedFx},
                careFx: careFx && {...careFx},
                careState: {...careState},
                rigCoat: CatRigRef.coat,
                rigAnimal: CatRigRef.animal,
                clipsAnimal: CatClipsRef.animal,
                bubbleWord: CatRigRef.getBubbleWord(coat, true),
                scale,
                lowPower: limited,
                soundBubble,
                meowCount,
                agentState,
                effectiveState,
                alertAcked,
                alertSeq: agentSeq,
                poseState: lastPoseState,
                expression,
                gaze: {x: gazeX, y: gazeY},
                lastRenderedPose,
                roamState: roam.state,
                playPacerState: playPacer ? playPacer.getState() : null,
                stamina: staminaPool ? staminaPool.stamina : 100,
                maxStamina: staminaPool ? staminaPool.maxStamina : 100,
                isExhausted: mode === 'play' ? !!(playPacer && playPacer.isExhausted) : (roam.state === 'exhausted'),
                resting: mode === 'play' ? !!(playPacer && playPacer.resting) : (roam.state === 'exhausted'),
                targetFps: targetFpsForCurrentState(),
                draggingCat,
                catX,
                catY,
                hasYarn: !!yarn,
                held,
                grabbed,
                ballHidden: !!ballCanvas.hidden,
                hasToolYarn: !!toolYarn,
                hasDanglingClip: !!(CatClipsRef.clips && CatClipsRef.clips.dangling),
                loopActive: frame != null
            };
        }

        return {
            input,
            setLowPower,
            stopCat,
            setConfig,
            feed,
            care,
            setAgentState,
            beginCatDrag,
            moveCatDrag,
            endCatDrag,
            petCat,
            setViewportSize,
            stepTestFrame,
            getTestState,
            roam,
            playPacer,
            get held() { return held; },
            get grabbed() { return grabbed; },
            get yarn() { return yarn; },
            get ballCanvas() { return ballCanvas; },
            get mode() { return mode; },
            get coat() { return coat; },
            get scale() { return scale; }
        };
    }

    const CatStageEngine = {create, PlayPacer: (G.PlayPacer || (G.CatRoam && G.CatRoam.PlayPacer) || null)};
    G.CatStageEngine = CatStageEngine;
    if (typeof module !== 'undefined') module.exports = CatStageEngine;

    // Auto-mount inside browser / WKWebView host when a dedicated stage root canvas is present.
    if (typeof document !== 'undefined' && document.querySelector && !optsDisabled()) {
        const hasWkBridge = !!(G.webkit && G.webkit.messageHandlers && G.webkit.messageHandlers.status);
        const mainCanvas = document.querySelector('canvas[data-pet-stage-root]')
            || (hasWkBridge ? document.querySelector('canvas') : null);
        if (mainCanvas) {
            const bCanvas = mainCanvas.cloneNode();
            if (bCanvas.removeAttribute) bCanvas.removeAttribute('data-pet-stage-root');
            bCanvas.hidden = true;
            document.body.append(bCanvas);
            const postStatus = msg => {
                if (G.webkit && G.webkit.messageHandlers && G.webkit.messageHandlers.status) {
                    G.webkit.messageHandlers.status.postMessage(msg);
                }
            };
            const engine = create({
                canvas: mainCanvas,
                ballCanvas: bCanvas,
                onStatus: postStatus,
                getViewport: () => ({width: G.innerWidth || 1280, height: G.innerHeight || 800})
            });
            G.input = engine.input;
            G.setLowPower = engine.setLowPower;
            G.stopCat = engine.stopCat;
            G.setConfig = engine.setConfig;
            G.feedPet = engine.feed;
            G.carePet = engine.care;
            G.setAgentState = engine.setAgentState;
            G.beginCatDrag = engine.beginCatDrag;
            G.moveCatDrag = engine.moveCatDrag;
            G.endCatDrag = engine.endCatDrag;
            G.petCat = engine.petCat;
            G.setViewportSize = engine.setViewportSize;
            G.__stepTestFrame = engine.stepTestFrame;
            G.__getTestState = engine.getTestState;
            G.__catStageEngine = engine;
            Object.defineProperties(G, {
                held: {get: () => engine.held, configurable: true},
                grabbed: {get: () => engine.grabbed, configurable: true},
                yarn: {get: () => engine.yarn, configurable: true},
                ballCanvas: {get: () => engine.ballCanvas, configurable: true}
            });
            G.onerror = message => postStatus(String(message));
            postStatus('ready');
        }
    }

    function optsDisabled() {
        return !!G.__CAT_STAGE_NO_AUTO_MOUNT
            || (typeof window !== 'undefined' && !!window.__CAT_STAGE_NO_AUTO_MOUNT)
            || !!G.__DSH_PET_CURSOR_CLIENT__
            || !!G.__catStageEngine;
    }
})(typeof globalThis !== 'undefined' ? globalThis : window);
