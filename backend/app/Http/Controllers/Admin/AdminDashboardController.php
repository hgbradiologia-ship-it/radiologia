<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Noticia;
use App\Models\Evento;
use App\Models\Servico;
use App\Models\Valor;
use App\Models\Parceiro;
use App\Models\CorpoDiretivo;
use App\Models\HeroSlide;
use App\Models\MensagemDirector;
use App\Models\Consulta;
use App\Models\Paciente;
use App\Models\Medico;
use App\Models\Hospital;
use Illuminate\Http\Request;
use Carbon\Carbon;

class AdminDashboardController extends Controller
{
    public function index()
    {
        $hoje = Carbon::today();
        $mesAtual = Carbon::now()->startOfMonth();
        $mesAnterior = Carbon::now()->subMonth()->startOfMonth();
        $fimMesAnterior = Carbon::now()->subMonth()->endOfMonth();

        // Filtro por hospital do usuário:
        // - Admin_master: vê todas as consultas (dashboard geral)
        // - Admin normal: vê apenas consultas do seu hospital
        // - Gestor: vê apenas consultas do seu hospital municipal
        // - Atendente: vê apenas consultas do seu hospital
        // - Médico: vê apenas suas consultas
        $user = auth()->user();
        $queryConsultas = Consulta::query();
        
        if ($user && $user->isAdminMaster()) {
            // Admin_master vê todas as consultas (sem filtro) - dashboard geral
        } elseif ($user && $user->isAdminOnly() && $user->hospital_id) {
            // Admin normal vê apenas consultas do seu hospital
            $queryConsultas->where(function($q) use ($user) {
                $q->where('hospital_destino_id', $user->hospital_id)
                  ->orWhere('hospital_id', $user->hospital_id)
                  ->orWhereHas('medico', function($q) use ($user) {
                      $q->where('hospital_id', $user->hospital_id);
                  });
            });
        } elseif ($user && $user->isGestor() && $user->hospital_id) {
            // Gestor vê apenas consultas do seu hospital municipal
            $queryConsultas->where('hospital_id', $user->hospital_id);
        } elseif ($user && $user->role === 'atendente' && $user->hospital_id) {
            // Atendente vê apenas consultas do seu hospital
            $queryConsultas->where('hospital_id', $user->hospital_id);
        } elseif ($user && $user->isMedico() && $user->medico_id) {
            // Médico vê apenas suas consultas
            $queryConsultas->where('medico_id', $user->medico_id);
        } elseif ($user && $user->hospital_id) {
            // Fallback: se tiver hospital_id mas não for nenhum dos casos acima, filtrar por hospital
            $queryConsultas->where('hospital_id', $user->hospital_id);
        }

        // Estatísticas de Consultas (apenas hospitais centrais)
        $consultasHoje = (clone $queryConsultas)->whereDate('data_consulta', $hoje)->count();
        $consultasMesAtual = (clone $queryConsultas)->whereBetween('data_consulta', [$mesAtual, Carbon::now()->endOfMonth()])->count();
        $consultasMesAnterior = (clone $queryConsultas)->whereBetween('data_consulta', [$mesAnterior, $fimMesAnterior])->count();
        $consultasPorStatus = (clone $queryConsultas)->selectRaw('status, count(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status')
            ->toArray();

        // Consultas dos últimos 6 meses (apenas hospitais centrais)
        $consultasUltimosMeses = [];
        for ($i = 5; $i >= 0; $i--) {
            $mes = Carbon::now()->subMonths($i);
            $inicioMes = $mes->copy()->startOfMonth();
            $fimMes = $mes->copy()->endOfMonth();
            $consultasUltimosMeses[] = [
                'mes' => $mes->format('M/Y'),
                'total' => (clone $queryConsultas)->whereBetween('data_consulta', [$inicioMes, $fimMes])->count(),
            ];
        }

        // Estatísticas de Pacientes (filtrados por hospital)
        // Admin_master vê todos os pacientes, outros perfis veem apenas pacientes do seu hospital
        $queryPacientes = Paciente::query();
        if ($user && $user->isAdminMaster()) {
            // Admin_master vê todos os pacientes (sem filtro)
        } elseif ($user && $user->hospital_id) {
            if ($user->isGestor()) {
                $queryPacientes->whereHas('consultas', function($q) use ($user) {
                    $q->where('hospital_id', $user->hospital_id);
                });
            } elseif ($user->isAdminOnly()) {
                $queryPacientes->whereHas('consultas', function($q) use ($user) {
                    $q->where(function($subQ) use ($user) {
                        $subQ->where('hospital_destino_id', $user->hospital_id)
                             ->orWhere('hospital_id', $user->hospital_id)
                             ->orWhereHas('medico', function($medicoQ) use ($user) {
                                 $medicoQ->where('hospital_id', $user->hospital_id);
                             });
                    });
                });
            } elseif ($user->isMedico() && $user->medico_id) {
                $queryPacientes->whereHas('consultas', function($q) use ($user) {
                    $q->where('medico_id', $user->medico_id);
                });
            } elseif ($user->role === 'atendente') {
                $queryPacientes->whereHas('consultas', function($q) use ($user) {
                    $q->where('hospital_id', $user->hospital_id);
                });
            }
        } elseif ($user && $user->isMedico() && $user->medico_id) {
            // Médico sem hospital_id vê apenas pacientes das suas consultas
            $queryPacientes->whereHas('consultas', function($q) use ($user) {
                $q->where('medico_id', $user->medico_id);
            });
        }
        $totalPacientes = (clone $queryPacientes)->count();
        $pacientesMesAtual = (clone $queryPacientes)->whereBetween('created_at', [$mesAtual, Carbon::now()])->count();

        // Estatísticas de Médicos (filtrados por hospital)
        // Admin_master vê todos os médicos, outros perfis veem apenas médicos do seu hospital
        $queryMedicos = Medico::query();
        if ($user && $user->isAdminMaster()) {
            // Admin_master vê todos os médicos (sem filtro)
        } elseif ($user && $user->hospital_id) {
            if ($user->isGestor() || $user->isAdminOnly() || $user->role === 'atendente') {
                $queryMedicos->where('hospital_id', $user->hospital_id);
            } elseif ($user->isMedico() && $user->medico_id) {
                $queryMedicos->where('id', $user->medico_id);
            }
        } elseif ($user && $user->isMedico() && $user->medico_id) {
            // Médico sem hospital_id vê apenas ele mesmo
            $queryMedicos->where('id', $user->medico_id);
        }
        $totalMedicos = (clone $queryMedicos)->count();
        $medicosAtivos = (clone $queryMedicos)->whereHas('horarios', function($q) use ($hoje) {
            $q->where('data', '>=', $hoje)->where('disponivel', true);
        })->count();

        // Estatísticas de Exames (removido - módulo deletado)

        // Apenas admin_master pode ver dados por hospital para comparação (dashboard geral)
        $dadosPorHospital = [];
        if ($user && $user->isAdminMaster()) {
            $hospitais = Hospital::where('ativo', true)->get();
            foreach ($hospitais as $hospital) {
                $queryHospital = Consulta::query();
                $queryHospital->where(function($q) use ($hospital) {
                    $q->where('hospital_destino_id', $hospital->id)
                      ->orWhere('hospital_id', $hospital->id)
                      ->orWhereHas('medico', function($q) use ($hospital) {
                          $q->where('hospital_id', $hospital->id);
                      });
                });

                $consultasHojeHospital = (clone $queryHospital)->whereDate('data_consulta', $hoje)->count();
                $consultasMesAtualHospital = (clone $queryHospital)->whereBetween('data_consulta', [$mesAtual, Carbon::now()->endOfMonth()])->count();
                $consultasPorStatusHospital = (clone $queryHospital)->selectRaw('status, count(*) as total')
                    ->groupBy('status')
                    ->pluck('total', 'status')
                    ->toArray();

                $consultasUltimosMesesHospital = [];
                for ($i = 5; $i >= 0; $i--) {
                    $mes = Carbon::now()->subMonths($i);
                    $inicioMes = $mes->copy()->startOfMonth();
                    $fimMes = $mes->copy()->endOfMonth();
                    $consultasUltimosMesesHospital[] = [
                        'mes' => $mes->format('M/Y'),
                        'total' => (clone $queryHospital)->whereBetween('data_consulta', [$inicioMes, $fimMes])->count(),
                    ];
                }

                $dadosPorHospital[] = [
                    'hospital' => [
                        'id' => $hospital->id,
                        'nome' => $hospital->nome,
                        'tipo' => $hospital->tipo,
                    ],
                    'consultas' => [
                        'hoje' => $consultasHojeHospital,
                        'mes_atual' => $consultasMesAtualHospital,
                        'por_status' => $consultasPorStatusHospital,
                        'ultimos_meses' => $consultasUltimosMesesHospital,
                    ],
                ];
            }
        }

        // Se for gestor, buscar dados do seu hospital
        $dadosHospitalGestor = null;
        if ($user && $user->isGestor() && $user->hospital_id) {
            $hospitalGestor = Hospital::find($user->hospital_id);
            if ($hospitalGestor) {
                $queryGestor = Consulta::where('hospital_id', $user->hospital_id);
                
                $consultasHojeGestor = (clone $queryGestor)->whereDate('data_consulta', $hoje)->count();
                $consultasMesAtualGestor = (clone $queryGestor)->whereBetween('data_consulta', [$mesAtual, Carbon::now()->endOfMonth()])->count();
                $consultasPorStatusGestor = (clone $queryGestor)->selectRaw('status, count(*) as total')
                    ->groupBy('status')
                    ->pluck('total', 'status')
                    ->toArray();

                $consultasUltimosMesesGestor = [];
                for ($i = 5; $i >= 0; $i--) {
                    $mes = Carbon::now()->subMonths($i);
                    $inicioMes = $mes->copy()->startOfMonth();
                    $fimMes = $mes->copy()->endOfMonth();
                    $consultasUltimosMesesGestor[] = [
                        'mes' => $mes->format('M/Y'),
                        'total' => (clone $queryGestor)->whereBetween('data_consulta', [$inicioMes, $fimMes])->count(),
                    ];
                }

                $dadosHospitalGestor = [
                    'hospital' => [
                        'id' => $hospitalGestor->id,
                        'nome' => $hospitalGestor->nome,
                        'tipo' => $hospitalGestor->tipo,
                    ],
                    'consultas' => [
                        'hoje' => $consultasHojeGestor,
                        'mes_atual' => $consultasMesAtualGestor,
                        'por_status' => $consultasPorStatusGestor,
                        'ultimos_meses' => $consultasUltimosMesesGestor,
                    ],
                ];
            }
        }

        return response()->json([
            'stats' => [
                'noticias' => Noticia::count(),
                'eventos' => Evento::count(),
                'servicos' => Servico::count(),
                'valores' => Valor::count(),
                'parceiros' => Parceiro::count(),
                'corpo_diretivo' => CorpoDiretivo::count(),
                'hero_slides' => HeroSlide::count(),
                'mensagem_director' => MensagemDirector::where('published', true)->count(),
            ],
            'consultas' => [
                'hoje' => $consultasHoje,
                'mes_atual' => $consultasMesAtual,
                'mes_anterior' => $consultasMesAnterior,
                'por_status' => $consultasPorStatus,
                'ultimos_meses' => $consultasUltimosMeses,
            ],
            'pacientes' => [
                'total' => $totalPacientes,
                'novos_mes' => $pacientesMesAtual,
            ],
            'medicos' => [
                'total' => $totalMedicos,
                'ativos' => $medicosAtivos,
            ],
            'dados_por_hospital' => $dadosPorHospital, // Dados comparativos por hospital (admin)
            'dados_hospital_gestor' => $dadosHospitalGestor, // Dados do hospital do gestor
            'menu' => [
                [
                    'title' => 'Notícias',
                    'icon' => 'newspaper',
                    'route' => '/admin/noticias',
                    'count' => Noticia::count(),
                ],
                [
                    'title' => 'Eventos',
                    'icon' => 'calendar',
                    'route' => '/admin/eventos',
                    'count' => Evento::count(),
                ],
                [
                    'title' => 'Serviços',
                    'icon' => 'briefcase',
                    'route' => '/admin/servicos',
                    'count' => Servico::count(),
                ],
                [
                    'title' => 'Valores',
                    'icon' => 'heart',
                    'route' => '/admin/valores',
                    'count' => Valor::count(),
                ],
                [
                    'title' => 'Parceiros',
                    'icon' => 'users',
                    'route' => '/admin/parceiros',
                    'count' => Parceiro::count(),
                ],
                [
                    'title' => 'Corpo Diretivo',
                    'icon' => 'user-circle',
                    'route' => '/admin/corpo-diretivo',
                    'count' => CorpoDiretivo::count(),
                ],
                [
                    'title' => 'Hero Slides',
                    'icon' => 'image',
                    'route' => '/admin/hero-slides',
                    'count' => HeroSlide::count(),
                ],
                [
                    'title' => 'Mensagem do Director',
                    'icon' => 'message-square',
                    'route' => '/admin/mensagem-director',
                    'count' => MensagemDirector::where('published', true)->count(),
                ],
            ],
        ]);
    }
}

