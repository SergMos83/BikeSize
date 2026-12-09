import os
import re
from pathlib import Path

IGNORE_DIRS = {
    ".git", ".ai-docs", ".cline", ".clinerules", "node_modules", 
    "__pycache__", ".venv", "venv", "dist", "build", ".next", "scripts"
}
CODE_EXTS = {".py", ".js", ".ts", ".tsx", ".jsx", ".go", ".rs", ".java", ".cs", ".php"}

# Паттерны для поиска объявлений классов и функций без чтения логики
PATTERNS = [
    re.compile(r"^\s*(?:export\s+)?(?:async\s+)?(?:def|class|function|func|struct|interface|type)\s+([a-zA-Z0-9_]+)"),
    re.compile(r"^\s*(?:export\s+)?const\s+([a-zA-Z0-9_]+)\s*=\s*(?:async\s*)?\(")
]

def scan_file(filepath: Path):
    symbols = []
    line_count = 0
    try:
        with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
            for line_num, line in enumerate(f, 1):
                line_count = line_num
                for pat in PATTERNS:
                    match = pat.match(line)
                    if match:
                        symbols.append(f"{match.group(1)} (L{line_num})")
                        break
    except Exception:
        pass
    return line_count, symbols

def generate_map(root_dir="."):
    lines = ["# Codebase Map (Auto-generated)\n", "Use this map to locate symbols before reading files.\n"]
    root = Path(root_dir)
    
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames[:] = [d for d in dirnames if d not in IGNORE_DIRS]
        dirnames.sort()
        filenames.sort()
        
        rel_dir = Path(dirpath).relative_to(root)
        for fname in filenames:
            fpath = Path(dirpath) / fname
            if fpath.suffix not in CODE_EXTS:
                continue
                
            rel_path = (rel_dir / fname).as_posix()
            loc, symbols = scan_file(fpath)
            warn = " [WARNING: >250 LOC - SPLIT REQUIRED]" if loc > 250 else ""
            sym_str = ", ".join(symbols) if symbols else "no top-level symbols"
            lines.append(f"- `{rel_path}` ({loc} LOC){warn}: {sym_str}")

    out_path = root / ".ai-docs" / "CODEBASE_MAP.md"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"Map updated: {out_path} ({len(lines)-2} files indexed)")

if __name__ == "__main__":
    generate_map()
