<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('raio_x_imagens')) {
            return;
        }
        Schema::create('raio_x_imagens', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('hospital_id')->nullable();
            $table->foreign('hospital_id')->references('id')->on('hospitais')->onDelete('set null');
            $table->foreignId('paciente_id')->nullable()->constrained()->onDelete('set null');
            $table->foreignId('consulta_id')->nullable()->constrained()->onDelete('set null');

            $table->string('orthanc_study_id', 64)->nullable()->index();
            $table->string('orthanc_series_id', 64)->nullable()->index();
            $table->string('orthanc_instance_id', 64)->unique();
            $table->string('orthanc_patient_id', 64)->nullable()->index();

            $table->string('modality', 16)->nullable(); // DX, CR, etc.
            $table->string('descricao', 512)->nullable();
            $table->date('data_exame')->nullable();
            $table->time('hora_exame')->nullable();

            $table->boolean('processado')->default(false);
            $table->json('metadata')->nullable(); // PatientName, PatientID, StudyDescription, etc.

            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('raio_x_imagens');
    }
};
