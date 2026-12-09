import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnDestroy,
  AfterViewInit,
  OnChanges,
  SimpleChanges,
  ViewChild,
  ElementRef,
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  NgModule,
  NgZone,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  IVLabsPlayer,
  type PlayerConfig,
  type CuePoint,
  type Translations,
  type AnalyticsEvent,
  type AnalyticsPayload,
  type DecisionAdapter,
  type LiveSyncConfig,
  type LiveSyncEvent,
  type LiveSyncStatusEvent,
  type PlayerProtectionConfig,
} from '@interactive-video-labs/core';

/**
 * A standalone Angular component that wraps the IVLabsPlayer to provide interactive video capabilities.
 * It handles the lifecycle of the player, including initialization, updates, and destruction.
 */
@Component({
  selector: 'iv-interactive-video',
  standalone: true,
  template: `
    <div
      *ngIf="!targetElementId"
      #playerContainer
      [id]="playerTargetId"
      style="width: 100%; height: auto;"
      data-testid="interactive-video-container"
    ></div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InteractiveVideoComponent implements AfterViewInit, OnDestroy, OnChanges {
  /**
   * The URL of the video to be loaded.
   */
  @Input({ required: true }) videoUrl!: string;

  /**
   * An array of cue points for interactive events.
   */
  @Input() cues?: CuePoint[];

  /**
   * An object containing translations for the player.
   */
  @Input() translations?: Translations;

  /**
   * Whether the video should start playing automatically.
   */
  @Input() autoplay: boolean = false;

  /**
   * Whether the video should loop.
   */
  @Input() loop: boolean = false;

  /**
   * The locale to be used for the player.
   */
  @Input() locale: string = 'en';

  /**
   * The ID of an external HTML element where the player will be mounted.
   * If provided, the component will not render its own container div.
   */
  @Input() targetElementId?: string;

  /**
   * Optional live-session synchronization configuration.
   */
  @Input() liveSync?: LiveSyncConfig;

  /**
   * Optional persistence adapter for interaction decisions.
   */
  @Input() decisionAdapter?: DecisionAdapter;

  /**
   * Selects a built-in decision adapter when no custom adapter is provided.
   */
  @Input() decisionAdapterType?: PlayerConfig['decisionAdapterType'];

  /**
   * Optional client-side playback deterrents and signed-stream token refresh configuration.
   */
  @Input() protection?: PlayerProtectionConfig;

  /**
   * Emits analytics events from the player.
   * The payload is a tuple containing the event name and the associated data.
   */
  @Output() analyticsEvent = new EventEmitter<
    [event: AnalyticsEvent, payload?: AnalyticsPayload]
  >();

  @Output() roomStateChange = new EventEmitter<
    Extract<LiveSyncEvent, { type: 'room:state' }>['payload']
  >();

  @Output() playbackSync = new EventEmitter<
    Extract<LiveSyncEvent, { type: 'playback:sync' }>['payload']
  >();

  @Output() pollTally = new EventEmitter<
    Extract<LiveSyncEvent, { type: 'poll:tally' }>['payload']
  >();

  @Output() analyticsUpdate = new EventEmitter<
    Extract<LiveSyncEvent, { type: 'analytics:updated' }>['payload']
  >();

  @Output() cueTriggered = new EventEmitter<
    Extract<LiveSyncEvent, { type: 'cue:triggered' }>['payload']
  >();

  @Output() nodeEntered = new EventEmitter<
    Extract<LiveSyncEvent, { type: 'node:entered' }>['payload']
  >();

  @Output() presenceUpdate = new EventEmitter<
    Extract<LiveSyncEvent, { type: 'presence:update' }>['payload']
  >();

  @Output() syncStateChange = new EventEmitter<LiveSyncStatusEvent>();

  @ViewChild('playerContainer') playerContainer?: ElementRef<HTMLDivElement>;

  public player: IVLabsPlayer | null = null;
  public playerTargetId: string;
  private initializationTimer?: ReturnType<typeof setTimeout>;
  private liveSyncUnsubscribers: Array<() => void> = [];
  private playerContainerElement?: HTMLElement;

  constructor(
    private readonly ngZone: NgZone,
    private readonly changeDetectorRef: ChangeDetectorRef,
  ) {
    this.playerTargetId =
      this.targetElementId || `ivlabs-player-${Math.random().toString(36).substring(2, 9)}`;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (this.player) {
      const shouldReinitialize =
        changes['videoUrl'] ||
        changes['autoplay'] ||
        changes['loop'] ||
        changes['liveSync'] ||
        changes['decisionAdapter'] ||
        changes['decisionAdapterType'] ||
        changes['protection'];

      if (shouldReinitialize) {
        this.destroyPlayer();
        this.initializePlayer();
      } else {
        if (changes['cues'] && changes['cues'].currentValue) {
          this.player.loadCues(changes['cues'].currentValue);
        }
        if (changes['translations'] && changes['translations'].currentValue) {
          this.player.loadTranslations(this.locale, changes['translations'].currentValue);
        }
        if (changes['locale'] && changes['locale'].currentValue) {
          this.player.setLocale(changes['locale'].currentValue);
        }
      }
    }
  }

  ngAfterViewInit(): void {
    // Use a timeout to ensure the view is fully initialized and the target element is in the DOM.
    this.initializationTimer = setTimeout(() => this.initializePlayer(), 0);
  }

  ngOnDestroy(): void {
    if (this.initializationTimer) {
      clearTimeout(this.initializationTimer);
    }
    this.destroyPlayer();
  }

  /**
   * Applies the most recent room snapshot immediately, even when drift is within tolerance.
   */
  syncToLive(): void {
    this.player?.syncToLive();
  }

  private destroyPlayer(): void {
    this.liveSyncUnsubscribers.forEach((unsubscribe) => unsubscribe());
    this.liveSyncUnsubscribers = [];
    if (this.player) {
      this.player.destroy();
      this.player = null;
      this.playerContainerElement?.remove();
      this.playerContainerElement = undefined;
    }
  }

  private emitInAngular<T>(emitter: EventEmitter<T>, value: T): void {
    this.ngZone.run(() => {
      emitter.emit(value);
      this.changeDetectorRef.markForCheck();
    });
  }

  private initializePlayer(): void {
    if (this.player) {
      return; // Already initialized
    }

    const targetId = this.targetElementId || this.playerTargetId;

    // Ensure the target element exists in the DOM.
    const targetElement = document.getElementById(targetId);
    if (!targetElement) {
      console.error(`IVLabsPlayer target element with ID '${targetId}' not found.`);
      return;
    }

    const playerConfig: PlayerConfig = {
      videoUrl: this.videoUrl,
      autoplay: this.autoplay,
      loop: this.loop,
      locale: this.locale,
      liveSync: this.liveSync,
      decisionAdapter: this.decisionAdapter,
      decisionAdapterType: this.decisionAdapterType,
      protection: this.protection,
    };

    try {
      this.player = new IVLabsPlayer(targetId, playerConfig);
      this.playerContainerElement =
        targetElement.querySelector('.ivl-player-container') ?? undefined;

      const eventsToRegister: AnalyticsEvent[] = [
        'PLAYER_LOADED',
        'VIDEO_STARTED',
        'VIDEO_PAUSED',
        'VIDEO_ENDED',
        'CUE_TRIGGERED',
        'INTERACTION_COMPLETED',
        'ERROR',
      ];
      eventsToRegister.forEach((event) => {
        this.player?.on(event, (payload?: AnalyticsPayload) => {
          this.emitInAngular(this.analyticsEvent, [event, payload]);
        });
      });

      this.liveSyncUnsubscribers.push(
        this.player.onLiveSyncEvent((event) => {
          switch (event.type) {
            case 'room:state':
              this.emitInAngular(this.roomStateChange, event.payload);
              break;
            case 'playback:sync':
              this.emitInAngular(this.playbackSync, event.payload);
              break;
            case 'poll:tally':
              this.emitInAngular(this.pollTally, event.payload);
              break;
            case 'analytics:updated':
              this.emitInAngular(this.analyticsUpdate, event.payload);
              break;
            case 'cue:triggered':
              this.emitInAngular(this.cueTriggered, event.payload);
              break;
            case 'node:entered':
              this.emitInAngular(this.nodeEntered, event.payload);
              break;
            case 'presence:update':
              this.emitInAngular(this.presenceUpdate, event.payload);
              break;
          }
        }),
        this.player.onLiveSyncStatus((status) => this.emitInAngular(this.syncStateChange, status)),
      );

      if (this.cues) {
        this.player.loadCues(this.cues);
      }

      if (this.translations) {
        this.player.loadTranslations(this.locale, this.translations);
      }
    } catch (error) {
      console.error('Error initializing IVLabsPlayer:', error);
    }
  }
}

/**
 * @deprecated This module is deprecated. Import `InteractiveVideoComponent` directly as it is a standalone component.
 * A module for the InteractiveVideoComponent for non-standalone usage.
 */
@NgModule({
  imports: [CommonModule, InteractiveVideoComponent],
  exports: [InteractiveVideoComponent],
})
export class InteractiveVideoModule {
  // Module for the InteractiveVideoComponent for non-standalone usage.
  constructor() {}
}

// For backwards compatibility and to expose the component directly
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
  type RemoteApiDecisionAdapterOptions,
  type RemoteApiSyncEvent,
  type RemoteApiSyncOperation,
  type StreamTokenRefreshResult,
  type WebSocketSyncTransportOptions,
} from '@interactive-video-labs/core';

export type ProtectionConfig = PlayerProtectionConfig;
