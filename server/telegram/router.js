const OnboardingService = require('../services/onboardingService');
const dateHelper = require('../helpers/dateHelper');
const telegramClient = require('./client');
const formatter = require('./formatter');

const processedUpdateIds = new Set();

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
  if (processedUpdateIds.has(update.update_id)) {
    return;
  }
  processedUpdateIds.add(update.update_id);

  const message = update.message;
  if (!message || !message.from) {
    return;
  }

  const chatId = message.chat.id;
  const text = message.text || '';

  if (text === '/start' || text.startsWith('/start ')) {
    const now = dateHelper.now();
    await findOrRegisterUser(message, now);
    await telegramClient.sendMessage(chatId, formatter.welcomeMessage(message.from.first_name));
    return;
  }

  // Pesan lain belum ditangani di FASE 2.
}

module.exports = { handleTelegramUpdate };
