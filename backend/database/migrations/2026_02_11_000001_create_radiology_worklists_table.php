<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('radiology_worklists')) {
            return;
        }

        Schema::create('radiology_worklists', function (Blueprint $table) {
            $table->id();
            $table->foreignId('hospital_id')->nullable()->constrained('hospitais')->onDelete('set null');
            $table->foreignId('paciente_id')->nullable()->constrained('pacientes')->onDelete('set null');
            $table->string('patient_id', 64)->comment('PatientID DICOM (ex: numero_paciente)');
            $table->string('patient_name', 255);
            $table->date('birth_date');
            $table->char('sex', 1)->default('O'); // M, F, O
            $table->string('accession_number', 64);
            $table->string('procedure_description', 255);
            $table->string('modality', 16)->default('DX'); // DX, CR, CT, MR, etc.
            $table->string('scheduled_station_ae', 64)->default('ORTHANC');
            $table->date('scheduled_date');
            $table->time('scheduled_time');
            $table->string('referring_physician', 255)->nullable();
            $table->string('requested_procedure_id', 64)->nullable();
            $table->enum('status', ['SCHEDULED', 'IN_PROGRESS', 'DONE', 'CANCELED'])->default('SCHEDULED');
            $table->timestamps();
        });

        Schema::table('radiology_worklists', function (Blueprint $table) {
            $table->index(['status', 'scheduled_date'], 'rw_status_date_idx');
            $table->index('scheduled_station_ae', 'rw_station_ae_idx');
            $table->index('patient_id', 'rw_patient_id_idx');
            $table->index('accession_number', 'rw_accession_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('radiology_worklists');
    }
};
