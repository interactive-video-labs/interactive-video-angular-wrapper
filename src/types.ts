import type {
  AnalyticsEvent,
  AnalyticsPayload,
  LiveSyncEvent,
  PlayerProtectionConfig,
} from '@interactive-video-labs/core';

export type RoomStatePayload = Extract<LiveSyncEvent, { type: 'room:state' }>['payload'];
export type PlaybackSyncPayload = Extract<LiveSyncEvent, { type: 'playback:sync' }>['payload'];
export type PollTallyPayload = Extract<LiveSyncEvent, { type: 'poll:tally' }>['payload'];
export type AnalyticsUpdatePayload = Extract<
  LiveSyncEvent,
  { type: 'analytics:updated' }
>['payload'];
export type CueTriggeredPayload = Extract<LiveSyncEvent, { type: 'cue:triggered' }>['payload'];
export type NodeEnteredPayload = Extract<LiveSyncEvent, { type: 'node:entered' }>['payload'];
export type PresenceUpdatePayload = Extract<LiveSyncEvent, { type: 'presence:update' }>['payload'];

export type AnalyticsEventTuple = [event: AnalyticsEvent, payload?: AnalyticsPayload];

export type ProtectionConfig = PlayerProtectionConfig;

export {
  IVLabsPlayer,
  RemoteApiDecisionAdapter,
  WebSocketSyncTransport,
  type PlayerConfig,
  type CuePoint,
  type Translations,
  type AnalyticsEvent,
  type AnalyticsPayload,
  type Decision,
  type DecisionAdapter,
  type LivePlaybackSync,
  type LiveRoomState,
  type LiveSyncAdapter,
  type LiveSyncClientMessage,
  type LiveSyncConfig,
  type LiveSyncEvent,
  type LiveSyncRole,
  type LiveSyncStatus,
  type LiveSyncStatusEvent,
  type PlayerProtectionConfig,
  type PlaybackProgress,
  type CdnCandidate,
  type RefreshReason,
  type StreamTokenRefreshContext,
  type StreamTokenRefreshResult,
  type MediaRequestKind,
  type MediaRequestContext,
  type MediaRequestOverride,
  type ProtectionEventType,
  type ProtectionEvent,
  type RemoteApiDecisionAdapterOptions,
  type RemoteApiSyncEvent,
  type RemoteApiSyncOperation,
  type WebSocketSyncTransportOptions,
} from '@interactive-video-labs/core';
