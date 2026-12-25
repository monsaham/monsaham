const OnboardingService = require('../services/onboardingService');
const dateHelper = require('../helpers/dateHelper');
const telegramClient = require('./client');
const formatter = require('./formatter');

// Batas in-memory untuk satu instance v1.0 (ARCHITECTURE.md §2).
// Owner dapat memindahkan angka ini ke config/constants.js.
const PROCESSED_UPDATE_ID_LIMIT = 10000;
const PROCESSED_UPDATE_ID_TTL_MS = 24 * 60 * 60 * 1000;

const processedUpdateIds = new Map();
const inFlightUpdateIds = new Set();

function resetProcessedUpdateIds() {
  processedUpdateIds.clear();
  inFlightUpdateIds.clear();
}

function isValidUpdate(update) {
  return Boolean(
    update
    && typeof update === 'object'
    && !Array.isArray(update)
    && Number.isInteger(update.update_id),
  );
}

function evictProcessedUpdateIds(nowMs) {
  for (const [updateId, processedAt] of processedUpdateIds) {
    if (nowMs - processedAt > PROCESSED_UPDATE_ID_TTL_MS) {
      processedUpdateIds.delete(updateId);
    }
  }

  while (processedUpdateIds.size > PROCESSED_UPDATE_ID_LIMIT) {
    const oldestUpdateId = processedUpdateIds.keys().next().value;
    processedUpdateIds.delete(oldestUpdateId);
  }
}

async function findOrRegisterUser(message, now) {
  const user = await OnboardingService.findByTelegramId(message.from.id);
  if (user) {
    return user;
  }
  return OnboardingService.registerNewUser(message.from, now);
}

// FASE 2 hanya menangani /start. Command lain, alertParser, quoteService,
// dan callback alert ditambahkan oleh issue FASE 3 masing-masing.
async function handleTelegramUpdate(update) {
  if (!isValidUpdate(update)) {
    return;
  }

  const now = dateHelper.now();
  const nowMs = now.getTime();
  evictProcessedUpdateIds(nowMs);

  if (processedUpdateIds.has(update.update_id) || inFlightUpdateIds.has(update.update_id)) {
    return;
  }
  inFlightUpdateIds.add(update.update_id);

  try {
    const message = update.message;
    if (!message || !message.from || !message.chat || message.chat.id == null) {
      processedUpdateIds.set(update.update_id, nowMs);
      return;
    }

    const chatId = message.chat.id;
    const text = message.text || '';

    if (text === '/start' || text.startsWith('/start ')) {
      await findOrRegisterUser(message, now);
      await telegramClient.sendMessage(chatId, formatter.welcomeMessage(message.from.first_name));
    }

    // Pesan lain belum ditangani di FASE 2, tetapi update_id tetap dicatat
    // supaya retry Telegram tidak diproses ulang setelah sukses.
    processedUpdateIds.set(update.update_id, nowMs);
  } finally {
    inFlightUpdateIds.delete(update.update_id);
  }
}

module.exports = { handleTelegramUpdate, resetProcessedUpdateIds };
