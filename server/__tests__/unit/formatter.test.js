const { welcomeMessage } = require('../../telegram/formatter');
const { TRIAL_DAYS, DISCLAIMER_LINE } = require('../../config/constants');

// SPEC.md §7: balasan bot maksimal ~12 baris
const MAX_REPLY_LINES = 12;

describe('telegram/formatter welcomeMessage', () => {
  it('menyapa dengan nama kalau nama ada', () => {
    const lines = welcomeMessage('Budi').split('\n');

    expect(lines[0]).toBe('Halo Budi! 👋');
  });

  it('menyapa tanpa nama kalau nama kosong', () => {
    const lines = welcomeMessage(undefined).split('\n');

    expect(lines[0]).toBe('Halo! 👋');
  });

  it('menyebut durasi trial sesuai TRIAL_DAYS', () => {
    expect(welcomeMessage('Budi')).toContain(`Trial ${TRIAL_DAYS} hari`);
  });

  it('memuat disclaimer "bukan saran investasi" (SPEC.md §6 /start)', () => {
    expect(welcomeMessage('Budi')).toContain(DISCLAIMER_LINE);
  });

  it('menunjuk /bantuan untuk perintah lengkap', () => {
    expect(welcomeMessage('Budi')).toContain('/bantuan');
  });

  it('tidak memakai backtick karena client mengirim tanpa parse_mode', () => {
    expect(welcomeMessage('Budi')).not.toContain('`');
    expect(welcomeMessage('Budi')).toContain('BBCA');
    expect(welcomeMessage('Budi')).toContain('BBCA <= 3000');
  });

  it(`tidak lebih dari ${MAX_REPLY_LINES} baris (SPEC.md §7)`, () => {
    expect(welcomeMessage('Budi').split('\n').length).toBeLessThanOrEqual(MAX_REPLY_LINES);
  });

  describe('bergantung pada TRIAL_DAYS, bukan kebetulan cocok', () => {
    function loadWelcomeMessageWithTrialDays(trialDays) {
      let isolatedWelcomeMessage;
      jest.isolateModules(() => {
        jest.doMock('../../config/constants', () => ({
          ...jest.requireActual('../../config/constants'),
          TRIAL_DAYS: trialDays,
        }));
        isolatedWelcomeMessage = require('../../telegram/formatter').welcomeMessage;
      });
      return isolatedWelcomeMessage;
    }

    afterEach(() => {
      jest.dontMock('../../config/constants');
    });

    it.each([{ trialDays: 14 }, { trialDays: 3 }])('TRIAL_DAYS = $trialDays → pesan menyebut "Trial $trialDays hari"', ({ trialDays }) => {
      const isolatedWelcomeMessage = loadWelcomeMessageWithTrialDays(trialDays);

      expect(isolatedWelcomeMessage('Budi')).toContain(`Trial ${trialDays} hari`);
    });
  });
});
