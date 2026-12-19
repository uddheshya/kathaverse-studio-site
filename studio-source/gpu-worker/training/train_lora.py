"""Launch the upstream DiffSynth Wan 2.2 5B LoRA trainer on one GPU."""
import argparse
import json
import subprocess
import sys
from pathlib import Path

REVISION = '7731c85a50dd2c2fed929444baf130762678694b'
MODEL_FILES = (
    'Wan-AI/Wan2.2-TI2V-5B:diffusion_pytorch_model*.safetensors,'
    'Wan-AI/Wan2.2-TI2V-5B:models_t5_umt5-xxl-enc-bf16.pth,'
    'Wan-AI/Wan2.2-TI2V-5B:Wan2.2_VAE.pth'
)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--repo', required=True, type=Path, help='Pinned DiffSynth-Studio checkout')
    parser.add_argument('--dataset', required=True, type=Path, help='Prepared dataset folder')
    parser.add_argument('--output', required=True, type=Path, help='New checkpoint folder')
    parser.add_argument('--epochs', type=int, default=5)
    parser.add_argument('--repeat', type=int, default=10)
    parser.add_argument('--dry-run', action='store_true')
    args = parser.parse_args()
    repo, dataset, output = (p.resolve() for p in (args.repo, args.dataset, args.output))
    trainer = repo / 'examples/wanvideo/model_training/train.py'
    manifest = dataset / 'train.jsonl'
    if not trainer.is_file() or not manifest.is_file():
        parser.error('The upstream trainer and prepared train.jsonl must exist.')
    if args.epochs < 1 or args.repeat < 1 or output.exists():
        parser.error('Epochs and repeat must be positive and output must be a new folder.')
    revision = subprocess.check_output(['git', '-C', str(repo), 'rev-parse', 'HEAD'], text=True).strip()
    if revision != REVISION:
        parser.error(f'Use DiffSynth-Studio revision {REVISION} for this starter.')
    for line in manifest.read_text(encoding='utf-8').splitlines():
        row = json.loads(line)
        if not row.get('prompt') or not (dataset / row.get('video', '')).is_file():
            parser.error('A training record is missing its video or prompt.')
    command = [
        sys.executable, '-m', 'accelerate.commands.launch', '--num_processes', '1',
        '--mixed_precision', 'bf16', str(trainer),
        '--dataset_base_path', str(dataset), '--dataset_metadata_path', str(manifest),
        '--data_file_keys', 'video', '--height', '480', '--width', '832', '--num_frames', '49',
        '--dataset_repeat', str(args.repeat), '--model_id_with_origin_paths', MODEL_FILES,
        '--learning_rate', '1e-4', '--num_epochs', str(args.epochs),
        '--remove_prefix_in_ckpt', 'pipe.dit.', '--output_path', str(output),
        '--lora_base_model', 'dit', '--lora_target_modules', 'q,k,v,o,ffn.0,ffn.2',
        '--lora_rank', '32', '--use_gradient_checkpointing',
    ]
    print(subprocess.list2cmdline(command), flush=True)
    if not args.dry_run:
        subprocess.run(command, cwd=repo, check=True)


if __name__ == '__main__':
    main()
