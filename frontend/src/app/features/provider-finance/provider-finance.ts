import { Component, OnInit } from '@angular/core';
import { Agendamento } from '../../core/models/types';
import { AppointmentService } from '../../core/services/appointment.service';
import { AuthService } from '../../core/services/auth.service';
import { ProviderService } from '../../core/services/provider.service';
import { UserService } from '../../core/services/user.service';

type PeriodoFinanceiro = 'dia' | 'semana' | 'mes' | 'ano';

interface PontoGrafico {
  rotulo: string;
  valor: number;
  altura: number;
}

@Component({
  imports: [],
  selector: 'app-provider-finance',
  styleUrl: './provider-finance.css',
  templateUrl: './provider-finance.html',
})
export class ProviderFinance implements OnInit {
  constructor(
    private readonly auth: AuthService,
    private readonly usuarioService: UserService,
    private readonly prestadorService: ProviderService,
    private readonly agendamentoService: AppointmentService,
  ) {}

  periodoSelecionado: PeriodoFinanceiro = 'mes';
  carregando = true;
  private agendamentosConcluidos: Agendamento[] = [];

  readonly periodos: { valor: PeriodoFinanceiro; rotulo: string }[] = [
    { valor: 'dia', rotulo: 'Diário' },
    { valor: 'semana', rotulo: 'Semanal' },
    { valor: 'mes', rotulo: 'Mensal' },
    { valor: 'ano', rotulo: 'Anual' },
  ];

  ngOnInit(): void {
    this.auth.getCurrentUser().subscribe({
      next: (user) => {
        if (!user) {
          this.carregando = false;
          return;
        }

        this.usuarioService.getByEmail(user.email).subscribe({
          next: (coreUser) => {
            if (!coreUser) {
              this.carregando = false;
              return;
            }

            this.prestadorService.getByUsuarioId(coreUser.id).subscribe({
              next: (prestador) => {
                if (!prestador) {
                  this.carregando = false;
                  return;
                }

                this.agendamentoService.getByPrestador(prestador.id).subscribe({
                  next: (agendamentos) => {
                    this.agendamentosConcluidos = agendamentos.filter(
                      (agendamento) => agendamento.status === 'concluido',
                    );
                    this.carregando = false;
                  },
                  error: () => (this.carregando = false),
                });
              },
              error: () => (this.carregando = false),
            });
          },
          error: () => (this.carregando = false),
        });
      },
      error: () => (this.carregando = false),
    });
  }

  get pontosGrafico(): PontoGrafico[] {
    const agora = new Date();
    const pontos = this.criarPontos(agora);
    const maiorValor = Math.max(...pontos.map((ponto) => ponto.valor), 0);

    return pontos.map((ponto) => ({
      ...ponto,
      altura: maiorValor > 0 ? Math.max((ponto.valor / maiorValor) * 100, ponto.valor > 0 ? 5 : 0) : 0,
    }));
  }

  get totalPeriodo(): number {
    return this.pontosGrafico.reduce((total, ponto) => total + ponto.valor, 0);
  }

  get quantidadeAtendimentos(): number {
    const agora = new Date();
    return this.agendamentosConcluidos.filter((agendamento) => {
      const data = this.obterDataValida(agendamento.dataHora);
      return data !== null && this.pertenceAoPeriodo(data, agora);
    }).length;
  }

  get ticketMedio(): number {
    return this.quantidadeAtendimentos > 0 ? this.totalPeriodo / this.quantidadeAtendimentos : 0;
  }

  get nomePeriodo(): string {
    return this.periodos.find((periodo) => periodo.valor === this.periodoSelecionado)?.rotulo ?? 'Mensal';
  }

  formatarMoeda(valor: number): string {
    return valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  private criarPontos(agora: Date): PontoGrafico[] {
    switch (this.periodoSelecionado) {
      case 'dia':
        return Array.from({ length: 8 }, (_, indice) => {
          const horaInicial = indice * 3;
          const valor = this.agendamentosConcluidos
            .filter((agendamento) => {
              const data = this.obterDataValida(agendamento.dataHora);
              return (
                data !== null &&
                this.mesmoDia(data, agora) &&
                data.getHours() >= horaInicial &&
                data.getHours() < horaInicial + 3
              );
            })
            .reduce((total, agendamento) => total + this.obterValorValido(agendamento.valor), 0);

          return { rotulo: `${String(horaInicial).padStart(2, '0')}h`, valor, altura: 0 };
        });
      case 'semana': {
        const inicioSemana = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
        inicioSemana.setDate(inicioSemana.getDate() - ((inicioSemana.getDay() + 6) % 7));
        const dias = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];

        return dias.map((rotulo, indice) => {
          const data = new Date(inicioSemana);
          data.setDate(inicioSemana.getDate() + indice);
          return { rotulo, valor: this.totalNaData(data), altura: 0 };
        });
      }
      case 'mes': {
        const ultimoDia = new Date(agora.getFullYear(), agora.getMonth() + 1, 0).getDate();

        return Array.from({ length: Math.ceil(ultimoDia / 7) }, (_, indice) => {
          const diaInicial = indice * 7 + 1;
          const diaFinal = Math.min(diaInicial + 6, ultimoDia);
          const valor = this.agendamentosConcluidos
            .filter((agendamento) => {
              const data = this.obterDataValida(agendamento.dataHora);
              return (
                data !== null &&
                data.getFullYear() === agora.getFullYear() &&
                data.getMonth() === agora.getMonth() &&
                data.getDate() >= diaInicial &&
                data.getDate() <= diaFinal
              );
            })
            .reduce((total, agendamento) => total + this.obterValorValido(agendamento.valor), 0);

          return { rotulo: `${diaInicial}–${diaFinal}`, valor, altura: 0 };
        });
      }
      case 'ano': {
        const meses = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        return meses.map((rotulo, mes) => ({
          rotulo,
          valor: this.agendamentosConcluidos
            .filter((agendamento) => {
              const data = this.obterDataValida(agendamento.dataHora);
              return data !== null && data.getFullYear() === agora.getFullYear() && data.getMonth() === mes;
            })
            .reduce((total, agendamento) => total + this.obterValorValido(agendamento.valor), 0),
          altura: 0,
        }));
      }
    }
  }

  private pertenceAoPeriodo(data: Date, agora: Date): boolean {
    if (Number.isNaN(data.getTime())) return false;
    if (this.periodoSelecionado === 'dia') return this.mesmoDia(data, agora);
    if (this.periodoSelecionado === 'mes') {
      return data.getFullYear() === agora.getFullYear() && data.getMonth() === agora.getMonth();
    }
    if (this.periodoSelecionado === 'ano') return data.getFullYear() === agora.getFullYear();

    const inicioSemana = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate());
    inicioSemana.setDate(inicioSemana.getDate() - ((inicioSemana.getDay() + 6) % 7));
    const fimSemana = new Date(inicioSemana);
    fimSemana.setDate(inicioSemana.getDate() + 7);
    return data >= inicioSemana && data < fimSemana;
  }

  private totalNaData(dataAlvo: Date): number {
    return this.agendamentosConcluidos
      .filter((agendamento) => {
        const data = this.obterDataValida(agendamento.dataHora);
        return data !== null && this.mesmoDia(data, dataAlvo);
      })
      .reduce((total, agendamento) => total + this.obterValorValido(agendamento.valor), 0);
  }

  private mesmoDia(data: Date, dataAlvo: Date): boolean {
    return (
      !Number.isNaN(data.getTime()) &&
      data.getFullYear() === dataAlvo.getFullYear() &&
      data.getMonth() === dataAlvo.getMonth() &&
      data.getDate() === dataAlvo.getDate()
    );
  }

  private obterDataValida(dataHora: string): Date | null {
    if (!dataHora) return null;

    const somenteData = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(dataHora);
    if (somenteData) {
      const ano = Number(somenteData[1]);
      const mes = Number(somenteData[2]) - 1;
      const dia = Number(somenteData[3]);
      const data = new Date(ano, mes, dia);
      return data.getFullYear() === ano && data.getMonth() === mes && data.getDate() === dia
        ? data
        : null;
    }

    const data = new Date(dataHora);
    return !Number.isNaN(data.getTime()) ? data : null;
  }

  private obterValorValido(valor: unknown): number {
    const convertido = typeof valor === 'number' ? valor : Number(valor);
    return Number.isFinite(convertido) && convertido >= 0 ? convertido : 0;
  }
}
