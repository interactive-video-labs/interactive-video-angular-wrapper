import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { InteractiveVideoComponent } from './interactive-video.component';

/**
 * @deprecated This module is deprecated. Import `InteractiveVideoComponent` directly as it is a standalone component.
 * A module for the InteractiveVideoComponent for non-standalone usage.
 */
@NgModule({
  imports: [CommonModule, InteractiveVideoComponent],
  exports: [InteractiveVideoComponent],
})
export class InteractiveVideoModule {}
