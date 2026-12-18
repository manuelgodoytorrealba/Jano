import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  ViewChild,
  inject,
  signal,
} from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import type { ConnectionStep } from './graph-exploration';

@Component({
  selector: 'app-graph-connection-picker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './graph-connection-picker.component.html',
  styleUrl: './graph-connection-picker.component.scss',
})
export class GraphConnectionPickerComponent {
  readonly i18n = inject(I18nService);
  private readonly host = inject(ElementRef<HTMLElement>);
  readonly open = signal(false);
  @Input() steps: ConnectionStep[] = [];
  @Input() canUndo = false;
  @Input() busy = false;
  @Input() notice = '';
  @Output() expand = new EventEmitter<string>();
  @Output() dismiss = new EventEmitter<void>();
  @Output() undo = new EventEmitter<void>();
  @ViewChild('trigger') trigger?: ElementRef<HTMLButtonElement>;

  choose(id: string) {
    if (this.open()) this.trigger?.nativeElement.focus();
    this.open.set(false);
    this.expand.emit(id);
  }

  @HostListener('document:click', ['$event.target'])
  @HostListener('focusout', ['$event.relatedTarget'])
  closeOutside(target: EventTarget | null) {
    if (this.open() && target instanceof Node && !this.host.nativeElement.contains(target))
      this.open.set(false);
  }

  @HostListener('keydown.escape', ['$event'])
  escape(event: Event) {
    if (!this.open()) return;
    event.stopPropagation();
    this.open.set(false);
    this.trigger?.nativeElement.focus();
  }
}
