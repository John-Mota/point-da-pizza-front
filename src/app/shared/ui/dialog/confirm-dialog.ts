import { CdkTrapFocus } from '@angular/cdk/a11y';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  HostListener,
  PLATFORM_ID,
  effect,
  inject,
  untracked,
  viewChild,
} from '@angular/core';
import { DialogService } from '../../../core/dialog';

@Component({
  selector: 'pdp-confirm-dialog',
  standalone: true,
  imports: [CdkTrapFocus],
  templateUrl: './confirm-dialog.html',
  styleUrl: './confirm-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PdpConfirmDialog {
  protected readonly dialogService = inject(DialogService);
  private readonly document = inject(DOCUMENT);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly isBrowser = isPlatformBrowser(this.platformId);

  private readonly cancelBtnRef = viewChild<ElementRef<HTMLButtonElement>>('cancelBtn');
  private elementoFocoAnterior: HTMLElement | null = null;

  constructor() {
    effect(() => {
      const aberto = this.dialogService.aberto();
      untracked(() => {
        if (!this.isBrowser) {
          return;
        }
        if (aberto) {
          this.elementoFocoAnterior = this.document.activeElement as HTMLElement | null;
          queueMicrotask(() => {
            this.cancelBtnRef()?.nativeElement.focus();
          });
        } else if (this.elementoFocoAnterior) {
          const destino = this.elementoFocoAnterior;
          this.elementoFocoAnterior = null;
          queueMicrotask(() => {
            destino.focus?.();
          });
        }
      });
    });
  }

  @HostListener('document:keydown.escape', ['$event'])
  aoPressionarEscape(event: Event): void {
    if (!this.dialogService.aberto()) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    this.dialogService.responder(false);
  }
}
