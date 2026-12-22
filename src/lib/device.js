// Handset details for the phone hosting the HomeLab API. These are static device
// facts captured read-only over ADB (not returned by /api/system); edit here if the
// phone or ROM changes. Re-capture commands are listed in the README.
export const DEVICE_PROFILE = {
  name: 'Oppo F7',
  model: 'CPH1821',
  chipset: 'MediaTek Helio P60 (MT6771)',
  cpu: '8 cores · arm64-v8a',
  gpu: 'ARM Mali-G72 MP3',
  os: 'Android 8.1.0 Oreo (API 27)',
  build: 'CPH1821EX_11_A.36',
  buildDate: '3 October 2019',
  securityPatch: '5 September 2019',
  kernel: '4.4.95+ aarch64',
  display: '1080 × 2280 · 60 Hz',
  storage: '108 GB',
  battery: 'Li-ion · health Good',
}
