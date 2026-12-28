/** Minimal Telegram Bot API client. Plain text only, so content cannot inject formatting. */
export interface Button { text: string; data: string }

export function telegramConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  return token && chatId ? { token, chatId } : null;
}

export async function telegram<T = unknown>(token: string, method: string, body: object = {}): Promise<T> {
  const base = process.env.TELEGRAM_API_URL || "https://api.telegram.org";
  const res = await fetch(`${base}/bot${token}/${method}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body), signal: AbortSignal.timeout(40_000),
  });
  const json = (await res.json()) as { ok: boolean; result: T; description?: string };
  if (!json.ok) throw new Error(`Telegram ${method}: ${json.description ?? res.status}`);
  return json.result;
}

/** Sends to the owner's chat. A failure is logged and never breaks the caller. */
export async function send(text: string, buttons?: Button[]) {
  const config = telegramConfig();
  if (!config) return;
  try {
    await telegram(config.token, "sendMessage", {
      chat_id: config.chatId, text: text.slice(0, 4000), link_preview_options: { is_disabled: true },
      ...(buttons && { reply_markup: { inline_keyboard: [buttons.map((b) => ({ text: b.text, callback_data: b.data }))] } }),
    });
  } catch (e) {
    console.error("[telegram]", e instanceof Error ? e.message : e);
  }
}

export const COMMANDS = [
  { command: "cek", description: "Harga dan RSI watchlist serta porto" },
  { command: "porto", description: "Nilai dan untung-rugi portofolio" },
  { command: "alert", description: "Daftar alert" },
  { command: "berita", description: "Berita satu saham, contoh: /berita BBCA" },
  { command: "baru", description: "Mulai percakapan AI baru" },
  { command: "help", description: "Bantuan" },
];

/** "/berita@MyBot bbca" -> ["berita", "bbca"]; plain text -> null. */
export function parseCommand(text: string): [string, string] | null {
  const match = /^\/([a-z]+)(?:@\w+)?(?:\s+([\s\S]*))?$/i.exec(text.trim());
  return match ? [match[1].toLowerCase(), (match[2] ?? "").trim()] : null;
}
