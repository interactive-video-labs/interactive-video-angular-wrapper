import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import {
  InteractiveVideoComponent,
  type AnalyticsEvent,
  type AnalyticsPayload,
  type CuePoint,
  type PlayerConfig,
  type PlayerProtectionConfig,
  type Translations,
} from '../dist';

const PLAYER_CONFIG_URL = 'https://interactive-video-labs.github.io/data/ivlabs-player-config.json';

type LocaleTranslationsMap = Record<string, Translations>;

interface RemotePlayerConfig extends Omit<Partial<PlayerConfig>, 'translations'> {
  videoUrl?: string;
  cues?: CuePoint[];
  translations?: Translations | LocaleTranslationsMap;
  protection?: PlayerProtectionConfig;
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
            [protection]="playerConfig.protection"
            (analyticsEvent)="onAnalyticsEvent($event)"
          />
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
}
