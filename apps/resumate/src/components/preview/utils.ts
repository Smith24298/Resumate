/**
 * Backwards-compatible preview helpers. The canonical implementations live in
 * `src/model/normalize.ts` so they can be reused by a future backend/compiler.
 */
export {
  formatDateRange,
  getHeaderData,
  getNormalizedSections,
  resolveFontSizeClass,
  type HeaderViewData as NormalizedHeader,
  type NormalizedEntry,
  type NormalizedGroup,
  type NormalizedSection,
} from '../../model/normalize';
