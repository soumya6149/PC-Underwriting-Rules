# Changelog

## [1.0.0] - 2026-05-24

### Added
- `UWEligibilityRules.grs` — 7 UW eligibility rules (3 Decline, 4 Refer)
- `UWValidationRules.grs` — 5 pre-bind validation rules
- `UWAssignmentRules.grs` — 4 UW queue routing rules
- `UWRiskScoringHelper.gs` — Composite risk score engine (0–100, 6 weighted factors)
- `UWEligibilityHelper.gs` — 10 eligibility data access methods
- `UWActivityHelper.gs` — Referral, decline, approval activity creation
- `UWRulesService.gs` — Service layer, UW decision, batch processing
- `UWRulesHelperTest.gs` — 13 PCTestBase unit tests

### Compatibility
- PolicyCenter 9.x, 10.x, Cloud (Jasmine+)
