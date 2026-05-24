# Guidewire PolicyCenter — Underwriting Rules

[![Guidewire PolicyCenter](https://img.shields.io/badge/Guidewire-PolicyCenter-orange?style=flat-square)](https://www.guidewire.com)
[![Language: Gosu](https://img.shields.io/badge/Language-Gosu-blue?style=flat-square)](https://gosu-lang.github.io/)
[![Rules Engine](https://img.shields.io/badge/Rules-UW%20%7C%20Validation%20%7C%20Assignment-green?style=flat-square)](https://docs.guidewire.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)

---

A Guidewire PolicyCenter customization implementing automated underwriting evaluation via the PolicyCenter Rules Engine, a composite risk scoring engine, eligibility helpers, and pre-bind validation — covering Personal Auto, Homeowners, and Commercial Property lines.

---

## Business Problem Solved

Manual underwriting is inconsistent and slow. This solution automates UW evaluation using a priority-ordered rule set that evaluates 7 business dimensions to produce Approve / Refer / Decline decisions:

| Dimension | Outcome |
|---|---|
| Prior loss frequency ≥ 3 in 5 years | ❌ Decline |
| DUI conviction within 3 years (Auto) | ❌ Decline |
| Risk in excluded territory (FL coast, CA wildfire) | ❌ Decline |
| Risk score > 70 | ⚠️ Refer |
| Total Insured Value > $1M | ⚠️ Refer |
| New business in non-admitted state | ⚠️ Refer |
| Prior cancellation for non-payment | ⚠️ Refer |
| All criteria met, score ≤ 40 | ✅ Approve |

---

## Project Structure

```
PC-Underwriting-Rules/
│
├── modules/
│   └── configuration/
│       ├── config/rules/
│       │   ├── Underwriting/
│       │   │   └── UWEligibilityRules.grs         # 7 eligibility rules (3 Decline, 4 Refer)
│       │   ├── Validation/
│       │   │   └── UWValidationRules.grs           # 5 pre-bind validation rules
│       │   └── Assignment/
│       │       └── UWAssignmentRules.grs           # 4 UW queue routing rules
│       │
│       └── gsrc/gw/underwriting/
│           ├── UWRiskScoringHelper.gs              # Composite risk score engine (0-100)
│           ├── UWEligibilityHelper.gs              # Eligibility data access methods
│           ├── UWActivityHelper.gs                 # Referral/decline/approval activities
│           ├── UWRulesService.gs                   # Service layer + batch processing
│           └── test/
│               └── UWRulesHelperTest.gs            # 13 PCTestBase unit tests
│
├── README.md
├── CHANGELOG.md
├── LICENSE
└── .gitignore
```

---

## UW Decision Flow

```
New Submission
      │
      ▼
[Prior Losses ≥ 3 in 5 yrs?]   ──YES──► DECLINE
      │NO
      ▼
[DUI within 3 yrs? (Auto)]      ──YES──► DECLINE
      │NO
      ▼
[Excluded Territory?]            ──YES──► DECLINE
      │NO
      ▼
[Risk Score > 70?]               ──YES──► REFER → Senior UW Review
      │NO
      ▼
[TIV > $1M?]                    ──YES──► REFER → Senior UW Queue
      │NO
      ▼
[Non-Admitted State?]            ──YES──► REFER → Compliance Review
      │NO
      ▼
[Prior Non-Pay Cancellation?]    ──YES──► REFER → Credit Review
      │NO
      ▼
                                         APPROVE ✅
```

---

## Risk Scoring Engine (`UWRiskScoringHelper.gs`)

Composite score calculated from 6 weighted factors:

| Factor | Max Points | Logic |
|---|---|---|
| Prior loss frequency | 30 | 0 losses=0, 1=10, 2=20, 3+=30 |
| Prior loss severity | 20 | Tiered by total dollar amount |
| Driver violations (Auto) | 20 | Tiered by violation count in 3 yrs |
| Credit tier | 15 | Excellent=0, Good=5, Fair=10, Poor=15 |
| Property age | 10 | <10yrs=0, 10-25=3, 25-40=6, 40+=10 |
| Years with carrier | 5 | 5+yrs=0, 3-4=2, 1-2=4, <1=5 |

| Score Range | Tier | Action |
|---|---|---|
| 0–40 | Low Risk | Auto-Approve |
| 41–70 | Medium Risk | Standard Review |
| 71–85 | High Risk | Senior UW Referral |
| 86–100 | Very High Risk | Decline Candidate |

---

## Eligibility Helper (`UWEligibilityHelper.gs`)

| Method | Purpose |
|---|---|
| `getPriorLossCount(pp, years)` | Count prior losses within N years |
| `getTotalPriorLossAmount(pp)` | Total dollar amount of prior losses |
| `hasDriverWithDUI(pp, years)` | DUI check across all listed drivers |
| `getTotalViolationCount(pp, years)` | Moving violations across all drivers |
| `isInExcludedTerritory(pp)` | FL coastal / CA wildfire zone check |
| `isNonAdmittedState(state)` | Surplus lines state check |
| `getTotalInsuredValue(pp)` | TIV across all coverables |
| `getPropertyAgeYears(pp)` | Dwelling year built → age in years |
| `hasPriorCancellationNonPay(pp)` | Non-payment cancellation history |
| `getCreditTier(pp)` | Credit score → Excellent/Good/Fair/Poor |

---

## How to Deploy

```bash
git clone https://github.com/soumya6149/PC-Underwriting-Rules.git
cp -r modules/ <your-pc-project>/
# Refresh in Guidewire Studio → Build → Deploy to PC dev server
# Test: Create a Personal Auto submission with 3 prior losses → verify Decline
```

### Required DisplayKeys
```properties
Web.UW.Validation.DOBRequired=Named insured date of birth is required.
Web.UW.Validation.PriorLossHistoryRequired=Prior loss history disclosure is required.
Web.UW.Validation.BaseStateRequired=Base state is required for eligibility evaluation.
Web.UW.Validation.CreditScoreRecommended=Credit score not on file. Retrieve before quoting for best rate.
Web.UW.Validation.EffectiveDateBackdated=Policy effective date is backdated more than 30 days. UW approval required.
```

### Required Activity Pattern Codes
- `uw_referral`
- `uw_decline`
- `uw_approval`

---

## Compatibility

| Version | Status |
|---|---|
| PolicyCenter 9.x (On-Premise) | ✅ Compatible |
| PolicyCenter 10.x (On-Premise) | ✅ Compatible |
| PolicyCenter Cloud (Jasmine+) | ✅ Compatible |

---

## Related Projects

| Repo | Description |
|---|---|
| [C-Custom-FNOL-Wizard](https://github.com/soumya6149/C-Custom-FNOL-Wizard) | ClaimCenter 4-step FNOL intake wizard |
| [CC-Assignment-Rules](https://github.com/soumya6149/CC-Assignment-Rules) | ClaimCenter claim routing rules |

---

## Author

**Soumya** — Senior Guidewire Developer (ClaimCenter + PolicyCenter)
🔗 [LinkedIn](https://linkedin.com/in/soumya6149) | 💻 [GitHub](https://github.com/soumya6149)

---

## License

MIT License — see [LICENSE](LICENSE) for details.
