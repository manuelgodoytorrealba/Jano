import { backgroundsEnabled } from '../../lab.routes';
import { BackgroundEditor } from '../../background/editor.component';
import { AsyncPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, OnDestroy, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AppSettingsApi } from '../../core/api/app-settings.api';
import { AppAppearanceService, type AppThemePreference } from '../../core/app-appearance.service';
import { AuthService } from '../../core/auth/auth.service';
import { I18nService, type AppLocale } from '../../core/i18n/i18n.service';

@Component({
  standalone: true,
  selector: 'app-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [BackgroundEditor, AsyncPipe, RouterLink],
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
})
export class SettingsComponent implements OnDestroy {
  readonly auth = inject(AuthService);
  readonly backgroundsEnabled = backgroundsEnabled;
  readonly appearance = inject(AppAppearanceService);
  readonly i18n = inject(I18nService);
  private readonly settingsApi = inject(AppSettingsApi);

  selectedBackgroundFile: File | null = null;
  selectedBackgroundPreviewUrl: string | null = null;
  selectedPersonalBackgroundFile: File | null = null;
  selectedPersonalBackgroundPreviewUrl: string | null = null;
  backgroundSaving = false;
  personalBackgroundSaving = false;
  backgroundError = '';
  backgroundMessage = '';
  personalBackgroundError = '';
  personalBackgroundMessage = '';

  get selectedBackgroundMeta(): string {
    if (!this.selectedBackgroundFile) {
      return this.i18n.t('settings.background.fileTypes');
    }

    const sizeInMb = this.selectedBackgroundFile.size / (1024 * 1024);
    const locale = this.i18n.locale() === 'es' ? 'es-ES' : 'en-US';
    const size = new Intl.NumberFormat(locale, {
      maximumFractionDigits: sizeInMb >= 10 ? 0 : 1,
    }).format(sizeInMb);
    return `${this.selectedBackgroundFile.name} · ${size} MB`;
  }

  get roleLabel(): string {
    const role = this.auth.currentUser?.role ?? '';
    if (role === 'ADMIN') return this.i18n.t('role.admin');
    if (role === 'USER') return this.i18n.t('role.member');
    return this.i18n.t('role.none');
  }

  setThemePreference(preference: AppThemePreference): void {
    this.appearance.setThemePreference(preference);
  }

  setLocale(locale: AppLocale): void {
    this.i18n.setLocale(locale);
  }

  ngOnDestroy(): void {
    this.revokeSelectedPreview();
    this.revokeSelectedPersonalPreview();
  }

  onBackgroundSelected(event: Event): void {
    this.backgroundError = '';
    this.backgroundMessage = '';
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    this.revokeSelectedPreview();
    this.selectedBackgroundFile = null;

    if (!file) {
      return;
    }

    if (!file.type.startsWith('image/')) {
      this.backgroundError = this.i18n.t('settings.background.invalidImage');
      input.value = '';
      return;
    }

    this.selectedBackgroundFile = file;
    this.selectedBackgroundPreviewUrl = URL.createObjectURL(file);
  }

  uploadBackground(): void {
    if (!this.selectedBackgroundFile || this.backgroundSaving) {
      return;
    }

    this.backgroundSaving = true;
    this.backgroundError = '';
    this.backgroundMessage = '';

    this.settingsApi.uploadBackground(this.selectedBackgroundFile).subscribe({
      next: (settings) => {
        this.backgroundSaving = false;
        this.backgroundMessage = this.i18n.t('settings.background.updated');
        this.appearance.setBackgroundImageUrl(settings.backgroundImageUrl ?? null);
        this.selectedBackgroundFile = null;
        this.revokeSelectedPreview();
      },
      error: () => {
        this.backgroundSaving = false;
        this.backgroundError = this.i18n.t('settings.background.saveError');
      },
    });
  }

  resetBackground(): void {
    if (this.backgroundSaving) {
      return;
    }

    this.backgroundSaving = true;
    this.backgroundError = '';
    this.backgroundMessage = '';

    this.settingsApi.resetBackground().subscribe({
      next: (settings) => {
        this.backgroundSaving = false;
        this.backgroundMessage = this.i18n.t('settings.background.cleared');
        this.appearance.setBackgroundImageUrl(settings.backgroundImageUrl ?? null);
        this.selectedBackgroundFile = null;
        this.revokeSelectedPreview();
      },
      error: () => {
        this.backgroundSaving = false;
        this.backgroundError = this.i18n.t('settings.background.clearError');
      },
    });
  }

  onPersonalBackgroundSelected(event: Event): void {
    this.personalBackgroundError = '';
    this.personalBackgroundMessage = '';
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;

    this.revokeSelectedPersonalPreview();
    this.selectedPersonalBackgroundFile = null;

    if (!file) {
      return;
    }

    if (!file.type.startsWith('image/')) {
      this.personalBackgroundError = this.i18n.t('settings.background.invalidImage');
      input.value = '';
      return;
    }

    this.selectedPersonalBackgroundFile = file;
    this.selectedPersonalBackgroundPreviewUrl = URL.createObjectURL(file);
  }

  async applyPersonalBackground(): Promise<void> {
    if (!this.selectedPersonalBackgroundFile || this.personalBackgroundSaving) {
      return;
    }

    this.personalBackgroundSaving = true;
    this.personalBackgroundError = '';
    this.personalBackgroundMessage = '';

    try {
      await this.appearance.setPersonalBackground(this.selectedPersonalBackgroundFile);
      this.personalBackgroundMessage = this.i18n.t('settings.personalBackground.updated');
      this.selectedPersonalBackgroundFile = null;
      this.revokeSelectedPersonalPreview();
    } catch {
      this.personalBackgroundError = this.i18n.t('settings.personalBackground.saveError');
    } finally {
      this.personalBackgroundSaving = false;
    }
  }

  async clearPersonalBackground(): Promise<void> {
    if (this.personalBackgroundSaving) {
      return;
    }

    this.personalBackgroundSaving = true;
    this.personalBackgroundError = '';
    this.personalBackgroundMessage = '';

    try {
      await this.appearance.clearPersonalBackground();
      this.personalBackgroundMessage = this.i18n.t('settings.personalBackground.reset');
      this.selectedPersonalBackgroundFile = null;
      this.revokeSelectedPersonalPreview();
    } catch {
      this.personalBackgroundError = this.i18n.t('settings.personalBackground.resetError');
    } finally {
      this.personalBackgroundSaving = false;
    }
  }

  private revokeSelectedPreview(): void {
    if (this.selectedBackgroundPreviewUrl) {
      URL.revokeObjectURL(this.selectedBackgroundPreviewUrl);
      this.selectedBackgroundPreviewUrl = null;
    }
  }

  private revokeSelectedPersonalPreview(): void {
    if (this.selectedPersonalBackgroundPreviewUrl) {
      URL.revokeObjectURL(this.selectedPersonalBackgroundPreviewUrl);
      this.selectedPersonalBackgroundPreviewUrl = null;
    }
  }
}
