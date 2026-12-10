"""User-facing bot texts (Russian, same voice as the mini app copy)."""

START_INSTRUCTIONS = (
    "Пришлите сюда фото таблицы геометрии рамы (укажите бренд и модель) "
    "или напишите ваш вопрос/отзыв — всё сразу улетит автору!"
)

FRAME_RECEIVED = "✅ Получено! Спасибо, передал автору в работу."

DELIVERY_UNAVAILABLE = (
    "⚠️ Передать автору не удалось — попробуйте, пожалуйста, чуть позже."
)

DONATION_THANKS = (
    "🙏 Спасибо за поддержку проекта «Велогараж»! {amount} ⭐ уже работают "
    "на развитие калькулятора геометрии и новые рамы."
)

ADMIN_MESSAGE_HEADER = "📩 Новое сообщение от {sender}:"

ADMIN_PAYMENT_HEADER = "⭐ Донат {amount} Stars от {sender}."

# --- Frame pre-moderation (two approval destinations) ---
BUTTON_APPROVE_CURRENT = "✅ Одобрить в актуальные"
BUTTON_APPROVE_ARCHIVE = "🗄 Одобрить в архив"

APPROVED_CURRENT = "✅ Рама одобрена в актуальные."
APPROVED_ARCHIVE = "🗄 Рама одобрена в архив / вторичка."
FRAME_NOT_FOUND = "⚠️ Рама не найдена — возможно, её уже обработали."
ADMIN_ONLY = "⚠️ Модерация доступна только автору."

PENDING_HEADER = "🕓 Рамы на модерации: {count}"
PENDING_EMPTY = "🕓 Нет рам, ожидающих модерации."
PENDING_HINT = "Выберите, куда одобрить каждую раму."

COMMAND_PENDING = "pending"
