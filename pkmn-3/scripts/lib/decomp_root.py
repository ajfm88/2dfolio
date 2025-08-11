import os
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]

def decomp_root():
    return Path(os.path.abspath(os.environ.get('DECOMP_ROOT') or PROJECT_ROOT.parent / 'refs' / 'pokeemerald'))
