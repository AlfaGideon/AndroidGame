import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export interface ExportResult {
  ok: boolean;
  message: string;
}

export function sanitizeFilename(projectName: string): string {
  const slug = projectName
    .trim()
    .replace(/[^a-zA-Z0-9а-яА-ЯёЁ_-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return slug ? `GAME_PLAN_${slug}.md` : 'GAME_PLAN.md';
}

export async function downloadMarkdownFile(markdown: string, projectName: string): Promise<ExportResult> {
  const filename = sanitizeFilename(projectName);

  // If running inside native Android APK via Capacitor, write to Documents/Cache and trigger Share/Save dialog
  if (Capacitor.isNativePlatform()) {
    try {
      const saved = await Filesystem.writeFile({
        path: filename,
        data: markdown,
        directory: Directory.Cache,
        encoding: Encoding.UTF8,
      });

      await Share.share({
        title: filename,
        text: `Готовый план мобильной игры: ${projectName}`,
        url: saved.uri,
        dialogTitle: 'Сохранить или отправить GAME_PLAN.md',
      });

      return {
        ok: true,
        message: `Файл ${filename} сформирован и открыт в меню сохранения/отправки Android!`,
      };
    } catch {
      // Fallback to Documents directory or text share
      try {
        await Share.share({
          title: filename,
          text: markdown,
          dialogTitle: 'Поделиться текстом GAME_PLAN.md',
        });
        return {
          ok: true,
          message: 'План открыт для отправки через системное меню Android!',
        };
      } catch {
        // Fall through to browser blob download
      }
    }
  }

  // Browser & WebView standard download
  try {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 3000);

    return {
      ok: true,
      message: `Файл «${filename}» скачан! Теперь можешь отправить его в чат для сборки игры.`,
    };
  } catch {
    return {
      ok: false,
      message: 'Не удалось скачать файл напрямую — используй кнопку «Скопировать MD».',
    };
  }
}

export async function copyMarkdownToClipboard(markdown: string): Promise<ExportResult> {
  try {
    await navigator.clipboard.writeText(markdown);
    return {
      ok: true,
      message: 'Весь GAME_PLAN.md скопирован в буфер обмена!',
    };
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = markdown;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok
      ? { ok: true, message: 'Весь GAME_PLAN.md скопирован в буфер обмена!' }
      : { ok: false, message: 'Не удалось скопировать автоматически.' };
  }
}
