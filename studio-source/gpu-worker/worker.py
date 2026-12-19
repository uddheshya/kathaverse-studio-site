"""Single-GPU Wan video worker for Kathaverse Studio."""
import hmac
import json
import os
import subprocess
import threading
import uuid
import wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Literal

import torch
from fastapi import FastAPI, Header, HTTPException
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

TOKEN = os.environ.get('WAN_WORKER_TOKEN', '')
if not TOKEN:
    raise RuntimeError('Set WAN_WORKER_TOKEN before starting the worker.')
ROOT = Path(os.environ.get('WAN_JOB_DIR', './jobs')).resolve()
ROOT.mkdir(parents=True, exist_ok=True)
MODEL = os.environ.get('WAN_MODEL', 'Wan-AI/Wan2.2-TI2V-5B-Diffusers')
LORA = os.environ.get('WAN_LORA_PATH', '')
DIFFSYNTH_LORA = os.environ.get('WAN_DIFFSYNTH_LORA_PATH', '')
if LORA and DIFFSYNTH_LORA:
    raise RuntimeError('Select either a Diffusers or a DiffSynth LoRA, not both.')
if DIFFSYNTH_LORA and not Path(DIFFSYNTH_LORA).is_file():
    raise RuntimeError('WAN_DIFFSYNTH_LORA_PATH must point to a checkpoint file.')
MAX_PENDING = max(1, int(os.environ.get('WAN_MAX_PENDING', '4')))
executor = ThreadPoolExecutor(max_workers=1)
lock = threading.Lock()
jobs = {}
pipeline = None
app = FastAPI(title='Kathaverse GPU worker')


class JobRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=7000)
    seconds: int = Field(ge=3, le=5)
    language: Literal['English', 'Hindi']
    dialogue: list[str] = Field(default_factory=list, max_length=12)


def authorize(authorization: str | None):
    if not hmac.compare_digest(authorization or '', 'Bearer ' + TOKEN):
        raise HTTPException(status_code=401, detail='Worker token required.')


def save_status(job_id, status, message=''):
    record = {'id': job_id, 'status': status, 'message': message}
    with lock:
        jobs[job_id] = record
    temp = ROOT / job_id / 'status.tmp'
    temp.write_text(json.dumps(record), encoding='utf-8')
    temp.replace(ROOT / job_id / 'status.json')


def get_pipeline():
    global pipeline
    if pipeline is None:
        if DIFFSYNTH_LORA:
            from diffsynth.pipelines.wan_video import ModelConfig, WanVideoPipeline
            model_id = 'Wan-AI/Wan2.2-TI2V-5B'
            pipe = WanVideoPipeline.from_pretrained(
                torch_dtype=torch.bfloat16, device='cuda',
                model_configs=[
                    ModelConfig(model_id=model_id, origin_file_pattern='models_t5_umt5-xxl-enc-bf16.pth'),
                    ModelConfig(model_id=model_id, origin_file_pattern='diffusion_pytorch_model*.safetensors'),
                    ModelConfig(model_id=model_id, origin_file_pattern='Wan2.2_VAE.pth'),
                ],
            )
            pipe.load_lora(pipe.dit, DIFFSYNTH_LORA, alpha=1.0)
            pipeline = pipe
            return pipeline
        from diffusers import AutoencoderKLWan, WanPipeline
        vae = AutoencoderKLWan.from_pretrained(MODEL, subfolder='vae', torch_dtype=torch.float32)
        pipeline = WanPipeline.from_pretrained(MODEL, vae=vae, torch_dtype=torch.bfloat16)
        if LORA:
            pipeline.load_lora_weights(LORA)
        pipeline.enable_model_cpu_offload()
    return pipeline


def add_voice(source, destination, lines, language, seconds, work):
    if not lines:
        source.replace(destination)
        return
    speech_files = []
    slot = seconds / len(lines)
    for index, text in enumerate(lines):
        text = str(text).strip()[:400]
        if not text:
            continue
        wav = work / ('voice-' + str(index) + '.wav')
        try:
            subprocess.run(
                ['espeak-ng', '-v', 'hi' if language == 'Hindi' else 'en-us',
                 '-s', '160', '-w', str(wav), '--stdin'],
                input=text, text=True, check=True, timeout=20, capture_output=True,
            )
        except (FileNotFoundError, subprocess.SubprocessError):
            source.replace(destination)
            return
        with wave.open(str(wav), 'rb') as audio:
            length = audio.getnframes() / audio.getframerate()
        speech_files.append((wav, index, max(1.0, min(2.0, length / max(0.4, slot - 0.1)))))
    if not speech_files:
        source.replace(destination)
        return
    command = ['ffmpeg', '-y', '-i', str(source)]
    filters = []
    for n, (wav, index, speed) in enumerate(speech_files, 1):
        command += ['-i', str(wav)]
        delay = round(index * slot * 1000)
        filters.append('[' + str(n) + ':a]atempo=' + str(speed) +
                       ',atrim=duration=' + str(slot) + ',adelay=' + str(delay) +
                       ':all=1[a' + str(n) + ']')
    labels = ''.join('[a' + str(n) + ']' for n in range(1, len(speech_files) + 1))
    filters.append(labels + 'amix=inputs=' + str(len(speech_files)) +
                   ':duration=longest:normalize=0,apad[out]')
    command += ['-filter_complex', ';'.join(filters), '-map', '0:v', '-map', '[out]',
                '-t', str(seconds), '-c:v', 'copy', '-c:a', 'aac', '-movflags', '+faststart',
                str(destination)]
    subprocess.run(command, check=True, timeout=60, capture_output=True)


def generate(job_id, request):
    work = ROOT / job_id
    try:
        save_status(job_id, 'running')
        from diffusers.utils import export_to_video
        pipe = get_pipeline()
        with torch.inference_mode():
            if DIFFSYNTH_LORA:
                result = pipe(
                    prompt=request.prompt, height=704, width=1280,
                    num_frames=request.seconds * 24 + 1,
                    num_inference_steps=40, tiled=True,
                )
            else:
                result = pipe(
                    prompt=request.prompt, height=704, width=1280,
                    num_frames=request.seconds * 24 + 1,
                    num_inference_steps=40, guidance_scale=5.0,
                ).frames[0]
        raw = work / 'raw.mp4'
        trimmed = work / 'trimmed.mp4'
        export_to_video(result, str(raw), fps=24)
        subprocess.run(
            ['ffmpeg', '-y', '-i', str(raw), '-t', str(request.seconds),
             '-c:v', 'copy', '-movflags', '+faststart', str(trimmed)],
            check=True, timeout=60, capture_output=True,
        )
        add_voice(trimmed, work / 'film.mp4', request.dialogue,
                  request.language, request.seconds, work)
        raw.unlink(missing_ok=True)
        save_status(job_id, 'complete')
    except Exception as exc:
        save_status(job_id, 'failed', 'GPU generation failed. Check worker logs and GPU memory.')
        print('Generation failed:', job_id, repr(exc), flush=True)
        if torch.cuda.is_available():
            torch.cuda.empty_cache()


@app.get('/health')
def health(authorization: str | None = Header(default=None)):
    authorize(authorization)
    return {'ready': torch.cuda.is_available(), 'model': 'Wan-AI/Wan2.2-TI2V-5B' if DIFFSYNTH_LORA else MODEL}


@app.post('/jobs')
def create_job(request: JobRequest, authorization: str | None = Header(default=None)):
    authorize(authorization)
    if not torch.cuda.is_available():
        raise HTTPException(status_code=503, detail='A CUDA GPU is required.')
    if any(len(line) > 400 for line in request.dialogue):
        raise HTTPException(status_code=400, detail='Dialogue lines must be at most 400 characters.')
    with lock:
        pending = sum(job['status'] in ('queued', 'running') for job in jobs.values())
        if pending >= MAX_PENDING:
            raise HTTPException(status_code=429, detail='The GPU queue is full.')
        job_id = str(uuid.uuid4())
        (ROOT / job_id).mkdir()
        jobs[job_id] = {'id': job_id, 'status': 'queued', 'message': ''}
    save_status(job_id, 'queued')
    executor.submit(generate, job_id, request)
    return {'id': job_id}


def job_folder(job_id):
    try:
        if str(uuid.UUID(job_id)) != job_id:
            raise ValueError()
    except ValueError:
        raise HTTPException(status_code=404, detail='Job not found.')
    return ROOT / job_id


@app.get('/jobs/{job_id}')
def get_job(job_id: str, authorization: str | None = Header(default=None)):
    authorize(authorization)
    work = job_folder(job_id)
    with lock:
        record = jobs.get(job_id)
    if record:
        return record
    status = work / 'status.json'
    if not status.exists():
        raise HTTPException(status_code=404, detail='Job not found.')
    record = json.loads(status.read_text(encoding='utf-8'))
    if record['status'] in ('queued', 'running'):
        record = {'id': job_id, 'status': 'failed', 'message': 'The worker restarted during rendering.'}
    return record


@app.get('/jobs/{job_id}/video')
def get_video(job_id: str, authorization: str | None = Header(default=None)):
    authorize(authorization)
    path = job_folder(job_id) / 'film.mp4'
    if not path.exists():
        raise HTTPException(status_code=404, detail='Video not ready.')
    return FileResponse(path, media_type='video/mp4', filename='film.mp4')
