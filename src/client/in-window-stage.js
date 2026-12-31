(function (G) {
  'use strict'

  var ASSET_FILES = ['cat.js', 'yarn.js', 'roam.js', 'desktop.js']
  var DRAG_THRESHOLD_PX = 3
  var activeStages = typeof WeakMap === 'function' ? new WeakMap() : null
  var assetLoadPromises = {}

  function removeNode(el) {
    if (!el) return
    if (el.remove) el.remove()
    else if (el.parentNode && el.parentNode.removeChild) el.parentNode.removeChild(el)
  }

  function resolveAssetUrl(file, assetBase) {
    var base = (assetBase || '/api/pet-cursor/assets').replace(/\/$/, '')
    var path = base + '/' + file
    if (typeof document !== 'undefined' && document.baseURI) {
      try {
        return new URL(path.replace(/^\//, ''), document.baseURI).href
      } catch {
        return path
      }
    }
    return path
  }

  function loadScriptSequential(urls, doc) {
    return urls.reduce(function (chain, url) {
      return chain.then(function () {
        return new Promise(function (resolve, reject) {
          var script = doc.createElement('script')
          script.async = false
          script.src = url
          script.addEventListener('load', function () {
            if (script.remove) script.remove()
            resolve()
          }, { once: true })
          script.addEventListener('error', function () {
            if (script.remove) script.remove()
            reject(new Error('Failed to load pet-cursor asset: ' + url))
          }, { once: true })
          doc.head.appendChild(script)
        })
      })
    }, Promise.resolve())
  }

  function syncCoatAndAnimal(CatRig, CatClips, coat) {
    if (!CatRig || !coat) return false
    if (typeof CatRig.syncCoat === 'function') {
      var synced = CatRig.syncCoat(coat)
      if (synced && CatClips) CatClips.animal = CatRig.animal
      return synced
    }
    if (!CatRig.COATS || !CatRig.COATS[coat]) return false
    CatRig.coat = coat
    if (CatClips) CatClips.animal = CatRig.animal
    return true
  }

  function createInWindowStage(options) {
    var opts = options || {}
    var doc = opts.document || (typeof document !== 'undefined' ? document : null)
    var win = opts.window || G
    var onAckAlert = typeof opts.onAckAlert === 'function' ? opts.onAckAlert : function () {}
    var assetBase = opts.assetBase || '/api/pet-cursor/assets'

    var disposed = false
    var initialized = false
    var initPromise = null
    var initEpoch = 0
    var engine = null
    var CatRigRef = null
    var CatClipsRef = null
    var CatControllerRef = null

    var overlay = null
    var canvas = null
    var ballCanvas = null
    var hitbox = null

    var currentConfig = {
      mode: 'work',
      scope: 'window',
      coat: 'black',
      scale: 0.78,
      lowPower: false,
      keepPointer: false,
      soundBubble: true,
    }
    var currentAgent = { state: 'idle', toolName: null, seq: 0 }
    var catPos = { x: 240, y: 240 }

    var pointerDown = false
    var dragging = false
    var downX = 0
    var downY = 0
    var playLeftDown = false
    var playDragging = false
    var playDownX = 0
    var playDownY = 0
    var playListenersAttached = false
    var hitboxListenersAttached = false
    var resizeAttached = false
    var handle = null

    function resetWorkPointerState() {
      pointerDown = false
      dragging = false
      downX = 0
      downY = 0
    }

    function resetPlayPointerState() {
      playLeftDown = false
      playDragging = false
      playDownX = 0
      playDownY = 0
    }

    function activeInWindow() {
      return !disposed && currentConfig.scope === 'window' && currentConfig.mode !== 'paused'
    }

    function updateHitboxGeometry() {
      if (!hitbox) return
      var size = Math.round(88 * (currentConfig.scale || 0.78))
      var showHitbox = activeInWindow() && currentConfig.mode === 'work'
      hitbox.style.width = size + 'px'
      hitbox.style.height = size + 'px'
      hitbox.style.left = Math.round(catPos.x - size / 2) + 'px'
      hitbox.style.top = Math.round(catPos.y - size / 2) + 'px'
      hitbox.style.pointerEvents = showHitbox ? 'auto' : 'none'
      hitbox.style.display = showHitbox ? 'block' : 'none'
    }

    function onWindowResize() {
      if (!engine || disposed) return
      engine.setViewportSize(win.innerWidth || 1280, win.innerHeight || 800)
    }

    function onPlayPointerMove(event) {
      if (!engine || !activeInWindow() || currentConfig.mode !== 'play') return
      if (playLeftDown) {
        if (!playDragging && Math.hypot(event.clientX - playDownX, event.clientY - playDownY) >= DRAG_THRESHOLD_PX) {
          playDragging = true
        }
        if (playDragging) {
          engine.input(event.clientX, event.clientY, currentConfig.coat, currentConfig.scale, 'drag')
          return
        }
      }
      engine.input(event.clientX, event.clientY, currentConfig.coat, currentConfig.scale)
    }

    function onPlayPointerDown(event) {
      if (!engine || !activeInWindow() || currentConfig.mode !== 'play') return
      if (event.button === 2 || (event.button === 0 && event.ctrlKey)) {
        engine.input(event.clientX, event.clientY, currentConfig.coat, currentConfig.scale, 'right')
        return
      }
      if (event.button === 1) {
        engine.input(event.clientX, event.clientY, currentConfig.coat, currentConfig.scale, 'both')
        return
      }
      if (event.button !== undefined && event.button !== 0) return
      playLeftDown = true
      playDragging = false
      playDownX = event.clientX
      playDownY = event.clientY
      engine.input(event.clientX, event.clientY, currentConfig.coat, currentConfig.scale, 'left')
    }

    function onPlayPointerUp(event) {
      if (!engine || !activeInWindow() || currentConfig.mode !== 'play') return
      if (event && event.button !== undefined && event.button !== 0) return
      if (!playLeftDown) return
      var wasDragging = playDragging
      resetPlayPointerState()
      if (wasDragging) {
        engine.input(event.clientX, event.clientY, currentConfig.coat, currentConfig.scale, 'drop')
      }
    }

    function onPlayWheel(event) {
      if (!engine || !activeInWindow() || currentConfig.mode !== 'play') return
      engine.input(event.clientX, event.clientY, currentConfig.coat, currentConfig.scale, 'scroll', event.deltaX || 0, event.deltaY || 0)
    }

    function attachPlayListeners() {
      if (playListenersAttached || !win || !win.addEventListener) return
      playListenersAttached = true
      win.addEventListener('pointermove', onPlayPointerMove)
      win.addEventListener('pointerdown', onPlayPointerDown)
      win.addEventListener('pointerup', onPlayPointerUp)
      win.addEventListener('wheel', onPlayWheel, { passive: true })
    }

    function detachPlayListeners() {
      resetPlayPointerState()
      if (!playListenersAttached || !win || !win.removeEventListener) return
      playListenersAttached = false
      win.removeEventListener('pointermove', onPlayPointerMove)
      win.removeEventListener('pointerdown', onPlayPointerDown)
      win.removeEventListener('pointerup', onPlayPointerUp)
      win.removeEventListener('wheel', onPlayWheel)
    }

    function onHitboxPointerDown(event) {
      if (!engine || !activeInWindow() || currentConfig.mode !== 'work') return
      if (event.button !== undefined && event.button !== 0) return
      pointerDown = true
      dragging = false
      downX = event.clientX
      downY = event.clientY
      if (event.preventDefault) event.preventDefault()
      if (event.stopPropagation) event.stopPropagation()
    }

    function onHitboxPointerMove(event) {
      if (!pointerDown || !engine || !activeInWindow() || currentConfig.mode !== 'work') return
      var dist = Math.hypot(event.clientX - downX, event.clientY - downY)
      if (!dragging && dist >= DRAG_THRESHOLD_PX) {
        dragging = true
        engine.beginCatDrag(event.clientX, event.clientY)
      } else if (dragging) {
        engine.moveCatDrag(event.clientX, event.clientY)
      }
    }

    function onHitboxPointerUp(event) {
      if (!pointerDown) return
      pointerDown = false
      if (!engine) {
        dragging = false
        return
      }
      if (dragging) {
        dragging = false
        engine.endCatDrag(event.clientX, event.clientY)
      } else {
        engine.petCat()
      }
    }

    function syncRunOnForConfig(active) {
      if (!CatControllerRef || !CatControllerRef.TUNE) return
      var behavior = null
      if (active && currentConfig.mode === 'play' && CatRigRef) {
        if (typeof CatRigRef.getBehavior === 'function') {
          behavior = CatRigRef.getBehavior(currentConfig.coat)
        } else if (CatRigRef.COATS && CatRigRef.COATS[currentConfig.coat]) {
          behavior = CatRigRef.COATS[currentConfig.coat].behavior || null
        }
      }
      var walkOnlyPlay = !!(active && currentConfig.mode === 'play' && behavior && behavior.play && behavior.play.walkOnly)
      CatControllerRef.TUNE.runOn = walkOnlyPlay ? 1e9 : 185
    }

    function teardownStage() {
      detachPlayListeners()
      resetWorkPointerState()
      if (win && win.removeEventListener) {
        if (hitboxListenersAttached) {
          hitboxListenersAttached = false
          win.removeEventListener('pointermove', onHitboxPointerMove)
          win.removeEventListener('pointerup', onHitboxPointerUp)
        }
        if (resizeAttached) {
          resizeAttached = false
          win.removeEventListener('resize', onWindowResize)
        }
      }
      if (engine) {
        engine.stopCat()
        engine = null
      }
      syncRunOnForConfig(false)
      CatControllerRef = null
      initialized = false
      initPromise = null
      initEpoch += 1
      removeNode(overlay)
      overlay = null
      canvas = null
      ballCanvas = null
      hitbox = null
      if (activeStages && doc && activeStages.get(doc) === handle) {
        activeStages.delete(doc)
      }
    }

    function mountDom() {
      if (overlay || !doc || !doc.body) return
      if (activeStages) {
        var prev = activeStages.get(doc)
        if (prev && prev !== handle) prev.dispose()
      }
      if (typeof doc.querySelectorAll === 'function') {
        var stale = doc.querySelectorAll('.dsh-pet-cursor-stage')
        for (var i = 0; i < stale.length; i++) {
          removeNode(stale[i])
        }
      }
      overlay = doc.createElement('div')
      overlay.className = 'dsh-pet-cursor-stage'
      overlay.setAttribute('aria-hidden', 'true')
      overlay.style.position = 'fixed'
      overlay.style.inset = '0'
      overlay.style.pointerEvents = 'none'
      overlay.style.overflow = 'hidden'
      overlay.style.zIndex = '999'

      canvas = doc.createElement('canvas')
      canvas.width = 300
      canvas.height = 300
      canvas.style.position = 'absolute'
      canvas.style.width = '300px'
      canvas.style.height = '300px'
      canvas.style.pointerEvents = 'none'

      ballCanvas = doc.createElement('canvas')
      ballCanvas.width = 300
      ballCanvas.height = 300
      ballCanvas.hidden = true
      ballCanvas.style.position = 'absolute'
      ballCanvas.style.width = '300px'
      ballCanvas.style.height = '300px'
      ballCanvas.style.pointerEvents = 'none'

      hitbox = doc.createElement('div')
      hitbox.className = 'dsh-pet-cursor-hitbox'
      hitbox.style.position = 'absolute'
      hitbox.style.borderRadius = '50%'
      hitbox.style.cursor = 'grab'
      hitbox.style.pointerEvents = 'none'
      hitbox.addEventListener('pointerdown', onHitboxPointerDown)
      if (win && win.addEventListener && !hitboxListenersAttached) {
        hitboxListenersAttached = true
        win.addEventListener('pointermove', onHitboxPointerMove)
        win.addEventListener('pointerup', onHitboxPointerUp)
      }

      overlay.appendChild(canvas)
      overlay.appendChild(ballCanvas)
      overlay.appendChild(hitbox)
      doc.body.appendChild(overlay)
      if (win && win.addEventListener && !resizeAttached) {
        resizeAttached = true
        win.addEventListener('resize', onWindowResize)
      }
      if (activeStages && handle) {
        activeStages.set(doc, handle)
      }
    }

    function ensureGlobals() {
      G.__CAT_STAGE_NO_AUTO_MOUNT = true
      if (win) win.__CAT_STAGE_NO_AUTO_MOUNT = true
      var injected = opts.engineGlobals
      if (injected && injected.CatStageEngine) {
        return Promise.resolve(injected)
      }
      if (win && win.CatStageEngine && win.CatRig && win.CatClips && win.CatController && win.CatRoam) {
        return Promise.resolve({
          CatStageEngine: win.CatStageEngine,
          CatRig: win.CatRig,
          CatClips: win.CatClips,
          CatController: win.CatController,
          CatRoam: win.CatRoam,
          createYarn: win.createYarn,
        })
      }
      if (!doc || !doc.head) {
        return Promise.reject(new Error('No document available to load CatStageEngine assets'))
      }
      var urls = ASSET_FILES.map(function (file) { return resolveAssetUrl(file, assetBase) })
      var loadPromise
      if (opts.loadAssets) {
        loadPromise = opts.loadAssets(urls)
      } else {
        if (!assetLoadPromises[assetBase]) {
          assetLoadPromises[assetBase] = loadScriptSequential(urls, doc).then(function () {
            delete assetLoadPromises[assetBase]
          }, function (err) {
            delete assetLoadPromises[assetBase]
            throw err
          })
        }
        loadPromise = assetLoadPromises[assetBase]
      }
      return loadPromise.then(function () {
        if (!win.CatStageEngine) {
          throw new Error('CatStageEngine missing after loading assets')
        }
        return {
          CatStageEngine: win.CatStageEngine,
          CatRig: win.CatRig,
          CatClips: win.CatClips,
          CatController: win.CatController,
          CatRoam: win.CatRoam,
          createYarn: win.createYarn,
        }
      })
    }

    function ensureInitialized() {
      if (initialized) return Promise.resolve()
      if (initPromise) return initPromise
      var epoch = initEpoch
      var p = ensureGlobals().then(function (globals) {
        if (disposed || epoch !== initEpoch || initialized || engine || !activeInWindow()) {
          return
        }
        mountDom()
        CatRigRef = globals.CatRig
        CatClipsRef = globals.CatClips
        CatControllerRef = globals.CatController || null
        syncCoatAndAnimal(CatRigRef, CatClipsRef, currentConfig.coat)

        engine = globals.CatStageEngine.create({
          canvas: canvas,
          ballCanvas: ballCanvas,
          CatRig: globals.CatRig,
          CatClips: globals.CatClips,
          CatController: globals.CatController,
          CatRoam: globals.CatRoam,
          createYarn: globals.createYarn,
          getViewport: function () {
            return { width: win.innerWidth || 1280, height: win.innerHeight || 800 }
          },
          getDevicePixelRatio: opts.getDevicePixelRatio,
          requestFrame: opts.requestFrame,
          cancelFrame: opts.cancelFrame,
          now: opts.now,
          onStatus: function (msg) {
            if (!msg || typeof msg !== 'object') return
            if (msg.type === 'pos' && typeof msg.x === 'number' && typeof msg.y === 'number') {
              catPos = { x: msg.x, y: msg.y }
              updateHitboxGeometry()
            } else if (msg.type === 'stamina' && typeof opts.onStamina === 'function') {
              opts.onStamina(msg.stamina)
            } else if (msg.type === 'ack_alert') {
              onAckAlert(msg.seq)
            }
          },
        })
        initialized = true
        applyStateNow()
      }).finally(function () {
        if (initPromise === p) initPromise = null
      })
      initPromise = p
      return p
    }

    function applyStateNow() {
      if (disposed) return
      if (!activeInWindow()) {
        teardownStage()
        return
      }
      if (!engine) return
      if (overlay) overlay.style.display = 'block'
      if (currentConfig.coat) {
        syncCoatAndAnimal(CatRigRef, CatClipsRef, currentConfig.coat)
      }
      engine.setConfig(Object.assign({}, currentConfig, {
        soundBubble: currentConfig.soundBubble !== false,
      }))
      syncRunOnForConfig(true)
      engine.setAgentState(currentAgent)
      if (currentConfig.mode === 'play') {
        resetWorkPointerState()
        attachPlayListeners()
      } else {
        detachPlayListeners()
      }
      updateHitboxGeometry()
    }

    handle = {
      applyConfig: function (nextConfig) {
        if (!nextConfig || disposed) return Promise.resolve()
        var merged = Object.assign({}, currentConfig, nextConfig)
        // Wallet and stamina updates must not reset ongoing play or agent poses.
        if (engine && JSON.stringify(merged) === JSON.stringify(currentConfig)) return Promise.resolve()
        currentConfig = merged
        if (!activeInWindow()) {
          teardownStage()
          return Promise.resolve()
        }
        return ensureInitialized().then(function () {
          if (!disposed && activeInWindow()) applyStateNow()
        })
      },
      applyAction: function (action) {
        if (!engine || !activeInWindow() || !action || action.coat !== currentConfig.coat) return
        if (action.name === 'feed') engine.feed(action)
        else if (action.name === 'care' && engine.care) engine.care(action)
      },
      applyAgentState: function (agentState) {
        if (!agentState || disposed) return
        if (engine && JSON.stringify(currentAgent) === JSON.stringify(agentState)) return
        currentAgent = agentState
        if (engine && activeInWindow()) {
          engine.setAgentState(currentAgent)
        }
      },
      getEngine: function () { return engine },
      getState: function () {
        return {
          initialized: initialized,
          active: activeInWindow(),
          config: Object.assign({}, currentConfig),
          agentState: Object.assign({}, currentAgent),
          catPos: Object.assign({}, catPos),
          overlayHidden: overlay ? overlay.style.display === 'none' : true,
          hitboxPointerEvents: hitbox ? hitbox.style.pointerEvents : 'none',
        }
      },
      dispose: function () {
        if (disposed) return
        disposed = true
        teardownStage()
      },
    }
    return handle
  }

  var api = {
    ASSET_FILES: ASSET_FILES,
    syncCoatAndAnimal: syncCoatAndAnimal,
    createInWindowStage: createInWindowStage,
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api
  }
  G.__DSH_PET_CURSOR_CLIENT__ = G.__DSH_PET_CURSOR_CLIENT__ || {}
  G.__DSH_PET_CURSOR_CLIENT__.inWindowStage = api
})(typeof globalThis !== 'undefined' ? globalThis : window)
