/**
 * UI barrel module — re-exports all UI controllers expected by src/main.js.
 */

export { applyTheme, applyThemePref, getThemePref, initTheme } from './theme.js';
export {
  jumpTo,
  showPage2,
  goBack,
  switchTab,
  openResultView,
  activateAstroTab,
  setGlassMode,
  moveTabIndicator,
  initNavigationUI,
} from './navigation.js';
export {
  openAsk,
  closeAsk,
  openAskPage,
  closeAskPage,
  newAskChat,
  doAsk,
  doAskCustom,
  aiOnInputSuggest,
  setAiBasis,
} from './ask.js';
export {
  toggleAISettings,
  closeAISettingsModal,
  initAISettings,
  buildAISettingsPanel,
  getApiKey,
  getAiPrefs,
} from './ai-settings.js';
