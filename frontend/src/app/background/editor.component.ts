import {
  Component,
  computed,
  inject,
  input,
  signal,
  afterNextRender,
  DestroyRef,
} from '@angular/core';
import { AppAppearanceService } from '../core/app-appearance.service';
import { I18nService } from '../core/i18n/i18n.service';
import { classic, models, qualities, ranges, type Background } from '../core/background';
import { LayerComponent } from './layer.component';
import type { Sample } from './engine';

@Component({
  selector: 'app-background-editor',
  imports: [LayerComponent],
  templateUrl: './editor.component.html',
  styleUrl: './editor.component.scss',
})
export class BackgroundEditor {
  readonly appearance = inject(AppAppearanceService);
  private readonly locale = inject(I18nService).locale;
  readonly es = computed(() => this.locale() === 'es');
  readonly lab = input(false);
  readonly width = input(0);
  readonly models = computed(() =>
    models.filter((name) => name !== 'Monarch' || this.appearance.monarch()),
  );
  readonly qualities = qualities;
  readonly draft = signal<Background | null>(null);
  readonly current = computed(() => {
    const draft = this.draft();
    return draft && this.models().includes(draft.model) ? draft : this.appearance.background();
  });
  readonly sample = signal<Sample | null>(null);
  readonly reduced = signal(false);
  readonly message = signal('');
  readonly saving = signal(false);
  readonly photo = signal<{ file: File; url: string } | null>(null);
  readonly removePhoto = signal(false);
  readonly imageUrl = computed(
    () =>
      this.photo()?.url ??
      (this.removePhoto() ? null : this.appearance.personalBackgroundImageUrl()),
  );

  readonly controls = Object.entries(ranges).map(([name, [min, max]], i) => ({
    key: name as keyof typeof ranges,
    min,
    max,
    es: ['Densidad', 'Intensidad', 'Velocidad', 'Tamaño', 'Escala'][i],
    en: ['Density', 'Intensity', 'Speed', 'Size', 'Scale'][i],
  }));
  private readonly destroy = inject(DestroyRef);
  constructor() {
    const destroy = this.destroy;
    destroy.onDestroy(() => this.discardPhoto());
    afterNextRender(() => {
      const mq = matchMedia('(prefers-reduced-motion: reduce)');
      const sync = () => this.reduced.set(mq.matches);
      sync();
      mq.addEventListener('change', sync);
      destroy.onDestroy(() => mq.removeEventListener('change', sync));
    });
  }
  setQuality(value: string) {
    const quality = qualities.find((q) => q === value);
    if (quality) this.edit({ quality });
  }
  adjust(key: keyof typeof ranges, value: number) {
    this.edit({ [key]: value });
  }
  private discardPhoto() {
    const photo = this.photo();
    if (photo) URL.revokeObjectURL(photo.url);
    this.photo.set(null);
    this.removePhoto.set(false);
  }
  async selectPhoto(input: HTMLInputElement) {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.saving.set(true);
    const url = URL.createObjectURL(file);
    try {
      if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type))
        throw Error();
      const image = new Image();
      image.src = url;
      await image.decode();
      if (this.destroy.destroyed) {
        URL.revokeObjectURL(url);
        return;
      }
      this.discardPhoto();
      this.photo.set({ file, url });
      this.edit({ model: 'Classic' });
    } catch {
      URL.revokeObjectURL(url);
      this.message.set(
        this.es()
          ? 'Elige una imagen JPEG, PNG, WebP o AVIF válida.'
          : 'Choose a valid JPEG, PNG, WebP or AVIF image.',
      );
    } finally {
      this.saving.set(false);
    }
  }
  clearPhoto() {
    this.discardPhoto();
    this.removePhoto.set(true);
    this.edit({ model: 'Classic' });
  }
  edit(change: Partial<Background>) {
    if (change.model && change.model !== 'Classic') this.discardPhoto();
    this.message.set('');
    this.draft.set({ ...this.current(), ...change });
  }
  reset() {
    this.discardPhoto();
    this.edit(classic);
    this.sample.set(null);
  }
  cancel() {
    this.discardPhoto();
    this.message.set('');
    this.draft.set(null);
  }
  async apply() {
    const photo = this.photo();
    if (photo || this.removePhoto()) {
      this.saving.set(true);
      try {
        await this.appearance.setPersonalBackground(photo?.file ?? null);
      } catch {
        this.message.set(
          this.es()
            ? 'No se pudo guardar el cambio en este navegador.'
            : 'Could not save this change in this browser.',
        );
        return;
      } finally {
        this.saving.set(false);
      }
      if (this.destroy.destroyed) return;
      this.discardPhoto();
    }
    const saved = this.appearance.saveBackground(this.current());
    this.draft.set(null);
    this.message.set(
      saved
        ? this.es()
          ? 'Guardado en este navegador'
          : 'Saved in this browser'
        : this.es()
          ? 'Solo para esta sesión'
          : 'Session only',
    );
  }
}
