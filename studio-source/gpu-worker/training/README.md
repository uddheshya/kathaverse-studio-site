# Custom Wan LoRA starter

This starter adapts the pretrained Wan 2.2 TI2V 5B model using the upstream
DiffSynth-Studio trainer. The result is a custom LoRA adapter. Training a new
foundation model from random weights is a separate, much larger undertaking.
No dataset, trained weights or GPU are included. The GPU training and inference
path has not been run on CUDA in this environment.

## Prepare a GPU machine

Use Linux or WSL with a CUDA GPU, ample VRAM, disk and RAM. Install a CUDA-enabled
PyTorch build appropriate for your driver, then install the worker requirements,
ffmpeg and espeak-ng. Install the pinned upstream trainer in the same Python
environment. This downloads code and dependencies and may download model weights
when training starts.

```bash
git clone https://github.com/modelscope/DiffSynth-Studio.git
git -C DiffSynth-Studio checkout 7731c85a50dd2c2fed929444baf130762678694b
python -m pip install -r requirements.txt
python -m pip install -e ./DiffSynth-Studio
```

Run these commands from the GPU worker directory, or adjust the paths to match
your checkout. Read the upstream installation guide if your CUDA setup needs
different dependency versions.

## Prepare data

Create a dataset folder with `manifest.csv` and your original or licensed clips.
Copy the column layout from `manifest.example.csv`. Each row needs `video`,
`prompt` and `rights`. Record the ownership or license reference in `rights`.
Use distinct clips at least 49 frames long at 24 fps. Keep related source clips
in the same split to avoid evaluation leakage. The starter splits by individual
clip, so manually adjust the JSONL files for grouped sources when needed.

```bash
python training/prepare_dataset.py /path/to/dataset
```

This checks paths, clip duration and duplicate file content, then writes
`train.jsonl` and `validation.jsonl`. It does not verify license terms or run
validation inference. Review the split and prompts before training.

## Train

```bash
python training/train_lora.py --repo ./DiffSynth-Studio \
  --dataset /path/to/dataset --output /path/to/new-checkpoints --dry-run
python training/train_lora.py --repo ./DiffSynth-Studio \
  --dataset /path/to/dataset --output /path/to/new-checkpoints
```

The second command starts paid GPU compute if you are renting a machine.
`--epochs` and `--repeat` adjust the training length. Evaluate the resulting
checkpoint on held-out prompts and clips before using it in production.

## Run the adapter

Set `WAN_DIFFSYNTH_LORA_PATH` to an absolute path to the chosen
`.safetensors` checkpoint. Unset `WAN_LORA_PATH`, then start the worker as
described in the parent README. Connect the worker to Kathaverse and test a
short clip. DiffSynth adapters use the DiffSynth inference path in the worker.

Upstream examples and license information are at
https://github.com/modelscope/DiffSynth-Studio and
https://github.com/modelscope/DiffSynth-Studio/tree/7731c85a50dd2c2fed929444baf130762678694b/examples/wanvideo/model_training.
