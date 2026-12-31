// Canonical fallback configuration used when registration_portals is unavailable.
const DEFAULT_REGISTRATION_PORTALS = [
  {
    key: 'pre-registration',
    serial: '01',
    title: 'PRE-REGISTRATION',
    subtitle: 'MASTER REGISTRATION',
    fee: 200,
    qr: 'assets/payment/pre-registration.png',
    note: 'Pay ₹200 using the QR code and enter the UTR.',
    description: 'Pre-registration is compulsory. Your registered mobile number becomes your participant login password.',
    fields: [],
    team: false,
    requires_abstract: false,
    enabled: true
  },
  {
    key: 'symposium-1', serial: '01', title: 'SYMPOSIUM 1',
    description: 'Register your verified Master ID for Symposium 1.',
    fee: 100, team: true, requires_abstract: true, enabled: true
  },
  {
    key: 'symposium-2', serial: '02', title: 'SYMPOSIUM 2',
    description: 'Register your verified Master ID for Symposium 2.',
    fee: 100, team: true, requires_abstract: true, enabled: true
  },
  {
    key: 'junior-quiz', serial: '03', title: 'JUNIOR QUIZ',
    description: 'Register your verified Master ID for Junior Quiz.',
    fee: 50, team: true, requires_abstract: false, enabled: true
  },
  {
    key: 'senior-quiz', serial: '04', title: 'SENIOR QUIZ',
    description: 'Register your verified Master ID for Senior Quiz.',
    fee: 50, team: true, requires_abstract: false, enabled: true
  },
  {
    key: 'meme', serial: '05', title: 'MEME & SLOGAN',
    description: 'Register your verified Master ID for Meme & Slogan.',
    fee: 0, team: false, requires_abstract: true, enabled: true
  },
  {
    key: 'poster-slogan', serial: '06', title: 'POSTER',
    description: 'Register your verified Master ID for Poster.',
    fee: 0, team: false, requires_abstract: true, enabled: true
  }
];
module.exports = { DEFAULT_REGISTRATION_PORTALS };
