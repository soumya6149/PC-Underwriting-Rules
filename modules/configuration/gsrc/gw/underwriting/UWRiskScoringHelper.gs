package gw.underwriting

uses java.math.BigDecimal

/**
 * UWRiskScoringHelper.gs
 * ========================
 * Risk scoring engine for PolicyCenter underwriting evaluations.
 *
 * Calculates a composite risk score (0–100) based on weighted factors:
 *   - Prior loss frequency and severity
 *   - Driver violations (Auto LOB)
 *   - Property age and construction type (Property LOB)
 *   - Credit score tier
 *   - Years with prior carrier
 *
 * Score interpretation:
 *   0–40   : Low Risk    — Auto-approve
 *   41–70  : Medium Risk — Standard UW review
 *   71–85  : High Risk   — Senior UW referral
 *   86–100 : Very High   — Decline candidate
 *
 * Compatible: Guidewire PolicyCenter 9.x / 10.x / Cloud (Jasmine+)
 * Author    : Soumya | Senior Guidewire PolicyCenter Developer
 */
class UWRiskScoringHelper {

  // ─── Score Weight Constants ───────────────────────────────────────────────
  private static final var WEIGHT_PRIOR_LOSS_FREQUENCY : int = 30
  private static final var WEIGHT_PRIOR_LOSS_SEVERITY  : int = 20
  private static final var WEIGHT_VIOLATIONS           : int = 20
  private static final var WEIGHT_CREDIT               : int = 15
  private static final var WEIGHT_PROPERTY_AGE         : int = 10
  private static final var WEIGHT_YEARS_WITH_CARRIER   : int = 5

  /**
   * Calculates a composite risk score (0–100) for the given policy period.
   * Higher score = higher risk.
   *
   * @param policyPeriod  PolicyPeriod entity to evaluate
   * @return              Integer risk score between 0 and 100
   */
  static function calculateRiskScore(policyPeriod : PolicyPeriod) : int {
    var score = 0

    score = score + scorePriorLossFrequency(policyPeriod)
    score = score + scorePriorLossSeverity(policyPeriod)
    score = score + scoreViolations(policyPeriod)
    score = score + scoreCreditTier(policyPeriod)
    score = score + scorePropertyAge(policyPeriod)
    score = score + scoreYearsWithCarrier(policyPeriod)

    // Cap between 0 and 100
    return Math.min(100, Math.max(0, score))
  }

  /**
   * Returns risk tier label based on score.
   */
  static function getRiskTier(score : int) : String {
    if (score <= 40)  return "Low"
    if (score <= 70)  return "Medium"
    if (score <= 85)  return "High"
    return "Very High"
  }

  /**
   * Returns true if score is in referral range (41–85).
   */
  static function requiresReferral(score : int) : boolean {
    return score > 40 and score <= 85
  }

  /**
   * Returns true if score indicates decline risk (> 85).
   */
  static function requiresDeclineReview(score : int) : boolean {
    return score > 85
  }

  // ─── Individual Scoring Methods ───────────────────────────────────────────

  /**
   * Prior loss frequency score (0–30 points).
   * 0 losses = 0, 1 loss = 10, 2 losses = 20, 3+ losses = 30
   */
  private static function scorePriorLossFrequency(policyPeriod : PolicyPeriod) : int {
    var lossCount = UWEligibilityHelper.getPriorLossCount(policyPeriod, 5)
    if (lossCount == 0) return 0
    if (lossCount == 1) return 10
    if (lossCount == 2) return 20
    return WEIGHT_PRIOR_LOSS_FREQUENCY  // 3+
  }

  /**
   * Prior loss severity score (0–20 points).
   * Based on total prior loss dollar amount.
   */
  private static function scorePriorLossSeverity(policyPeriod : PolicyPeriod) : int {
    var totalLoss = UWEligibilityHelper.getTotalPriorLossAmount(policyPeriod)
    if (totalLoss == 0bd)           return 0
    if (totalLoss < 10000bd)        return 5
    if (totalLoss < 50000bd)        return 10
    if (totalLoss < 100000bd)       return 15
    return WEIGHT_PRIOR_LOSS_SEVERITY  // $100K+
  }

  /**
   * Driver violations score — Auto LOB only (0–20 points).
   * Counts moving violations and at-fault accidents in past 3 years.
   */
  private static function scoreViolations(policyPeriod : PolicyPeriod) : int {
    if (policyPeriod.Policy.ProductCode != "PersonalAuto") return 0
    var violationCount = UWEligibilityHelper.getTotalViolationCount(policyPeriod, 3)
    if (violationCount == 0) return 0
    if (violationCount == 1) return 7
    if (violationCount == 2) return 14
    return WEIGHT_VIOLATIONS  // 3+
  }

  /**
   * Credit tier score (0–15 points).
   * Excellent = 0, Good = 5, Fair = 10, Poor = 15
   */
  private static function scoreCreditTier(policyPeriod : PolicyPeriod) : int {
    var creditTier = UWEligibilityHelper.getCreditTier(policyPeriod)
    switch (creditTier) {
      case "Excellent" : return 0
      case "Good"      : return 5
      case "Fair"      : return 10
      case "Poor"      : return WEIGHT_CREDIT
      default          : return 5  // Unknown = treat as Good
    }
  }

  /**
   * Property age score — Property LOB only (0–10 points).
   * Newer property = lower risk.
   */
  private static function scorePropertyAge(policyPeriod : PolicyPeriod) : int {
    if (policyPeriod.Policy.ProductCode != "Homeowners"
        and policyPeriod.Policy.ProductCode != "CommercialProperty") return 0
    var ageYears = UWEligibilityHelper.getPropertyAgeYears(policyPeriod)
    if (ageYears < 10)  return 0
    if (ageYears < 25)  return 3
    if (ageYears < 40)  return 6
    return WEIGHT_PROPERTY_AGE  // 40+ years old
  }

  /**
   * Years with prior carrier score (0–5 points, inverted — longer = lower risk).
   * More years with carrier = more stability = lower score.
   */
  private static function scoreYearsWithCarrier(policyPeriod : PolicyPeriod) : int {
    var years = UWEligibilityHelper.getYearsWithPriorCarrier(policyPeriod)
    if (years >= 5) return 0
    if (years >= 3) return 2
    if (years >= 1) return 4
    return WEIGHT_YEARS_WITH_CARRIER  // First-time / unknown
  }
}
