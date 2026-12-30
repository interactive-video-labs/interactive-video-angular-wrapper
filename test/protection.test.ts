import { ChangeDetectorRef, NgZone } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { InteractiveVideoComponent } from '../src/index';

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
});
