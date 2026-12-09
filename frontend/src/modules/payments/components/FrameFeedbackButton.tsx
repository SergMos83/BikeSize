import { FRAME_FEEDBACK_BOT_URL } from '../../../shared/config/appConfig';
import { useTelegram } from '../../../shared/telegram/useTelegram';

/**
 * "Send a frame photo / write to the author" action.
 *
 * Opens the bot chat with the `frame` start payload, so the webhook immediately
 * switches to the frame-photo prompt (see `backend/app/bot/feedback.py`). Inside
 * Telegram the client handles the deep link; a plain browser gets a new tab.
 */
export function FrameFeedbackButton() {
  const { openTelegramUrl } = useTelegram();

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => openTelegramUrl(FRAME_FEEDBACK_BOT_URL)}
        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition active:bg-slate-50"
      >
        📸 Прислать фото рамы / Написать автору
      </button>
      <p className="px-1 text-xs text-slate-500">
        Откроется чат с ботом: пришлите фото рамы, ссылку на байк или вопрос — автору
      </p>
    </div>
  );
}

export default FrameFeedbackButton;
