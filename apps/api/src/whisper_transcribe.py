import sys
import json
import warnings
import os
from io import StringIO

warnings.filterwarnings('ignore')

INITIAL_PROMPT_ID = "Halo teman-teman, jadi gini guys, oke jadi, kita lanjut ya, jadi intinya gitu loh, makasih banget, oke deh"


def main():
    if len(sys.argv) < 2:
        print(json.dumps({'error': 'No audio path provided'}))
        sys.exit(1)

    audio_path = sys.argv[1]
    language = sys.argv[2] if len(sys.argv) >= 3 and sys.argv[2] else None

    if not os.path.exists(audio_path):
        print(json.dumps({'error': f'Audio file not found: {audio_path}'}))
        sys.exit(1)

    file_size = os.path.getsize(audio_path)
    if file_size < 100:
        print(json.dumps({'error': f'Audio file too small ({file_size} bytes), likely corrupted'}))
        sys.exit(1)

    model_size = os.environ.get('WHISPER_MODEL', 'base')

    try:
        try:
            from faster_whisper import WhisperModel
            model = WhisperModel(model_size, device='cpu', compute_type='int8')
            transcribe_kwargs = {
                'word_timestamps': True,
                'vad_filter': True,
                'initial_prompt': INITIAL_PROMPT_ID if language in (None, 'id') else None,
            }
            if language:
                transcribe_kwargs['language'] = language
            segments, info = model.transcribe(audio_path, **{k: v for k, v in transcribe_kwargs.items() if v is not None})
            words = []
            for seg in segments:
                for w in (seg.words or []):
                    text = (w.word or '').strip()
                    if text:
                        words.append({
                            'text': text,
                            'start': round(w.start, 3),
                            'end': round(w.end, 3),
                        })
            print(json.dumps({
                'text': ' '.join(w['text'] for w in words).strip(),
                'words': words,
                'language': getattr(info, 'language', None) or language or 'unknown',
            }))
            return
        except ImportError:
            pass

        import whisper

        old_stdout = sys.stdout
        sys.stdout = StringIO()
        try:
            model = whisper.load_model(model_size)
            transcribe_kwargs = {
                'word_timestamps': True,
                'fp16': False,
                'verbose': False,
            }
            if language:
                transcribe_kwargs['language'] = language
            else:
                transcribe_kwargs['initial_prompt'] = INITIAL_PROMPT_ID

            result = model.transcribe(audio_path, **transcribe_kwargs)
        finally:
            sys.stdout = old_stdout

        detected_lang = result.get('language', language or 'unknown')

        words = []
        for seg in result.get('segments', []):
            for w in seg.get('words', []):
                text = w.get('word', '').strip()
                if text:
                    words.append({
                        'text': text,
                        'start': round(w.get('start', 0), 3),
                        'end': round(w.get('end', 0), 3),
                    })

        print(json.dumps({
            'text': result.get('text', '').strip(),
            'words': words,
            'language': detected_lang,
        }))
    except Exception as e:
        print(json.dumps({'error': str(e)}))
        sys.exit(1)


if __name__ == '__main__':
    main()
