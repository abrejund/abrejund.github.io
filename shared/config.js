/**
 * Configuração global do site estático (GitHub Pages / Simulador Local).
 * - DEFAULT_ORG: organização exibida no link raiz (/) quando não há ?org= na URL.
 *   Padrão institucional: 'abrejund' (Hub Regional), com links diretos ?org=ibjp, ?org=opbb, etc.
 * - GAS_EXEC_URL: cole aqui a URL "/exec" ÚNICA do seu Google Apps Script ao publicar no GitHub Pages.
 */
window.IBJP_CONFIG = {
  DEFAULT_ORG: 'abrejund',
  GAS_EXEC_URL: 'https://script.google.com/macros/s/AKfycbw0dxAH33oNVEiDSKSuVkDEsDLoJ3mf1XHyiyV8CxNMJy08-n7vZDCrE5zwRbJA409q/exec',
  APP_VERSION: '2.0.0'
};
