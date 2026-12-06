export const SITE = {
  url: 'https://eazycam.app',
  name: 'Eazycam',
  description: 'Eazycam turns your Android phone into a 1080p webcam for Windows over Wi-Fi or USB. Works with Zoom, Google Meet, Teams and OBS. Plus tools for everything you do on camera.',
};

export const NAV = [
  { label: 'Eazycam', href: '/eazycam/' },
  { label: 'Tools', href: '/tools/' },
  { label: 'How it works', href: '/#setup' },
  { label: 'Help', href: '/faq/' },
];

export const DOWNLOAD = {
  android: 'https://play.google.com/store/apps/details?id=com.eazycam.app',
  windows: 'https://github.com/eazycam/home/releases/download/v0.1.0-beta/Eazycam.exe',
};

export const FOOTER = [
  { heading: 'Eazycam', links: [{ label: 'Overview', href: '/eazycam/' }, { label: 'Download', href: '/#download' }, { label: 'Setup guide', href: '/#setup' }, { label: 'FAQ', href: '/faq/' }] },
  { heading: 'Tools', links: [{ label: 'All tools', href: '/tools/' }, { label: 'Screen recorder', href: '/tools/screen-recorder/' }, { label: 'Teleprompter', href: '/tools/teleprompter/' }, { label: 'Background blur', href: '/tools/background-blur/' }] },
  { heading: 'Guides', links: [{ label: 'Use your phone as a webcam', href: '/eazycam/' }, { label: 'Eazycam in OBS', href: '/faq/' }, { label: 'Eazycam in Zoom', href: '/faq/' }, { label: 'Fix connection issues', href: '/faq/' }] },
  { heading: 'Company', links: [{ label: 'Contact', href: '/contact/' }, { label: 'Privacy', href: '/privacy/' }, { label: 'Terms', href: '/terms/' }] },
];
