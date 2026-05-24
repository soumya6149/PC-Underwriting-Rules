package gw.underwriting

uses gw.api.database.Query
uses gw.transaction.Transaction

/**
 * UWRulesService.gs
 * ===================
 * Service layer for underwriting rule operations in PolicyCenter.
 * Entry point for PCF screens, batch processes, and integration layers.
 *
 * Compatible: Guidewire PolicyCenter 9.x / 10.x / Cloud (Jasmine+)
 * Author    : Soumya | Senior Guidewire PolicyCenter Developer
 */
class UWRulesService {

  /**
   * Runs the full UW eligibility rule set on a policy period.
   * Triggers PolicyCenter's built-in rules engine for Underwriting rules.
   */
  static function runUWEligibilityRules(policyPeriod : PolicyPeriod) {
    Transaction.runWithNewBundle(\ bundle -> {
      var pp = bundle.add(policyPeriod)
      gw.api.rule.RuleEngine.runRules(pp, "Underwriting")
    })
  }

  /**
   * Evaluates the risk score and returns a UW decision string.
   * Used by PCF summary screens to display UW recommendation.
   *
   * @return "Approve", "Refer", or "Decline"
   */
  static function getUWDecision(policyPeriod : PolicyPeriod) : String {
    var score = UWRiskScoringHelper.calculateRiskScore(policyPeriod)
    if (UWRiskScoringHelper.requiresDeclineReview(score)) return "Decline"
    if (UWRiskScoringHelper.requiresReferral(score))      return "Refer"
    return "Approve"
  }

  /**
   * Returns a full UW evaluation summary map for the policy period.
   * Used by PCF screens to render the UW scorecard panel.
   */
  static function getUWSummary(policyPeriod : PolicyPeriod) : Map<String, Object> {
    var score    = UWRiskScoringHelper.calculateRiskScore(policyPeriod)
    var decision = getUWDecision(policyPeriod)
    var summary  = new java.util.LinkedHashMap<String, Object>()
    summary.put("RiskScore",      score)
    summary.put("RiskTier",       UWRiskScoringHelper.getRiskTier(score))
    summary.put("UWDecision",     decision)
    summary.put("PriorLossCount", UWEligibilityHelper.getPriorLossCount(policyPeriod, 5))
    summary.put("TotalLossAmt",   UWEligibilityHelper.getTotalPriorLossAmount(policyPeriod))
    summary.put("TIV",            UWEligibilityHelper.getTotalInsuredValue(policyPeriod))
    summary.put("CreditTier",     UWEligibilityHelper.getCreditTier(policyPeriod))
    return summary
  }

  /**
   * Batch: Re-run UW rules for all open/draft submissions.
   * Called by a PolicyCenter batch process nightly.
   */
  static function rerunUWRulesForOpenSubmissions() {
    var q = Query.make(PolicyPeriod)
    q.compare("Status", Relop.Equals, PolicyPeriodStatus.TC_DRAFT)
    var periods = q.select()
    for (period in periods) {
      try {
        runUWEligibilityRules(period)
      } catch (e : Exception) {
        gw.api.util.Logger.forCategory("UWRulesService")
          .error("UW rules failed for submission: " + period.PolicyNumber + " — " + e.Message)
      }
    }
  }
}
