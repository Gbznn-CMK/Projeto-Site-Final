import { Component, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import type { Agendamento } from '../../../core/models/types';
import { StatusBadgeComponent } from '../status-badge/status-badge.component';
import { DateTimePipe, CurrencyPipe } from '../../pipes/formatting.pipes';

@Component({
  selector: 'app-appointment-card',
  standalone: true,
  imports: [CommonModule, StatusBadgeComponent, DateTimePipe, CurrencyPipe],
  templateUrl: './appointment-card.component.html',
  styleUrl: './appointment-card.component.css',
})
export class AppointmentCardComponent {
  @Input() agendamento!: Agendamento;
  @Input() providerName = 'Prestador';
  @Input() serviceName = 'Serviço';

  @Output() cancel = new EventEmitter<Agendamento>();

  onCancel() {
    this.cancel.emit(this.agendamento);
  }
}
