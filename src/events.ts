import type {
  AnalyticsEvent,
  AnalyticsPayload,
  IVLabsPlayer,
  LiveSyncEvent,
  LiveSyncStatusEvent,
} from '@interactive-video-labs/core';

export const ANALYTICS_EVENTS: AnalyticsEvent[] = [
  'PLAYER_LOADED',
  'VIDEO_STARTED',
  'VIDEO_PAUSED',
  'VIDEO_ENDED',
  'CUE_TRIGGERED',
  'INTERACTION_COMPLETED',
  'ERROR',
];

export interface PlayerEventCallbacks {
  onAnalyticsEvent: (event: AnalyticsEvent, payload?: AnalyticsPayload) => void;
  onLiveSyncEvent: (event: LiveSyncEvent) => void;
  onLiveSyncStatus: (status: LiveSyncStatusEvent) => void;
}

export function registerPlayerEventListeners(
  player: IVLabsPlayer,
  callbacks: PlayerEventCallbacks,
): Array<() => void> {
  ANALYTICS_EVENTS.forEach((event) => {
    player.on(event, (payload?: AnalyticsPayload) => {
      callbacks.onAnalyticsEvent(event, payload);
    });
  });

  return [
    player.onLiveSyncEvent(callbacks.onLiveSyncEvent),
    player.onLiveSyncStatus(callbacks.onLiveSyncStatus),
  ];
}
