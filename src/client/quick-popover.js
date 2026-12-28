(function (G) {
  'use strict'

  var COAT_OPTIONS = ['black', 'orange', 'dog', 'pug', 'dachshund', 'hamster', 'rabbit', 'cola', 'yuanbao']
  var MODE_OPTIONS = ['work', 'play', 'paused']
  var SCALE_OPTIONS = [0.55, 0.78, 1.16]
  var SCOPE_OPTIONS = ['screen', 'window']

  function scaleKey(scale) {
    if (Math.abs(scale - 0.55) < 0.01) return 'scaleSmall'
    if (Math.abs(scale - 1.16) < 0.01) return 'scaleLarge'
    return 'scaleMedium'
  }

  function coatKey(coat) {
    return 'coat.' + coat
  }

  function modeKey(mode) {
    return 'mode.' + mode
  }

  function scopeKey(scope) {
    return 'scope.' + scope
  }

  function statusKey(state) {
    return 'status.' + state
  }

  function createQuickPopover(deps) {
    var React = deps.React
    var ReactDOM = deps.ReactDOM || null
    var h = React.createElement

    function CatGlyph() {
      return h(
        'svg',
        {
          className: 'dsh-pet-cursor-icon',
          width: 16,
          height: 16,
          viewBox: '0 0 24 24',
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.75,
          strokeLinecap: 'round',
          strokeLinejoin: 'round',
          'aria-hidden': 'true',
        },
        h('path', { d: 'M5 10V5.2c0-.45.52-.7.87-.42L9.2 7.5h5.6l3.33-2.72c.35-.28.87-.03.87.42V10' }),
        h('path', { d: 'M5 10c0 4.8 3.1 8.5 7 8.5s7-3.7 7-8.5' }),
        h('circle', { cx: 9.5, cy: 12, r: 0.9, fill: 'currentColor', stroke: 'none' }),
        h('circle', { cx: 14.5, cy: 12, r: 0.9, fill: 'currentColor', stroke: 'none' }),
        h('path', { d: 'M10.8 14.4c.7.55 1.7.55 2.4 0' })
      )
    }

    function SegmentedGroup(props) {
      return h(
        'div',
        { className: 'dsh-pet-cursor-section' },
        h('div', { className: 'dsh-pet-cursor-label' }, props.label),
        h(
          'div',
          {
            className: 'dsh-pet-cursor-group' + (props.grid ? (props.options.length > 8 ? ' is-grid is-grid-3' : ' is-grid') : ''),
            role: 'group',
            'aria-label': props.label,
          },
          props.options.map(function (opt) {
            var active = props.value === opt.value
            return h(
              'button',
              {
                key: String(opt.value),
                type: 'button',
                className: 'dsh-pet-cursor-option' + (active ? ' is-active' : ''),
                'aria-pressed': active,
                disabled: Boolean(props.disabled || opt.disabled),
                title: opt.title || undefined,
                'data-testid': props.testIdPrefix ? props.testIdPrefix + '-' + String(opt.value) : undefined,
                onClick: function () {
                  if (!props.disabled && !opt.disabled) props.onSelect(opt.value)
                },
              },
              opt.label
            )
          })
        )
      )
    }

    function ToggleRow(props) {
      return h(
        'label',
        { className: 'dsh-pet-cursor-toggle' },
        h('span', { className: 'dsh-pet-cursor-toggle-text' }, props.label),
        h('input', {
          type: 'checkbox',
          role: 'switch',
          checked: Boolean(props.checked),
          disabled: Boolean(props.disabled),
          'data-testid': props.testId,
          onChange: function (event) {
            props.onChange(Boolean(event.target.checked))
          },
        })
      )
    }

    function QuickPopoverPanel(props) {
      var t = props.t
      var snap = props.snapshot
      var config = snap.config
      var agentState = snap.agentState || { state: 'idle' }
      var nativeSupported = snap.nativeSupported !== false
      var fallbackReason = snap.fallbackReason || null
      var busy = Boolean(props.busy)
      var onPatch = props.onPatch
      var dialogId = props.dialogId

      var statusName = agentState.state || 'idle'
      var fallbackText = fallbackReason === 'macos_below_14'
        ? t('fallback.macosBelow14')
        : t('fallback.nativeUnavailable')

      return h(
        'div',
        {
          id: dialogId,
          ref: props.panelRef,
          className: 'dsh-pet-cursor-popover',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-label': t('title'),
          'aria-busy': busy,
          style: props.style,
        },
        h(
          'div',
          { className: 'dsh-pet-cursor-header' },
          h(
            'div',
            { className: 'dsh-pet-cursor-title-wrap' },
            h('span', { className: 'dsh-pet-cursor-title' }, t('title')),
            h(
              'span',
              {
                className: 'dsh-pet-cursor-status is-' + statusName,
                role: 'status',
                'aria-live': 'polite',
                'data-testid': 'pet-cursor-status',
              },
              h('span', { className: 'dsh-pet-cursor-dot', 'aria-hidden': 'true' }),
              t(statusKey(statusName))
            )
          ),
          h(
            'button',
            {
              type: 'button',
              className: 'dsh-pet-cursor-close',
              'aria-label': t('close'),
              disabled: busy,
              onClick: props.onClose,
            },
            '×'
          )
        ),
        props.error
          ? h('p', { className: 'dsh-pet-cursor-error', role: 'alert' }, t('error.saveFailed'))
          : null,
        h(SegmentedGroup, {
          label: t('section.mode'),
          value: config.mode,
          disabled: busy,
          testIdPrefix: 'pet-cursor-mode',
          options: MODE_OPTIONS.map(function (mode) {
            return { value: mode, label: t(modeKey(mode)) }
          }),
          onSelect: function (mode) { onPatch({ mode: mode }) },
        }),
        h(SegmentedGroup, {
          label: t('section.coat'),
          value: config.coat,
          disabled: busy,
          grid: true,
          testIdPrefix: 'pet-cursor-coat',
          options: COAT_OPTIONS.map(function (coat) {
            return { value: coat, label: t(coatKey(coat)) }
          }),
          onSelect: function (coat) { onPatch({ coat: coat }) },
        }),
        h(SegmentedGroup, {
          label: t('section.scale'),
          value: config.scale,
          disabled: busy,
          testIdPrefix: 'pet-cursor-scale',
          options: SCALE_OPTIONS.map(function (scale) {
            return { value: scale, label: t(scaleKey(scale)) }
          }),
          onSelect: function (scale) { onPatch({ scale: scale }) },
        }),
        h(SegmentedGroup, {
          label: t('section.scope'),
          value: config.scope,
          disabled: busy,
          testIdPrefix: 'pet-cursor-scope',
          options: SCOPE_OPTIONS.map(function (scope) {
            var disabled = scope === 'screen' && !nativeSupported
            return {
              value: scope,
              label: t(scopeKey(scope)),
              disabled: disabled,
              title: disabled ? fallbackText : undefined,
            }
          }),
          onSelect: function (scope) { onPatch({ scope: scope }) },
        }),
        !nativeSupported
          ? h('p', { className: 'dsh-pet-cursor-notice', 'data-testid': 'pet-cursor-fallback-notice' }, fallbackText)
          : null,
        h(
          'div',
          { className: 'dsh-pet-cursor-toggles' },
          h(ToggleRow, {
            label: t('toggle.lowPower'),
            checked: config.lowPower,
            disabled: busy,
            testId: 'pet-cursor-lowPower',
            onChange: function (val) { onPatch({ lowPower: val }) },
          }),
          h(ToggleRow, {
            label: t('toggle.keepPointer'),
            checked: config.keepPointer,
            disabled: busy,
            testId: 'pet-cursor-keepPointer',
            onChange: function (val) { onPatch({ keepPointer: val }) },
          }),
          h(ToggleRow, {
            label: t('toggle.soundBubble'),
            checked: config.soundBubble,
            disabled: busy,
            testId: 'pet-cursor-soundBubble',
            onChange: function (val) { onPatch({ soundBubble: val }) },
          })
        )
      )
    }

    function CatCursorFooterAction(props) {
      var wide = Boolean(props.wide)
      var t = props.t
      var store = props.store
      var onUpdateConfig = props.onUpdateConfig
      var snapshot = React.useSyncExternalStore(
        store.subscribe,
        store.getSnapshot,
        store.getSnapshot
      )

      var openState = React.useState(false)
      var open = openState[0]
      var setOpen = openState[1]

      var posState = React.useState({ left: 12, bottom: 56 })
      var position = posState[0]
      var setPosition = posState[1]

      var triggerRef = React.useRef(null)
      var panelRef = React.useRef(null)
      var dialogId = React.useId ? React.useId() : 'dsh-pet-cursor-dialog'

      var close = React.useCallback(function (restoreFocus) {
        if (store.getSnapshot().busy) return
        setOpen(false)
        if (restoreFocus && triggerRef.current && triggerRef.current.focus) {
          triggerRef.current.focus()
        }
      }, [store])

      React.useEffect(function () {
        if (!open || typeof document === 'undefined') return undefined
        function onPointerDown(event) {
          if (store.getSnapshot().busy) return
          var target = event.target
          if (triggerRef.current && triggerRef.current.contains && triggerRef.current.contains(target)) return
          if (panelRef.current && panelRef.current.contains && panelRef.current.contains(target)) return
          close(false)
        }
        function onKeyDown(event) {
          if (event.key === 'Escape') {
            if (store.getSnapshot().busy) return
            event.preventDefault()
            event.stopPropagation()
            close(true)
            return
          }
          if (event.key === 'Tab' && panelRef.current && panelRef.current.querySelectorAll) {
            var focusables = Array.prototype.slice.call(
              panelRef.current.querySelectorAll('button:not(:disabled), input:not(:disabled), [tabindex]:not([tabindex="-1"])')
            )
            if (focusables.length === 0) return
            var first = focusables[0]
            var last = focusables[focusables.length - 1]
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault()
              last.focus()
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault()
              first.focus()
            }
          }
        }
        document.addEventListener('pointerdown', onPointerDown, true)
        document.addEventListener('keydown', onKeyDown, true)
        return function () {
          document.removeEventListener('pointerdown', onPointerDown, true)
          document.removeEventListener('keydown', onKeyDown, true)
        }
      }, [open, close, store])

      React.useEffect(function () {
        if (!open || typeof window === 'undefined') return undefined
        function place() {
          var rect = triggerRef.current && triggerRef.current.getBoundingClientRect
            ? triggerRef.current.getBoundingClientRect()
            : { left: 12, top: window.innerHeight - 56, bottom: window.innerHeight - 20 }
          var left = Math.max(8, Math.min(rect.left, (window.innerWidth || 1280) - 316))
          var bottom = Math.max(12, (window.innerHeight || 800) - rect.top + 8)
          setPosition({ left: left, bottom: bottom })
        }
        place()
        window.addEventListener('resize', place)
        return function () { window.removeEventListener('resize', place) }
      }, [open])

      var agentName = (snapshot.agentState && snapshot.agentState.state) || 'idle'
      var triggerLabel = t('trigger') + ' · ' + t(statusKey(agentName))

      var panel = open
        ? h(QuickPopoverPanel, {
            t: t,
            snapshot: snapshot,
            busy: snapshot.busy,
            error: snapshot.error,
            dialogId: dialogId,
            panelRef: panelRef,
            style: { left: position.left + 'px', bottom: position.bottom + 'px' },
            onClose: function () { close(true) },
            onPatch: function (patch) { onUpdateConfig(patch) },
          })
        : null

      var renderedPanel = panel && ReactDOM && typeof ReactDOM.createPortal === 'function' && typeof document !== 'undefined' && document.body
        ? ReactDOM.createPortal(panel, document.body)
        : panel

      return h(
        React.Fragment,
        null,
        h(
          'button',
          {
            ref: triggerRef,
            type: 'button',
            className: 'dsh-pet-cursor-trigger' + (wide ? ' is-wide' : ''),
            'aria-label': triggerLabel,
            title: wide ? undefined : triggerLabel,
            'aria-haspopup': 'dialog',
            'aria-expanded': open,
            'aria-controls': open ? dialogId : undefined,
            'data-testid': 'pet-cursor-trigger',
            onClick: function () {
              if (open) close(false)
              else setOpen(true)
            },
          },
          h(CatGlyph, null),
          wide ? h('span', { className: 'dsh-pet-cursor-trigger-label' }, t('trigger')) : null,
          h('span', {
            className: 'dsh-pet-cursor-dot is-' + agentName,
            'aria-hidden': 'true',
          })
        ),
        renderedPanel
      )
    }

    return {
      COAT_OPTIONS: COAT_OPTIONS,
      MODE_OPTIONS: MODE_OPTIONS,
      SCALE_OPTIONS: SCALE_OPTIONS,
      SCOPE_OPTIONS: SCOPE_OPTIONS,
      QuickPopoverPanel: QuickPopoverPanel,
      CatCursorFooterAction: CatCursorFooterAction,
    }
  }

  var api = {
    COAT_OPTIONS: COAT_OPTIONS,
    MODE_OPTIONS: MODE_OPTIONS,
    SCALE_OPTIONS: SCALE_OPTIONS,
    SCOPE_OPTIONS: SCOPE_OPTIONS,
    createQuickPopover: createQuickPopover,
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api
  }
  G.__DSH_PET_CURSOR_CLIENT__ = G.__DSH_PET_CURSOR_CLIENT__ || {}
  G.__DSH_PET_CURSOR_CLIENT__.quickPopover = api
})(typeof globalThis !== 'undefined' ? globalThis : window)
