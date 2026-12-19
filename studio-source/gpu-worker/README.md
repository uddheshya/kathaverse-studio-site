# Kathaverse GPU worker

This worker runs the open-weight Wan 2.2 TI2V 5B model on your own CUDA GPU.
It generates short text-to-video clips and can add English or Hindi eSpeak
dialogue. The model is pretrained by Wan AI. It has not been trained from
scratch for Kathaverse. A custom fine-tune would require a licensed dataset,
training compute and separate evaluation.

## Requirements

Use a Linux CUDA machine with a compatible PyTorch installation. The Wan
project documents a 24 GB GPU configuration for its optimized 5B workflow.
Memory use and speed depend on the machine and the Diffusers version.
Install system packages ffmpeg and espeak-ng for video export and speech.
The first render downloads model weights. Allow substantial disk space and RAM.

## Run

1. Install the CUDA-enabled PyTorch build appropriate for your machine using
   the PyTorch installation guide.
2. Create a Python virtual environment and install requirements.txt.
3. Set WAN_WORKER_TOKEN to a private, randomly generated value. Optionally
   set WAN_JOB_DIR, WAN_MODEL, WAN_LORA_PATH and WAN_MAX_PENDING.
4. Run uvicorn worker:app --host 127.0.0.1 --port 8000 from this directory.
5. For the hosted Kathaverse app, make the worker available through an HTTPS
   endpoint you control. Configure WAN_WORKER_URL and WAN_WORKER_TOKEN
   in AppDeploy's secret-entry form. The token must match the worker setting.
6. In Kathaverse, select Own GPU and check the connection before rendering.

The worker processes one GPU job at a time. It has a configurable queue and
stores outputs under WAN_JOB_DIR. Manage disk usage and GPU costs on your
machine. It does not use Gemini or require a Google API key. No GPU was
provisioned by the Kathaverse deployment.

To use a compatible LoRA you have trained, set WAN_LORA_PATH to its local
directory for Diffusers adapters. For adapters trained with the included
DiffSynth starter, install DiffSynth as described in training/README.md and
set WAN_DIFFSYNTH_LORA_PATH to the resulting .safetensors file instead.
Training data and GPU capacity must be supplied separately.

Model and setup reference
https://github.com/Wan-Video/Wan2.2
https://huggingface.co/Wan-AI/Wan2.2-TI2V-5B-Diffusers
