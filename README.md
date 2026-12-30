# @interactive-video-labs/angular

<p align="center">
  <img src="https://interactive-video-labs.github.io/img/logo.svg" width="200px" alt="Interactive Video Labs Logo" />
</p>
<p align="center">
  <img src="https://img.shields.io/npm/v/@interactive-video-labs/angular" alt="NPM Version" />
  <img src="https://img.shields.io/npm/l/@interactive-video-labs/angular" alt="NPM License" />
  <img src="https://img.shields.io/npm/d18m/@interactive-video-labs/angular?style=flat-square" alt="NPM Downloads" />
  <a href="https://github.com/interactive-video-labs/interactive-video-angular-wrapper/actions">
    <img src="https://github.com/interactive-video-labs/interactive-video-angular-wrapper/actions/workflows/release.yml/badge.svg" alt="Build Status" />
  </a>
  <a href="CODE_OF_CONDUCT.md">
    <img src="https://img.shields.io/badge/code_of_conduct-enforced-blue.svg" alt="Code of Conduct Enforced" />
  </a>
  <a href="SECURITY.md">
    <img src="https://img.shields.io/badge/security-policy-blue.svg" alt="Security Policy" />
  </a>
  <a href="https://github.com/interactive-video-labs/interactive-video-angular-wrapper/stargazers">
    <img src="https://img.shields.io/github/stars/interactive-video-labs/interactive-video-angular-wrapper?style=social" alt="GitHub Stars" />
  </a>
  <a href="https://github.com/interactive-video-labs/interactive-video-angular-wrapper/issues">
    <img src="https://img.shields.io/github/issues/interactive-video-labs/interactive-video-angular-wrapper" alt="Open Issues" />
  </a>
  <a href="https://github.com/interactive-video-labs/interactive-video-angular-wrapper/commits">
    <img src="https://img.shields.io/github/last-commit/interactive-video-labs/interactive-video-angular-wrapper" alt="Last Commit" />
  </a>
</p>

Welcome to `@interactive-video-labs/angular` — a lightweight Angular wrapper around the `@interactive-video-labs/core` engine for cue-driven interactive video experiences.

This wrapper enables seamless integration of interactive video players into Angular applications using idiomatic Angular components and bindings, while staying close to the underlying core engine API.

---

## Table of Contents

- [@interactive-video-labs/angular](#interactive-video-labsangular)
  - [Table of Contents](#table-of-contents)
  - [Installation](#installation)
  - [Usage](#usage)
    - [Basic Usage](#basic-usage)
    - [With Cue Points](#with-cue-points)
    - [With Translations](#with-translations)
    - [With Analytics Events](#with-analytics-events)
    - [With Live Session Sync](#with-live-session-sync)
    - [With Playback Protection](#with-playback-protection)
    - [Mounting to an External Element](#mounting-to-an-external-element)
  - [API Reference](#api-reference)
    - [Inputs](#inputs)
    - [Outputs](#outputs)
  - [Development](#development)
  - [Security](#security)
  - [Contributing](#contributing)
  - [License](#license)

## Installation

YouTo install the package, use your preferred package manager:

```bash
# Using pnpm
pnpm add @interactive-video-labs/angular @interactive-video-labs/core

# Using npm
npm install @interactive-video-labs/angular @interactive-video-labs/core

# Using yarn
yarn add @interactive-video-labs/angular @interactive-video-labs/core
```

## Usage

Import `InteractiveVideoComponent` into your Angular component's `imports` array:

```typescript
import { InteractiveVideoComponent } from '@interactive-video-labs/angular';

@Component({
  selector: 'app-my-component',
  standalone: true,
  imports: [InteractiveVideoComponent],
  template: ` <iv-interactive-video videoUrl="your-video-url.mp4"></iv-interactive-video> `,
})
export class MyComponent {}
```

### Basic Usage

```html
<iv-interactive-video videoUrl="https://example.com/your-video.mp4"></iv-interactive-video>
```

### With Cue Points

```typescript
import { Component } from '@angular/core';
import { InteractiveVideoComponent, CuePoint } from '@interactive-video-labs/angular';

@Component({
  selector: 'app-cue-point-example',
  standalone: true,
  imports: [InteractiveVideoComponent],
  template: `
    <iv-interactive-video
      videoUrl="https://example.com/video-with-cues.mp4"
      [cues]="myCues"
    ></iv-interactive-video>
  `,
})
export class CuePointExampleComponent {
  myCues: CuePoint[] = [
    { time: 5, type: 'text', value: 'Hello at 5 seconds!' },
    { time: 10, type: 'image', value: 'https://example.com/image.png' },
  ];
}
```

### With Translations

```typescript
import { Component } from '@angular/core';
import { InteractiveVideoComponent, Translations } from '@interactive-video-labs/angular';

@Component({
  selector: 'app-translation-example',
  standalone: true,
  imports: [InteractiveVideoComponent],
  template: `
    <iv-interactive-video
      videoUrl="https://example.com/video.mp4"
      locale="es"
      [translations]="spanishTranslations"
    ></iv-interactive-video>
  `,
})
export class TranslationExampleComponent {
  spanishTranslations: Translations = {
    play: 'Reproducir',
    pause: 'Pausar',
    // ... other translations
  };
}
```

### With Analytics Events

```typescript
import { Component } from '@angular/core';
import {
  InteractiveVideoComponent,
  AnalyticsEvent,
  AnalyticsPayload,
} from '@interactive-video-labs/angular';

@Component({
  selector: 'app-analytics-example',
  standalone: true,
  imports: [InteractiveVideoComponent],
  template: `
    <iv-interactive-video
      videoUrl="https://example.com/video.mp4"
      (analyticsEvent)="handleAnalytics($event)"
    ></iv-interactive-video>
  `,
})
export class AnalyticsExampleComponent {
  handleAnalytics(event: [event: AnalyticsEvent, payload?: AnalyticsPayload]): void {
    const [eventName, payload] = event;
    console.log(`Analytics Event: ${eventName}`, payload);
    // Send to your analytics service
  }
}
```

### With Live Session Sync

Pass a core live-sync configuration and decision persistence adapter to the player. The
wrapper emits typed live-session events and provides `syncToLive()` for recovery. Use
`decisionAdapterType="localStorage"` or `"memory"` for a built-in adapter, or provide a
custom adapter such as `RemoteApiDecisionAdapter`:

```typescript
import { Component } from '@angular/core';
import {
  InteractiveVideoComponent,
  RemoteApiDecisionAdapter,
  WebSocketSyncTransport,
  type LiveSyncConfig,
  type LiveSyncEvent,
  type LiveSyncStatusEvent,
} from '@interactive-video-labs/angular';
import type { LiveRoomState } from '@interactive-video-labs/angular';

type LivePayload<T extends LiveSyncEvent['type']> = Extract<LiveSyncEvent, { type: T }>['payload'];

@Component({
  selector: 'app-live-session',
  standalone: true,
  imports: [InteractiveVideoComponent],
  template: `
    <iv-interactive-video
      videoUrl="https://example.com/session.mp4"
      [liveSync]="liveSync"
      [decisionAdapter]="decisionAdapter"
      (roomStateChange)="onRoomState($event)"
      (playbackSync)="onPlaybackSync($event)"
      (pollTally)="onPollTally($event)"
      (analyticsUpdate)="onAnalyticsUpdate($event)"
      (cueTriggered)="onCueTriggered($event)"
      (nodeEntered)="onNodeEntered($event)"
      (presenceUpdate)="onPresenceUpdate($event)"
      (syncStateChange)="onSyncState($event)"
    ></iv-interactive-video>
  `,
})
export class LiveSessionComponent {
  liveSync: LiveSyncConfig = {
    adapter: new WebSocketSyncTransport({
      url: 'wss://live.example.com/sessions',
      roomId: 'workshop-123',
      clientId: 'student-456',
    }),
    role: 'participant',
    driftToleranceSeconds: 0.75,
  };

  decisionAdapter = new RemoteApiDecisionAdapter({
    baseUrl: 'https://api.example.com',
    sessionId: 'workshop-123',
    userId: 'student-456',
  });

  onRoomState(state: LiveRoomState): void {
    console.log('Room hydrated:', state);
  }

  onPlaybackSync(sync: LivePayload<'playback:sync'>): void {
    console.log('Playback synchronized:', sync);
  }

  onPollTally(tally: LivePayload<'poll:tally'>): void {
    console.log('Poll tally:', tally);
  }

  onAnalyticsUpdate(update: LivePayload<'analytics:updated'>): void {
    console.log('Live analytics:', update);
  }

  onCueTriggered(cue: LivePayload<'cue:triggered'>): void {
    console.log('Cue triggered:', cue);
  }

  onNodeEntered(node: LivePayload<'node:entered'>): void {
    console.log('Node entered:', node);
  }

  onPresenceUpdate(presence: LivePayload<'presence:update'>): void {
    console.log('Presence changed:', presence);
  }

  onSyncState(status: LiveSyncStatusEvent): void {
    console.log('Sync status:', status);
  }
}
```

Call the component API from a template reference for manual recovery:

```html
<iv-interactive-video #player videoUrl="https://example.com/session.mp4" [liveSync]="liveSync">
</iv-interactive-video>
<button type="button" (click)="player.syncToLive()">Sync to Live</button>
```

`IVLabsPlayer.destroy()` disconnects the configured transport when the component is
destroyed. Replacing `liveSync` or `decisionAdapter` reinitializes the player; changing
unrelated display inputs does not.

### With Playback Protection

Pass the core `ProtectionConfig` through the `protection` input to enable client-side deterrents,
signed-stream pre-refresh, multi-CDN failover, `401`/`403` recovery, and media request hooks:

```typescript
import { Component } from '@angular/core';
import {
  InteractiveVideoComponent,
  type CdnCandidate,
  type MediaRequestContext,
  type MediaRequestOverride,
  type ProtectionConfig,
  type ProtectionEvent,
  type StreamTokenRefreshContext,
  type StreamTokenRefreshResult,
} from '@interactive-video-labs/angular';

@Component({
  selector: 'app-protected-lesson',
  standalone: true,
  imports: [InteractiveVideoComponent],
  template: `
    <iv-interactive-video [videoUrl]="videoUrl" [protection]="protection"></iv-interactive-video>
  `,
})
export class ProtectedLessonComponent {
  videoUrl = 'https://cdn-primary.example.com/streams/lesson-1/master.m3u8?token=initial';

  fallbackUrls: CdnCandidate[] = [
    { id: 'cdn-backup', url: 'https://cdn-backup.example.com/streams/lesson-1/master.m3u8' },
  ];

  protection: ProtectionConfig = {
    preventContextMenu: true,
    disableDownloadAttribute: true,
    disablePictureInPicture: true,
    blockSaveShortcut: true,
    watermark: {
      enabled: true,
      text: 'user_1042 • session_89a',
      opacity: 0.15,
    },
    expiresAt: Date.now() + 5 * 60 * 1000,
    refreshBeforeExpiryMs: 30_000,
    prefetchLeadMs: 15_000,
    fallbackUrls: this.fallbackUrls,
    cdnCooldownMs: 30_000,
    maxUnauthorizedRetries: 2,
    onStreamTokenExpiring: async (
      context: StreamTokenRefreshContext,
    ): Promise<StreamTokenRefreshResult> => {
      const response = await fetch('/api/ivl/stream-token', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reason: context.reason, failedUrl: context.failedUrl }),
      });
      const { signedUrl, expiresAt, fallbackUrls } = await response.json();
      return { signedUrl, expiresAt, fallbackUrls };
    },
    resolveMediaRequest: (context: MediaRequestContext): MediaRequestOverride | void => {
      return {
        url: context.url,
        credentials: 'include',
      };
    },
    onProtectionEvent: (event: ProtectionEvent): void => {
      console.log('Protection event:', event.type, event.detail);
    },
  };
}
```

`ProtectionConfig` is also exported as `PlayerProtectionConfig` to match the core API, along with
`CdnCandidate`, `RefreshReason`, `StreamTokenRefreshContext`, `StreamTokenRefreshResult`,
`MediaRequestKind`, `MediaRequestContext`, `MediaRequestOverride`, `ProtectionEventType`, and
`ProtectionEvent`.

Token refresh requires `expiresAt`; callbacks may return a new signed URL string or an object
containing `signedUrl`, optional `expiresAt`, and optional `fallbackUrls`. Updating only callback
references (`onStreamTokenExpiring`, `resolveMediaRequest`, `onProtectionEvent`) delegates to the
latest function without destroying and recreating `IVLabsPlayer`. Changing structural protection
options (or adding/removing a hook) reinitializes the player.

These browser-side controls are deterrents, not DRM: they cannot prevent screen recording or
guarantee that media cannot be extracted. Enforce access on the server by issuing short-lived,
authorized signed URLs and validating each token when serving the stream.

### Mounting to an External Element

You can mount the player to an existing HTML element by providing its ID to the `targetElementId` input.

```html
<div id="my-custom-player-container" style="width: 100%; height: 400px;"></div>
<iv-interactive-video
  videoUrl="https://example.com/video.mp4"
  targetElementId="my-custom-player-container"
></iv-interactive-video>
```

## API Reference

### Inputs

| Name                  | Type                                  | Description                                                          | Default     | Required |
| :-------------------- | :------------------------------------ | :------------------------------------------------------------------- | :---------- | :------- |
| `videoUrl`            | `string`                              | The URL of the video to be loaded.                                   | `undefined` | Yes      |
| `cues`                | `CuePoint[]`                          | An array of cue points for interactive events.                       | `undefined` | No       |
| `translations`        | `Translations`                        | An object containing translations for the player.                    | `undefined` | No       |
| `autoplay`            | `boolean`                             | Whether the video should start playing automatically.                | `false`     | No       |
| `loop`                | `boolean`                             | Whether the video should loop.                                       | `false`     | No       |
| `locale`              | `string`                              | The locale to be used for the player.                                | `'en'`      | No       |
| `targetElementId`     | `string`                              | The ID of an external HTML element where the player will be mounted. | `undefined` | No       |
| `liveSync`            | `LiveSyncConfig`                      | Optional live-session adapter, role, and drift configuration.        | `undefined` | No       |
| `decisionAdapter`     | `DecisionAdapter`                     | Optional decision persistence adapter.                               | `undefined` | No       |
| `decisionAdapterType` | `PlayerConfig['decisionAdapterType']` | Built-in persistence adapter (`'memory'` or `'localStorage'`).       | `undefined` | No       |
| `protection`          | `ProtectionConfig`                    | Client-side playback deterrents and signed-stream token refresh.     | `undefined` | No       |

### Outputs

| Name                                                                                                               | Type                                                                | Description                              |
| :----------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------ | :--------------------------------------- |
| `analyticsEvent`                                                                                                   | `EventEmitter<[event: AnalyticsEvent, payload?: AnalyticsPayload]>` | Emits analytics events from the player.  |
| `roomStateChange`, `playbackSync`, `pollTally`, `analyticsUpdate`, `cueTriggered`, `nodeEntered`, `presenceUpdate` | Typed event emitters                                                | Emit corresponding live-session updates. |
| `syncStateChange`                                                                                                  | `EventEmitter<LiveSyncStatusEvent>`                                 | Emits live transport connection status.  |

## Development

For detailed instructions on setting up your development environment, installing dependencies, running tests, and building the project, please refer to the [DEVELOPER.md](DEVELOPER.md) file.

## Security

Please report suspected vulnerabilities privately using the
[GitHub security advisory form](https://github.com/interactive-video-labs/interactive-video-angular-wrapper/security/advisories/new).
See [SECURITY.md](SECURITY.md) for supported versions, reporting guidance, and
security considerations.

## Contributing

We welcome contributions to `@interactive-video-labs/angular`! Please see our [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

## License

This project is licensed under the [MIT License](LICENSE).engine API.

---
