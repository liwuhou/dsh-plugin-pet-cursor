window.__ModuleLoader__.load({
  id: 'dsh-plugin-pet-cursor',
  factory: function (require) {
    'use strict'

    var React = require('react')
    var ReactDOM = null
    try {
      ReactDOM = require('react-dom')
    } catch {
      ReactDOM = null
    }

    var NS = 'pet-cursor'
    var PLUGIN_ID = 'dsh-plugin-pet-cursor'

    var zh = {
      title: '桌面萌宠',
      interact: '互动', shop: '商店', dress: '装扮', settings: '设置', stamina: '体力',
      hunger: '饱食', cleanliness: '清洁', care: '护理',
      vibrantBadge: '✨ 元气 +20%', hungryBadge: '有点饿了', dirtyBadge: '该洗澡啦',
      shopOutfits: '永久装扮', shopFood: '美味口粮', shopCare: '洗护日用品',
      foodBag: '美味口粮', careBag: '洗护日用', noStockHint: '去商店补充',
      coins: '币', feed: '投喂', owned: '已拥有', buy: '购买', low: '还差', stock: '库存',
      head: '头顶', eyes: '眼部', neck: '颈部', takeOff: '摘下', clear: '全部卸下',
      empty: '去商店选购', earnings: '累计收益', work: '保底', tokens: 'Agent',
      earnRules: '营业 5 分钟 +1 币（12/时）· DSH 每 1 万加权 Token +1 币（步上限 5）· Orca 每 10 万 Token +1 币（次上限 8），无 Token 活跃 60 秒 +1 币 · 饱食与清洁 ≥70 时元气满满 +20%',
      devTitle: '开发者测试工具',
      devBackedUp: '已自动备份正式存档，随时可无损还原',
      devAddCoins: '+500 币',
      devUnlockAll: '解锁全部装扮',
      devAddFood: '物资各 +3（含洗护）',
      devLowCare: '模拟饿/脏 (20)',
      devRefillCare: '回满三围 (100)',
      devResetPet: '重置当前宠物',
      devExitRestore: '退出并还原正式存档',
      devExitKeep: '退出（保留当前数据）',
      trigger: '萌宠',
      close: '关闭萌宠面板',
      'section.mode': '模式',
      'section.coat': '宠物角色',
      'section.scale': '尺寸',
      'section.scope': '活动范围',
      'mode.work': '营业模式',
      'mode.play': '玩耍模式',
      'mode.paused': '暂停',
      'coat.black': '黑猫',
      'coat.orange': '橘猫',
      'coat.dog': '棕小狗',
      'coat.pug': '巴哥犬',
      'coat.dachshund': '腊肠犬',
      'coat.hamster': '金丝熊仓鼠',
      'coat.rabbit': '灰兔子',
      'coat.cola': '美短·可乐',
      'coat.yuanbao': '英短·元宝',
      'coat.wubai': '银渐层·五百',
      'scaleSmall': '小',
      'scaleMedium': '中',
      'scaleLarge': '大',
      'scope.screen': '全屏原生',
      'scope.window': '仅客户端窗口内',
      'toggle.lowPower': '低功耗模式',
      'toggle.keepPointer': '保留系统指针',
      'toggle.soundBubble': '叫声气泡提醒',
      'status.idle': '空闲漫游',
      'status.thinking': '思考中',
      'status.streaming': '陪读输出中',
      'status.tool_running': '调用工具中',
      'status.waiting_approval': '等待审批或回答',
      'status.completed': '已完成',
      'status.error': '发生错误',
      'fallback.macosBelow14': '当前 macOS 版本低于 14，已自动切换为仅客户端窗口内模式。',
      'fallback.nativeUnavailable': '当前环境无可用原生伴侣，已自动切换为仅客户端窗口内模式。',
      'error.saveFailed': '配置保存失败，请重试。',
    }

    var en = {
      title: 'Desktop Pet',
      interact: 'Interact', shop: 'Shop', dress: 'Outfits', settings: 'Settings', stamina: 'Stamina',
      hunger: 'Hunger', cleanliness: 'Clean', care: 'Care',
      vibrantBadge: '✨ Vibrant +20%', hungryBadge: 'Hungry', dirtyBadge: 'Needs bath',
      shopOutfits: 'Permanent Outfits', shopFood: 'Tasty Food', shopCare: 'Care Supplies',
      foodBag: 'Food', careBag: 'Care Supplies', noStockHint: 'Restock in shop',
      coins: ' coins', feed: 'Feed', owned: 'Owned', buy: 'Buy', low: 'Need', stock: 'Stock',
      head: 'Head', eyes: 'Eyes', neck: 'Neck', takeOff: 'Remove', clear: 'Remove all',
      empty: 'Visit the shop', earnings: 'Earned', work: 'Base', tokens: 'Agent',
      earnRules: 'On Duty +1 coin / 5m (12/h) · DSH +1 / 10k weighted tokens (max 5/step) · Orca +1 / 100k tokens (max 8/poll) or +1 / 60s activity · +20% when hunger & clean ≥70',
      devTitle: 'Dev Sandbox',
      devBackedUp: 'Real save backed up; restore anytime',
      devAddCoins: '+500 coins',
      devUnlockAll: 'Unlock outfits',
      devAddFood: '+3 all supplies',
      devLowCare: 'Low care (20)',
      devRefillCare: 'Refill vitals (100)',
      devResetPet: 'Reset pet',
      devExitRestore: 'Exit & restore save',
      devExitKeep: 'Exit (keep data)',
      trigger: 'Pet',
      close: 'Close desktop pet panel',
      'section.mode': 'Mode',
      'section.coat': 'Pet character',
      'section.scale': 'Size',
      'section.scope': 'Range',
      'mode.work': 'On Duty',
      'mode.play': 'Play',
      'mode.paused': 'Paused',
      'coat.black': 'Black cat',
      'coat.orange': 'Orange cat',
      'coat.dog': 'Brown dog',
      'coat.pug': 'Pug',
      'coat.dachshund': 'Dachshund',
      'coat.hamster': 'Syrian hamster',
      'coat.rabbit': 'Gray rabbit',
      'coat.cola': 'Silver Tabby (Cola)',
      'coat.yuanbao': 'British Blue (Yuanbao)',
      'coat.wubai': 'Silver Shaded (Wubai)',
      'scaleSmall': 'Small',
      'scaleMedium': 'Medium',
      'scaleLarge': 'Large',
      'scope.screen': 'Full screen (native)',
      'scope.window': 'Inside window only',
      'toggle.lowPower': 'Low power mode',
      'toggle.keepPointer': 'Keep system pointer',
      'toggle.soundBubble': 'Sound bubble alerts',
      'status.idle': 'Idle roaming',
      'status.thinking': 'Thinking',
      'status.streaming': 'Streaming',
      'status.tool_running': 'Running tool',
      'status.waiting_approval': 'Waiting for input',
      'status.completed': 'Completed',
      'status.error': 'Error',
      'fallback.macosBelow14': 'macOS below 14 detected; automatically using window-only mode.',
      'fallback.nativeUnavailable': 'Native companion unavailable; automatically using window-only mode.',
      'error.saveFailed': 'Could not save settings. Please try again.',
    }

    var CSS = [
      '.dsh-pet-cursor-trigger {',
      '  appearance: none;',
      '  position: relative;',
      '  display: inline-flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  gap: 6px;',
      '  height: 30px;',
      '  min-width: 30px;',
      '  padding: 0 8px;',
      '  border: 0.5px solid transparent;',
      '  border-radius: 8px;',
      '  background: transparent;',
      '  color: var(--dsw-alias-label-secondary);',
      '  font: inherit;',
      '  font-size: 13px;',
      '  line-height: 1;',
      '  cursor: pointer;',
      '  transition: background 140ms ease, color 140ms ease, border-color 140ms ease;',
      '}',
      '.dsh-pet-cursor-trigger:hover {',
      '  background: var(--dsw-alias-interactive-bg-hover);',
      '  color: var(--dsw-alias-label-primary);',
      '}',
      '.dsh-pet-cursor-trigger:focus-visible,',
      '.dsh-pet-cursor-popover button:focus-visible,',
      '.dsh-pet-cursor-popover input:focus-visible {',
      '  outline: 2px solid var(--dsw-alias-brand-primary);',
      '  outline-offset: 2px;',
      '}',
      '.dsh-pet-cursor-trigger-label {',
      '  white-space: nowrap;',
      '}',
      '.dsh-pet-cursor-dot {',
      '  display: inline-block;',
      '  width: 6px;',
      '  height: 6px;',
      '  border-radius: 50%;',
      '  background: var(--dsw-alias-state-idle-primary);',
      '  flex: none;',
      '}',
      '.dsh-pet-cursor-dot.is-thinking,',
      '.dsh-pet-cursor-dot.is-tool_running,',
      '.dsh-pet-cursor-dot.is-streaming,',
      '.dsh-pet-cursor-status.is-thinking .dsh-pet-cursor-dot,',
      '.dsh-pet-cursor-status.is-tool_running .dsh-pet-cursor-dot,',
      '.dsh-pet-cursor-status.is-streaming .dsh-pet-cursor-dot {',
      '  background: var(--dsw-alias-state-business-primary);',
      '}',
      '.dsh-pet-cursor-dot.is-waiting_approval,',
      '.dsh-pet-cursor-status.is-waiting_approval .dsh-pet-cursor-dot {',
      '  background: var(--dsw-alias-state-warn-primary);',
      '}',
      '.dsh-pet-cursor-dot.is-completed,',
      '.dsh-pet-cursor-status.is-completed .dsh-pet-cursor-dot {',
      '  background: var(--dsw-alias-state-success-primary);',
      '}',
      '.dsh-pet-cursor-dot.is-error,',
      '.dsh-pet-cursor-status.is-error .dsh-pet-cursor-dot {',
      '  background: var(--dsw-alias-state-error-primary);',
      '}',
      '.dsh-pet-cursor-popover {',
      '  position: fixed;',
      '  z-index: 1200;',
      '  box-sizing: border-box;',
      '  width: 304px;',
      '  max-width: calc(100vw - 16px);',
      '  max-height: calc(100vh - 24px);',
      '  overflow-y: auto;',
      '  padding: 12px;',
      '  border: 0.5px solid var(--dsw-alias-border-l3);',
      '  border-radius: 12px;',
      '  background: var(--dsw-alias-bg-layer-2);',
      '  color: var(--dsw-alias-label-primary);',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 10px;',
      '}',
      '.dsh-pet-cursor-wallet, .dsh-pet-cursor-tabs, .dsh-pet-cursor-row { display: flex; align-items: center; justify-content: space-between; gap: 6px; font-size: 12px; }',
      '.dsh-pet-cursor-wallet { font-variant-numeric: tabular-nums; flex-wrap: wrap; }',
      '.dsh-pet-cursor-wallet progress { height: 6px; width: 100%; accent-color: var(--dsw-alias-button-primary-fill); }',
      '.dsh-pet-cursor-vitals { width: 100%; display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 6px; }',
      '.dsh-pet-cursor-vital { display: flex; flex-direction: column; gap: 2px; font-size: 11px; color: var(--dsw-alias-label-secondary); }',
      '.dsh-pet-cursor-vital-head { display: flex; justify-content: space-between; gap: 2px; }',
      '.dsh-pet-cursor-badges { display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }',
      '.dsh-pet-cursor-care-badge { display: inline-flex; align-items: center; padding: 1px 6px; border-radius: 999px; font-size: 10.5px; font-weight: 600; border: 0.5px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-3); color: var(--dsw-alias-label-secondary); }',
      '.dsh-pet-cursor-care-badge.is-vibrant { color: var(--dsw-alias-state-success-primary); border-color: var(--dsw-alias-state-success-primary); }',
      '.dsh-pet-cursor-care-badge.is-warn { color: var(--dsw-alias-state-warn-primary); border-color: var(--dsw-alias-state-warn-primary); }',
      '.dsh-pet-cursor-shop-heading { font-size: 11.5px; font-weight: 600; color: var(--dsw-alias-label-secondary); padding-top: 4px; border-top: 0.5px solid var(--dsw-alias-border-l2); }',
      '.dsh-pet-cursor-balance { display: inline-flex; align-items: center; gap: 4px; overflow-wrap: anywhere; }',
      '.dsh-pet-cursor-balance::before { content: ""; width: 10px; height: 10px; border-radius: 50%; background: var(--dsw-alias-state-warn-primary); box-shadow: inset 0 0 0 1px var(--dsw-alias-border-l3); }',
      '.dsh-pet-cursor-delta { animation: pet-cursor-rise 1.8s ease-out forwards; }',
      '@keyframes pet-cursor-rise { 70% { opacity: 1; } to { opacity: 0; transform: translateY(-5px); } }',
      '.dsh-pet-cursor-body { overflow-y: auto; min-height: 0; display: grid; gap: 10px; padding: 2px; }',
      '.dsh-pet-cursor-row { overflow-wrap: anywhere; min-width: 0; }',
      '.dsh-pet-cursor-row > span { min-width: 0; flex: 1; }',
      '.dsh-pet-cursor-dev-badge { display: inline-flex; align-items: center; padding: 1px 5px; margin-left: 6px; border-radius: 999px; background: var(--dsw-alias-state-error-primary); color: var(--dsw-alias-label-primary-foreground); font-size: 10px; font-weight: 700; letter-spacing: 0.04em; vertical-align: middle; }',
      '.dsh-pet-cursor-dev-box { display: flex; flex-direction: column; gap: 6px; padding: 8px; border-radius: 8px; border: 0.5px dashed var(--dsw-alias-state-warn-primary); background: var(--dsw-alias-bg-layer-3); }',
      '.dsh-pet-cursor-dev-box .dsh-pet-cursor-group { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 4px; }',
      '.dsh-pet-cursor-dev-box .dsh-pet-cursor-option { padding: 4px 5px; font-size: 11px; }',
      '.dsh-pet-cursor-version { appearance: none; align-self: center; padding: 2px 6px; border: 0; background: transparent; color: var(--dsw-alias-label-tertiary); font: inherit; font-size: 11px; cursor: pointer; }',
      '.dsh-pet-cursor-version:hover:not(:disabled) { color: var(--dsw-alias-label-secondary); }',
      '.dsh-pet-cursor-row small { display: block; font-size: 11px; color: var(--dsw-alias-label-secondary); }',
      '.dsh-pet-cursor-row button { flex: none; max-width: 50%; }',
      '.dsh-pet-cursor-tabs button { flex: 1; padding: 6px 2px; }',
      '.dsh-pet-cursor-header {',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  gap: 8px;',
      '  padding-bottom: 8px;',
      '  border-bottom: 0.5px solid var(--dsw-alias-border-l2);',
      '}',
      '.dsh-pet-cursor-title-wrap {',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 2px;',
      '  min-width: 0;',
      '}',
      '.dsh-pet-cursor-title {',
      '  font-size: 14px;',
      '  font-weight: 600;',
      '  color: var(--dsw-alias-label-primary);',
      '}',
      '.dsh-pet-cursor-status {',
      '  display: inline-flex;',
      '  align-items: center;',
      '  gap: 5px;',
      '  font-size: 12px;',
      '  color: var(--dsw-alias-label-secondary);',
      '}',
      '.dsh-pet-cursor-close {',
      '  appearance: none;',
      '  width: 26px;',
      '  height: 26px;',
      '  padding: 0;',
      '  border: 0;',
      '  border-radius: 6px;',
      '  background: transparent;',
      '  color: var(--dsw-alias-label-tertiary);',
      '  font-size: 18px;',
      '  line-height: 1;',
      '  cursor: pointer;',
      '}',
      '.dsh-pet-cursor-close:hover:not(:disabled) {',
      '  background: var(--dsw-alias-interactive-bg-hover);',
      '  color: var(--dsw-alias-label-primary);',
      '}',
      '.dsh-pet-cursor-section {',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 6px;',
      '}',
      '.dsh-pet-cursor-label {',
      '  font-size: 12px;',
      '  font-weight: 500;',
      '  color: var(--dsw-alias-label-secondary);',
      '}',
      '.dsh-pet-cursor-group {',
      '  display: flex;',
      '  flex-wrap: wrap;',
      '  gap: 6px;',
      '}',
      '.dsh-pet-cursor-group.is-grid {',
      '  display: grid;',
      '  grid-template-columns: repeat(2, minmax(0, 1fr));',
      '  gap: 4px 6px;',
      '}',
      '.dsh-pet-cursor-group.is-grid .dsh-pet-cursor-option {',
      '  padding: 4px 3px;',
      '  white-space: normal;',
      '  overflow-wrap: anywhere;',
      '  font-size: 11.5px;',
      '  line-height: 1.25;',
      '  min-height: 27px;',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  text-align: center;',
      '}',
      '.dsh-pet-cursor-option {',
      '  appearance: none;',
      '  flex: 1 1 auto;',
      '  padding: 5px 8px;',
      '  border: 0.5px solid var(--dsw-alias-border-l3);',
      '  border-radius: 8px;',
      '  background: var(--dsw-alias-button-elevated-fill);',
      '  color: var(--dsw-alias-label-primary);',
      '  font: inherit;',
      '  font-size: 12px;',
      '  cursor: pointer;',
      '  transition: background 140ms ease, border-color 140ms ease, color 140ms ease;',
      '}',
      '.dsh-pet-cursor-option:hover:not(:disabled) {',
      '  background: var(--dsw-alias-button-floating-hover);',
      '}',
      '.dsh-pet-cursor-option.is-active {',
      '  border-color: var(--dsw-alias-border-selected);',
      '  background: var(--dsw-alias-button-primary-fill);',
      '  color: var(--dsw-alias-label-primary-foreground);',
      '}',
      '.dsh-pet-cursor-option.is-active:hover:not(:disabled) {',
      '  background: var(--dsw-alias-button-primary-hover);',
      '  color: var(--dsw-alias-label-primary-foreground);',
      '}',
      '.dsh-pet-cursor-option:disabled {',
      '  opacity: 0.45;',
      '  cursor: default;',
      '}',
      '.dsh-pet-cursor-toggles {',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 6px;',
      '  padding-top: 6px;',
      '  border-top: 0.5px solid var(--dsw-alias-border-l2);',
      '}',
      '.dsh-pet-cursor-toggle {',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: space-between;',
      '  gap: 8px;',
      '  font-size: 12px;',
      '  color: var(--dsw-alias-label-primary);',
      '  cursor: pointer;',
      '}',
      '.dsh-pet-cursor-toggle input {',
      '  accent-color: var(--dsw-alias-brand-primary);',
      '}',
      '.dsh-pet-cursor-notice {',
      '  margin: 0;',
      '  padding: 6px 8px;',
      '  border-radius: 8px;',
      '  border: 0.5px solid var(--dsw-alias-border-l2);',
      '  background: var(--dsw-alias-bg-layer-3);',
      '  color: var(--dsw-alias-label-secondary);',
      '  font-size: 12px;',
      '  line-height: 1.45;',
      '}',
      '.dsh-pet-cursor-error {',
      '  margin: 0;',
      '  color: var(--dsw-alias-state-error-primary);',
      '  font-size: 12px;',
      '}',
      '@media (prefers-reduced-motion: reduce) {',
      '  .dsh-pet-cursor-delta { animation: none; }',
      '  .dsh-pet-cursor-trigger,',
      '  .dsh-pet-cursor-option {',
      '    transition: none;',
      '  }',
      '}',
    ].join('\n')

    function resolveApiUrl(pathname) {
      if (typeof document !== 'undefined' && document.baseURI) {
        try {
          return new URL(pathname.replace(/^\//, ''), document.baseURI).href
        } catch {
          return pathname
        }
      }
      return pathname
    }

    function getFetchImpl() {
      var carrier = typeof globalThis !== 'undefined' && globalThis.__DSH_TRANSPORT__ && globalThis.__DSH_TRANSPORT__.fetch
      return carrier || fetch
    }

    function mountStyles() {
      if (typeof document === 'undefined' || !document.head) return function () {}
      var selector = 'style[data-plugin-css="' + PLUGIN_ID + '"]'
      var style = document.querySelector(selector)
      if (!style) {
        style = document.createElement('style')
        style.dataset.pluginCss = PLUGIN_ID
        style.dataset.owners = '0'
        style.textContent = CSS
        document.head.appendChild(style)
      }
      var nextOwners = Number(style.dataset.owners || 0) + 1
      style.dataset.owners = String(nextOwners)
      return function () {
        var remaining = Number(style.dataset.owners || 1) - 1
        style.dataset.owners = String(Math.max(0, remaining))
        if (remaining <= 0 && style.remove) style.remove()
      }
    }

    var siblingPromises = {}

    function loadSiblingScript(name) {
      var existing = globalThis.__DSH_PET_CURSOR_CLIENT__ && globalThis.__DSH_PET_CURSOR_CLIENT__[name]
      if (existing) return Promise.resolve(existing)
      if (siblingPromises[name]) return siblingPromises[name]
      var file = name === 'quickPopover' ? 'quick-popover.js' : 'in-window-stage.js'
      if (typeof document === 'undefined' || !document.head) {
        return Promise.reject(new Error('No document available to load ' + file))
      }
      var pending = new Promise(function (resolve, reject) {
        var script = document.createElement('script')
        script.async = true
        script.src = resolveApiUrl('/api/pet-cursor/client/' + file)
        script.addEventListener('load', function () {
          delete siblingPromises[name]
          if (script.remove) script.remove()
          var loaded = globalThis.__DSH_PET_CURSOR_CLIENT__ && globalThis.__DSH_PET_CURSOR_CLIENT__[name]
          if (loaded) resolve(loaded)
          else reject(new Error('Loaded ' + file + ' without registering module'))
        }, { once: true })
        script.addEventListener('error', function () {
          delete siblingPromises[name]
          if (script.remove) script.remove()
          reject(new Error('Failed to load ' + file))
        }, { once: true })
        document.head.appendChild(script)
      })
      siblingPromises[name] = pending
      return pending
    }

    function createStore() {
      var state = {
        config: {
          mode: 'work',
          scope: 'screen',
          coat: 'black',
          scale: 0.78,
          lowPower: false,
          keepPointer: false,
          soundBubble: true,
          devMode: false,
        },
        agentState: { state: 'idle', toolName: null, seq: 0, alertAcked: false },
        companionAlive: false,
        nativeSupported: true,
        fallbackReason: null,
        busy: false,
        error: false,
      }
      var listeners = new Set()
      function notify() {
        listeners.forEach(function (fn) { fn() })
      }
      return {
        getSnapshot: function () { return state },
        subscribe: function (fn) {
          listeners.add(fn)
          return function () { listeners.delete(fn) }
        },
        set: function (patch) {
          state = Object.assign({}, state, patch)
          notify()
        },
        applyServerSnapshot: function (payload) {
          if (!payload || typeof payload !== 'object') return
          var prev = state.economy
          var next = payload.economy || prev
          var diff = next && prev && next.coat === prev.coat ? next.current.coins - prev.current.coins : 0
          state = Object.assign({}, state, {
            economy: next,
            delta: diff ? { value: diff, at: Date.now() } : (next && prev && next.coat === prev.coat ? state.delta : null),
            stamina: payload.stamina == null ? state.stamina : payload.stamina,
            windowStamina: payload.config && (state.config.coat !== payload.config.coat ||
              state.config.mode !== payload.config.mode || state.config.scope !== payload.config.scope) ? 100 : state.windowStamina,
            config: payload.config || state.config,
            agentState: payload.agentState || state.agentState,
            companionAlive: Boolean(payload.companionAlive),
            nativeSupported: payload.nativeSupported !== undefined ? Boolean(payload.nativeSupported) : state.nativeSupported,
            fallbackReason: payload.fallbackReason !== undefined ? payload.fallbackReason : state.fallbackReason,
          })
          notify()
        },
      }
    }

    function consumeSseBuffer(buf, onPayload) {
      var pos = 0
      var idx = buf.indexOf('\n\n', pos)
      while (idx >= 0) {
        var block = buf.slice(pos, idx)
        pos = idx + 2
        var lines = block.split('\n')
        for (var i = 0; i < lines.length; i++) {
          var line = lines[i]
          if (line.indexOf('data:') === 0) {
            var raw = line.slice(5).trim()
            if (raw) {
              try {
                onPayload(JSON.parse(raw))
              } catch {
                // Ignore malformed SSE frame.
              }
            }
          }
        }
        idx = buf.indexOf('\n\n', pos)
      }
      return pos > 0 ? buf.slice(pos) : buf
    }

    function connectEvents(store, onSnapshot) {
      var stopped = false
      var controller = null
      var retryTimer = null
      var fetchImpl = getFetchImpl()

      function scheduleReconnect() {
        if (stopped) return
        retryTimer = setTimeout(run, 1500)
        if (typeof retryTimer?.unref === 'function') retryTimer.unref()
      }

      function run() {
        if (stopped || typeof fetchImpl !== 'function') return
        controller = typeof AbortController !== 'undefined' ? new AbortController() : null
        fetchImpl(resolveApiUrl('/api/pet-cursor/events'), {
          method: 'GET',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { Accept: 'text/event-stream' },
          signal: controller ? controller.signal : undefined,
        }).then(function (response) {
          if (!response || !response.ok || !response.body) {
            scheduleReconnect()
            return
          }
          var reader = response.body.getReader()
          var decoder = typeof TextDecoder !== 'undefined' ? new TextDecoder() : null
          var buf = ''
          function pump() {
            return reader.read().then(function (res) {
              if (stopped || res.done) {
                if (!stopped) scheduleReconnect()
                return
              }
              buf += decoder ? decoder.decode(res.value, { stream: true }) : String(res.value)
              buf = consumeSseBuffer(buf, function (payload) {
                store.applyServerSnapshot(payload)
                onSnapshot(store.getSnapshot(), payload.type === 'pet_action' ? payload.action : null)
              })
              return pump()
            })
          }
          return pump()
        }).catch(function () {
          if (!stopped) scheduleReconnect()
        })
      }

      run()
      return function () {
        stopped = true
        if (retryTimer !== null) {
          clearTimeout(retryTimer)
          retryTimer = null
        }
        if (controller) controller.abort()
      }
    }

    var inject = ['slots', 'locale']

    function apply(ctx) {
      if (typeof globalThis.__DSH_PET_CURSOR_ACTIVE_CLEANUP__ === 'function') {
        globalThis.__DSH_PET_CURSOR_ACTIVE_CLEANUP__()
      }
      var disposeLocale = ctx.locale.register(NS, { zh: zh, en: en })
      var t = ctx.locale.bind(NS)
      var disposeStyles = mountStyles()
      var store = createStore()
      var stage = null
      var stagePromise = null
      var disposed = false

      function postJson(pathname, body) {
        var fetchImpl = getFetchImpl()
        return fetchImpl(resolveApiUrl(pathname), {
          method: 'POST',
          credentials: 'same-origin',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body || {}),
        })
      }

      function updateConfig(patch, isShop) {
        store.set({ busy: true, error: false })
        return postJson(isShop ? '/api/pet-cursor/economy' : '/api/pet-cursor/config', patch)
          .then(function (response) {
            if (!response.ok) throw new Error('HTTP ' + response.status)
            return response.json()
          })
          .then(function (payload) {
            store.applyServerSnapshot(payload)
            store.set({ busy: false, error: false })
            ensureStage(store.getSnapshot())
          })
          .catch(function () {
            store.set({ busy: false, error: true })
          })
      }

      function ackAlert(seq) {
        void postJson('/api/pet-cursor/ack', { seq: seq }).catch(function () {})
      }

      function stageConfig(snap) {
        var p = snap.economy && snap.economy.pets[snap.config.coat]
        var cur = snap.economy && snap.economy.coat === snap.config.coat ? snap.economy.current : null
        return Object.assign({}, snap.config, {
          equipped: p ? p.equipped : {},
          care: cur && cur.care ? cur.care : null,
        })
      }

      function ensureStage(snap, action) {
        if (disposed) return
        var wantWindow = snap.config.scope === 'window' && snap.config.mode !== 'paused'
        if (!wantWindow) {
          if (stage) {
            void stage.applyConfig(stageConfig(snap)).catch(function () {})
            stage.applyAgentState(snap.agentState)
          }
          return
        }
        if (stage) {
          void stage.applyConfig(stageConfig(snap)).then(function () {
            if (stage && action) stage.applyAction(action)
          }).catch(function () {})
          stage.applyAgentState(snap.agentState)
          return
        }
        if (stagePromise) {
          if (action) void stagePromise.then(function () { if (stage) stage.applyAction(action) })
          return
        }
        stagePromise = loadSiblingScript('inWindowStage').then(function (mod) {
          stagePromise = null
          if (disposed) return
          var latest = store.getSnapshot()
          if (latest.config.scope !== 'window' || latest.config.mode === 'paused') return
          if (!stage) {
            stage = mod.createInWindowStage({
              assetBase: '/api/pet-cursor/assets',
              onAckAlert: ackAlert,
              onStamina: function (value) { store.set({ windowStamina: value }) },
            })
          }
          stage.applyAgentState(latest.agentState)
          return stage.applyConfig(stageConfig(latest)).then(function () {
            if (stage && action) stage.applyAction(action)
          })
        }).catch(function () {
          stagePromise = null
        })
      }

      var disconnectSse = connectEvents(store, ensureStage)

      function FooterSlotWrapper(ownerProps) {
        var modState = React.useState(function () {
          return (globalThis.__DSH_PET_CURSOR_CLIENT__ && globalThis.__DSH_PET_CURSOR_CLIENT__.quickPopover) || null
        })
        var quickMod = modState[0]
        var setQuickMod = modState[1]

        React.useEffect(function () {
          if (quickMod) return undefined
          var active = true
          void loadSiblingScript('quickPopover').then(function (mod) {
            if (active) setQuickMod(mod)
          }).catch(function () {})
          return function () { active = false }
        }, [quickMod])

        var built = React.useMemo(function () {
          return quickMod ? quickMod.createQuickPopover({ React: React, ReactDOM: ReactDOM }) : null
        }, [quickMod])

        if (!built) {
          return React.createElement(
            'button',
            {
              type: 'button',
              className: 'dsh-pet-cursor-trigger' + (ownerProps.wide ? ' is-wide' : ''),
              'aria-label': t('trigger'),
              disabled: true,
            },
            t('trigger')
          )
        }
        return React.createElement(built.CatCursorFooterAction, {
          wide: ownerProps.wide,
          t: t,
          store: store,
          onUpdateConfig: updateConfig,
          onEconomy: function (action) { return updateConfig(action, true) },
        })
      }

      function registerSlot() {
        return ctx.slots.register({
          name: 'sidebar.footer.action',
          id: PLUGIN_ID,
          order: 50,
          locale: NS,
        }, FooterSlotWrapper)
      }

      var disposeSlot = typeof ctx.slots.inject === 'function'
        ? ctx.slots.inject('sidebar.footer.action', registerSlot)
        : registerSlot()

      function cleanup() {
        if (disposed) return
        disposed = true
        stagePromise = null
        disconnectSse()
        if (stage) {
          stage.dispose()
          stage = null
        }
        if (typeof disposeSlot === 'function') disposeSlot()
        if (typeof disposeLocale === 'function') disposeLocale()
        disposeStyles()
        if (globalThis.__DSH_PET_CURSOR_ACTIVE_CLEANUP__ === cleanup) {
          delete globalThis.__DSH_PET_CURSOR_ACTIVE_CLEANUP__
        }
      }

      globalThis.__DSH_PET_CURSOR_ACTIVE_CLEANUP__ = cleanup

      if (typeof ctx.effect === 'function') {
        ctx.effect(function () { return cleanup }, 'pet-cursor: client lifecycle')
      } else if (typeof ctx.on === 'function') {
        ctx.on('dispose', cleanup)
      }

      return cleanup
    }

    return {
      inject: inject,
      apply: apply,
      NS: NS,
      zh: zh,
      en: en,
      CSS: CSS,
      mountStyles: mountStyles,
      createStore: createStore,
      consumeSseBuffer: consumeSseBuffer,
    }
  },
})
