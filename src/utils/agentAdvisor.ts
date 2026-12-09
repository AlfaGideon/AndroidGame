import { STUDIO_AGENTS } from '../data/bundledAgents';
import { GENRE_PRESETS } from '../data/genrePresets';
import type { AISettings, GamePlanState } from '../types';
import { evaluatePlanQuality } from './markdownGenerator';

const PROVIDER_ENDPOINTS: Record<AISettings['provider'], string> = {
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  openai: 'https://api.openai.com/v1/chat/completions',
  gemini_openai: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  groq: 'https://api.groq.com/openai/v1/chat/completions',
};

export function generateOfflineAgentAdvice(
  agentId: string,
  userQuestion: string,
  plan: GamePlanState
): string {
  const preset = GENRE_PRESETS[plan.genreId];
  const audit = evaluatePlanQuality(plan);
  const q = userQuestion.toLowerCase();

  if (agentId === 'market_analyst') {
    if (q.includes('конкурент') || q.includes('рынок') || q.includes('популяр')) {
      return `📊 **Анализ рынка для «${plan.projectName}» (${preset.titleRu}):**\n\n` +
        `• **Вердикт:** ${preset.verdict} (${preset.opportunityScore}/10)\n` +
        `• **Динамика 2026:** ${preset.revenueTrend2026}\n` +
        `• **Ориентиры ниши:** ${preset.benchmarkGames.join(', ')}\n\n` +
        `**Совет агента:** Не копируй визуал лидеров один в один. Сделай упор на свою фишку: *«${plan.customTwist}»* и держи длину раунда около **${plan.sessionMinutes} мин** в портретном режиме — это даёт лучшее удержание D1/D7 без платного трафика.`;
    }
    return `📈 **Рекомендация Market Analyst:**\n\n` +
      `Твой проект **«${plan.projectName}»** попадает в самый быстрорастущий сегмент мобилок — **Hybrid-Casual**.\n` +
      `1. **Сильная сторона:** ${preset.whyPlayersLoveIt}\n` +
      `2. **Скорость запуска:** ${preset.whyBuildableToday}\n` +
      `3. **Текущая оценка рыночного соответствия плана:** **${audit.marketFit}/100**.\n` +
      (audit.warnings.length > 0
        ? `\n⚠️ **На что обратить внимание:** ${audit.warnings[0]}`
        : `\n✅ Критических рыночных рисков не обнаружено — ниша отлично подходит для быстрой сборки APK!`);
  }

  if (agentId === 'sr_game_designer') {
    return `🎯 **Разбор Sr Game Designer (методология MDA):**\n\n` +
      `• **Целевая эмоция:** ${plan.targetEmotion}\n` +
      `• **Микро-петля (каждые 3–5 сек):** ${plan.microLoop}\n` +
      `• **Механик в ядре:** ${plan.selectedMechanics.length} шт. (оптимально 4–6 для комбинаторной глубины).\n\n` +
      `**Правило Smallest Playable Proof:** Убедись, что уже на 1-й минуте игры у игрока есть выбор с понятным компромиссом (например, потратить ресурс на мгновенное усиление или приберечь ради синергии/комбо). Всё, что есть в списке *Anti-Pillars* (${plan.antiPillars.length} п.), безжалостно отсекаем в первой версии!`;
  }

  if (agentId === 'economy_designer') {
    return `🪙 **Аудит экономики и баланса (Source → Sink):**\n\n` +
      `• **Боевая валюта:** ${plan.primaryCurrency}\n` +
      `• **Мета-валюта:** ${plan.metaCurrency}\n` +
      `• **Этапов в забеге:** ${plan.startingWaveOrLevelCount} (профиль: *${plan.difficultyCurve}*)\n\n` +
      `**Золотое правило удержания D1:** Даже если игрок проиграл на 3–4 этапе первой сессии, выдай ему столько мета-кристаллов, чтобы он **сразу купил 1-й апгрейд** (${plan.metaUpgrades[0] || 'Базовое усиление'}) и захотел тут же нажать «Играть снова»!`;
  }

  if (agentId === 'ui_ux_juice') {
    return `📱 **Аудит Mobile UI/UX Quality Gate & Game Feel:**\n\n` +
      `• **Оценка мобильного UX:** **${audit.mobileUxSafety}/100**\n` +
      `• **Тач-зоны:** минимум \`${plan.minTouchTargetDp}dp\` | **Блоков в HUD:** макс. \`${plan.maxHudElements}\`\n` +
      `• **Активных эффектов джуса:** ${plan.juiceFeatures.length} шт.\n\n` +
      `**Совет по полировке:** Самый дешёвый в разработке, но самый мощный по дофамину приём — **повышение питча звука (+1 полутон за каждое звено комбо)** + **пружинящий скейл (1.0 → 1.22 → 1.0 за 140 мс)** при слиянии или попадании.`;
  }

  return `🏗️ **План от Producer & Game Architect:**\n\n` +
    `• **Готовность к реализации:** **${audit.scopeFeasibility}/100** (Общий балл плана: **${audit.overall}/100**)\n` +
    `• **Стек:** \`${plan.techStackId}\` | **Автосохранение при сворачивании:** ${plan.autoSaveOnPause ? 'Включено' : 'Выключено'}\n\n` +
    `**Следующий шаг:** Перейди на вкладку **«MD План»**, нажми **«Скачать GAME_PLAN.md»** (или скопируй его) и передай этот файл на сборку игры — в нём уже заложены структура модулей, баланс и 4 этапа реализации до готового Android APK!`;
}

export async function askStudioAgent(
  agentId: string,
  userQuestion: string,
  plan: GamePlanState,
  aiSettings: AISettings
): Promise<{ reply: string; isOffline: boolean }> {
  const agent = STUDIO_AGENTS.find((a) => a.id === agentId) ?? STUDIO_AGENTS[0];

  if (!aiSettings.apiKey.trim()) {
    return {
      reply: generateOfflineAgentAdvice(agentId, userQuestion, plan),
      isOffline: true,
    };
  }

  const endpoint = aiSettings.customBaseUrl.trim() || PROVIDER_ENDPOINTS[aiSettings.provider];
  const preset = GENRE_PRESETS[plan.genreId];

  const systemMessage = `${agent.systemPromptRu}

Контекст текущего проекта пользователя:
- Название: ${plan.projectName}
- Слоган: ${plan.tagline}
- Жанр: ${preset.titleRu}
- Уникальная фишка (USP): ${plan.customTwist}
- Ориентация и сессия: ${plan.orientation}, ${plan.sessionMinutes} мин
- Столпы: ${plan.pillars.join('; ')}
- Механики: ${plan.selectedMechanics.join('; ')}

Отвечай лаконично (до 180 слов), конкретно и практически применимо для мобильной Android-игры.`;

  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${aiSettings.apiKey.trim()}`,
    };

    const res = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: aiSettings.model.trim() || 'openai/gpt-4o-mini',
        messages: [
          { role: 'system', content: systemMessage },
          { role: 'user', content: userQuestion },
        ],
        temperature: 0.65,
        max_tokens: 600,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      return {
        reply:
          `⚠️ Онлайн API вернул ошибку (${res.status}): ${errText.slice(0, 120)}.\n\n` +
          `Переключаюсь на встроенный автономный движок агента:\n\n` +
          generateOfflineAgentAdvice(agentId, userQuestion, plan),
        isOffline: true,
      };
    }

    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content === 'string' && content.trim().length > 0) {
      return { reply: content.trim(), isOffline: false };
    }

    return {
      reply: generateOfflineAgentAdvice(agentId, userQuestion, plan),
      isOffline: true,
    };
  } catch {
    return {
      reply:
        `📡 Нет ответа от внешнего LLM API — сработал встроенный офлайн-модуль агента:\n\n` +
        generateOfflineAgentAdvice(agentId, userQuestion, plan),
      isOffline: true,
    };
  }
}
