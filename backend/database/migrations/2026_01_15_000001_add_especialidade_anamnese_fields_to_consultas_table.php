<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('consultas', function (Blueprint $table) {
            // Campos de Pediatria
            $table->string('perimetro_cefalico')->nullable()->after('altura');
            $table->text('desenvolvimento_psicomotor')->nullable();
            $table->text('alimentacao')->nullable();
            $table->text('vacinas')->nullable();

            // Campos de Oftalmologia
            $table->string('acuidade_visual_od')->nullable();
            $table->string('acuidade_visual_oe')->nullable();
            $table->string('pressao_intraocular_od')->nullable();
            $table->string('pressao_intraocular_oe')->nullable();
            $table->string('refracao_od')->nullable();
            $table->string('refracao_oe')->nullable();
            $table->text('exame_fundoscopia')->nullable();
            $table->text('biomicroscopia')->nullable();

            // Campos de Cardiologia
            $table->text('fatores_risco')->nullable();
            $table->string('saturacao_oxigenio')->nullable();
            $table->string('ritmo_cardiaco')->nullable();
            $table->text('sopros')->nullable();
            $table->string('edema')->nullable();
            $table->text('pulso_periferico')->nullable();

            // Campos de Ortopedia
            $table->text('mecanismo_lesao')->nullable();
            $table->string('regiao_afetada')->nullable();
            $table->string('deformidade')->nullable();
            $table->text('amplitude_movimento')->nullable();
            $table->string('forca_muscular')->nullable();
            $table->string('sensibilidade')->nullable();

            // Campos de Ginecologia
            $table->string('menarca')->nullable();
            $table->text('ciclo_menstrual')->nullable();
            $table->string('gestacoes')->nullable();
            $table->string('partos')->nullable();
            $table->string('abortos')->nullable();
            $table->string('metodo_contraceptivo')->nullable();
            $table->text('exame_pelvico')->nullable();
            $table->text('exame_mamas')->nullable();
            $table->string('citologia')->nullable();
            
            // Campos de Medicina Interna
            $table->text('exame_cardiovascular')->nullable();
            $table->text('exame_respiratorio')->nullable();
            $table->text('exame_abdomen')->nullable();
            $table->text('exame_neurologico')->nullable();
            
            // Campos de Cirurgia Geral
            $table->text('historia_cirurgica')->nullable();
            $table->string('sinais_peritoneais')->nullable();
            $table->string('massa_palpavel')->nullable();
            $table->text('descricao_massa')->nullable();
            $table->string('risco_cirurgico')->nullable();
            $table->string('asa_score')->nullable();
            
            // Campos de Otorrinolaringologia
            $table->text('sintomas_ouvido')->nullable();
            $table->text('sintomas_nariz')->nullable();
            $table->text('sintomas_garganta')->nullable();
            $table->text('exame_ouvido')->nullable();
            $table->text('exame_nariz')->nullable();
            $table->text('exame_garganta')->nullable();
            $table->text('exame_pescoco')->nullable();
            $table->text('teste_auditivo')->nullable();
            
            // Campos de Estomatologia
            $table->text('historia_odontologica')->nullable();
            $table->text('habitos_parafuncionais')->nullable();
            $table->text('exame_intraoral')->nullable();
            $table->text('exame_dentario')->nullable();
            $table->string('oclusao')->nullable();
            $table->text('exame_extraoral')->nullable();
            
            // Campos de Neurocirurgia
            $table->text('sintomas_neurologicos')->nullable();
            $table->text('historia_cirurgica_neuro')->nullable();
            $table->string('nivel_consciencia')->nullable();
            $table->string('glasgow')->nullable();
            $table->text('exame_motor')->nullable();
            $table->text('exame_sensorial')->nullable();
            $table->text('reflexos')->nullable();
            $table->text('pares_cranianos')->nullable();
            
            // Campos de Urologia
            $table->text('sintomas_urinarios')->nullable();
            $table->text('sintomas_genitais')->nullable();
            $table->text('exame_genital')->nullable();
            $table->text('exame_retal')->nullable();
            $table->text('exame_urinario')->nullable();
            
            // Campos de Dermatologia
            $table->text('historia_familiar_dermatologica')->nullable();
            $table->text('exposicao_solar')->nullable();
            $table->text('uso_medicamentos')->nullable();
            $table->text('localizacao_lesao')->nullable();
            $table->text('tipo_lesao')->nullable();
            $table->string('cor_lesao')->nullable();
            $table->string('tamanho_lesao')->nullable();
            $table->string('distribuicao_lesao')->nullable();
            $table->text('exame_unhas')->nullable();
            $table->text('exame_cabelos')->nullable();
            
            // Campos de Psiquiatria
            $table->text('historia_psiquiatrica')->nullable();
            $table->text('historia_familiar_psiquiatrica')->nullable();
            $table->text('uso_substancias')->nullable();
            $table->text('aparencia_geral')->nullable();
            $table->text('comportamento')->nullable();
            $table->text('humor_afeto')->nullable();
            $table->text('pensamento')->nullable();
            $table->text('percepcao')->nullable();
            $table->text('cognicao')->nullable();
            $table->string('insight')->nullable();
            
            // Campos de Obstetrícia
            $table->string('dum')->nullable();
            $table->string('ig')->nullable();
            $table->string('altura_uterina')->nullable();
            $table->string('apresentacao')->nullable();
            $table->string('batimentos_cardiacos_fetais')->nullable();
            $table->string('movimentos_fetais')->nullable();
            $table->text('historia_gestacional')->nullable();
            
            // Campos de Pneumologia
            $table->text('sintomas_respiratorios')->nullable();
            $table->text('historia_tabagismo')->nullable();
            $table->text('exposicao_ocupacional')->nullable();
            $table->text('inspecao_torax')->nullable();
            $table->text('palpacao_torax')->nullable();
            $table->text('percussao_torax')->nullable();
            $table->text('ausculta_pulmonar')->nullable();
            
            // Campos de Gastroenterologia
            $table->text('sintomas_digestivos')->nullable();
            $table->text('habito_intestinal')->nullable();
            $table->text('historia_alimentar')->nullable();
            $table->text('inspecao_abdomen')->nullable();
            $table->text('ausculta_abdomen')->nullable();
            $table->text('percussao_abdomen')->nullable();
            $table->text('palpacao_abdomen')->nullable();
            
            // Campos de Endocrinologia
            $table->text('sintomas_endocrinos')->nullable();
            $table->text('historia_familiar_endocrina')->nullable();
            $table->text('exame_tireoide')->nullable();
            $table->text('exame_pele')->nullable();
            $table->text('distribuicao_gorduras')->nullable();
            $table->text('sinais_vitais_especificos')->nullable();
            
            // Campos de Nefrologia
            $table->text('sintomas_renais')->nullable();
            $table->text('historia_renal')->nullable();
            $table->string('localizacao_edema')->nullable();
            
            // Campos de Hematologia
            $table->text('sintomas_hematologicos')->nullable();
            $table->text('historia_familiar_hematologica')->nullable();
            $table->string('exame_palidez')->nullable();
            $table->text('exame_linfonodos')->nullable();
            $table->text('exame_hepatosplenomegalia')->nullable();
            $table->text('sinais_sangramento')->nullable();
            
            // Campos de Reumatologia
            $table->text('sintomas_reumaticos')->nullable();
            $table->text('historia_familiar_reumatica')->nullable();
            $table->text('articulacoes_afetadas')->nullable();
            $table->string('dor_articular')->nullable();
            $table->string('edema_articular')->nullable();
            $table->string('rigidez_matinal')->nullable();
            $table->text('limitacao_movimento')->nullable();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('consultas', function (Blueprint $table) {
            // Campos de Pediatria
            $table->dropColumn([
                'perimetro_cefalico',
                'desenvolvimento_psicomotor',
                'alimentacao',
                'vacinas',
            ]);

            // Campos de Oftalmologia
            $table->dropColumn([
                'acuidade_visual_od',
                'acuidade_visual_oe',
                'pressao_intraocular_od',
                'pressao_intraocular_oe',
                'refracao_od',
                'refracao_oe',
                'exame_fundoscopia',
                'biomicroscopia',
            ]);

            // Campos de Cardiologia
            $table->dropColumn([
                'fatores_risco',
                'saturacao_oxigenio',
                'ritmo_cardiaco',
                'sopros',
                'edema',
                'pulso_periferico',
            ]);

            // Campos de Ortopedia
            $table->dropColumn([
                'mecanismo_lesao',
                'regiao_afetada',
                'deformidade',
                'amplitude_movimento',
                'forca_muscular',
                'sensibilidade',
            ]);

            // Campos de Ginecologia
            $table->dropColumn([
                'menarca',
                'ciclo_menstrual',
                'gestacoes',
                'partos',
                'abortos',
                'metodo_contraceptivo',
                'exame_pelvico',
                'exame_mamas',
                'citologia',
            ]);

            // Campos de Medicina Interna
            $table->dropColumn([
                'exame_cardiovascular',
                'exame_respiratorio',
                'exame_abdomen',
                'exame_neurologico',
            ]);

            // Campos de Cirurgia Geral
            $table->dropColumn([
                'historia_cirurgica',
                'sinais_peritoneais',
                'massa_palpavel',
                'descricao_massa',
                'risco_cirurgico',
                'asa_score',
            ]);

            // Campos de Otorrinolaringologia
            $table->dropColumn([
                'sintomas_ouvido',
                'sintomas_nariz',
                'sintomas_garganta',
                'exame_ouvido',
                'exame_nariz',
                'exame_garganta',
                'exame_pescoco',
                'teste_auditivo',
            ]);

            // Campos de Estomatologia
            $table->dropColumn([
                'historia_odontologica',
                'habitos_parafuncionais',
                'exame_intraoral',
                'exame_dentario',
                'oclusao',
                'exame_extraoral',
            ]);

            // Campos de Neurocirurgia
            $table->dropColumn([
                'sintomas_neurologicos',
                'historia_cirurgica_neuro',
                'nivel_consciencia',
                'glasgow',
                'exame_motor',
                'exame_sensorial',
                'reflexos',
                'pares_cranianos',
            ]);

            // Campos de Urologia
            $table->dropColumn([
                'sintomas_urinarios',
                'sintomas_genitais',
                'exame_genital',
                'exame_retal',
                'exame_urinario',
            ]);

            // Campos de Dermatologia
            $table->dropColumn([
                'historia_familiar_dermatologica',
                'exposicao_solar',
                'uso_medicamentos',
                'localizacao_lesao',
                'tipo_lesao',
                'cor_lesao',
                'tamanho_lesao',
                'distribuicao_lesao',
                'exame_unhas',
                'exame_cabelos',
            ]);

            // Campos de Psiquiatria
            $table->dropColumn([
                'historia_psiquiatrica',
                'historia_familiar_psiquiatrica',
                'uso_substancias',
                'aparencia_geral',
                'comportamento',
                'humor_afeto',
                'pensamento',
                'percepcao',
                'cognicao',
                'insight',
            ]);

            // Campos de Obstetrícia
            $table->dropColumn([
                'dum',
                'ig',
                'altura_uterina',
                'apresentacao',
                'batimentos_cardiacos_fetais',
                'movimentos_fetais',
                'historia_gestacional',
            ]);

            // Campos de Pneumologia
            $table->dropColumn([
                'sintomas_respiratorios',
                'historia_tabagismo',
                'exposicao_ocupacional',
                'inspecao_torax',
                'palpacao_torax',
                'percussao_torax',
                'ausculta_pulmonar',
            ]);

            // Campos de Gastroenterologia
            $table->dropColumn([
                'sintomas_digestivos',
                'habito_intestinal',
                'historia_alimentar',
                'inspecao_abdomen',
                'ausculta_abdomen',
                'percussao_abdomen',
                'palpacao_abdomen',
            ]);

            // Campos de Endocrinologia
            $table->dropColumn([
                'sintomas_endocrinos',
                'historia_familiar_endocrina',
                'exame_tireoide',
                'exame_pele',
                'distribuicao_gorduras',
                'sinais_vitais_especificos',
            ]);

            // Campos de Nefrologia
            $table->dropColumn([
                'sintomas_renais',
                'historia_renal',
                'localizacao_edema',
            ]);

            // Campos de Hematologia
            $table->dropColumn([
                'sintomas_hematologicos',
                'historia_familiar_hematologica',
                'exame_palidez',
                'exame_linfonodos',
                'exame_hepatosplenomegalia',
                'sinais_sangramento',
            ]);

            // Campos de Reumatologia
            $table->dropColumn([
                'sintomas_reumaticos',
                'historia_familiar_reumatica',
                'articulacoes_afetadas',
                'dor_articular',
                'edema_articular',
                'rigidez_matinal',
                'limitacao_movimento',
            ]);
        });
    }
};

