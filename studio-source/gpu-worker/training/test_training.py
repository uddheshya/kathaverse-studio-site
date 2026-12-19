import csv
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import prepare_dataset
import train_lora


class TrainingStarterTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.root = Path(self.temp.name)
        self.addCleanup(self.temp.cleanup)

    def manifest(self, rows):
        with (self.root / 'manifest.csv').open('w', newline='', encoding='utf-8') as f:
            writer = csv.writer(f)
            writer.writerow(['video', 'prompt', 'rights'])
            writer.writerows(rows)

    @patch.object(prepare_dataset, 'inspect_video', return_value=3.0)
    def test_prepare_and_preserve_split(self, _inspect):
        (self.root / 'a.mp4').write_bytes(b'first clip')
        (self.root / 'b.mp4').write_bytes(b'second clip')
        self.manifest([['a.mp4', 'Forest', 'Owned'], ['b.mp4', 'City', 'Owned']])
        self.assertEqual(prepare_dataset.prepare(self.root, 0.1), (1, 1))
        rows = [json.loads((self.root / name).read_text(encoding='utf-8'))
                for name in ('train.jsonl', 'validation.jsonl')]
        self.assertEqual({r['video'] for r in rows}, {'a.mp4', 'b.mp4'})
        with self.assertRaises(FileExistsError):
            prepare_dataset.prepare(self.root, 0.1)

    @patch.object(prepare_dataset, 'inspect_video', return_value=3.0)
    def test_reject_duplicate_content(self, _inspect):
        (self.root / 'a.mp4').write_bytes(b'same')
        (self.root / 'b.mp4').write_bytes(b'same')
        self.manifest([['a.mp4', 'Forest', 'Owned'], ['b.mp4', 'Forest', 'Owned']])
        with self.assertRaisesRegex(ValueError, 'duplicate'):
            prepare_dataset.prepare(self.root, 0.1)

    def test_reject_missing_rights(self):
        (self.root / 'a.mp4').write_bytes(b'clip')
        self.manifest([['a.mp4', 'Forest', '']])
        with self.assertRaisesRegex(ValueError, 'rights'):
            prepare_dataset.prepare(self.root, 0.1)

    def test_dry_run_does_not_start_training(self):
        repo = self.root / 'upstream'
        trainer = repo / 'examples/wanvideo/model_training/train.py'
        trainer.parent.mkdir(parents=True)
        trainer.write_text('', encoding='utf-8')
        (self.root / 'a.mp4').write_bytes(b'clip')
        (self.root / 'train.jsonl').write_text('{"video":"a.mp4","prompt":"Forest"}\n', encoding='utf-8')
        argv = ['train_lora.py', '--repo', str(repo), '--dataset', str(self.root),
                '--output', str(self.root / 'new-output'), '--dry-run']
        with patch.object(sys, 'argv', argv), \
             patch.object(train_lora.subprocess, 'check_output', return_value=train_lora.REVISION), \
             patch.object(train_lora.subprocess, 'run') as run:
            train_lora.main()
        run.assert_not_called()


if __name__ == '__main__':
    unittest.main()
