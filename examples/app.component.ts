import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import {
  InteractiveVideoComponent,
  type AnalyticsEvent,
  type AnalyticsPayload,
  type CdnCandidate,
  type CuePoint,
  type MediaRequestContext,
  type MediaRequestOverride,
  type PlayerConfig,
  type ProtectionConfig,
  type ProtectionEvent,
  type StreamTokenRefreshContext,
  type StreamTokenRefreshResult,
  type Translations,
} from '../dist';

const PLAYER_CONFIG_URL = 'https://interactive-video-labs.github.io/data/ivlabs-player-config.json';

type LocaleTranslationsMap = Record<string, Translations>;

interface RemotePlayerConfig extends Omit<Partial<PlayerConfig>, 'translations'> {
  videoUrl?: string;
  cues?: CuePoint[];
  translations?: Translations | LocaleTranslationsMap;
  protection?: ProtectionConfig;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [InteractiveVideoComponent],
  template: `
    <main>
      <h1>Interactive Video Example (Remote Config)</h1>

      @if (loading()) {
        <p>Loading player configuration...</p>
      }

      @if (error(); as errorMessage) {
        <p role="alert">{{ errorMessage }}</p>
      }

      @if (!loading() && !error() && config(); as playerConfig) {
        @if (playerConfig.videoUrl; as videoUrl) {
          <iv-interactive-video
            [videoUrl]="videoUrl"
            [cues]="playerConfig.cues"
            [translations]="activeTranslations()"
            [autoplay]="playerConfig.autoplay ?? false"
            [loop]="playerConfig.loop ?? false"
            [locale]="playerConfig.locale ?? 'en'"
            [protection]="protectionConfig()"
            (analyticsEvent)="onAnalyticsEvent($event)"
          />
          @if (lastProtectionEvent(); as event) {
            <p>Last protection event: {{ event.type }}</p>
          }
        } @else {
          <p role="alert">The remote configuration does not contain a video URL.</p>
        }
      }
    </main>
  `,
})
export class AppComponent implements OnInit {
  private readonly http = inject(HttpClient);

  readonly config = signal<RemotePlayerConfig | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly lastProtectionEvent = signal<ProtectionEvent | null>(null);

  readonly protectionConfig = computed<ProtectionConfig | undefined>(() => {
    const current = this.config();
    const baseProtection = current?.protection;

    if (!current?.videoUrl && !baseProtection) {
      return undefined;
    }

    const fallbackUrls: CdnCandidate[] = baseProtection?.fallbackUrls ?? [];

    return {
      ...baseProtection,
      prefetchLeadMs: baseProtection?.prefetchLeadMs ?? 15_000,
      cdnCooldownMs: baseProtection?.cdnCooldownMs ?? 30_000,
      maxUnauthorizedRetries: baseProtection?.maxUnauthorizedRetries ?? 2,
      fallbackUrls,
      onStreamTokenExpiring: (context) => this.onStreamTokenExpiring(context),
      resolveMediaRequest: (context) => this.resolveMediaRequest(context),
      onProtectionEvent: (event) => this.onProtectionEvent(event),
    };
  });

  readonly activeTranslations = computed<Translations | undefined>(() => {
    const current = this.config();
    const raw = current?.translations;

    if (!raw) {
      return undefined;
    }

    const locale = current?.locale ?? 'en';
    const candidate = (raw as LocaleTranslationsMap)[locale];

    // If a translation object exists for the selected locale,
    // use it. Otherwise, treat the value as a flat translation object.
    if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
      return candidate;
    }

    return raw as Translations;
  });

  async ngOnInit(): Promise<void> {
    try {
      const response = await firstValueFrom(this.http.get<RemotePlayerConfig>(PLAYER_CONFIG_URL));

      if (!response?.videoUrl) {
        throw new Error('The remote configuration is missing a valid videoUrl.');
      }

      this.config.set(response);
    } catch (err: unknown) {
      this.error.set(err instanceof Error ? err.message : 'Unable to load player configuration.');
    } finally {
      this.loading.set(false);
    }
  }

  onAnalyticsEvent(event: [event: AnalyticsEvent, payload?: AnalyticsPayload]): void {
    const [eventName, payload] = event;

    console.log('Analytics Event:', eventName, payload);
  }

  private async onStreamTokenExpiring(
    context: StreamTokenRefreshContext,
  ): Promise<StreamTokenRefreshResult> {
    console.log('Stream token refresh requested:', context.reason, context);

    // In production, call your backend to mint a fresh signed URL and optional fallback CDNs.
    return {
      signedUrl: context.videoUrl,
      fallbackUrls: this.config()?.protection?.fallbackUrls,
    };
  }

  private resolveMediaRequest(context: MediaRequestContext): MediaRequestOverride | void {
    // In production, return custom headers, credentials, or a rewritten URL per request.
    console.debug('Resolving media request:', context.kind, context.url, context.attempt);
  }

  private onProtectionEvent(event: ProtectionEvent): void {
    console.log('Protection Event:', event.type, event.detail);
    this.lastProtectionEvent.set(event);
  }
}
