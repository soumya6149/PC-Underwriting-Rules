package gw.underwriting

uses gw.api.util.DateUtil

/**
 * UWActivityHelper.gs
 * =====================
 * Creates underwriting activities for referrals, declines, and approvals
 * in PolicyCenter.
 *
 * Compatible: Guidewire PolicyCenter 9.x / 10.x / Cloud (Jasmine+)
 * Author    : Soumya | Senior Guidewire PolicyCenter Developer
 */
class UWActivityHelper {

  /**
   * Creates a UW referral activity on the policy period.
   * Assigned to the UW queue for manual review.
   */
  static function createReferralActivity(policyPeriod : PolicyPeriod,
                                          subject      : String,
                                          description  : String,
                                          riskScore    : int) {
    var activity             = policyPeriod.newActivity()
    activity.ActivityPattern = ActivityPattern.finder.getActivityPatternByCode("uw_referral")
    activity.Subject         = subject
    activity.Description     = description + " | Risk Score: " + riskScore
                               + " | Tier: " + UWRiskScoringHelper.getRiskTier(riskScore)
    activity.TargetDate      = DateUtil.addDays(DateUtil.currentDate(), 2)
    activity.Priority        = riskScore > 80 ? Priority.TC_URGENT : Priority.TC_HIGH
    activity.Status          = ActivityStatus.TC_OPEN
  }

  /**
   * Creates a UW decline activity on the policy period.
   */
  static function createDeclineActivity(policyPeriod : PolicyPeriod,
                                         subject      : String,
                                         description  : String) {
    var activity             = policyPeriod.newActivity()
    activity.ActivityPattern = ActivityPattern.finder.getActivityPatternByCode("uw_decline")
    activity.Subject         = subject
    activity.Description     = description
    activity.TargetDate      = DateUtil.addDays(DateUtil.currentDate(), 1)
    activity.Priority        = Priority.TC_URGENT
    activity.Status          = ActivityStatus.TC_OPEN
  }

  /**
   * Creates a UW approval activity confirming auto-approval.
   */
  static function createApprovalActivity(policyPeriod : PolicyPeriod, riskScore : int) {
    var activity             = policyPeriod.newActivity()
    activity.ActivityPattern = ActivityPattern.finder.getActivityPatternByCode("uw_approval")
    activity.Subject         = "Submission Auto-Approved — Low Risk"
    activity.Description     = "Submission meets all eligibility criteria. "
                               + "Risk Score: " + riskScore + " (Low Risk). Proceed to bind."
    activity.TargetDate      = DateUtil.currentDate()
    activity.Priority        = Priority.TC_NORMAL
    activity.Status          = ActivityStatus.TC_OPEN
  }
}
