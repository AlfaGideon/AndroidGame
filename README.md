# GameDev Agent Studio APK — Мобильный ИИ-Планировщик Игр

Первое приложение в рамках нашего двухэтапного пайплайна создания мобильной Android-игры:

1. **Этап 1 (Это приложение — `GameDev-Agent-Studio-v1.0.apk`):** Нативное Android-приложение (Capacitor + React + TypeScript) с вшитыми open-source геймдев-агентами из репозиториев [`pamirtuna/gamestudio-subagents`](https://github.com/pamirtuna/gamestudio-subagents) и [`guangyuspace/codex-gamestudio-skill`](https://github.com/guangyuspace/codex-gamestudio-skill).
2. **Этап 2 (Следующий шаг):** Внутри приложения формируется и скачивается полный технический и геймдизайнерский документ **`GAME_PLAN.md`**, на основе которого собирается уже сама мобильная игра в формате `.apk`.

## Что внутри приложения

- **100% Автономная работа из коробки (без API-ключей и интернета):**
  - **5 пошаговых агентов:** `Market Analyst` (тренды Sensor Tower / AppMagic 2026) → `Sr Game Designer` (MDA, столпы, анти-столпы, 3 петли) → `Economy & Balance Agent` (валюты, кривая сложности, мета-магазин) → `Mobile UI/UX & Game Feel` (правило 48dp, чистый HUD, чек-лист джуса) → `Producer & Game Architect`.
  - **6 преднастроенных шаблонов самых горячих мобильных жанров 2026 года (`Hybrid-Casual`):**
    1. *Tactical Grid / Backpack Roguelite Defense*
    2. *Hybrid Block-Blast RPG Puzzle*
    3. *One-Thumb Pocket Arena Survivor*
    4. *Tactile Color Sort & Jam Puzzle*
    5. *Cozy Merge-2 Workshop & Orders*
    6. *Casual Merge / Roguelike Tower Defense*
  - **Автоматический аудит плана (Agent Quality Gate 0–100%)** и экспорт готового `GAME_PLAN.md` в 1 нажатие (скачивание файла, системное меню «Поделиться» на Android или копирование в буфер).
  - **Встроенная библиотека оригинальных промптов GitHub-агентов** (`agents_bundle/`).
  - **Опциональный режим BYOK:** при желании в настройках можно указать свой ключ OpenRouter / OpenAI / Gemini / Groq для свободного диалога с агентами.

## Локальный запуск и сборка

```bash
npm install
npm run dev       # Живое превью (0.0.0.0:5173)
npm run cap:sync  # Сборка и синхронизация с нативным Android-проектом
```
