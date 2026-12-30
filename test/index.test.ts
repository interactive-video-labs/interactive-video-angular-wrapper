import { ChangeDetectorRef, NgZone, SimpleChange } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const coreMock = vi.hoisted(() => ({
  configs: [] as unknown[],
  liveEventListener: undefined as ((event: unknown) => void) | undefined,
  liveStatusListener: undefined as ((event: unknown) => void) | undefined,
  liveEventUnsubscribe: vi.fn(),
  liveStatusUnsubscribe: vi.fn(),
  instance: undefined as
    | {
        destroy: ReturnType<typeof vi.fn>;
        on: ReturnType<typeof vi.fn>;
        onLiveSyncEvent: ReturnType<typeof vi.fn>;
        onLiveSyncStatus: ReturnType<typeof vi.fn>;
        loadCues: ReturnType<typeof vi.fn>;
        loadTranslations: ReturnType<typeof vi.fn>;
        setLocale: ReturnType<typeof vi.fn>;
        syncToLive: ReturnType<typeof vi.fn>;
      }
    | undefined,
}));

vi.mock('@interactive-video-labs/core', () => ({
  IVLabsPlayer: class {
    destroy = vi.fn();
    on = vi.fn();
    loadCues = vi.fn();
    loadTranslations = vi.fn();
    setLocale = vi.fn();
    syncToLive = vi.fn();

    constructor(_targetId: string, config: unknown) {
      coreMock.configs.push(config);
      coreMock.instance = this;
    }

    onLiveSyncEvent = vi.fn((listener: (event: unknown) => void) => {
      coreMock.liveEventListener = listener;
      return coreMock.liveEventUnsubscribe;
    });

    onLiveSyncStatus = vi.fn((listener: (event: unknown) => void) => {
      coreMock.liveStatusListener = listener;
      return coreMock.liveStatusUnsubscribe;
    });
  },
}));

import { InteractiveVideoComponent } from '../src/index';

describe('InteractiveVideoComponent live sync', () => {
  let component: InteractiveVideoComponent;
  const markForCheckSpy = vi.fn();

  beforeEach(() => {
    vi.useFakeTimers();
    coreMock.configs.length = 0;
    coreMock.liveEventListener = undefined;
    coreMock.liveStatusListener = undefined;
    coreMock.liveEventUnsubscribe.mockClear();
    coreMock.liveStatusUnsubscribe.mockClear();
    markForCheckSpy.mockClear();

    const zone = new NgZone({});
    const changeDetector = new (class extends ChangeDetectorRef {
      markForCheck(): void {
        markForCheckSpy();
      }

      detach(): void {}
      detectChanges(): void {}
      checkNoChanges(): void {}
      reattach(): void {}
    })();
    component = new InteractiveVideoComponent(zone, changeDetector);
    component.videoUrl = 'https://example.com/video.mp4';
    document.body.appendChild(
      Object.assign(document.createElement('div'), { id: component.playerTargetId }),
    );
  });

  afterEach(() => {
    component.ngOnDestroy();
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  it('passes live sync and decision adapters through to PlayerConfig', () => {
    const liveSync = {
      adapter: { connect: vi.fn(), send: vi.fn(), disconnect: vi.fn() },
    };
    const decisionAdapter = {
      saveDecision: vi.fn(async () => {}),
      getDecisionHistory: vi.fn(async () => []),
      clearDecisionHistory: vi.fn(async () => {}),
    };
    component.liveSync = liveSync;
    component.decisionAdapter = decisionAdapter;
    component.decisionAdapterType = 'localStorage';

    component.ngAfterViewInit();
    vi.runAllTimers();

    expect(coreMock.configs[0]).toMatchObject({
      liveSync,
      decisionAdapter,
      decisionAdapterType: 'localStorage',
    });
  });

  it('emits typed live events in Angular and supports manual resync', () => {
    const roomState = vi.fn();
    const playbackSync = vi.fn();
    const pollTally = vi.fn();
    const analyticsUpdate = vi.fn();
    const cueTriggered = vi.fn();
    const nodeEntered = vi.fn();
    const presenceUpdate = vi.fn();
    const syncStatus = vi.fn();
    component.roomStateChange.subscribe(roomState);
    component.playbackSync.subscribe(playbackSync);
    component.pollTally.subscribe(pollTally);
    component.analyticsUpdate.subscribe(analyticsUpdate);
    component.cueTriggered.subscribe(cueTriggered);
    component.nodeEntered.subscribe(nodeEntered);
    component.presenceUpdate.subscribe(presenceUpdate);
    component.syncStateChange.subscribe(syncStatus);

    component.ngAfterViewInit();
    vi.runAllTimers();

    coreMock.liveEventListener?.({
      type: 'room:state',
      payload: { videoTimestamp: 12, serverTimestamp: 1000, isPlaying: true },
    });
    coreMock.liveEventListener?.({
      type: 'playback:sync',
      payload: { action: 'seek', videoTimestamp: 12, serverTimestamp: 1000, isPlaying: true },
    });
    coreMock.liveEventListener?.({
      type: 'poll:tally',
      payload: { cueId: 'poll-1', counts: { yes: 2 } },
    });
    coreMock.liveEventListener?.({ type: 'analytics:updated', payload: { data: { views: 2 } } });
    coreMock.liveEventListener?.({ type: 'cue:triggered', payload: { cueId: 'cue-1' } });
    coreMock.liveEventListener?.({ type: 'node:entered', payload: { nodeId: 'node-1' } });
    coreMock.liveEventListener?.({
      type: 'presence:update',
      payload: { participants: ['viewer-1'] },
    });
    coreMock.liveStatusListener?.({ status: 'connected' });

    expect(roomState).toHaveBeenCalledWith({
      videoTimestamp: 12,
      serverTimestamp: 1000,
      isPlaying: true,
    });
    expect(playbackSync).toHaveBeenCalledWith({
      action: 'seek',
      videoTimestamp: 12,
      serverTimestamp: 1000,
      isPlaying: true,
    });
    expect(pollTally).toHaveBeenCalledWith({ cueId: 'poll-1', counts: { yes: 2 } });
    expect(analyticsUpdate).toHaveBeenCalledWith({ data: { views: 2 } });
    expect(cueTriggered).toHaveBeenCalledWith({ cueId: 'cue-1' });
    expect(nodeEntered).toHaveBeenCalledWith({ nodeId: 'node-1' });
    expect(presenceUpdate).toHaveBeenCalledWith({ participants: ['viewer-1'] });
    expect(syncStatus).toHaveBeenCalledWith({ status: 'connected' });
    expect(markForCheckSpy).toHaveBeenCalledTimes(8);

    component.syncToLive();
    expect(coreMock.instance?.syncToLive).toHaveBeenCalledOnce();
  });

  it('only reinitializes for inputs that require a new player', () => {
    component.ngAfterViewInit();
    vi.runAllTimers();

    const initialPlayer = coreMock.instance;
    component.locale = 'fr';
    component.ngOnChanges({ locale: new SimpleChange('en', 'fr', false) });

    expect(coreMock.configs).toHaveLength(1);
    expect(initialPlayer?.setLocale).toHaveBeenCalledWith('fr');

    const decisionAdapter = {
      saveDecision: vi.fn(async () => {}),
      getDecisionHistory: vi.fn(async () => []),
      clearDecisionHistory: vi.fn(async () => {}),
    };
    component.decisionAdapter = decisionAdapter;
    component.ngOnChanges({
      decisionAdapter: new SimpleChange(undefined, decisionAdapter, false),
    });

    expect(coreMock.configs).toHaveLength(2);
    expect(initialPlayer?.destroy).toHaveBeenCalledOnce();
    expect(coreMock.configs[1]).toMatchObject({ decisionAdapter });
  });

  it('passes protection to the core player and reinitializes when protection changes', () => {
    component.ngAfterViewInit();
    vi.runAllTimers();

    const initialPlayer = coreMock.instance;
    const onStreamTokenExpiring = vi.fn();
    const protection = {
      preventContextMenu: true,
      disableDownloadAttribute: true,
      disablePictureInPicture: true,
      blockSaveShortcut: true,
      watermark: { enabled: true, text: 'viewer-1', opacity: 0.2 },
      onStreamTokenExpiring,
    };
    component.protection = protection;
    component.ngOnChanges({
      protection: new SimpleChange(undefined, protection, false),
    });

    expect(initialPlayer?.destroy).toHaveBeenCalledOnce();
    expect(coreMock.configs[1]).toMatchObject({
      protection: {
        preventContextMenu: true,
        disableDownloadAttribute: true,
        disablePictureInPicture: true,
        blockSaveShortcut: true,
        watermark: { enabled: true, text: 'viewer-1', opacity: 0.2 },
        onStreamTokenExpiring: expect.any(Function),
      },
    });
    const refreshContext = {
      videoUrl: 'https://example.com/lesson.mp4',
      reason: 'expiring' as const,
      currentTime: 0,
    };
    coreMock.configs[1].protection?.onStreamTokenExpiring?.(refreshContext);
    expect(onStreamTokenExpiring).toHaveBeenCalledWith(refreshContext);
    expect(coreMock.configs).toHaveLength(2);

    component.cues = [];
    component.ngOnChanges({ cues: new SimpleChange(undefined, [], false) });
    expect(coreMock.configs).toHaveLength(2);
  });

  it('unsubscribes from live events and destroys the player', () => {
    component.ngAfterViewInit();
    vi.runAllTimers();

    const player = coreMock.instance;
    component.ngOnDestroy();

    expect(coreMock.liveEventUnsubscribe).toHaveBeenCalledOnce();
    expect(coreMock.liveStatusUnsubscribe).toHaveBeenCalledOnce();
    expect(player?.destroy).toHaveBeenCalledOnce();
  });
});
