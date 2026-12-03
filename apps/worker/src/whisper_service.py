#!/usr/bin/env python3
"""
Persistent Whisper service — load model once, transcribe many files via stdin.
Protocol: Node writes audio path (or "path\tlang") per line -> Python prints JSON per line
Backend: faster-whisper (CPU int8, hemat disk/RAM) bila terpasang; fallback openai-whisper.
"""
import sys, json, os

IND_PROMPT = "Transkripsi bahasa Indonesia resmi dan akurat dengan ejaan baku. Kata-kata: uangnya, uang, sudah, tidak, bagaimana, seperti, kalau, memakai, hanya, dapat."

BACKEND = None
try:
    from faster_whisper import WhisperModel
    BACKEND = "faster-whisper"
except ImportError:
    try:
        import whisper
        BACKEND = "whisper"
    except ImportError:
        print(json.dumps({"error": "whisper not installed"}), flush=True)
        sys.exit(1)

MODEL_SIZE = os.environ.get("WHISPER_MODEL", "base")

print(f"LOADING {MODEL_SIZE} ({BACKEND})...", file=sys.stderr, flush=True)
try:
    if BACKEND == "faster-whisper":
        model = WhisperModel(MODEL_SIZE, device="cpu", compute_type="int8")
    else:
        model = whisper.load_model(MODEL_SIZE)
    print("READY", flush=True)
    print(f"Whisper {MODEL_SIZE} READY ({BACKEND})", file=sys.stderr, flush=True)
except Exception as e:
    print(json.dumps({"error": f"load_model failed: {e}"}), flush=True)
    sys.exit(1)


def transcribe(path, language="id"):
    prompt = IND_PROMPT if language == "id" else None
    if BACKEND == "faster-whisper":
        kwargs = {
            "language": language,
            "word_timestamps": True,
            "vad_filter": True,
        }
        if prompt:
            kwargs["initial_prompt"] = prompt
        segments, _info = model.transcribe(path, **kwargs)
        words = []
        for s in segments:
            for w in (s.words or []):
                words.append({"text": w.word, "start": round(w.start, 3), "end": round(w.end, 3)})
        return {"text": "".join(w["text"] for w in words).strip(), "words": words}

    kwargs = {"word_timestamps": True, "fp16": False, "verbose": False, "language": language}
    if prompt:
        kwargs["initial_prompt"] = prompt
    r = model.transcribe(path, **kwargs)
    words = []
    for s in r.get("segments", []):
        for w in s.get("words", []):
            words.append({"text": w["word"], "start": round(w["start"], 3), "end": round(w["end"], 3)})
    return {"text": r.get("text", ""), "words": words}


for raw in sys.stdin:
    line = raw.strip()
    if not line:
        continue
    if line == "EXIT":
        break
    if "\t" in line:
        path, lang = line.split("\t", 1)
        lang = lang.strip() or "id"
    else:
        path, lang = line, "id"
    try:
        if not os.path.exists(path):
            print(json.dumps({"error": f"file not found: {path}"}), flush=True)
            continue
        print(json.dumps(transcribe(path, lang)), flush=True)
    except Exception as e:
        print(json.dumps({"error": str(e)}), flush=True)
