/* Vem Girar! — endereço da nuvem opcional. Vazio, a sincronização não aparece e o app funciona igual, só neste aparelho.
   Passo a passo no README, em "Sincronizar celular e PC". Aqui entra somente a chave PÚBLICA (sb_publishable_... ou anon).
   Nunca cole a chave secreta (sb_secret_... ou service_role): o app recusa e ela daria acesso a tudo. */
globalThis.GA = globalThis.GA || {};
globalThis.GA.SINC = {
  url: '',
  chave: ''
};
