import { defineCheck } from 'orca/testing'

export default defineCheck({
  idle: {
    storage: {
      _checkMode: true,
      config: {
        mode: 'work',
        scope: 'screen',
        coat: 'black',
        scale: 0.78,
        lowPower: false,
        keepPointer: false,
        soundBubble: true,
      },
    },
    results: {
      'agent.listSessions': { sessions: [], truncated: false },
      'workspace.list': {
        workspaces: [],
        truncated: false,
      },
    },
  },
  busy: {
    storage: {
      _checkMode: true,
      config: {
        mode: 'work',
        scope: 'screen',
        coat: 'yuanbao',
        scale: 0.78,
        lowPower: false,
        keepPointer: false,
        soundBubble: true,
      },
    },
    results: {
      'agent.listSessions': { sessions: [], truncated: false },
      'workspace.list': {
        workspaces: [
          {
            id: 'ws-local-1',
            kind: 'worktree',
            name: 'pet-cursor',
            path: '/tmp/pet-cursor',
            branch: 'main',
            hostId: 'local',
            status: {
              state: 'permission',
              unread: true,
              terminalCount: 2,
              lastActivityAt: 1000,
            },
          },
        ],
        truncated: false,
      },
      'agents.list': {
        agents: [
          {
            terminalId: 't-1',
            title: 'Agent',
            agent: 'claude',
            state: 'blocked',
            stateStartedAt: 1000,
          },
        ],
      },
    },
    events: [
      {
        event: 'agent.status.changed',
        payload: {
          workspaceId: 'ws-local-1',
          paneKey: 'pane-1',
          terminalId: 't-1',
          state: 'blocked',
          receivedAt: 1000,
        },
      },
    ],
  },
  playDualHost: {
    storage: {
      _checkMode: true,
      config: {
        mode: 'play',
        scope: 'screen',
        coat: 'cola',
        scale: 1.16,
        lowPower: true,
        keepPointer: false,
        soundBubble: true,
      },
      _checkHosts: [
        {
          hostId: 'dsh:4242',
          hostKind: 'dsh',
          scope: 'screen',
          state: 'idle',
          activeCount: 0,
          isLeader: false,
        },
      ],
    },
    results: {
      'agent.listSessions': { sessions: [], truncated: false },
      'workspace.list': {
        workspaces: [],
        truncated: false,
      },
    },
  },
  paused: {
    storage: {
      _checkMode: true,
      config: {
        mode: 'paused',
        scope: 'screen',
        coat: 'rabbit',
        scale: 0.55,
        lowPower: false,
        keepPointer: true,
        soundBubble: false,
      },
    },
    results: {
      'agent.listSessions': { sessions: [], truncated: false },
      'workspace.list': {
        workspaces: [],
        truncated: false,
      },
    },
  },
})
