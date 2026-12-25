import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  Injectable,
  inject,
  makeEnvironmentProviders,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { Title, provideClientHydration, withNoHttpTransferCache } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy, provideRouter } from '@angular/router';
import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';
import { PRIME_NG_CONFIG, PrimeNG, PrimeNGConfigType } from 'primeng/config';
import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { API_BASE_URL, authInterceptor, errorInterceptor } from './core/api';

const PointDaPizzaPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '{orange.50}',
      100: '{orange.100}',
      200: '{orange.200}',
      300: '{orange.300}',
      400: '{orange.400}',
      500: '#F58220',
      600: '#C2410C',
      700: '{orange.700}',
      800: '{orange.800}',
      900: '{orange.900}',
      950: '{orange.950}',
    },
  },
});

const primeNgConfig: PrimeNGConfigType = {
  ripple: true,
  theme: {
    preset: PointDaPizzaPreset,
    options: {
      darkModeSelector: '[data-theme="dark"]',
    },
  },
};

@Injectable({ providedIn: 'root' })
class PdpTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    const tituloRota = this.buildTitle(snapshot);
    this.title.setTitle(tituloRota || 'Point da Pizza');
  }
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    { provide: TitleStrategy, useClass: PdpTitleStrategy },
    { provide: API_BASE_URL, useFactory: () => environment.API_BASE_URL },
    provideHttpClient(withFetch(), withInterceptors([authInterceptor, errorInterceptor])),
    provideClientHydration(withNoHttpTransferCache()),
    makeEnvironmentProviders([
      { provide: PRIME_NG_CONFIG, useValue: primeNgConfig },
      provideAppInitializer(() => {
        const primeNg = inject(PrimeNG);
        primeNg.setConfig(primeNgConfig);
        primeNg._setVerified(true);
      }),
    ]),
  ],
};
