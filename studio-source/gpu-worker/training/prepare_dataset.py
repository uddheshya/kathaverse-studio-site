"""Validate licensed video clips and write DiffSynth training manifests."""
import argparse
import csv
import hashlib
import json
import random
import subprocess
from pathlib import Path


def inspect_video(path: Path) -> float:
    result = subprocess.run(
        ['ffprobe', '-v', 'error', '-select_streams', 'v:0',
         '-show_entries', 'stream=duration,width,height:format=duration', '-of', 'json', str(path)],
        check=True, capture_output=True, text=True, timeout=30,
    )
    info = json.loads(result.stdout)
    stream = (info.get('streams') or [{}])[0]
    if not stream.get('width') or not stream.get('height'):
        raise ValueError('No video stream')
    return float(stream.get('duration') or info.get('format', {}).get('duration') or 0)


def digest(path: Path) -> str:
    h = hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


def prepare(root: Path, validation_fraction: float) -> tuple[int, int]:
    root = root.resolve()
    if not 0 < validation_fraction < 1:
        raise ValueError('Validation fraction must be between 0 and 1')
    records, hashes = [], set()
    with (root / 'manifest.csv').open(encoding='utf-8-sig', newline='') as f:
        reader = csv.DictReader(f)
        if not {'video', 'prompt', 'rights'}.issubset(reader.fieldnames or []):
            raise ValueError('manifest.csv needs video, prompt and rights columns')
        for line, row in enumerate(reader, 2):
            video = (root / (row['video'] or '')).resolve()
            if not video.is_relative_to(root) or not video.is_file():
                raise ValueError(f'Row {line}: video must exist inside the dataset folder')
            if not (row['prompt'] or '').strip() or not (row['rights'] or '').strip():
                raise ValueError(f'Row {line}: prompt and rights are required')
            if inspect_video(video) < 49 / 24:
                raise ValueError(f'Row {line}: clip needs at least 49 frames at 24 fps')
            checksum = digest(video)
            if checksum in hashes:
                raise ValueError(f'Row {line}: duplicate video content')
            hashes.add(checksum)
            records.append({'video': video.relative_to(root).as_posix(), 'prompt': row['prompt'].strip()})
    if len(records) < 2:
        raise ValueError('At least two distinct clips are needed for a train/validation split')
    random.Random(42).shuffle(records)
    n = max(1, min(len(records) - 1, round(len(records) * validation_fraction)))
    for name in ('train.jsonl', 'validation.jsonl'):
        if (root / name).exists():
            raise FileExistsError(f'{name} already exists. Move it before preparing again.')
    for name, rows in [('train.jsonl', records[n:]), ('validation.jsonl', records[:n])]:
        with (root / name).open('x', encoding='utf-8') as f:
            for row in rows:
                f.write(json.dumps(row, ensure_ascii=False) + '\n')
    return len(records) - n, n


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('dataset', type=Path, help='Folder containing manifest.csv and videos')
    parser.add_argument('--validation-fraction', type=float, default=0.1)
    args = parser.parse_args()
    try:
        train, validation = prepare(args.dataset, args.validation_fraction)
        print(f'Prepared {train} training clips and {validation} validation clips.')
    except (ValueError, OSError, subprocess.SubprocessError) as exc:
        parser.exit(1, f'Preparation failed: {exc}\n')
