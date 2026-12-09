import { STUDIO_AGENTS } from '../data/bundledAgents';
import { ALL_GENRES, CORE_MECHANICS, PROGRESSION_SYSTEMS } from '../data/megaCatalog';
import type { AISettings, GamePlanStateV2 } from '../types';
import { evaluatePlanV2 } from './markdownGenerator';

const PROVIDER_ENDPOINTS: Record<AISettings['provider'], string> = {
  openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  openai: 'https://api.openai.com/v1/chat/completions',
  gemini_openai: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
  groq: 'https://api.groq.com/openai/v1/chat/completions',
};

export function generateOfflineAgentAdvice(
  agentId: string,
  userQuestion: string,
  plan: GamePlanStateV2
): string {
  const audit = evaluatePlanV2(plan);
  const selectedGenres = ALL_GENRES.filter((g) => plan.selectedGenreIds.includes(g.id));
  const genreTitles = [
    ...selectedGenres.map((g) => g.title),
    ...plan.customGenres.map((c) => `${c} (авторский)`),
  ];

  const coreTitles = CORE_MECHANICS.filter((m) => plan.selectedCoreMechanicIds.includes(m.id)).map(
    (m) => m.title
  );
  const progTitles = PROGRESSION_SYSTEMS.filter((p) =>
    plan.selectedProgressionIds.includes(p.id)
  ).map((p) => p.title);

  if (agentId === 'market_analyst') {
    return (
      `📊 **Мульти-жанровый разбор от Market Analyst для «${plan.projectName}»:**\n\n` +
      `• **Твой микс жанров (${genreTitles.length}):** ${genreTitles.length > 0 ? genreTitles.join(' + ') : 'Пока не выбрано'}\n` +
      `• **Оценка синергии жанров:** **${audit.genreSynergyScore}/100**\n` +
      `• **Масштаб проекта:** ${audit.complexityLabel} (${audit.totalSelectedFeatures} выбранных модулей)\n\n` +
      (audit.synergyInsights.length > 0
        ? `✨ **Сильная сторона связки:** ${audit.synergyInsights.join(' ')}\n\n`
        : '') +
      `**Рекомендация:** При смешивании ${genreTitles.length || 'нескольких'} жанров выдели **1 главный жанр** (сейчас: *${selectedGenres.find((g) => g.id === plan.primaryGenreId)?.title || genreTitles[0] || 'не задан'}*) для первых 30 секунд игры, а остальные раскрывай слоями по мере прогресса игрока (например: сначала бой и тактика → затем база и крафт → затем престиж/испытания).`
    );
  }

  if (agentId === 'sr_game_designer') {
    return (
      `🎯 **Синтез механик от Sr Game Designer:**\n\n` +
      `• **Выбранные ядра (${coreTitles.length + plan.customMechanics.length}):** ${[...coreTitles, ...plan.customMechanics].slice(0, 5).join('; ') || 'Не выбраны'}\n` +
      `• **Слои прогрессии (${progTitles.length}):** ${progTitles.slice(0, 4).join('; ') || 'Не выбраны'}\n\n` +
      `**Как связать твои жанры в единую петлю:**\n` +
      `1. **Активная фаза (${plan.sessionLengthMin} мин):** Игрок принимает тактические решения (сетка / отряд / навыки) и побеждает боссов.\n` +
      `2. **Экономический мост:** Добытые ресурсы и эссенции питают здания базы и экипировку.\n` +
      `3. **Idle / Мета-возврат:** Пока игрок отдыхает, его прокачанная база и отряд генерируют офлайн-сундук к следующей сессии.`
    );
  }

  if (agentId === 'economy_designer') {
    return (
      `🪙 **Разбор экономики для мульти-жанровой игры:**\n\n` +
      `• **Выбрано типов валют:** ${plan.selectedCurrencyTypes.length + plan.customEconomyItems.length} шт.\n` +
      `• **Профиль сложности:** \`${plan.difficultyProfile}\` (кампания на ${plan.startingContentScale} глав/этапов + эндгейм)\n\n` +
      `**Правило баланса для гибрида (Idle + RPG + Стратегия):**\n` +
      `Раздели ресурсы по ролям: **Золото** — на быстрые уровни героев и зданий, **Эссенции/Чертежи** — на прорыв рангов и крафт шмота, **Кристаллы** — на редких героев и реликвии. Так ни одна система не обесценит другую!`
    );
  }

  if (agentId === 'ui_ux_juice') {
    return (
      `📱 **Аудит интерфейса для многослойной игры (UI/UX Gate):**\n\n` +
      `• **Ориентация:** \`${plan.orientation}\` | **Измерение:** \`${plan.dimensionMode}\`\n` +
      `• **Эффектов джуса выбрано:** ${plan.selectedJuiceIds.length} шт.\n\n` +
      `**Как уместить богатый функционал на экране телефона без каши:**\n` +
      `Используй нижнюю панель из 4–5 чётких вкладок: **«В Бой»**, **«Отряд / Сетка»**, **«База / Крафт»**, **«Таланты»**, **«Кодекс / DPS»**. Тогда на самом экране боя останется максимум чистоты и зрелищности!`
    );
  }

  return (
    `🏗️ **Вердикт Producer & Game Architect:**\n\n` +
    `• **Итоговая готовность ТЗ:** **${audit.overall}/100** (Всего модулей в сборке: **${audit.totalSelectedFeatures}**)\n` +
    (audit.warnings.length > 0
      ? `• ⚠️ **Проверь перед экспортом:** ${audit.warnings.join(' ')}\n\n`
      : `• ✅ **Все блоки согласованы без конфликтов!**\n\n`) +
    `Когда отметишь все нужные жанры и функции во вкладке **«Конструктор»**, открывай **«MD План»**, скачивай готовый файл и кидай в чат — по этому детальному плану мы соберём твою игру в APK!`
  );
}

export async function askStudioAgent(
  agentId: string,
  userQuestion: string,
  plan: GamePlanStateV2,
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
  const selectedGenres = ALL_GENRES.filter((g) => plan.selectedGenreIds.includes(g.id)).map(
    (g) => g.title
  );

  const systemMessage = `${agent.systemPromptRu}

Текущая сборка проекта пользователя (мульти-жанровый конструктор):
- Название: ${plan.projectName}
- Выбранные жанры: ${[...selectedGenres, ...plan.customGenres].join(' + ')}
- Формула смешивания: ${plan.genreBlendFormulaNote}
- Выбранных систем и модулей: ${plan.selectedCoreMechanicIds.length + plan.selectedCombatMechanicIds.length + plan.selectedProgressionIds.length}

Помоги пользователю грамотно объединить выбранные им жанры и механики в цельную мобильную игру под Android. Отвечай по-русски, конкретно и по делу (до 200 слов).`;

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${aiSettings.apiKey.trim()}`,
      },
      body: JSON.stringify({
        model: aiSettings.model.trim() || 'openai/gpt-4o-mini',
        messages: [
          { role: 'system', content: systemMessage },
          { role: 'user', content: userQuestion },
        ],
        temperature: 0.65,
        max_tokens: 650,
      }),
    });

    if (!res.ok) {
      return {
        reply: generateOfflineAgentAdvice(agentId, userQuestion, plan),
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
      reply: generateOfflineAgentAdvice(agentId, userQuestion, plan),
      isOffline: true,
    };
  }
}
