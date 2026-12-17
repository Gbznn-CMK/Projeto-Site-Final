import { ChangeDetectionStrategy, Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Disponibilidade } from '../../core/models/types';
import { AvailabilityService } from '../../core/services/availability.service';
import { AuthService } from '../../core/services/auth.service';
import { ProviderService } from '../../core/services/provider.service';

interface HorarioDisponivel {
  id: string;
  dia: string;
  inicio: string;
  fim: string;
  ativo: boolean;
}

const DIAS_SEMANA = [
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
  'Domingo',
];

@Component({
  selector: 'app-provider-availability',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './provider-availability.component.html',
  styleUrl: './provider-availability.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProviderAvailabilityComponent implements OnInit {
  private readonly formBuilder = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly prestadorService = inject(ProviderService);
  private readonly disponibilidadeService = inject(AvailabilityService);

  readonly editingId = signal<string | null>(null);
  readonly savedMessage = signal('');
  readonly horarios = signal<HorarioDisponivel[]>([]);
  private prestadorId: string | null = null;

  readonly availabilityForm = this.formBuilder.nonNullable.group({
    dia: ['Segunda-feira', Validators.required],
    inicio: ['09:00', Validators.required],
    fim: ['18:00', Validators.required],
  });

  ngOnInit(): void {
    this.auth.getCurrentUser().subscribe({
      next: (user) => {
        if (!user) {
          this.savedMessage.set('Entre na sua conta de prestador para configurar os horários.');
          return;
        }

        this.prestadorService.getByUsuarioId(user.id).subscribe({
          next: (prestador) => {
            if (!prestador) {
              this.savedMessage.set('Não foi possível localizar o perfil do prestador.');
              return;
            }

            this.prestadorId = prestador.id;
            this.disponibilidadeService.getDisponibilidadesForPrestador(prestador.id).subscribe({
              next: (disponibilidades) => this.horarios.set(disponibilidades.map((item) => this.toHorario(item))),
              error: () => this.savedMessage.set('Não foi possível carregar os horários salvos.'),
            });
          },
          error: () => this.savedMessage.set('Não foi possível carregar o perfil do prestador.'),
        });
      },
      error: () => this.savedMessage.set('Não foi possível identificar sua conta.'),
    });
  }

  saveAvailability(): void {
    if (this.availabilityForm.invalid) {
      this.availabilityForm.markAllAsTouched();
      return;
    }

    const value = this.availabilityForm.getRawValue();
    if (value.inicio >= value.fim) {
      this.availabilityForm.controls.fim.setErrors({ invalidRange: true });
      return;
    }

    const editingId = this.editingId();
    if (!this.prestadorId) {
      this.savedMessage.set('Não foi possível salvar: perfil do prestador não encontrado.');
      return;
    }

    const updated = editingId === null
      ? [...this.horarios(), { ...value, id: `disp-${Date.now()}`, ativo: true }]
      : this.horarios().map((item) => (item.id === editingId ? { ...item, ...value } : item));

    this.persistirHorarios(updated, editingId === null ? 'Horário criado com sucesso.' : 'Horário atualizado com sucesso.');
    this.cancelEdit();
  }

  editAvailability(schedule: HorarioDisponivel): void {
    this.editingId.set(schedule.id);
    this.availabilityForm.setValue({
      dia: schedule.dia,
      inicio: schedule.inicio,
      fim: schedule.fim,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  removeAvailability(id: string): void {
    const updated = this.horarios().filter((item) => item.id !== id);
    this.persistirHorarios(updated, 'Horário removido com sucesso.');
    if (this.editingId() === id) {
      this.cancelEdit();
    }
  }

  toggleAvailability(id: string): void {
    const updated = this.horarios().map((item) =>
      item.id === id ? { ...item, ativo: !item.ativo } : item,
    );
    this.persistirHorarios(updated, 'Disponibilidade atualizada com sucesso.');
  }

  cancelEdit(): void {
    this.editingId.set(null);
    this.availabilityForm.reset({ dia: 'Segunda-feira', inicio: '09:00', fim: '18:00' });
  }

  private persistirHorarios(horarios: HorarioDisponivel[], mensagem: string): void {
    if (!this.prestadorId) {
      this.savedMessage.set('Não foi possível salvar: perfil do prestador não encontrado.');
      return;
    }

    const disponibilidades = horarios.map((horario) => this.toDisponibilidade(horario));
    this.disponibilidadeService.updateDisponibilidades(this.prestadorId, disponibilidades).subscribe({
      next: () => {
        this.horarios.set(horarios);
        this.savedMessage.set(mensagem);
        window.setTimeout(() => this.savedMessage.set(''), 3000);
      },
      error: () => this.savedMessage.set('Não foi possível salvar os horários. Tente novamente.'),
    });
  }

  private toHorario(disponibilidade: Disponibilidade): HorarioDisponivel {
    return {
      id: disponibilidade.id,
      dia: DIAS_SEMANA[disponibilidade.diaSemana] ?? DIAS_SEMANA[0],
      inicio: disponibilidade.horaInicio,
      fim: disponibilidade.horaFim,
      ativo: disponibilidade.ativo,
    };
  }

  private toDisponibilidade(horario: HorarioDisponivel): Disponibilidade {
    return {
      id: horario.id,
      prestadorId: this.prestadorId ?? '',
      diaSemana: Math.max(DIAS_SEMANA.indexOf(horario.dia), 0),
      horaInicio: horario.inicio,
      horaFim: horario.fim,
      ativo: horario.ativo,
    };
  }
}
