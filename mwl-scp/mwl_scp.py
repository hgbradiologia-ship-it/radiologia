#!/usr/bin/env python3
"""
MWL (Modality Worklist) DICOM SCP.
Recebe C-FIND do equipamento e retorna worklist da API Laravel.
"""
import os
import logging
from urllib.parse import urlencode

import requests
from pydicom.dataset import Dataset
from pynetdicom import AE, evt
from pynetdicom.sop_class import ModalityWorklistInformationFind, Verification

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("mwl-scp")

API_URL = os.environ.get("MWL_API_URL", "http://backend:8000")
MWL_TOKEN = os.environ.get("MWL_TOKEN", "")
AE_TITLE = os.environ.get("MWL_AE_TITLE", "MWL_SCP")
LISTEN_PORT = int(os.environ.get("MWL_PORT", "104"))
LISTEN_HOST = os.environ.get("MWL_HOST", "0.0.0.0")


def fetch_worklist_from_api(query_params: dict) -> list:
    """Obtém worklist da API Laravel."""
    url = f"{API_URL.rstrip('/')}/api/mwl/worklist"
    headers = {"Authorization": f"Bearer {MWL_TOKEN}"}
    try:
        r = requests.get(url, params=query_params, headers=headers, timeout=10)
        r.raise_for_status()
        return r.json()
    except requests.RequestException as e:
        logger.error("Erro ao obter worklist da API: %s", e)
        return []


def build_query_from_identifier(ds: Dataset) -> dict:
    """Extrai parâmetros de query do dataset C-FIND recebido."""
    params = {}
    if hasattr(ds, "PatientID") and ds.PatientID:
        params["PatientID"] = str(ds.PatientID)
    if hasattr(ds, "PatientName") and ds.PatientName:
        params["PatientName"] = str(ds.PatientName)
    if hasattr(ds, "AccessionNumber") and ds.AccessionNumber:
        params["AccessionNumber"] = str(ds.AccessionNumber)
    if hasattr(ds, "ScheduledProcedureStepSequence") and ds.ScheduledProcedureStepSequence:
        seq = ds.ScheduledProcedureStepSequence[0]
        if hasattr(seq, "Modality") and seq.Modality:
            params["Modality"] = str(seq.Modality)
        if hasattr(seq, "ScheduledStationAETitle") and seq.ScheduledStationAETitle:
            params["ScheduledStationAETitle"] = str(seq.ScheduledStationAETitle)
        if hasattr(seq, "ScheduledProcedureStepStartDate") and seq.ScheduledProcedureStepStartDate:
            params["ScheduledProcedureStepStartDate"] = str(seq.ScheduledProcedureStepStartDate)
    return params


def worklist_entry_to_dataset(entry: dict) -> Dataset:
    """Converte entrada JSON da API para Dataset DICOM."""
    ds = Dataset()
    ds.PatientID = entry.get("PatientID", "")
    ds.PatientName = entry.get("PatientName", "")
    ds.PatientBirthDate = entry.get("PatientBirthDate", "")
    ds.PatientSex = entry.get("PatientSex", "O")
    ds.AccessionNumber = entry.get("AccessionNumber", "")
    ds.RequestingPhysician = entry.get("RequestingPhysician", "")
    ds.RequestedProcedureDescription = entry.get("RequestedProcedureDescription", "")
    ds.RequestedProcedureID = entry.get("RequestedProcedureID", "")
    seq_data = entry.get("ScheduledProcedureStepSequence", [{}])
    if seq_data:
        item = seq_data[0]
        sps = Dataset()
        sps.Modality = item.get("Modality", "DX")
        sps.ScheduledStationAETitle = item.get("ScheduledStationAETitle", "ORTHANC")
        sps.ScheduledProcedureStepStartDate = item.get("ScheduledProcedureStepStartDate", "")
        sps.ScheduledProcedureStepStartTime = item.get("ScheduledProcedureStepStartTime", "")
        sps.ScheduledProcedureStepDescription = item.get("ScheduledProcedureStepDescription", "")
        sps.ScheduledProcedureStepID = item.get("ScheduledProcedureStepID", "")
        ds.ScheduledProcedureStepSequence = [sps]
    return ds


def handle_c_find(event):
    """Handler para C-FIND (Modality Worklist)."""
    ds = event.identifier
    if ds is None:
        yield 0xC000, None
        return
    query = build_query_from_identifier(ds)
    logger.info("C-FIND worklist query: %s", query)
    items = fetch_worklist_from_api(query)
    logger.info("Resposta API: %d entradas", len(items))
    for item in items:
        if event.is_cancelled:
            yield 0xFE00, None
            return
        identifier = worklist_entry_to_dataset(item)
        yield 0xFF00, identifier
    yield 0x0000, None


def handle_c_echo(event):
    """Responde ao C-ECHO (teste de verificação DICOM) com sucesso."""
    return 0x0000


def main():
    if not MWL_TOKEN:
        logger.error("MWL_TOKEN não definido. Configure a variável de ambiente.")
        raise SystemExit(1)
    ae = AE(ae_title=AE_TITLE)
    ae.add_supported_context(Verification)  # C-ECHO para teste de conexão
    ae.add_supported_context(ModalityWorklistInformationFind)
    handlers = [
        (evt.EVT_C_ECHO, handle_c_echo),
        (evt.EVT_C_FIND, handle_c_find),
    ]
    logger.info("MWL SCP a escutar em %s:%d (AE=%s)", LISTEN_HOST, LISTEN_PORT, AE_TITLE)
    ae.start_server((LISTEN_HOST, LISTEN_PORT), evt_handlers=handlers)


if __name__ == "__main__":
    main()
