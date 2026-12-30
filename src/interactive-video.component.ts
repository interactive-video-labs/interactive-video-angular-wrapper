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
  NgZone,
} from '@angular/core';
import { NgIf } from '@angular/common';

import {
  IVLabsPlayer,
  type PlayerConfig,
  type CuePoint,
  type Translations,
  type DecisionAdapter,
  type LiveSyncConfig,
  type LiveSyncStatusEvent,
  type PlayerProtectionConfig,
} from '@interactive-video-labs/core';

import { registerPlayerEventListeners } from './events';

import type {
  AnalyticsEventTuple,
  AnalyticsUpdatePayload,
  CueTriggeredPayload,
  NodeEnteredPayload,
  PlaybackSyncPayload,
  PollTallyPayload,
  PresenceUpdatePayload,
  RoomStatePayload,
} from './types';

/**
 * A standalone Angular component that wraps IVLabsPlayer
 * to provide interactive video capabilities.
 */
@Component({
  selector: 'iv-interactive-video',
  standalone: true,
  imports: [NgIf],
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
  @Input({ required: true }) videoUrl!: string;

  @Input() cues?: CuePoint[];

  @Input() translations?: Translations;

  @Input() autoplay = false;

  @Input() loop = false;

  @Input() locale = 'en';

  @Input() targetElementId?: string;

  @Input() liveSync?: LiveSyncConfig;

  @Input() decisionAdapter?: DecisionAdapter;

  @Input() decisionAdapterType?: PlayerConfig['decisionAdapterType'];

  @Input() protection?: PlayerProtectionConfig;

  @Output() analyticsEvent = new EventEmitter<AnalyticsEventTuple>();
  @Output() roomStateChange = new EventEmitter<RoomStatePayload>();
  @Output() playbackSync = new EventEmitter<PlaybackSyncPayload>();
  @Output() pollTally = new EventEmitter<PollTallyPayload>();
  @Output() analyticsUpdate = new EventEmitter<AnalyticsUpdatePayload>();
  @Output() cueTriggered = new EventEmitter<CueTriggeredPayload>();
  @Output() nodeEntered = new EventEmitter<NodeEnteredPayload>();
  @Output() presenceUpdate = new EventEmitter<PresenceUpdatePayload>();
  @Output() syncStateChange = new EventEmitter<LiveSyncStatusEvent>();

  @ViewChild('playerContainer')
  playerContainer?: ElementRef<HTMLDivElement>;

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
    if (!this.player) {
      return;
    }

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
      return;
    }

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

  ngAfterViewInit(): void {
    this.initializationTimer = setTimeout(() => this.initializePlayer(), 0);
  }

  ngOnDestroy(): void {
    if (this.initializationTimer) {
      clearTimeout(this.initializationTimer);
    }

    this.destroyPlayer();
  }

  /**
   * Applies the most recent room snapshot immediately.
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
      return;
    }

    const targetId = this.targetElementId || this.playerTargetId;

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

      this.liveSyncUnsubscribers = registerPlayerEventListeners(this.player, {
        onAnalyticsEvent: (event, payload) => {
          const tuple: AnalyticsEventTuple = [event, payload];

          this.emitInAngular(this.analyticsEvent, tuple);
        },

        onLiveSyncEvent: (event) => {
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
        },

        onLiveSyncStatus: (status) => {
          this.emitInAngular(this.syncStateChange, status);
        },
      });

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
