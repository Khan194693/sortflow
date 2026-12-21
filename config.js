window.CLOUD_CONFIG = {"url": "https://oaqhczztshpmxdglrndz.supabase.co", "publishableKey": "sb_publishable_cp2SllhofdaCDjct47SAeQ_sQ3yE87B"};
// Private QA entry point. The server independently checks verified tester membership.
if (location.origin === 'https://sortflow.sortflow.workers.dev' &&
    new URLSearchParams(location.search).get('billing') === 'sandbox') {
  window.CLOUD_CONFIG.proTest = true;
}

// Enable only after merchant activation and verification of the deployed live service.
window.CLOUD_CONFIG.proLive = false;
