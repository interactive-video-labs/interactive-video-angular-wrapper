import { ChangeDetectorRef, NgZone, SimpleChange } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  InteractiveVideoComponent,
  type CdnCandidate,
  type MediaRequestContext,
  type MediaRequestKind,
  type MediaRequestOverride,
  type PlayerProtectionConfig,
  type ProtectionConfig,
  type ProtectionEvent,
  type ProtectionEventType,
  type RefreshReason,
  type StreamTokenRefreshContext,
  type StreamTokenRefreshResult,
} from '../src/index';

describe('InteractiveVideoComponent protection', () => {
  let component: InteractiveVideoComponent;

  beforeEach(() => {
    vi.useFakeTimers();
    document.body.innerHTML = '';
    const zone = new NgZone({});
    const changeDetector = new (class extends ChangeDetectorRef {
      markForCheck(): void {}
      detach(): void {}
      detectChanges(): void {}
      checkNoChanges(): void {}
      reattach(): void {}
    })();

    component = new InteractiveVideoComponent(zone, changeDetector);
    component.videoUrl = 'https://example.com/lesson.mp4';
    document.body.appendChild(
      Object.assign(document.createElement('div'), { id: component.playerTargetId }),
    );
  });

  afterEach(() => {
    component.ngOnDestroy();
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  it('renders and cleans up the watermark, and invokes the stream-token refresh hook', async () => {
    const expiresAt = Date.now() + 50;
    const onStreamTokenExpiring = vi.fn(async () => 'https://example.com/lesson-refreshed.mp4');
    component.protection = {
      preventContextMenu: true,
      disableDownloadAttribute: true,
      disablePictureInPicture: true,
      blockSaveShortcut: true,
      watermark: { enabled: true, text: 'viewer-1042', opacity: 0.15 },
      expiresAt,
      refreshBeforeExpiryMs: 0,
      onStreamTokenExpiring,
    };

    component.ngAfterViewInit();
    await vi.advanceTimersByTimeAsync(0);

    const container = document.getElementById(component.playerTargetId);
    const video = container?.querySelector<HTMLVideoElement & { controlsList?: DOMTokenList }>(
      'video',
    );
    const watermark = container?.querySelector<HTMLElement>('.ivl-player-watermark');
    expect(video).not.toBeNull();
    expect(String(video?.controlsList)).toBe('nodownload');
    expect(video?.disablePictureInPicture).toBe(true);
    expect(watermark?.textContent).toBe('viewer-1042');
    expect(watermark?.style.opacity).toBe('0.15');

    video!.load = vi.fn();
    await vi.advanceTimersByTimeAsync(50);
    expect(onStreamTokenExpiring).toHaveBeenCalledWith(
      expect.objectContaining({
        videoUrl: 'https://example.com/lesson.mp4',
        expiresAt,
        reason: 'expiring',
        currentTime: 0,
      }),
    );

    const protectedEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    video?.dispatchEvent(protectedEvent);
    expect(protectedEvent.defaultPrevented).toBe(true);

    component.ngOnDestroy();
    expect(container?.querySelector('.ivl-player-container')).toBeNull();
    const unprotectedEvent = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    video?.dispatchEvent(unprotectedEvent);
    expect(unprotectedEvent.defaultPrevented).toBe(false);
  });

  it('does not recreate the player when only protection hook references change, and calls the latest hook', async () => {
    const expiresAt = Date.now() + 50;
    const firstRefresh = vi.fn(async (): Promise<StreamTokenRefreshResult> => ({
      signedUrl: 'https://cdn-1.example.com/first.mp4',
    }));
    const secondRefresh = vi.fn(async (): Promise<StreamTokenRefreshResult> => ({
      signedUrl: 'https://cdn-2.example.com/second.mp4',
    }));
    const firstResolveMedia = vi.fn((context: MediaRequestContext): MediaRequestOverride => ({
      url: context.url,
    }));
    const secondResolveMedia = vi.fn((context: MediaRequestContext): MediaRequestOverride => ({
      url: context.url,
    }));
    const firstProtectionEvent = vi.fn<(event: ProtectionEvent) => void>();
    const secondProtectionEvent = vi.fn<(event: ProtectionEvent) => void>();

    const fallbackUrls: CdnCandidate[] = [
      { id: 'cdn-b', url: 'https://cdn-b.example.com/lesson.mp4', expiresAt: expiresAt + 1000 },
    ];

    const initialProtection: ProtectionConfig = {
      preventContextMenu: true,
      watermark: { enabled: true, text: 'viewer-1042', opacity: 0.15 },
      expiresAt,
      refreshBeforeExpiryMs: 0,
      prefetchLeadMs: 10,
      cdnCooldownMs: 5000,
      maxUnauthorizedRetries: 2,
      fallbackUrls,
      onStreamTokenExpiring: firstRefresh,
      resolveMediaRequest: firstResolveMedia,
      onProtectionEvent: firstProtectionEvent,
    };

    // Compile-time assertions for exported alias and union types
    const _sameType: PlayerProtectionConfig = initialProtection;
    const _reason: RefreshReason = 'prefetch';
    const _kind: MediaRequestKind = 'media';
    const _eventType: ProtectionEventType = 'cdn_failover';
    expect(_sameType.fallbackUrls).toEqual(fallbackUrls);
    expect(_reason).toBe('prefetch');
    expect(_kind).toBe('media');
    expect(_eventType).toBe('cdn_failover');

    component.protection = initialProtection;
    component.ngAfterViewInit();
    await vi.advanceTimersByTimeAsync(0);

    const initialPlayer = component.player;
    expect(initialPlayer).not.toBeNull();
    const destroySpy = vi.spyOn(initialPlayer!, 'destroy');

    const updatedProtection: ProtectionConfig = {
      ...initialProtection,
      fallbackUrls: fallbackUrls.map((item) => ({ ...item })),
      onStreamTokenExpiring: secondRefresh,
      resolveMediaRequest: secondResolveMedia,
      onProtectionEvent: secondProtectionEvent,
    };

    component.protection = updatedProtection;
    component.ngOnChanges({
      protection: new SimpleChange(initialProtection, updatedProtection, false),
    });

    expect(destroySpy).not.toHaveBeenCalled();
    expect(component.player).toBe(initialPlayer);

    const container = document.getElementById(component.playerTargetId);
    const video = container?.querySelector<HTMLVideoElement>('video');
    video!.load = vi.fn();

    await vi.advanceTimersByTimeAsync(50);
    expect(firstRefresh).not.toHaveBeenCalled();
    expect(secondRefresh).toHaveBeenCalledWith(
      expect.objectContaining<Partial<StreamTokenRefreshContext>>({
        videoUrl: 'https://example.com/lesson.mp4',
        expiresAt,
      }),
    );
  });

  it('recreates the player when structural protection options change and tears down cleanly', async () => {
    const initialProtection: PlayerProtectionConfig = {
      watermark: { enabled: true, text: 'viewer-a', opacity: 0.2 },
      fallbackUrls: [{ id: 'cdn-1', url: 'https://cdn-1.example.com/lesson.mp4' }],
      cdnCooldownMs: 3000,
      maxUnauthorizedRetries: 1,
    };

    component.protection = initialProtection;
    component.ngAfterViewInit();
    await vi.advanceTimersByTimeAsync(0);

    const firstPlayer = component.player;
    expect(firstPlayer).not.toBeNull();
    const firstDestroySpy = vi.spyOn(firstPlayer!, 'destroy');

    const updatedProtection: PlayerProtectionConfig = {
      ...initialProtection,
      fallbackUrls: [{ id: 'cdn-2', url: 'https://cdn-2.example.com/lesson.mp4' }],
    };

    component.protection = updatedProtection;
    component.ngOnChanges({
      protection: new SimpleChange(initialProtection, updatedProtection, false),
    });

    expect(firstDestroySpy).toHaveBeenCalledTimes(1);
    expect(component.player).not.toBeNull();
    expect(component.player).not.toBe(firstPlayer);

    const secondPlayer = component.player;
    const secondDestroySpy = vi.spyOn(secondPlayer!, 'destroy');

    component.ngOnDestroy();
    expect(secondDestroySpy).toHaveBeenCalledTimes(1);
    expect(component.player).toBeNull();
  });
});
