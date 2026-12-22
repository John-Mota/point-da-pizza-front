import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PdpConfirmDialog } from './shared/ui/dialog/confirm-dialog';
import { PdpToastContainer } from './shared/ui/toast/toast-container';

@Component({
  imports: [RouterOutlet, PdpToastContainer, PdpConfirmDialog],
  selector: 'app-root',
  styleUrl: './app.scss',
  templateUrl: './app.html',
})
export class App {
  protected readonly title = signal('point-da-pizza-front');
}
